"""7.28: the entities of an entry (cc) and their states – in one place instead of a helper in each module."""

from __future__ import annotations

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant, State
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN


def entity_id_of(hass: HomeAssistant, platform: str, cc: str, key: str) -> str | None:
    """The entity `key` ("content", "best_before" …) of the entry with this ID, however it was renamed."""
    return er.async_get(hass).async_get_entity_id(platform, DOMAIN, f"{cc}_{key}")


def state_of(hass: HomeAssistant, platform: str, cc: str, key: str) -> State | None:
    """Its state; None when there is none, or it is unknown or unavailable."""
    entity_id = entity_id_of(hass, platform, cc, key)
    state = hass.states.get(entity_id) if entity_id else None
    return None if state is None or state.state in (STATE_UNKNOWN, STATE_UNAVAILABLE) else state


def value_of(hass: HomeAssistant, platform: str, cc: str, key: str) -> str | None:
    """Only the value of `state_of`."""
    state = state_of(hass, platform, cc, key)
    return None if state is None else state.state
