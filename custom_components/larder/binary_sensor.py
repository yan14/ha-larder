"""Binary sensors on the main entry "Larder" (7.16, #412): something expires today, a battery or change is due."""

from __future__ import annotations

from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .entity import LarderConfigEntry
from .meal_today import ICONS, LarderDueSensor
from .summary_sensors import summary_data


async def async_setup_entry(hass: HomeAssistant, entry: LarderConfigEntry, async_add_entities: AddEntitiesCallback) -> None:
    data = summary_data(hass)
    async_add_entities([LarderDueSensor(hass, entry, key, data) for key in ICONS])
