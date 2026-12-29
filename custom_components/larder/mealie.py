"""Mealie bridge (7.10, Block 95) – only through Home Assistant's official Mealie integration.

#374 the recipe book searches Mealie (`mealie.get_recipes`), shows each hit with the stock check (✓ in stock /
⚠ missing) and takes one over (`mealie.get_recipe`, source `mealie`, link to the original page).
#375 with the setting *Mealie meal plan* the Mealie meal plan (`mealie.get_mealplan`) shows in the Larder week plan
(marked as from Mealie, with the stock check and *Cooked*); planning in Larder also plans in Mealie
(`mealie.set_mealplan`, the recipe when it came from Mealie, otherwise a note).
#377 recipe ideas from Mealie by what expires soon – without AI (`larder/mealie_ideas`, action
`larder.mealie_ideas` for the daily summary, by voice *What can I cook from Mealie?*).

Larder never talks to Mealie itself: without a loaded Mealie integration everything here is hidden.
"""

from __future__ import annotations

import asyncio
from datetime import date, datetime, timedelta
import logging
import re
import time
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError, Unauthorized

from .const import DOMAIN
from .errors import send_error
from .journal import journal_user

_LOGGER = logging.getLogger(__name__)

MEALIE = "mealie"
TIMEOUT = 20
CACHE_SECONDS = 6 * 3600  # a recipe fetched from Mealie is kept this long
SYNC_SECONDS = 60  # the meal plan is read at most this often
MAX_CHECKED = 12  # search hits with the stock check
MAX_IDEAS_POOL = 60  # recipes looked at for the ideas
DEFAULT_IDEAS = 5
PLAN_DAYS = 14
DATA_CACHE = "mealie_cache"
DATA_SYNC = "mealie_sync"
DATA_WS = "mealie_ws_registered"
SERVICE_IDEAS = "mealie_ideas"

_MEAL_WORDS = {
    "breakfast": ("frühstück", "breakfast", "petit-déjeuner", "petit déjeuner", "ontbijt"),
    "lunch": ("mittag", "mittagessen", "lunch", "déjeuner", "middag"),
    "dinner": ("abend", "abendessen", "dinner", "supper", "dîner", "diner", "avondeten"),
}


class MealieError(HomeAssistantError):
    """Mealie could not be reached through Home Assistant."""


# ----- the integration -----


def entry_id(hass: HomeAssistant) -> str | None:
    """The loaded Mealie integration (the first one) – None without it."""
    if not hass.services.has_service(MEALIE, "get_recipe"):
        return None
    for entry in hass.config_entries.async_entries(MEALIE):
        if entry.state is ConfigEntryState.LOADED:
            return entry.entry_id
    return None


def available(hass: HomeAssistant) -> bool:
    return entry_id(hass) is not None


def plan_enabled(hass: HomeAssistant) -> bool:
    """#375: the setting *Mealie meal plan* (off by default) and a loaded Mealie integration."""
    estimator = hass.data.get(DOMAIN, {}).get("estimator")
    return bool(getattr(estimator, "mealie_plan", False)) and available(hass)


async def _call(hass: HomeAssistant, service: str, data: dict[str, Any]) -> dict[str, Any]:
    config_entry_id = entry_id(hass)
    if config_entry_id is None:
        raise MealieError("mealie_unavailable")
    try:
        async with asyncio.timeout(TIMEOUT):
            response = await hass.services.async_call(
                MEALIE, service, {"config_entry_id": config_entry_id, **data}, blocking=True, return_response=True
            )
    except TimeoutError as err:
        raise MealieError("timeout") from err
    except HomeAssistantError as err:
        raise MealieError(str(err)) from err
    except Exception as err:  # noqa: BLE001 - schema errors of another integration
        raise MealieError(str(err)) from err
    return response if isinstance(response, dict) else {}


# ----- shapes -----


def _value(value: Any) -> Any:
    return getattr(value, "value", value)


