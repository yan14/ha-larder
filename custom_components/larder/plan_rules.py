"""Fill the week plan by rules – without AI (7.4, #353).

Rules per weekday ("Monday vegetarian", "Friday fish"), "use what expires first", "no repeat within n days" and
"prefer seasonal recipes" (#354). *Fill the week* chooses from the household's own recipe book for the free days
of one meal and returns a preview with alternatives; nothing is saved until the dashboard plans what was kept.

Kinds of a recipe: its diet ticks (vegan, vegetarian …), **fish** and **meat** from the ingredients, **quick**
(at most 30 minutes) and its own tags (#353: "Pasta", "Kinder", …). A recipe with neither meat nor fish counts as
vegetarian.
"""

from __future__ import annotations

from datetime import date, timedelta
import re
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .journal import journal_user
from .singleton import async_singleton
from .storage_guard import load_guarded

STORAGE_KEY = f"{DOMAIN}.plan_rules"
STORAGE_VERSION = 1
DATA_PLAN_RULES = "plan_rules"

KINDS = ("vegetarian", "vegan", "fish", "meat", "quick")
DEFAULT_RULES: dict[str, Any] = {"weekdays": {}, "use_expiring": True, "no_repeat_days": 14, "prefer_seasonal": True, "meal": ""}
MAX_FILL_DAYS = 14
QUICK_MINUTES = 30
ALTERNATIVES = 5

_FISH = (
    "fisch", "lachs", "thunfisch", "forelle", "kabeljau", "seelachs", "hering", "makrele", "zander", "dorsch", "garnele",
    "shrimp", "scampi", "fish", "salmon", "tuna", "trout", "prawn", "haddock", "poisson", "saumon", "thon", "cabillaud",
    "crevette", "truite", "vis", "zalm", "tonijn", "kabeljauw", "garnaal", "garnalen", "forel",
)
_MEAT = (
    "fleisch", "hack", "rind", "schwein", "hähnchen", "hühnchen", "huhn", "pute", "speck", "schinken", "wurst", "salami",
    "lamm", "kalb", "gulasch", "chorizo", "bacon", "beef", "pork", "chicken", "turkey", "ham", "sausage", "lamb", "mince",
    "viande", "boeuf", "bœuf", "porc", "poulet", "jambon", "saucisse", "agneau", "lardons", "vlees", "gehakt", "kip",
    "worst", "spek", "rundvlees", "varkens",
)
# lines that name meat or fish but are not ("Fleischtomaten", vegetarian sausages, a dash of fish sauce)
_NOT_MEAT = (
    "fleischtomate", "veggie", "vegan", "vegetarisch", "vegetarian", "soja", "tofu", "seitan", "hamburgerbrötchen",
    "fischsauce", "fish sauce", "sauce poisson", "vissaus",
)


def _tokens(text: str) -> list[str]:
    return re.sub(r"[^\w]+", " ", (text or "").casefold()).split()


def _names(lines: list[str], words: tuple[str, ...]) -> bool:
    for line in lines:
        low = (line or "").casefold()
        if any(n in low for n in _NOT_MEAT):
            continue
        for token in _tokens(line):
            # long words anywhere in a compound ("Rinderhack", "Räucherlachs"), short ones only at the start
            if any((len(w) >= 5 and w in token) or token.startswith(w) for w in words):
                return True
    return False


def recipe_kinds(recipe: dict[str, Any]) -> set[str]:
    """Diets, fish/meat, quick and the own tags (lower case) of a recipe."""
    from .product_units import ingredient_lines  # noqa: PLC0415

    lines = [recipe.get("title") or "", *ingredient_lines(recipe.get("ingredients"))]
    kinds = set(recipe.get("diets") or [])
    fish, meat = _names(lines, _FISH), _names(lines, _MEAT)
    if "vegan" in kinds or "vegetarian" in kinds:
        fish = meat = False
    if fish:
        kinds.add("fish")
    if meat:
        kinds.add("meat")
    if not fish and not meat:
        kinds.add("vegetarian")
    if "vegan" in kinds:
        kinds.add("vegetarian")
    if recipe.get("minutes") and int(recipe["minutes"]) <= QUICK_MINUTES:
        kinds.add("quick")
    kinds |= {f"#{t.casefold()}" for t in recipe.get("tags") or []}
    return kinds


