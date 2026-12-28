"""Sidebar panel 'Larder': overview of all containers, updated live.

The panel is a small web component that reads the registries and states directly from the
Home Assistant frontend. New containers therefore appear at once, without any
configuration having to be regenerated.
"""

from __future__ import annotations

import gzip
from http import HTTPStatus
from pathlib import Path

from aiohttp import hdrs, web

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import KEY_HASS, HomeAssistantView, StaticPathConfig
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration

from .const import DOMAIN, PANEL_URL_PATH
from .singleton import async_singleton

PANEL_ELEMENT = "larder-dashboard"
STATIC_URL = f"/{DOMAIN}_static"  # asked for again every time; stays for a card added by hand as a resource
FILES_URL = f"/{DOMAIN}_files"  # 7.36 (#491): with the version in the path, so the browser may keep the files
FRONTEND_DIR = Path(__file__).parent / "frontend"

DATA_PANEL = "panel_registered"
DATA_STATIC = "static_registered"
DATA_CARD = "card_url"
KEEP = f"public, max-age={31 * 24 * 60 * 60}"  # as the static files of Home Assistant


class FilesView(HomeAssistantView):
    """7.46 (#499): the files of the dashboard, compressed.

    Home Assistant sends static files as they are: 2.1 MB after every update. Packed they are 0.6 MB, which counts on
    the way over the mobile network. Each file is packed once, when it is asked for the first time, and kept in memory.
    """

    requires_auth = False  # like every static file: the page loads them before it has a login
    cors_allowed = True

    def __init__(self, version: str) -> None:
        self.url = f"{FILES_URL}/{version}/{{name}}"
        self.name = f"{DOMAIN}:files"
        self._files: dict[str, tuple[bytes, bytes]] = {}  # name → as it is, packed

    def _read(self, name: str) -> tuple[bytes, bytes] | None:
        # only what lies in the folder, by its plain name
        if not name.endswith(".js") or name not in {f.name for f in FRONTEND_DIR.iterdir()}:
            return None
        content = (FRONTEND_DIR / name).read_bytes()
        return content, gzip.compress(content, 6, mtime=0)

    async def get(self, request: web.Request, name: str) -> web.Response:
        if (found := self._files.get(name)) is None:
            found = await request.app[KEY_HASS].async_add_executor_job(self._read, name)
            if found is None:
                return web.Response(status=HTTPStatus.NOT_FOUND)
            self._files[name] = found
        headers = {hdrs.CACHE_CONTROL: KEEP, hdrs.VARY: hdrs.ACCEPT_ENCODING}
        packed = "gzip" in request.headers.get(hdrs.ACCEPT_ENCODING, "").lower()
        if packed:
            headers[hdrs.CONTENT_ENCODING] = "gzip"
        return web.Response(body=found[1 if packed else 0], content_type="text/javascript", charset="utf-8", headers=headers)


async def async_setup_panel(hass: HomeAssistant) -> None:
    """Register the panel once (idempotent, no matter how many containers there are)."""
    domain_data = hass.data.setdefault(DOMAIN, {})

    async def create() -> bool:
        integration = await async_get_integration(hass, DOMAIN)
        files = f"{FILES_URL}/{integration.version}"
        if not domain_data.get(DATA_STATIC):
            await hass.http.async_register_static_paths([StaticPathConfig(STATIC_URL, str(FRONTEND_DIR), cache_headers=False)])
            hass.http.register_view(FilesView(str(integration.version)))
            domain_data[DATA_STATIC] = True

        # Lovelace card "Larder: expires soon" (custom:larder-card), without having to add a resource
        if not domain_data.get(DATA_CARD):
            card_url = f"{files}/larder-card.js?v={integration.version}"
            frontend.add_extra_js_url(hass, card_url)
            domain_data[DATA_CARD] = card_url
        await panel_custom.async_register_panel(
            hass,
            frontend_url_path=PANEL_URL_PATH,
            webcomponent_name=PANEL_ELEMENT,
            sidebar_title="Larder",
            sidebar_icon="mdi:food-variant",
            module_url=f"{files}/{PANEL_ELEMENT}.js?v={integration.version}",
            require_admin=False,
        )
        return True

    await async_singleton(hass, DATA_PANEL, create)


def async_teardown_panel(hass: HomeAssistant) -> None:
    """Remove the panels when the last container was unloaded."""
    domain_data = hass.data.get(DOMAIN, {})
    if card_url := domain_data.pop(DATA_CARD, None):
        frontend.remove_extra_js_url(hass, card_url)
    if domain_data.pop(DATA_PANEL, None):
        frontend.async_remove_panel(hass, PANEL_URL_PATH)