def _name(value: Any) -> str:
    if isinstance(value, dict):
        value = value.get("name") or value.get("plural_name") or ""
    return " ".join(str(value or "").split())


def _quantity(value: Any, comma: bool) -> str:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return ""
    if number <= 0:
        return ""
    if abs(number - round(number)) < 1e-6:
        return str(round(number))
    text = f"{number:.2f}".rstrip("0").rstrip(".")
    return text.replace(".", ",") if comma else text


def ingredient_line(ing: Any, comma: bool = True) -> str:
    """One Mealie ingredient as a Larder line ("200 g Mehl, gesiebt")."""
    if isinstance(ing, str):
        return " ".join(ing.split())
    if not isinstance(ing, dict):
        return ""
    food = _name(ing.get("food"))
    unit = _name(ing.get("unit"))
    note = " ".join(str(ing.get("note") or "").split())
    amount = _quantity(ing.get("quantity"), comma) if food or unit else ""
    if food:
        line = " ".join(p for p in (amount, unit, food) if p)
        return f"{line}, {note}" if note else line
    for key in ("display", "original_text", "originalText"):
        if text := " ".join(str(ing.get(key) or "").split()):
            return text
    return " ".join(p for p in (amount, unit, note) if p)


_ISO = re.compile(r"^P(?:T)?(?:(\d+)H)?(?:(\d+)M)?", re.IGNORECASE)
_HOURS = re.compile(r"(\d+(?:[.,]\d+)?)\s*(?:h\b|hrs?\b|hours?\b|std\.?|stunden?|heures?\b|uur\b)", re.IGNORECASE)
_MINS = re.compile(r"(\d+)\s*(?:m\b|min\.?|mins?\b|minutes?\b|minuten\b)", re.IGNORECASE)


def minutes_of(*values: Any) -> int | None:
    """The first readable time ("PT1H30M", "1 hour 30 minutes", "45 min", 40) in minutes."""
    for value in values:
        if value in (None, ""):
            continue
        if isinstance(value, (int, float)) and value > 0:
            return int(value)
        text = str(value).strip()
        if text.isdigit():
            return int(text) or None
        if (iso := _ISO.match(text)) and (iso.group(1) or iso.group(2)):
            return int(iso.group(1) or 0) * 60 + int(iso.group(2) or 0) or None
        hours = sum(float(h.replace(",", ".")) for h in _HOURS.findall(text))
        mins = sum(int(m) for m in _MINS.findall(text))
        if hours or mins:
            return int(round(hours * 60 + mins)) or None
    return None


def servings_from(*values: Any) -> int | None:
    for value in values:
        if isinstance(value, (int, float)) and value >= 1:
            return min(100, int(value))
        if found := re.search(r"\d+", str(value or "")):
            number = int(found.group())
            if 1 <= number <= 100:
                return number
    return None


def _steps(value: Any) -> list[str]:
    out: list[str] = []
    for step in value or []:
        if isinstance(step, dict):
            text = " ".join(str(step.get("text") or step.get("instruction") or "").split())
        else:
            text = " ".join(str(step or "").split())
        if text:
            out.append(text[:300])
    return out[:100]


