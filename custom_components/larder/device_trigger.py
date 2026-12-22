"""Device triggers (7.17, #413): choose a container or a pack in an automation – no templates.

*Filled* (containers), *emptied*, *opened* come from the journal (stock_events.py), so a move or an undone booking does
not trigger. *Expires in N days* is checked once a day at 8 o'clock; a date that got closer than N days in the meantime
(opened, new date) counts at the next check.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components.device_automation import DEVICE_TRIGGER_BASE_SCHEMA
from homeassistant.const import CONF_DEVICE_ID, CONF_DOMAIN, CONF_PLATFORM, CONF_TYPE
from homeassistant.core import CALLBACK_TYPE, HassJob, HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.trigger import TriggerActionType, TriggerInfo
from homeassistant.helpers.typing import ConfigType

from .const import DOMAIN, KIND_CONTAINER, KIND_VOUCHER
from .device_common import CONF_DAYS, DEFAULT_DAYS, entry_kind, read
from .stock_events import EMPTIED, FILLED, OPENED, signal_for

EXPIRES = "expires"
TRIGGER_TYPES = (EXPIRES, EMPTIED, FILLED, OPENED)
CHECK_HOUR = 8
DAYS = vol.All(vol.Coerce(int), vol.Range(min=0, max=365))

TRIGGER_SCHEMA = DEVICE_TRIGGER_BASE_SCHEMA.extend({vol.Required(CONF_TYPE): vol.In(TRIGGER_TYPES), vol.Optional(CONF_DAYS): DAYS})


async def async_get_triggers(hass: HomeAssistant, device_id: str) -> list[dict[str, Any]]:
    if (found := entry_kind(hass, device_id)) is None:
        return []
    kind = found[1]
    types = TRIGGER_TYPES if kind == KIND_CONTAINER else (EXPIRES,) if kind == KIND_VOUCHER else (EXPIRES, EMPTIED, OPENED)
    return [{CONF_PLATFORM: "device", CONF_DOMAIN: DOMAIN, CONF_DEVICE_ID: device_id, CONF_TYPE: t} for t in types]


async def async_get_trigger_capabilities(hass: HomeAssistant, config: ConfigType) -> dict[str, vol.Schema]:
    if config[CONF_TYPE] != EXPIRES:
        return {}
    return {"extra_fields": vol.Schema({vol.Optional(CONF_DAYS, default=DEFAULT_DAYS): DAYS})}


async def async_attach_trigger(hass: HomeAssistant, config: ConfigType, action: TriggerActionType, trigger_info: TriggerInfo) -> CALLBACK_TYPE:
    device_id, wanted = config[CONF_DEVICE_ID], config[CONF_TYPE]
    job = HassJob(action)

    @callback
    def run(description: str, details: dict[str, Any]) -> None:
        hass.async_run_hass_job(
            job, {"trigger": {**trigger_info["trigger_data"], **details, **config, CONF_PLATFORM: "device", "description": description}}
        )

    if wanted != EXPIRES:

        @callback
        def happened(what: str, details: dict[str, Any]) -> None:
            if what == wanted:
                run(f"{details['product']} {what}", details)

        return async_dispatcher_connect(hass, signal_for(device_id), happened)

    days = config.get(CONF_DAYS, DEFAULT_DAYS)
    seen = {"at": _what(read(hass, device_id))}

    @callback
    def check(_now: Any) -> None:
        now = read(hass, device_id)
        if now is None:
            return  # not loaded: what was seen stays
        changed, seen["at"] = seen["at"] != _what(now), _what(now)
        left = now["days_left"]
        if left is not None and (left == days or (changed and 0 <= left < days)):
            run(
                f"{now['content']} expires in {left} days",
                {"product": now["content"], "best_before": now["best_before"], "days_left": left},
            )

    return async_track_time_change(hass, check, hour=CHECK_HOUR, minute=0, second=0)


def _what(now: dict[str, Any] | None) -> tuple[Any, Any] | None:
    return (now["content"], now["best_before"]) if now else None
