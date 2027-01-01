"""7.51 (Block 136, #505): copy a recipe, go back to an earlier version, own substitutes.

The last versions of a recipe live in a file of their own (`.storage/larder.recipe_versions`), so that neither the list
of recipes nor an export grows with them. A version is kept whenever the content changes: saved in the editor,
translated, the original restored, or an earlier version taken back. Stars, history, notes and photos are no part of it.
"""

from __future__ import annotations

from copy import deepcopy
from typing import TYPE_CHECKING, Any
import uuid

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .journal import journal_user, scope_user_id
from .singleton import async_singleton
from .storage_guard import load_guarded

if TYPE_CHECKING:
    from .recipe_book import RecipeBook

STORAGE_KEY = f"{DOMAIN}.recipe_versions"
DATA_VERSIONS = "recipe_versions"
MAX_VERSIONS = 5
CONTENT = ("title", "ingredients", "steps", "minutes", "work_minutes", "servings", "diets", "tags", "equipment", "cookware")
MAX_SUBSTITUTES = 100


def content_of(recipe: dict[str, Any]) -> dict[str, Any]:
    return {k: deepcopy(recipe[k]) for k in CONTENT if recipe.get(k) not in (None, "")}


class RecipeVersions:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.versions: dict[str, list[dict[str, Any]]] = {}

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "recipe_versions")

    def _load_data(self, data: dict[str, Any]) -> None:
        for recipe_id, versions in (data.get("versions") or {}).items():
            good = [v for v in versions if isinstance(v, dict) and v.get("id") and v.get("title")] if isinstance(versions, list) else []
            if good:
                self.versions[str(recipe_id)] = good[:MAX_VERSIONS]

    async def _write(self) -> None:
        await self._store.async_save({"versions": self.versions})

    async def async_keep(self, before: dict[str, Any], after: dict[str, Any]) -> bool:
        """The content before a change (`before`: from content_of), unless nothing changed. Newest first."""
        if before == content_of(after):
            return False
        user_id = scope_user_id()
        user = await self.hass.auth.async_get_user(user_id) if user_id else None
        entry = {"id": uuid.uuid4().hex[:8], "until": dt_util.now().isoformat(timespec="seconds"), **({"by": user.name} if user and user.name else {}), **before}
        self.versions[after["id"]] = [entry, *self.versions.get(after["id"], [])][:MAX_VERSIONS]
        await self._write()
        return True

    async def async_forget(self, recipe_id: str) -> None:
        if self.versions.pop(recipe_id, None):
            await self._write()


async def async_get_versions(hass: HomeAssistant) -> RecipeVersions:
    async def create() -> RecipeVersions:
        versions = RecipeVersions(hass)
        await versions.async_load()
        return versions

    return await async_singleton(hass, DATA_VERSIONS, create)


# ----- own substitutes -----


def clean_substitutes(values: Any) -> list[dict[str, Any]]:
    """[{"id", "for", "use": [...], "note"?, "recipe_id"?}] – own ones of the household or of one recipe."""
    out: list[dict[str, Any]] = []
    for value in values if isinstance(values, list) else []:
        if not isinstance(value, dict):
            continue
        name = " ".join(str(value.get("for") or "").split())[:60]
        use = list(dict.fromkeys(u for raw in value.get("use") or [] if (u := " ".join(str(raw).split())[:60]) and u.casefold() != name.casefold()))[:5]
        if not name or not use:
            continue
        note = " ".join(str(value.get("note") or "").split())[:120]
        out.append(
            {
                "id": str(value.get("id") or uuid.uuid4().hex[:8]), "for": name, "use": use,
                **({"note": note} if note else {}), **({"recipe_id": str(value["recipe_id"])} if value.get("recipe_id") else {}),
            }
        )
    return out[:MAX_SUBSTITUTES]


def rules_for(name: str, rules: list[dict[str, Any]] | None, recipe_id: str | None) -> list[dict[str, Any]]:
    """The own substitutes for an ingredient – those of this recipe before the general ones."""
    from .kitchen import _contains  # noqa: PLC0415

    text = (name or "").casefold()
    found = [r for r in rules or [] if r.get("recipe_id") in (None, recipe_id) and _contains(text, r["for"].casefold())]
    return sorted(found, key=lambda r: (r.get("recipe_id") is None, -len(r["for"])))