def to_larder(recipe: dict[str, Any], comma: bool = True) -> dict[str, Any]:
    """A Mealie recipe (from `mealie.get_recipe` or a Mealie export) in the shape of the recipe book."""
    ingredients: list[str] = []
    for ing in recipe.get("ingredients") or recipe.get("recipe_ingredient") or recipe.get("recipeIngredient") or []:
        title = _name(ing.get("title")) if isinstance(ing, dict) else ""
        if title:
            ingredients.append(f"{title.rstrip(':')}:")  # a section heading (#393)
        if line := ingredient_line(ing, comma):
            ingredients.append(line[:300])
    url = str(recipe.get("original_url") or recipe.get("orgURL") or recipe.get("org_url") or "").strip()
    tags = [_name(t) for t in (recipe.get("tags") or []) if _name(t)]
    tags += [_name(c) for c in (recipe.get("recipe_category") or recipe.get("recipeCategory") or []) if _name(c)]
    out: dict[str, Any] = {
        "title": " ".join(str(recipe.get("name") or "").split())[:120],
        "ingredients": ingredients[:100],
        "steps": _steps(recipe.get("instructions") or recipe.get("recipe_instructions") or recipe.get("recipeInstructions")),
        "minutes": minutes_of(
            recipe.get("total_time"), recipe.get("totalTime"), recipe.get("perform_time"), recipe.get("performTime"),
            recipe.get("cook_time"), recipe.get("cookTime"),
        ),
        "servings": servings_from(
            recipe.get("recipe_servings"), recipe.get("recipeServings"), recipe.get("servings"),
            recipe.get("recipe_yield"), recipe.get("recipeYield"),
        ),
    }
    if work := minutes_of(recipe.get("prep_time"), recipe.get("prepTime")):  # 7.50 (#504)
        out["work_minutes"] = min(1440, work)
    if url.startswith(("http://", "https://")):
        out["url"] = url[:500]
    if tags:
        out["tags"] = list(dict.fromkeys(t[:30] for t in tags))[:20]
    if mealie_id := recipe.get("recipe_id") or recipe.get("id"):
        out["mealie_id"] = str(mealie_id)
    if slug := recipe.get("slug"):
        out["slug"] = str(slug)
    return out


def _comma(hass: HomeAssistant) -> bool:
    return (hass.config.language or "en").split("-")[0] != "en"


# ----- reading -----


def _cache(hass: HomeAssistant) -> dict[str, tuple[float, dict[str, Any]]]:
    return hass.data.setdefault(DOMAIN, {}).setdefault(DATA_CACHE, {})


async def async_recipe(hass: HomeAssistant, recipe_id: str) -> dict[str, Any]:
    """One recipe from Mealie (by id or slug), as a recipe-book recipe; kept for some hours."""
    cache = _cache(hass)
    if (hit := cache.get(recipe_id)) and time.monotonic() - hit[0] < CACHE_SECONDS:
        return hit[1]
    response = await _call(hass, "get_recipe", {"recipe_id": recipe_id})
    raw = response.get("recipe")
    if not isinstance(raw, dict):
        raise MealieError("not_found")
    recipe = to_larder(raw, _comma(hass))
    cache[recipe_id] = (time.monotonic(), recipe)
    return recipe


def _summary(raw: dict[str, Any]) -> dict[str, Any] | None:
    recipe_id = raw.get("recipe_id") or raw.get("id") or raw.get("slug")
    name = " ".join(str(raw.get("name") or "").split())
    if not recipe_id or not name:
        return None
    return {
        "mealie_id": str(recipe_id),
        "slug": str(raw.get("slug") or ""),
        "title": name[:120],
        **({"description": str(raw["description"])[:200]} if raw.get("description") else {}),
    }


async def async_search(hass: HomeAssistant, query: str | None, limit: int = 20) -> list[dict[str, Any]]:
    data: dict[str, Any] = {"result_limit": max(1, min(100, limit))}
    if query and query.strip():
        data["search_terms"] = query.strip()[:100]
    response = await _call(hass, "get_recipes", data)
    found = response.get("recipes")
    items = found.get("items") if isinstance(found, dict) else found
    return [s for raw in (items or []) if isinstance(raw, dict) and (s := _summary(raw))]


def check(recipe: dict[str, Any], items: list[dict[str, Any]], soon_days: int) -> dict[str, Any]:
    """The stock check of one recipe: how many ingredients are there, which are missing, how many expire soon."""
    from .cooking import match_ingredients  # noqa: PLC0415 - avoids an import cycle

    rows = [m for m in match_ingredients(recipe.get("ingredients") or [], items) if not m["staple"]]
    have = [m for m in rows if m["matches"]]
    soon = sum(1 for m in have if any(x["days_left"] is not None and x["days_left"] <= soon_days for x in m["matches"]))
    return {
        "have": len(have),
        "total": len(rows),
        "soon": soon,
        "missing": [m["line"] for m in rows if not m["matches"]][:8],
        "soon_names": list(dict.fromkeys(x["content"] for m in have for x in m["matches"][:1] if x["days_left"] is not None and x["days_left"] <= soon_days))[:5],
    }


