"""Device conditions (7.17, #413): a container is empty, a container or pack expires soon, is in the freezer."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.const import CONF_CONDITION, CONF_DEVICE_ID, CONF_DOMAIN, CONF_TYPE
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import condition
from homeassistant.helpers.config_validation import DEVICE_CONDITION_BASE_SCHEMA
from homeassistant.helpers.typing import ConfigType, TemplateVarsType

from .const import DOMAIN, KIND_CONTAINER, KIND_VOUCHER
from .device_common import CONF_DAYS, DEFAULT_DAYS, entry_kind, in_freezer, read

IS_EMPTY, EXPIRES_SOON, IN_FREEZER = "is_empty", "expires_soon", "in_freezer"
CONDITION_TYPES = (IS_EMPTY, EXPIRES_SOON, IN_FREEZER)
DAYS = vol.All(vol.Coerce(int), vol.Range(min=0, max=365))

CONDITION_SCHEMA = DEVICE_CONDITION_BASE_SCHEMA.extend({vol.Required(CONF_TYPE): vol.In(CONDITION_TYPES), vol.Optional(CONF_DAYS): DAYS})


async def async_get_conditions(hass: HomeAssistant, device_id: str) -> list[dict[str, str]]:
    if (found := entry_kind(hass, device_id)) is None:
        return []
    kind = found[1]
    types = CONDITION_TYPES if kind == KIND_CONTAINER else (EXPIRES_SOON,) if kind == KIND_VOUCHER else (EXPIRES_SOON, IN_FREEZER)
    return [{CONF_CONDITION: "device", CONF_DOMAIN: DOMAIN, CONF_DEVICE_ID: device_id, CONF_TYPE: t} for t in types]


async def async_get_condition_capabilities(hass: HomeAssistant, config: ConfigType) -> dict[str, vol.Schema]:
    if config[CONF_TYPE] != EXPIRES_SOON:
        return {}
    return {"extra_fields": vol.Schema({vol.Optional(CONF_DAYS, default=DEFAULT_DAYS): DAYS})}


@callback
def async_condition_from_config(hass: HomeAssistant, config: ConfigType) -> condition.ConditionCheckerType:
    device_id, wanted, days = config[CONF_DEVICE_ID], config[CONF_TYPE], config.get(CONF_DAYS, DEFAULT_DAYS)

    @callback
    def test(hass: HomeAssistant, variables: TemplateVarsType = None, **kwargs: Any) -> bool:
        if wanted == IN_FREEZER:
            return in_freezer(hass, device_id)
        now = read(hass, device_id)
        if now is None:
            return False
        if wanted == IS_EMPTY:
            return not now["content"]
        return now["days_left"] is not None and now["days_left"] <= days  # expired counts too

    return test
