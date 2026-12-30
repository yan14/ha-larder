"""Recipe photos (7.7, #388) and photos of the plate (7.8, #394).

A photo per recipe: an own photo (made small in the browser, about 640 px, kept in
`<config>/larder_recipe_photos/<recipe id>.jpg` and served by `/api/larder/recipe_picture/…` through a signed
address – nothing goes online) or the picture of the recipe page a link import found (only its address is kept,
see recipe_book `image_url`). Not tied to the *Product pictures* switch: switching that off clears product photos only.
"""

from __future__ import annotations

import base64
import binascii
from datetime import timedelta
from http import HTTPStatus
from pathlib import Path
import re
from typing import Any

from aiohttp import web
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.components.http.auth import async_sign_path
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .journal import journal_user

URL = f"/api/{DOMAIN}/recipe_picture"
FOLDER = "larder_recipe_photos"
DATA_RECIPE_PICTURES = "recipe_pictures"
MAX_BYTES = 600_000  # a 640 px JPEG is well below; this only stops mistakes
SIGNED_FOR = timedelta(days=7)
_SAFE = re.compile(r"[^a-z0-9_-]+")


def _file_name(recipe_id: str) -> str:
    name = _SAFE.sub("_", str(recipe_id).casefold()).strip("_")[:60]
    return f"{name or 'recipe'}.jpg"


class PictureFolder:
    """Small JPEGs on disk by key (a recipe, a plate, a compartment); which keys have one is kept in memory."""

    def __init__(self, hass: HomeAssistant, folder: str = FOLDER, url: str = URL) -> None:
        self.hass = hass
        self.folder = Path(hass.config.path(folder))
        self.base_url = url
        self.keys: dict[str, int] = {}

    async def async_load(self) -> None:
        def scan() -> dict[str, int]:
            if not self.folder.is_dir():
                return {}
            return {p.name: int(p.stat().st_mtime) for p in self.folder.glob("*.jpg")}

        self.keys = await self.hass.async_add_executor_job(scan)

    def url(self, recipe_id: str) -> str | None:
        name = _file_name(recipe_id)
        version = self.keys.get(name)
        if version is None:
            return None
        # 7.34: the version belongs into the signed address – added afterwards, Home Assistant refuses it (401)
        return async_sign_path(self.hass, f"{self.base_url}/{name}?v={version}", SIGNED_FOR)

    async def async_save(self, recipe_id: str, data: bytes | None) -> str | None:
        name = _file_name(recipe_id)
        path = self.folder / name
        if data is None and name not in self.keys:
            return None

        def write() -> int | None:
            if data is None:
                path.unlink(missing_ok=True)
                return None
            self.folder.mkdir(exist_ok=True)
            path.write_bytes(data)
            return int(path.stat().st_mtime)

        version = await self.hass.async_add_executor_job(write)
        if version is None:
            self.keys.pop(name, None)
            return None
        self.keys[name] = version
        return self.url(recipe_id)

    async def async_copy(self, source: str, target: str) -> None:
        """7.51 (#505): the photo of a copied recipe."""
        name = _file_name(source)
        if name in self.keys and (data := await self.hass.async_add_executor_job(self._read, name)):
            await self.async_save(target, data)

    def read(self, key: str) -> bytes | None:
        """7.52 (#506): the photo of a key, for the export (runs in the executor)."""
        name = _file_name(key)
        return self._read(name) if name in self.keys else None

    def _read(self, name: str) -> bytes | None:
        try:
            return (self.folder / name).read_bytes()
        except OSError:
            return None


async def async_get_recipe_pictures(hass: HomeAssistant) -> PictureFolder:
    domain_data = hass.data.setdefault(DOMAIN, {})
    pictures = domain_data.get(DATA_RECIPE_PICTURES)
    if pictures is None:
        pictures = PictureFolder(hass)
        await pictures.async_load()
        domain_data[DATA_RECIPE_PICTURES] = pictures
    return pictures


def decode_jpeg(data: str, limit: int = MAX_BYTES) -> bytes | None:
    """A small JPEG from a data URL / base64 – None when it is none."""
    try:
        raw = base64.b64decode(data.split(",", 1)[-1], validate=False)
    except (binascii.Error, ValueError):
        return None
    return raw if raw.startswith(b"\xff\xd8") and len(raw) <= limit else None


class RecipePictureView(HomeAssistantView):
    """The own photo of a recipe (signed address, so an <img> can load it)."""

    url = URL + "/{name}"
    name = f"api:{DOMAIN}:recipe_picture"

    async def get(self, request: web.Request, name: str) -> web.StreamResponse:
        hass = request.app[KEY_HASS]
        pictures = await async_get_recipe_pictures(hass)
        if name not in pictures.keys or not re.fullmatch(r"[a-z0-9_-]+\.jpg", name):
            return web.Response(status=HTTPStatus.NOT_FOUND)
        return web.FileResponse(pictures.folder / name, headers={"Cache-Control": "private, max-age=604800"})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_picture",
        vol.Required("recipe_id"): vol.All(str, vol.Length(min=1, max=40)),
        vol.Required("data"): vol.Any(None, vol.All(str, vol.Length(max=MAX_BYTES * 2))),
        # the picture of the recipe page (link import) – keep or drop it
        vol.Optional("drop_link_image"): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_recipe_picture(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#388: an own photo of a recipe (JPEG as base64, already small) – or None to remove it."""
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    book = await async_get_recipe_book(hass)
    if book.get(msg["recipe_id"]) is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    data = None
    if msg["data"]:
        data = decode_jpeg(msg["data"])
        if data is None:
            connection.send_error(msg["id"], "invalid", "not a small JPEG")
            return
    pictures = await async_get_recipe_pictures(hass)
    url = await pictures.async_save(msg["recipe_id"], data)
    if msg.get("drop_link_image"):
        await book.async_set_image_url(msg["recipe_id"], None)
    recipe = book.get(msg["recipe_id"]) or {}
    connection.send_result(msg["id"], {"image": url or recipe.get("image_url"), "own_image": bool(url)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_plate",
        vol.Required("recipe_id"): vol.All(str, vol.Length(min=1, max=40)),
        vol.Optional("at"): vol.All(str, vol.Length(max=40)),
        vol.Required("data"): vol.Any(None, vol.All(str, vol.Length(max=MAX_BYTES * 2))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_recipe_plate(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.8 (#394): a photo of the plate to a "cooked" of the history (the newest without `at`) – the whole household."""
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    book = await async_get_recipe_book(hass)
    recipe = book.get(msg["recipe_id"])
    history = (recipe or {}).get("cooked") or []
    entry = next((e for e in history if e["at"] == msg["at"]), None) if msg.get("at") else (history[0] if history else None)
    if entry is None:
        connection.send_error(msg["id"], "not_found", "nothing cooked")
        return
    data = None
    if msg["data"]:
        data = decode_jpeg(msg["data"])
        if data is None:
            connection.send_error(msg["id"], "invalid", "not a small JPEG")
            return
    pictures = await async_get_recipe_pictures(hass)
    key = entry.get("plate") or f"{msg['recipe_id']}-plate-{int(dt_util.utcnow().timestamp())}"
    url = await pictures.async_save(key, data)
    await book.async_set_plate(msg["recipe_id"], entry["at"], key if data else None)
    connection.send_result(msg["id"], {"at": entry["at"], "plate_url": url})


@callback
def async_setup_recipe_pictures(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, ws_recipe_picture)
    websocket_api.async_register_command(hass, ws_recipe_plate)
    if getattr(hass, "http", None) is not None:
        hass.http.register_view(RecipePictureView())