async def _details(hass: HomeAssistant, summaries: list[dict[str, Any]]) -> list[tuple[dict[str, Any], dict[str, Any]]]:
    gate = asyncio.Semaphore(4)

    async def one(summary: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]] | None:
        async with gate:
            try:
                return summary, await async_recipe(hass, summary["slug"] or summary["mealie_id"])
            except MealieError:
                return None

    return [r for r in await asyncio.gather(*(one(s) for s in summaries)) if r is not None]


async def async_search_checked(hass: HomeAssistant, query: str | None) -> list[dict[str, Any]]:
    """#374: search hits with the stock check (the first ones; the rest without)."""
    from .cooking import stock_items  # noqa: PLC0415
    from .expiry import soon_days  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    summaries = await async_search(hass, query, 30)
    items = stock_items(hass)
    days = soon_days(hass)
    book = await async_get_recipe_book(hass)
    taken = {r.get("mealie_id"): r["id"] for r in book.as_list() if r.get("mealie_id")}
    checked = {s["mealie_id"]: (s, r) for s, r in await _details(hass, summaries[:MAX_CHECKED])}
    out = []
    for summary in summaries:
        row = dict(summary)
        if summary["mealie_id"] in checked:
            recipe = checked[summary["mealie_id"]][1]
            row.update(check(recipe, items, days))
            row["minutes"] = recipe.get("minutes")
            row["mealie_id"] = recipe.get("mealie_id") or summary["mealie_id"]
        if book_id := taken.get(row["mealie_id"]):
            row["book_id"] = book_id
        out.append(row)
    return out


async def async_ideas(hass: HomeAssistant, limit: int = DEFAULT_IDEAS) -> list[dict[str, Any]]:
    """#377: Mealie recipes that use what expires soon – most of it first, then the share in stock."""
    from .cooking import stock_items  # noqa: PLC0415
    from .expiry import soon_days  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    summaries = await async_search(hass, None, MAX_IDEAS_POOL)
    items = stock_items(hass)
    days = soon_days(hass)
    book = await async_get_recipe_book(hass)
    taken = {r.get("mealie_id"): r["id"] for r in book.as_list() if r.get("mealie_id")}
    ranked = []
    for summary, recipe in await _details(hass, summaries):
        result = check(recipe, items, days)
        if not result["total"] or not result["have"]:
            continue
        mealie_id = recipe.get("mealie_id") or summary["mealie_id"]
        ranked.append(
            {
                "mealie_id": mealie_id,
                "slug": summary["slug"],
                "title": recipe["title"] or summary["title"],
                **({"book_id": taken[mealie_id]} if mealie_id in taken else {}),
                **({"url": recipe["url"]} if recipe.get("url") else {}),
                **result,
            }
        )
    ranked.sort(key=lambda r: (-r["soon"], -(r["have"] / r["total"]), -r["have"], r["title"].casefold()))
    return ranked[: max(1, limit)]


IDEA_TEXT = {
    "de": ("Aus Mealie", lambda r: f"{r['title']} ({r['have']}/{r['total']} da{', bald weg: ' + ', '.join(r['soon_names']) if r['soon_names'] else ''})",
           lambda names: f"Aus Mealie passt {names}."),
    "en": ("From Mealie", lambda r: f"{r['title']} ({r['have']}/{r['total']} in stock{', expiring: ' + ', '.join(r['soon_names']) if r['soon_names'] else ''})",
           lambda names: f"From Mealie, {names} would fit."),
    "fr": ("De Mealie", lambda r: f"{r['title']} ({r['have']}/{r['total']} en stock{', à finir : ' + ', '.join(r['soon_names']) if r['soon_names'] else ''})",
           lambda names: f"De Mealie, {names} irait bien."),
    "nl": ("Uit Mealie", lambda r: f"{r['title']} ({r['have']}/{r['total']} in huis{', gaat over: ' + ', '.join(r['soon_names']) if r['soon_names'] else ''})",
           lambda names: f"Uit Mealie past {names}."),
}
_AND = {"de": " oder ", "en": " or ", "fr": " ou ", "nl": " of "}


