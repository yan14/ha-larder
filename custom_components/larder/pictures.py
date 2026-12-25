"""Product pictures (6.24, #309).

A picture per product: the small front picture from Open Food Facts (only its address is stored, the browser loads
it from there) or an own photo. The dashboard makes the own photo small before uploading it (a thumbnail of about
320 px, a few KB) – it is kept in `<config>/larder_pictures/<product>.jpg` and served by `/api/larder/picture/…`
through a signed address. The feature switch *Product pictures* turns everything off: no addresses from Open Food
Facts, no uploads, no pictures in the dashboard; switching it off also deletes the own photos to free the space.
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
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .const import DOMAIN, SIGNAL_SETTINGS_CHANGED
from .journal import journal_user
from .keys import product_key

URL = f"/api/{DOMAIN}/picture"
FOLDER = "larder_pictures"
DATA_PICTURES = "pictures"
MAX_BYTES = 300_000  # a thumbnail is a few KB; this only stops mistakes
SIGNED_FOR = timedelta(days=7)
_SAFE = re.compile(r"[^a-z0-9_-]+")


def _file_name(key: str) -> str:
    name = _SAFE.sub("_", key.casefold()).strip("_")[:80]
    return f"{name or 'product'}.jpg"


class Pictures:
    """The own photos on disk; which products have one is kept in memory (read once at the start)."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.folder = Path(hass.config.path(FOLDER))
        self.keys: dict[str, int] = {}  # file name → version (for the address, so a new photo is loaded again)

    async def async_load(self) -> None:
        def scan() -> dict[str, int]:
            if not self.folder.is_dir():
                return {}
            return {p.name: int(p.stat().st_mtime) for p in self.folder.glob("*.jpg")}

        self.keys = await self.hass.async_add_executor_job(scan)

    def url(self, key: str) -> str | None:
        name = _file_name(key)
        version = self.keys.get(name)
        if version is None:
            return None
        # 7.34: the version belongs into the signed address – added afterwards, Home Assistant refuses it (401)
        return async_sign_path(self.hass, f"{URL}/{name}?v={version}", SIGNED_FOR)

    async def async_save(self, key: str, data: bytes | None) -> str | None:
        name = _file_name(key)
        path = self.folder / name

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
        return self.url(key)

    async def async_clear(self) -> None:
        def remove() -> None:
            if self.folder.is_dir():
                for path in self.folder.glob("*.jpg"):
                    path.unlink(missing_ok=True)

        await self.hass.async_add_executor_job(remove)
        self.keys = {}


async def async_get_pictures(hass: HomeAssistant) -> Pictures:
    domain_data = hass.data.setdefault(DOMAIN, {})
    pictures = domain_data.get(DATA_PICTURES)
    if pictures is None:
        pictures = Pictures(hass)
        await pictures.async_load()
        domain_data[DATA_PICTURES] = pictures
    return pictures


def pictures_on(hass: HomeAssistant) -> bool:
    from .estimate import feature_on  # noqa: PLC0415 - avoids an import cycle

    return feature_on(hass, "pictures")


@callback
def apply_pictures(hass: HomeAssistant, products: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Own photo before the one from Open Food Facts; nothing at all while the feature is off."""
    pictures: Pictures | None = hass.data.get(DOMAIN, {}).get(DATA_PICTURES)
    on = pictures_on(hass)
    for product in products:
        own = pictures.url(product["key"]) if (on and pictures is not None) else None
        product["image"] = own or (product.get("image") if on else None)
        product["own_image"] = bool(own)
    return products


class PictureView(HomeAssistantView):
    """The own photo of a product (signed address, so an <img> can load it)."""

    url = URL + "/{name}"
    name = f"api:{DOMAIN}:picture"

    async def get(self, request: web.Request, name: str) -> web.StreamResponse:
        hass = request.app[KEY_HASS]
        pictures = await async_get_pictures(hass)
        if name not in pictures.keys or not re.fullmatch(r"[a-z0-9_-]+\.jpg", name):
            return web.Response(status=HTTPStatus.NOT_FOUND)
        return web.FileResponse(pictures.folder / name, headers={"Cache-Control": "private, max-age=604800"})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/product_picture",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("data"): vol.Any(None, vol.All(str, vol.Length(max=MAX_BYTES * 2))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_product_picture(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#309: an own photo of a product (JPEG as base64, already small) – or None to remove it."""
    if not pictures_on(hass):
        connection.send_error(msg["id"], "off", "product pictures are switched off")
        return
    data = None
    if msg["data"]:
        try:
            data = base64.b64decode(msg["data"].split(",", 1)[-1], validate=False)
        except (binascii.Error, ValueError):
            connection.send_error(msg["id"], "invalid", "not a picture")
            return
        if len(data) > MAX_BYTES or not data.startswith(b"\xff\xd8"):
            connection.send_error(msg["id"], "invalid", "not a small JPEG")
            return
    pictures = await async_get_pictures(hass)
    url = await pictures.async_save(product_key(msg["content"]), data)
    connection.send_result(msg["id"], {"image": url})


async def async_setup_pictures(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("pictures_setup"):
        return
    domain_data["pictures_setup"] = True
    pictures = await async_get_pictures(hass)
    hass.http.register_view(PictureView())
    websocket_api.async_register_command(hass, ws_product_picture)

    @callback
    def settings_changed() -> None:
        # switched off: the own photos go (the reason to switch it off is the space)
        if not pictures_on(hass) and pictures.keys:
            hass.async_create_task(pictures.async_clear())

    async_dispatcher_connect(hass, SIGNAL_SETTINGS_CHANGED, settings_changed)
