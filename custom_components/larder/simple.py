"""6.28 (Block 75): simpler to get started.

* #320 switch features on and off right in the dashboard (e.g. *reusable containers* in *Let's go*) – the same
  setting as under Configure → Features.

6.29 (Block 76): #329 search by generic terms – *Nudeln* finds penne and spaghetti, *Käse* finds Gouda: the stored
contents of the same kind in the shelf-life table (or the same family, e.g. soft and hard cheese) and of a product
group with that name.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send

from .const import DOMAIN, FEATURES, SIGNAL_SETTINGS_CHANGED
from .journal import journal_user

DATA_SIMPLE = "simple_setup"
MIN_QUERY = 3


def related_contents(hass: HomeAssistant, query: str, groups: dict[str, str] | None = None) -> list[dict[str, str]]:
    """Stored contents that do not contain the query but belong to it (kind or group) – for the search."""
    from . import shelf_life  # noqa: PLC0415
    from .stock import product_key  # noqa: PLC0415
    from .tidy import stored_items  # noqa: PLC0415

    q = " ".join(query.split()).casefold()
    if len(q) < MIN_QUERY:
        return []
    lang = hass.config.language or "en"
    wanted = shelf_life.find_entry(q, lang)
    family = wanted.id.rsplit("_", 1)[-1] if wanted else None
    groups = groups or {}
    out: dict[str, dict[str, str]] = {}
    for item in stored_items(hass):
        content = item["content"]
        low = content.casefold()
        if q in low or low in out:
            continue
        group = groups.get(product_key(content), "")
        if group and q in group.casefold():
            out[low] = {"content": content, "via": group}
            continue
        if wanted is None:
            continue
        entry = shelf_life.find_entry(content, lang)
        if entry is not None and (entry.id == wanted.id or entry.id.rsplit("_", 1)[-1] == family):
            out[low] = {"content": content, "via": shelf_life.food_name(wanted, lang)}
    return sorted(out.values(), key=lambda r: r["content"].casefold())


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/search_related", vol.Required("q"): vol.All(str, vol.Length(max=80))})
@websocket_api.async_response
@journal_user
async def ws_search_related(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .stock import async_get_stock  # noqa: PLC0415

    stock = await async_get_stock(hass)
    connection.send_result(msg["id"], {"related": related_contents(hass, msg["q"], stock.groups)})


@websocket_api.require_admin
@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/feature_set", vol.Required("name"): vol.In(FEATURES), vol.Required("on"): bool}
)
@websocket_api.async_response
@journal_user
async def ws_feature_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .estimate import async_get_estimator, features  # noqa: PLC0415

    await (await async_get_estimator(hass)).async_update_settings({f"feature_{msg['name']}": msg["on"]})
    async_dispatcher_send(hass, SIGNAL_SETTINGS_CHANGED)
    connection.send_result(msg["id"], {"features": features(hass)})


@callback
def async_setup_simple(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_SIMPLE):
        return
    domain_data[DATA_SIMPLE] = True
    websocket_api.async_register_command(hass, ws_feature_set)
    websocket_api.async_register_command(hass, ws_search_related)