def idea_texts(ideas: list[dict[str, Any]], language: str) -> tuple[str, str]:
    """The lines for the daily summary and one sentence to speak (the best one or two)."""
    lang = (language or "en").split("-")[0]
    head, line, speak = IDEA_TEXT.get(lang, IDEA_TEXT["en"])
    if not ideas:
        return "", ""
    summary = "\n".join([f"🥘 {head}:", *(f"• {line(r)}" for r in ideas)])
    return summary, speak(_AND.get(lang, " or ").join(r["title"] for r in ideas[:2]))


# ----- the meal plan (#375) -----


def entry_type_for(meal: str | None, meals: list[str]) -> str:
    """The Mealie entry type of a Larder meal (by its words, else by its place in the day)."""
    text = (meal or "").casefold()
    for kind, words in _MEAL_WORDS.items():
        if any(w in text for w in words):
            return kind
    if meal and meals and meal in meals:
        index = meals.index(meal)
        if index == 0 and len(meals) > 1:
            return "breakfast"
        if index < len(meals) - 1:
            return "lunch"
    return "dinner"


def meal_for(entry_type: str, meals: list[str]) -> str | None:
    """The Larder meal of a Mealie entry type (by name, else breakfast → first, lunch → middle, the rest → last)."""
    words = _MEAL_WORDS.get(entry_type, ())
    for meal in meals:
        if any(w in meal.casefold() for w in words):
            return meal
    if not meals:
        return None
    if entry_type == "breakfast" and len(meals) > 1:
        return meals[0]
    if entry_type == "lunch" and len(meals) > 2:
        return meals[len(meals) // 2]
    return meals[-1]


def _day(value: Any) -> str | None:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    text = str(value or "")[:10]
    try:
        return date.fromisoformat(text).isoformat()
    except ValueError:
        return None


async def async_mealplan(hass: HomeAssistant, start: date, end: date) -> list[dict[str, Any]]:
    response = await _call(hass, "get_mealplan", {"start_date": start.isoformat(), "end_date": end.isoformat()})
    out = []
    for raw in response.get("mealplan") or []:
        if not isinstance(raw, dict):
            continue
        day = _day(raw.get("mealplan_date") or raw.get("date"))
        plan_id = raw.get("mealplan_id") or raw.get("id")
        if day is None or plan_id is None:
            continue
        recipe = raw.get("recipe") if isinstance(raw.get("recipe"), dict) else None
        title = (recipe or {}).get("name") or raw.get("title") or ""
        if not str(title).strip():
            continue
        out.append(
            {
                "mealie_plan_id": str(plan_id),
                "date": day,
                "entry_type": str(_value(raw.get("entry_type")) or "dinner"),
                "title": " ".join(str(title).split())[:120],
                **({"recipe_id": str(recipe.get("recipe_id") or recipe.get("slug"))} if recipe and (recipe.get("recipe_id") or recipe.get("slug")) else {}),
                **({"note": str(raw["description"])[:300]} if raw.get("description") else {}),
            }
        )
    return out


async def async_sync_plan(hass: HomeAssistant, plan: Any, force: bool = False) -> int:
    """#375: bring the Mealie meal plan of the next two weeks into the Larder week plan; returns how many came in.

    Each Mealie entry comes once (by its id, `mealie_plan_id`); one deleted in Larder stays away. One deleted in Mealie
    is removed from Larder while it is not cooked.
    """
    if not plan_enabled(hass):
        return 0
    state = hass.data.setdefault(DOMAIN, {})
    if not force and time.monotonic() - state.get(DATA_SYNC, -1e9) < SYNC_SECONDS:
        return 0
    state[DATA_SYNC] = time.monotonic()
    from homeassistant.util import dt as dt_util  # noqa: PLC0415

    from .plan import meals_of  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    today = dt_util.now().date()
    end = today + timedelta(days=PLAN_DAYS)
    try:
        entries = await async_mealplan(hass, today, end)
    except MealieError as err:
        _LOGGER.debug("Mealie meal plan not read: %s", err)
        return 0
    meals = meals_of(hass)
    book = {r.get("mealie_id"): r for r in (await async_get_recipe_book(hass)).as_list() if r.get("mealie_id")}
    known = {p.get("mealie_plan_id") for p in plan.plans if p.get("mealie_plan_id")}
    skip = set(plan.mealie_skip)
    added = 0
    for entry in entries:
        if entry["mealie_plan_id"] in known or entry["mealie_plan_id"] in skip:
            continue
        ingredients: list[str] = []
        steps: list[str] = []
        servings = None
        url = None
        book_id = None
        if recipe_id := entry.get("recipe_id"):
            if recipe_id in book:
                book_id = book[recipe_id]["id"]
            else:
                try:
                    recipe = await async_recipe(hass, recipe_id)
                except MealieError:
                    recipe = {}
                ingredients, steps = recipe.get("ingredients") or [], recipe.get("steps") or []
                servings, url = recipe.get("servings"), recipe.get("url")
        added_plan = await plan.async_add(
            date.fromisoformat(entry["date"]), entry["title"], [], book_id, ingredients, meal_for(entry["entry_type"], meals), servings, steps,
            extra={"source": "mealie", "mealie_plan_id": entry["mealie_plan_id"], **({"url": url} if url else {}), **({"note": entry["note"]} if entry.get("note") else {})},
        )
        known.add(added_plan["mealie_plan_id"])
        added += 1
    # deleted in Mealie: away in Larder too (not when cooked, not outside the range read)
    present = {e["mealie_plan_id"] for e in entries}
    for stale in [p for p in plan.plans if p.get("source") == "mealie" and not p.get("cooked") and p.get("mealie_plan_id") not in present
                  and today.isoformat() <= p.get("date", "") <= end.isoformat()]:
        await plan.async_delete(stale["id"], remote=False)
    return added


async def async_plan_in_mealie(hass: HomeAssistant, plan: Any, entry: dict[str, Any]) -> str | None:
    """#375: a plan made in Larder also goes to the Mealie meal plan (the recipe when it came from Mealie)."""
    if not plan_enabled(hass) or entry.get("source") == "mealie" or entry.get("mealie_plan_id"):
        return None
    from .plan import meals_of  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    data: dict[str, Any] = {"date": entry["date"], "entry_type": entry_type_for(entry.get("meal"), meals_of(hass))}
    recipe = (await async_get_recipe_book(hass)).get(entry.get("recipe_id")) if entry.get("recipe_id") else None
    if recipe and recipe.get("mealie_id"):
        data["recipe_id"] = recipe["mealie_id"]
    else:
        data["note_title"] = entry["title"]
    try:
        response = await _call(hass, "set_mealplan", data)
    except MealieError as err:
        _LOGGER.debug("Not planned in Mealie: %s", err)
        return None
    made = response.get("mealplan") if isinstance(response.get("mealplan"), dict) else {}
    plan_id = made.get("mealplan_id") or made.get("id")
    if plan_id is None:
        return None
    await plan.async_mark_mealie(entry["id"], str(plan_id))
    return str(plan_id)


async def async_unplan_in_mealie(hass: HomeAssistant, mealie_plan_id: str) -> None:
    """A plan deleted in Larder is deleted in Mealie too (when the setting is on)."""
    if not plan_enabled(hass) or not hass.services.has_service(MEALIE, "delete_mealplan"):
        return
    try:
        await _call(hass, "delete_mealplan", {"mealplan_id": int(mealie_plan_id) if mealie_plan_id.isdigit() else mealie_plan_id})
    except MealieError as err:
        _LOGGER.debug("Not deleted in Mealie: %s", err)


# ----- WebSocket and action -----


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/mealie_status"})
@callback
def ws_mealie_status(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"available": available(hass), "plan": plan_enabled(hass)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/mealie_search", vol.Optional("query", default=""): vol.All(str, vol.Length(max=100))})
@websocket_api.async_response
@journal_user
async def ws_mealie_search(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        recipes = await async_search_checked(hass, msg["query"])
    except MealieError as err:
        send_error(connection, msg["id"], "mealie_failed", err)
        return
    connection.send_result(msg["id"], {"recipes": recipes})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/mealie_take", vol.Required("recipe_id"): vol.All(str, vol.Length(min=1, max=200))})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_mealie_take(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#374: take a Mealie recipe into the recipe book (once – a second time opens the one already there)."""
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    try:
        recipe = await async_recipe(hass, msg["recipe_id"])
    except MealieError as err:
        send_error(connection, msg["id"], "mealie_failed", err)
        return
    book = await async_get_recipe_book(hass)
    if existing := next((r for r in book.as_list() if recipe.get("mealie_id") and r.get("mealie_id") == recipe["mealie_id"]), None):
        connection.send_result(msg["id"], {"recipe": existing, "existing": True})
        return
    if not recipe.get("title"):
        connection.send_error(msg["id"], "not_found", "recipe without a name")
        return
    try:
        saved = await book.async_save(
            title=recipe["title"], ingredients=recipe["ingredients"], steps=recipe["steps"], minutes=recipe.get("minutes"),
            source="mealie", url=recipe.get("url"), servings=recipe.get("servings"), tags=recipe.get("tags"),
            mealie_id=recipe.get("mealie_id"), work_minutes=recipe.get("work_minutes"),
        )
    except OverflowError:
        connection.send_error(msg["id"], "too_many", "too many recipes")
        return
    connection.send_result(msg["id"], {"recipe": saved})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/mealie_ideas", vol.Optional("limit", default=DEFAULT_IDEAS): vol.All(vol.Coerce(int), vol.Range(min=1, max=20))}
)
@websocket_api.async_response
@journal_user
async def ws_mealie_ideas(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        ideas = await async_ideas(hass, msg["limit"])
    except MealieError as err:
        send_error(connection, msg["id"], "mealie_failed", err)
        return
    connection.send_result(msg["id"], {"recipes": ideas})


async def async_ideas_response(hass: HomeAssistant, limit: int = DEFAULT_IDEAS) -> dict[str, Any]:
    """The action's answer: the ideas, a summary and one sentence (empty without Mealie)."""
    if not available(hass):
        return {"available": False, "count": 0, "recipes": [], "summary": "", "speech": ""}
    try:
        ideas = await async_ideas(hass, limit)
    except MealieError:
        ideas = []
    summary, speech = idea_texts(ideas, hass.config.language)
    return {"available": True, "count": len(ideas), "recipes": ideas, "summary": summary, "speech": speech}


def async_setup_mealie(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_WS):
        return
    domain_data[DATA_WS] = True
    for command in (ws_mealie_status, ws_mealie_search, ws_mealie_take, ws_mealie_ideas):
        websocket_api.async_register_command(hass, command)

    async def handle(call: ServiceCall) -> dict[str, Any]:
        if call.context.user_id:
            user = await hass.auth.async_get_user(call.context.user_id)
            if user is None:
                raise Unauthorized(context=call.context)
        return await async_ideas_response(hass, call.data["max_recipes"])

    hass.services.async_register(
        DOMAIN,
        SERVICE_IDEAS,
        handle,
        schema=vol.Schema({vol.Optional("max_recipes", default=DEFAULT_IDEAS): vol.All(vol.Coerce(int), vol.Range(min=1, max=20))}),
        supports_response=SupportsResponse.ONLY,
    )
