"""Settings where one needs them (7.55, #509): the same stored options as in the dialog of the integration.

Goal and budget in the statistics, the shopping lists on the shopping page, "expiring soon" at the dates. Only settings
that take effect at once are offered here; the dialog keeps all of them. For administrators, like the dialog.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send

from .const import (
    CONF_LONG_SOON_DAYS,
    CONF_MONTHLY_BUDGET,
    CONF_OPENED_DAYS,
    CONF_REORDER_SHOPPING,
    CONF_SHOPPING_DETAILS,
    CONF_SOON_DAYS,
    CONF_STOCK_LEAD_DAYS,
    CONF_THAWED_DAYS,
    CONF_TODO_ENTITY,
    CONF_TODO_HOUSEHOLD,
    CONF_TODO_LEISURE,
    CONF_TODO_PETS,
    CONF_TODO_PHARMACY,
    CONF_WASTE_GOAL,
    DOMAIN,
    MAX_SOON_DAYS,
    SIGNAL_SETTINGS_CHANGED,
)
from .estimate import async_get_estimator
from .journal import journal_user


def _number(low: int, high: int) -> vol.All:
    return vol.All(vol.Coerce(int), vol.Range(min=low, max=high))


_LIST = vol.Any(None, vol.All(str, vol.Match(r"^todo\.[a-z0-9_]+$")))

# the limits are those of the dialog (config_flow.py)
FIELDS: dict[str, dict[str, Any]] = {
    "money": {CONF_WASTE_GOAL: _number(0, 50), CONF_MONTHLY_BUDGET: _number(0, 100000)},
    "shopping": {
        CONF_TODO_ENTITY: _LIST, CONF_TODO_HOUSEHOLD: _LIST, CONF_TODO_PHARMACY: _LIST, CONF_TODO_PETS: _LIST, CONF_TODO_LEISURE: _LIST,
        CONF_STOCK_LEAD_DAYS: _number(1, 60), CONF_SHOPPING_DETAILS: bool, CONF_REORDER_SHOPPING: bool,
    },
    "dates": {
        CONF_SOON_DAYS: _number(0, MAX_SOON_DAYS), CONF_LONG_SOON_DAYS: _number(1, 365),
        CONF_OPENED_DAYS: _number(1, 30), CONF_THAWED_DAYS: _number(1, 30),
    },
}


async def _values(hass: HomeAssistant, group: str) -> dict[str, Any]:
    settings = (await async_get_estimator(hass)).settings()
    return {key: settings.get(key) for key in FIELDS[group]}


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/page_settings", vol.Required("group"): vol.In(FIELDS)})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_page_settings(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    result: dict[str, Any] = {"values": await _values(hass, msg["group"])}
    if msg["group"] == "shopping":
        # not Larder's own ones (the meal plan is a to-do list, too)
        registry = er.async_get(hass)
        own = {s.entity_id for s in hass.states.async_all("todo") if (e := registry.async_get(s.entity_id)) and e.platform == DOMAIN}
        result["lists"] = sorted(
            ({"entity_id": s.entity_id, "name": s.name} for s in hass.states.async_all("todo") if s.entity_id not in own),
            key=lambda x: x["name"].casefold(),
        )
    if msg["group"] == "money":
        result["currency"] = hass.config.currency
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/page_settings_save", vol.Required("group"): vol.In(FIELDS), vol.Required("values"): dict}
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_page_settings_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Only what is named changes; the rest of the settings stays."""
    try:
        values = vol.Schema({vol.Optional(key): check for key, check in FIELDS[msg["group"]].items()})(msg["values"])
    except vol.Invalid as err:
        connection.send_error(msg["id"], "invalid_format", str(err))
        return
    before = await _values(hass, msg["group"])
    for key, value in values.items():
        # a list that is gone for the moment may stay chosen, but not be chosen anew
        if key.startswith("todo_") and value and value != before[key] and hass.states.get(value) is None:
            connection.send_error(msg["id"], "not_found", "Unknown to-do list")
            return
    await (await async_get_estimator(hass)).async_update_settings(values)
    async_dispatcher_send(hass, SIGNAL_SETTINGS_CHANGED)
    connection.send_result(msg["id"], {"values": await _values(hass, msg["group"])})


def async_setup_page_settings(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, ws_page_settings)
    websocket_api.async_register_command(hass, ws_page_settings_save)
