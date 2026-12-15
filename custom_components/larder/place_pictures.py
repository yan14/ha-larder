"""Pictures of compartments (7.8, #403) – e.g. each freezer drawer.

Areas have their picture in Home Assistant (Settings → Areas); the dashboard shows that one. Compartments exist only
in Larder, so they get an own photo: shrunk in the browser, kept in `<config>/larder_place_photos` and served through a
signed address (nothing goes online). Which compartment has which photo is kept in `.storage/larder.place_photos`.
"""

from __future__ import annotations

from http import HTTPStatus
import re
from typing import Any

from aiohttp import web
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

from .const import DOMAIN
from .journal import journal_user
from .recipe_pictures import MAX_BYTES, PictureFolder, _file_name, decode_jpeg
from .singleton import async_singleton
from .storage_guard import load_guarded

URL = f"/api/{DOMAIN}/place_picture"
FOLDER = "larder_place_photos"
STORAGE_KEY = f"{DOMAIN}.place_photos"
MAX_PLACES = 200


def _norm(compartment: str) -> str:
    return " ".join(str(compartment or "").split()).casefold()


class PlacePictures:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.folder = PictureFolder(hass, FOLDER, URL)
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.places: list[dict[str, Any]] = []

    async def async_load(self) -> None:
        await self.folder.async_load()
        load_guarded(await self._store.async_load(), self._load_data, "place_photos")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.places = [p for p in data.get("places") or [] if isinstance(p, dict) and p.get("key") and p.get("compartment")]

    def _find(self, area_id: str, compartment: str) -> dict[str, Any] | None:
        want = _norm(compartment)
        return next((p for p in self.places if (p.get("area_id") or "") == (area_id or "") and _norm(p["compartment"]) == want), None)

    def as_list(self) -> list[dict[str, Any]]:
        return [
            {"area_id": p.get("area_id") or "", "compartment": p["compartment"], "url": url}
            for p in self.places
            if (url := self.folder.url(p["key"]))
        ]

    async def async_set(self, area_id: str, compartment: str, data: bytes | None) -> str | None:
        place = self._find(area_id, compartment)
        if data is None:
            if place is not None:
                await self.folder.async_save(place["key"], None)
                self.places.remove(place)
                await self._store.async_save({"places": self.places})
            return None
        if place is None:
            if len(self.places) >= MAX_PLACES:
                raise OverflowError
            base = _file_name(f"{area_id or 'none'}--{_norm(compartment)}")[:-4]
            key, n = base, 1
            while any(p["key"] == key for p in self.places):
                n += 1
                key = f"{base}-{n}"
            place = {"area_id": area_id or "", "compartment": " ".join(compartment.split()), "key": key}
            self.places.append(place)
            await self._store.async_save({"places": self.places})
        return await self.folder.async_save(place["key"], data)


async def async_get_place_pictures(hass: HomeAssistant) -> PlacePictures:
    async def create() -> PlacePictures:
        pictures = PlacePictures(hass)
        await pictures.async_load()
        return pictures

    return await async_singleton(hass, "place_pictures", create)


class PlacePictureView(HomeAssistantView):
    url = URL + "/{name}"
    name = f"api:{DOMAIN}:place_picture"

    async def get(self, request: web.Request, name: str) -> web.StreamResponse:
        pictures = await async_get_place_pictures(request.app[KEY_HASS])
        if not re.fullmatch(r"[a-z0-9_-]+\.jpg", name) or name not in pictures.folder.keys:
            return web.Response(status=HTTPStatus.NOT_FOUND)
        return web.FileResponse(pictures.folder.folder / name, headers={"Cache-Control": "private, max-age=604800"})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/place_pictures"})
@websocket_api.async_response
async def ws_place_pictures(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"places": (await async_get_place_pictures(hass)).as_list()})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/place_picture",
        vol.Required("area_id"): vol.All(str, vol.Length(max=80)),
        vol.Required("compartment"): vol.All(str, vol.Length(min=1, max=60)),
        vol.Required("data"): vol.Any(None, vol.All(str, vol.Length(max=MAX_BYTES * 2))),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_place_picture(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """A photo of a compartment (JPEG as base64, already small) – or None to remove it."""
    if not msg["compartment"].strip():
        connection.send_error(msg["id"], "invalid_format", "compartment missing")
        return
    data = None
    if msg["data"]:
        data = decode_jpeg(msg["data"])
        if data is None:
            connection.send_error(msg["id"], "invalid", "not a small JPEG")
            return
    try:
        url = await (await async_get_place_pictures(hass)).async_set(msg["area_id"], msg["compartment"], data)
    except OverflowError:
        connection.send_error(msg["id"], "too_many", f"at most {MAX_PLACES} compartment photos")
        return
    connection.send_result(msg["id"], {"url": url})


@callback
def async_setup_place_pictures(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("place_pictures_ws"):
        return
    domain_data["place_pictures_ws"] = True
    websocket_api.async_register_command(hass, ws_place_pictures)
    websocket_api.async_register_command(hass, ws_place_picture)
    if getattr(hass, "http", None) is not None:
        hass.http.register_view(PlacePictureView())
