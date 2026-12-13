"""Recipe book: saved recipes (entered by hand or taken from the AI suggestions).

The recipes are kept in Home Assistant's `.storage/larder.recipes`. All users may read, only
administrators may change (WebSocket commands `larder/recipes`, `larder/recipe_save`, `larder/recipe_delete`).
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any
import uuid

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import DIETS, DOMAIN
from .journal import journal_user
from .singleton import async_singleton
from .storage_guard import load_guarded

STORAGE_VERSION = 1
STORAGE_KEY = f"{DOMAIN}.recipes"
DATA_RECIPE_BOOK = "recipe_book"
DATA_RECIPE_WS = "recipe_ws_registered"
MAX_RECIPES = 500

_LINES = vol.All([vol.All(str, vol.Length(max=300))], vol.Length(max=100))


def fits_diets(tags: list[str] | None, required: list[str] | None) -> bool:
    """6.15.1 (#291): a recipe fits the household's diets (vegan also counts as vegetarian and lactose-free)."""
    have = set(tags or [])
    if "vegan" in have:
        have |= {"vegetarian", "lactose_free"}
    return all(diet in have for diet in required or [])


def servings_of(recipe: dict[str, Any]) -> int | None:
    """6.14 (#186): the servings of a recipe – its own field, else a line like "Portionen: 4" (recipe photos)."""
    from .product_units import servings_line  # noqa: PLC0415

    if recipe.get("servings"):
        return int(recipe["servings"])
    return next((n for line in recipe.get("ingredients") or [] if (n := servings_line(line))), None)


MAX_TAGS = 10


def clean_tags(tags: list[str] | None) -> list[str]:
    """7.4 (#353): tags of a recipe, each once (case ignored), short."""
    out: dict[str, str] = {}
    for tag in tags or []:
        text = " ".join(str(tag).split())[:30]
        if text and text.casefold() not in out:
            out[text.casefold()] = text
    return list(out.values())[:MAX_TAGS]


def _clean(lines: list[str]) -> list[str]:
    return [line.strip() for line in lines if line.strip()]


class RecipeBook:
    """List of the saved recipes."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self._recipes: dict[str, dict[str, Any]] = {}

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "recipes")  # 6.34 (#334)

    def _load_data(self, data: dict[str, Any]) -> None:
        """Read the stored data (also old or broken data, see storage_guard)."""
        self._recipes = {r["id"]: r for r in data.get("recipes", []) if isinstance(r, dict) and r.get("id")}

    def as_list(self) -> list[dict[str, Any]]:
        return sorted(self._recipes.values(), key=lambda r: r.get("created", ""), reverse=True)

    async def async_save(
        self,
        *,
        title: str,
        ingredients: list[str],
        steps: list[str],
        minutes: int | None = None,
        source: str = "manual",
        recipe_id: str | None = None,
        url: str | None = None,
        servings: int | None = None,
        diets: list[str] | None = None,
        tags: list[str] | None = None,
    ) -> dict[str, Any]:
        """Create a recipe or (with `recipe_id`) replace it."""
        existing = self._recipes.get(recipe_id) if recipe_id else None
        if recipe_id and existing is None:
            raise KeyError(recipe_id)
        if existing is None and len(self._recipes) >= MAX_RECIPES:
            raise OverflowError
        recipe = {
            "id": recipe_id or uuid.uuid4().hex[:12],
            "title": title.strip(),
            "ingredients": _clean(ingredients),
            "steps": _clean(steps),
            "minutes": minutes,
            **({"servings": int(servings)} if servings else {}),  # 6.14 (#186): for scaling portions
            **({"diets": [d for d in DIETS if d in diets]} if diets else {}),  # 6.15.1 (#291)
            # 7.4 (#353): own tags for the plan rules ("Fisch", "schnell", "Pasta"); without tags the old ones stay
            **({"tags": clean_tags(tags)} if tags else ({"tags": existing["tags"]} if tags is None and existing and existing.get("tags") else {})),
            "source": existing["source"] if existing else source,
            **({"url": url or existing.get("url")} if (url or (existing and existing.get("url"))) else {}),
            "created": existing["created"] if existing else datetime.now(UTC).isoformat(),
            **({"check_only": existing["check_only"]} if existing and existing.get("check_only") else {}),  # 6.15 (#258)
        }
        self._recipes[recipe["id"]] = recipe
        await self._store.async_save({"recipes": list(self._recipes.values())})
        return recipe

    async def async_delete(self, recipe_id: str) -> bool:
        if self._recipes.pop(recipe_id, None) is None:
            return False
        await self._store.async_save({"recipes": list(self._recipes.values())})
        return True


async def async_get_recipe_book(hass: HomeAssistant) -> RecipeBook:
    async def create() -> RecipeBook:
        book = RecipeBook(hass)
        await book.async_load()
        return book

    return await async_singleton(hass, DATA_RECIPE_BOOK, create)


@callback
def async_setup_recipe_book_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_RECIPE_WS):
        return
    websocket_api.async_register_command(hass, ws_recipes)
    websocket_api.async_register_command(hass, ws_recipe_save)
    websocket_api.async_register_command(hass, ws_recipe_delete)
    websocket_api.async_register_command(hass, ws_recipe_check_only)
    domain_data[DATA_RECIPE_WS] = True


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/recipes"})
@websocket_api.async_response
@journal_user
async def ws_recipes(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from homeassistant.util import dt as dt_util  # noqa: PLC0415

    from .season import async_get_season  # noqa: PLC0415

    # 7.4 (#354): which ingredients are in season now
    season = await async_get_season(hass)
    month = dt_util.now().month
    recipes = []
    for recipe in (await async_get_recipe_book(hass)).as_list():
        names = list(dict.fromkeys(e["name"] for line in recipe.get("ingredients") or [] if (e := season.match(line, month))))
        recipes.append({**recipe, "seasonal": names} if names else recipe)
    connection.send_result(msg["id"], {"recipes": recipes})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_save",
        vol.Optional("recipe_id"): str,
        vol.Required("title"): vol.All(str, vol.Length(min=1, max=120)),
        vol.Optional("ingredients", default=list): _LINES,
        vol.Optional("steps", default=list): _LINES,
        vol.Optional("minutes"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=1440))),
        vol.Optional("servings"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=100))),
        vol.Optional("diets"): [vol.In(DIETS)],
        vol.Optional("tags"): vol.All([vol.All(str, vol.Length(max=30))], vol.Length(max=20)),
        vol.Optional("source", default="manual"): vol.In(["manual", "ai", "photo", "link"]),
        vol.Optional("url"): vol.Any(None, vol.All(str, vol.Length(max=500), vol.Match(r"^https?://"))),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not msg["title"].strip():
        connection.send_error(msg["id"], "invalid_format", "title is empty")
        return
    book = await async_get_recipe_book(hass)
    try:
        recipe = await book.async_save(
            title=msg["title"],
            ingredients=msg["ingredients"],
            steps=msg["steps"],
            minutes=msg.get("minutes"),
            source=msg["source"],
            recipe_id=msg.get("recipe_id"),
            url=msg.get("url"),
            servings=msg.get("servings"),
            diets=msg.get("diets"),
            tags=msg.get("tags"),
        )
    except KeyError:
        connection.send_error(msg["id"], "not_found", "recipe not found")
    except OverflowError:
        connection.send_error(msg["id"], "too_many", "too many recipes")
    else:
        connection.send_result(msg["id"], {"recipe": recipe})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_check_only",
        vol.Required("recipe_id"): str,
        vol.Required("line"): vol.All(str, vol.Length(min=1, max=200)),
        vol.Required("check_only"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_check_only(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.15 (#258): an ingredient only to check (salt, oil, spices): counts for the stock check, Cooked takes nothing."""
    from .cooking import line_key  # noqa: PLC0415 - avoids an import cycle

    book = await async_get_recipe_book(hass)
    recipe = book._recipes.get(msg["recipe_id"])  # noqa: SLF001
    if recipe is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    key = line_key(msg["line"])
    checks = [k for k in recipe.get("check_only") or [] if k != key]
    if msg["check_only"] and key:
        checks.append(key)
    if checks:
        recipe["check_only"] = checks
    else:
        recipe.pop("check_only", None)
    await book._store.async_save({"recipes": list(book._recipes.values())})  # noqa: SLF001
    connection.send_result(msg["id"], {"check_only": checks})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/recipe_delete", vol.Required("recipe_id"): str})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if await (await async_get_recipe_book(hass)).async_delete(msg["recipe_id"]):
        connection.send_result(msg["id"], {"deleted": True})
    else:
        connection.send_error(msg["id"], "not_found", "recipe not found")