def fits_rule(recipe: dict[str, Any], rule: str | None) -> bool:
    if not rule:
        return True
    return rule.casefold() in recipe_kinds(recipe)


class PlanRules:
    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.rules: dict[str, Any] = dict(DEFAULT_RULES)

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "plan_rules")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.rules = clean_rules(data)

    async def async_save(self, rules: dict[str, Any]) -> dict[str, Any]:
        self.rules = clean_rules({**self.rules, **rules})
        await self._store.async_save(self.rules)
        return self.rules


def clean_rules(data: dict[str, Any]) -> dict[str, Any]:
    weekdays = {}
    for day, rule in (data.get("weekdays") or {}).items():
        rule = " ".join(str(rule or "").split())[:31]
        if str(day) in {str(d) for d in range(7)} and rule and (rule in KINDS or rule.startswith("#")):
            weekdays[str(day)] = rule.casefold() if rule.startswith("#") else rule
    try:
        repeat = max(0, min(60, int(data.get("no_repeat_days", DEFAULT_RULES["no_repeat_days"]))))
    except (TypeError, ValueError):
        repeat = DEFAULT_RULES["no_repeat_days"]
    return {
        "weekdays": weekdays,
        "use_expiring": bool(data.get("use_expiring", True)),
        "no_repeat_days": repeat,
        "prefer_seasonal": bool(data.get("prefer_seasonal", True)),
        "meal": " ".join(str(data.get("meal") or "").split())[:40],
    }


async def async_get_plan_rules(hass: HomeAssistant) -> PlanRules:
    async def create() -> PlanRules:
        rules = PlanRules(hass)
        await rules.async_load()
        return rules

    return await async_singleton(hass, DATA_PLAN_RULES, create)


async def async_fill_week(hass: HomeAssistant, days: int = 7, start: date | None = None) -> dict[str, Any]:
    """The preview: per free day the best recipe for its rule, with alternatives; days without a fitting recipe."""
    from .devices import device_of  # noqa: PLC0415
    from .estimate import async_get_estimator  # noqa: PLC0415
    from .expiry import collect_expiring  # noqa: PLC0415
    from .plan import async_get_plan, meals_of  # noqa: PLC0415
    from .product_units import ingredient_lines  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book, fits_diets  # noqa: PLC0415
    from .recipes import _allergen_warning  # noqa: PLC0415
    from .season import async_get_season  # noqa: PLC0415
    from .week_plan import _weight, uses_content  # noqa: PLC0415

    rules = (await async_get_plan_rules(hass)).rules
    estimator = await async_get_estimator(hass)
    diets = list(getattr(estimator, "diets", []) or [])
    book = [r for r in (await async_get_recipe_book(hass)).as_list() if fits_diets(r.get("diets"), diets)]
    plan = await async_get_plan(hass)
    meals = meals_of(hass)
    meal = rules["meal"] if rules["meal"] and rules["meal"].casefold() in {m.casefold() for m in meals} else meals[-1]
    start = start or dt_util.now().date()
    days = max(1, min(MAX_FILL_DAYS, int(days)))
    taken = {p["date"] for p in plan.plans if str(p.get("meal") or meals[-1]).casefold() == meal.casefold()}
    # when each recipe was (or will be) planned – for "no repeat"
    last_used: dict[str, list[date]] = {}
    for p in plan.plans:
        key = p.get("recipe_id") or f"title:{str(p.get('title') or '').casefold()}"
        try:
            last_used.setdefault(key, []).append(date.fromisoformat(p["date"]))
        except (KeyError, ValueError):
            continue
    items: list[dict[str, Any]] = []
    if rules["use_expiring"]:
        planned = {cc for p in plan.list() for cc in p.get("ccs") or []}
        items = [
            i for i in collect_expiring(hass, days=None, include_expired=False)
            if (i.get("content") or "").strip() and i["cc"] not in planned and not _allergen_warning(hass, i["cc"])
            and not i.get("frozen")
        ][:30]
    free = {i["cc"] for i in items}
    season = await async_get_season(hass) if rules["prefer_seasonal"] else None
    out_days: list[dict[str, Any]] = []
    empty: list[dict[str, Any]] = []

    def blocked(recipe: dict[str, Any], day: date) -> bool:
        window = rules["no_repeat_days"]
        if not window:
            return False
        uses = last_used.get(recipe["id"], []) + last_used.get(f"title:{recipe['title'].casefold()}", [])
        return any(abs((day - used).days) < window for used in uses)

    # days with a rule first ("Friday fish" gets the fish recipe), then the free ones
    order = sorted(range(days), key=lambda o: (str((start + timedelta(days=o)).weekday()) not in rules["weekdays"], o))
    for offset in order:
        day = start + timedelta(days=offset)
        if day.isoformat() in taken:
            continue
        rule = rules["weekdays"].get(str(day.weekday()))
        fitting = [r for r in book if fits_rule(r, rule)]
        candidates = [r for r in fitting if not blocked(r, day)]
        if not candidates:
            empty.append({"date": day.isoformat(), "rule": rule, "reason": "repeat" if fitting else "no_recipe"})
            continue
        scored = []
        for recipe in candidates:
            lines = ingredient_lines(recipe.get("ingredients"))
            # only what is still good on that day
            uses = [
                i for i in items
                if i["cc"] in free and (i.get("days_left") is None or i["days_left"] >= offset)
                and any(uses_content(line, i["content"]) for line in lines)
            ]
            seasonal = []
            if season is not None:
                seasonal = list(dict.fromkeys(e["name"] for line in lines if (e := season.match(line, day.month))))
            used_days = last_used.get(recipe["id"], [])
            since = min((abs((day - u).days) for u in used_days), default=999)
            score = 10 * sum(_weight(i) for i in uses) + 0.5 * len(seasonal) + min(since, 365) / 1000
            scored.append((score, recipe, uses, seasonal))
        scored.sort(key=lambda s: (-s[0], s[1]["title"].casefold()))
        _score, best, uses, seasonal = scored[0]
        for i in uses:
            free.discard(i["cc"])
        last_used.setdefault(best["id"], []).append(day)
        devices = []
        for i in uses:
            device = device_of(hass, i["cc"])
            devices.append({"device_id": device.id if device else None, "content": i["content"]})
        out_days.append({
            "date": day.isoformat(),
            "meal": meal,
            "rule": rule,
            "recipe_id": best["id"],
            "title": best["title"],
            "ingredients": list(best.get("ingredients") or []),
            **({"servings": best["servings"]} if best.get("servings") else {}),
            "uses": devices,
            "seasonal": seasonal,
            "alternatives": [{"recipe_id": r["id"], "title": r["title"], "ingredients": list(r.get("ingredients") or [])} for _s, r, _u, _se in scored[1 : 1 + ALTERNATIVES]],
        })
    out_days.sort(key=lambda d: d["date"])
    empty.sort(key=lambda d: d["date"])
    return {"days": out_days, "empty": empty, "meal": meal, "rules": rules, "recipes": len(book)}


