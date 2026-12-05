"""6.28 (Block 75): simpler to get started.

* #320 switch features on and off right in the dashboard (e.g. *reusable containers* in *Let's go*) – the same
  setting as under Configure → Features.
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