async def async_copy(hass: HomeAssistant, book: RecipeBook, recipe_id: str, title: str) -> dict[str, Any]:
    """A copy to change: the content, the source link, the note and the photo – no stars, no history."""
    from .recipe_pictures import async_get_recipe_pictures  # noqa: PLC0415

    old = book.get(recipe_id)
    if old is None:
        raise KeyError(recipe_id)
    new = await book.async_save(
        title=title, ingredients=list(old.get("ingredients") or []), steps=list(old.get("steps") or []), minutes=old.get("minutes"),
        source="manual", url=old.get("url"), servings=old.get("servings"), diets=old.get("diets"), tags=old.get("tags"),
        image_url=old.get("image_url"), equipment=old.get("equipment"), cookware=old.get("cookware"),
        work_minutes=old.get("work_minutes"), note=old.get("note"),
    )
    if old.get("check_only"):
        new["check_only"] = list(old["check_only"])
    for rule in [r for r in book.substitutes if r.get("recipe_id") == recipe_id]:
        book.substitutes = clean_substitutes([*book.substitutes, {**rule, "id": None, "recipe_id": new["id"]}])
    await book.async_write()
    await (await async_get_recipe_pictures(hass)).async_copy(recipe_id, new["id"])
    return new


# ----- WebSocket -----


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/recipe_copy", vol.Required("recipe_id"): str, vol.Required("title"): vol.All(str, vol.Length(min=1, max=120))}
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_copy(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    if not msg["title"].strip():
        connection.send_error(msg["id"], "invalid_format", "title is empty")
        return
    try:
        recipe = await async_copy(hass, await async_get_recipe_book(hass), msg["recipe_id"], msg["title"])
    except KeyError:
        connection.send_error(msg["id"], "not_found", "recipe not found")
    except OverflowError:
        connection.send_error(msg["id"], "too_many", "too many recipes")
    else:
        connection.send_result(msg["id"], {"recipe": recipe})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/recipe_versions", vol.Required("recipe_id"): str})
@websocket_api.async_response
@journal_user
async def ws_recipe_versions(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"versions": (await async_get_versions(hass)).versions.get(msg["recipe_id"], [])})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/recipe_restore", vol.Required("recipe_id"): str, vol.Required("version"): vol.All(str, vol.Length(max=40))}
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_restore(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """An earlier version comes back; what it replaces is kept as a version itself."""
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    book, versions = await async_get_recipe_book(hass), await async_get_versions(hass)
    recipe = book.get(msg["recipe_id"])
    wanted = next((v for v in versions.versions.get(msg["recipe_id"], []) if v["id"] == msg["version"]), None)
    if recipe is None or wanted is None:
        connection.send_error(msg["id"], "not_found", "recipe or version not found")
        return
    before = content_of(recipe)
    for key in CONTENT:
        recipe.pop(key, None)
    recipe.update({"minutes": None, "ingredients": [], "steps": [], **content_of(wanted)})
    original = recipe.get("original")
    if original and all(original.get(k) == recipe.get(k) for k in ("title", "ingredients", "steps")):
        recipe.pop("original")  # it is the original again
    await book.async_write()
    await versions.async_keep(before, recipe)
    connection.send_result(msg["id"], {"recipe": recipe})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/substitute_save",
        vol.Optional("substitute_id"): vol.All(str, vol.Length(max=20)),
        vol.Required("for"): vol.All(str, vol.Length(max=60)),
        vol.Required("use"): vol.All([vol.All(str, vol.Length(max=60))], vol.Length(max=5)),  # empty = delete
        vol.Optional("note", default=""): vol.All(str, vol.Length(max=120)),
        vol.Optional("recipe_id"): vol.Any(None, str),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_substitute_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    book = await async_get_recipe_book(hass)
    if msg.get("recipe_id") and book.get(msg["recipe_id"]) is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    rest = [r for r in book.substitutes if r["id"] != msg.get("substitute_id")]
    new = clean_substitutes([{"id": msg.get("substitute_id"), "for": msg["for"], "use": msg["use"], "note": msg["note"], "recipe_id": msg.get("recipe_id")}])
    if not new and not msg.get("substitute_id"):
        connection.send_error(msg["id"], "invalid_format", "what stands in for what?")
        return
    if len(rest) + len(new) > MAX_SUBSTITUTES:
        connection.send_error(msg["id"], "too_many", f"at most {MAX_SUBSTITUTES} substitutes")
        return
    book.substitutes = [*rest, *new]
    await book.async_write()
    connection.send_result(msg["id"], {"substitutes": book.substitutes})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/substitute_ideas", vol.Required("name"): vol.All(str, vol.Length(max=60))})
@websocket_api.async_response
@journal_user
async def ws_substitute_ideas(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.62 (#516): what the table suggests for an ingredient."""
    from .kitchen import substitute_ideas  # noqa: PLC0415
    from .product_units import base_name  # noqa: PLC0415

    connection.send_result(msg["id"], {"ideas": substitute_ideas(base_name(msg["name"]), (hass.config.language or "en")[:2])})


COMMANDS = (ws_recipe_copy, ws_recipe_versions, ws_recipe_restore, ws_substitute_save, ws_substitute_ideas)