_RULE = vol.All(str, vol.Length(max=31))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/plan_rules"})
@websocket_api.async_response
@journal_user
async def ws_plan_rules(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .plan import meals_of  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    tags = sorted({t for r in (await async_get_recipe_book(hass)).as_list() for t in r.get("tags") or []}, key=str.casefold)
    connection.send_result(msg["id"], {"rules": (await async_get_plan_rules(hass)).rules, "kinds": list(KINDS), "tags": tags, "meals": meals_of(hass)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/plan_rules_save",
        vol.Optional("weekdays"): {vol.In([str(d) for d in range(7)]): vol.Any(None, _RULE)},
        vol.Optional("use_expiring"): bool,
        vol.Optional("no_repeat_days"): vol.All(vol.Coerce(int), vol.Range(min=0, max=60)),
        vol.Optional("prefer_seasonal"): bool,
        vol.Optional("meal"): vol.Any(None, vol.All(str, vol.Length(max=40))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_plan_rules_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    changes = {k: v for k, v in msg.items() if k not in ("id", "type")}
    if "weekdays" in changes:
        changes["weekdays"] = {k: v for k, v in changes["weekdays"].items() if v}
    rules = await (await async_get_plan_rules(hass)).async_save(changes)
    connection.send_result(msg["id"], {"rules": rules})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/plan_fill", vol.Optional("days", default=7): vol.All(vol.Coerce(int), vol.Range(min=1, max=MAX_FILL_DAYS))}
)
@websocket_api.async_response
@journal_user
async def ws_plan_fill(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_fill_week(hass, msg["days"]))


def async_setup_plan_rules_websocket(hass: HomeAssistant) -> None:
    for command in (ws_plan_rules, ws_plan_rules_save, ws_plan_fill):
        websocket_api.async_register_command(hass, command)
