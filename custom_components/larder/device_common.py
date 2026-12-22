"""7.17 (#413): reading an entry for the device triggers and conditions."""

from __future__ import annotations

from datetime import date
from typing import Any

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import device_registry as dr, entity_registry as er

from . import shelf_life
from .const import DOMAIN, larder_id
from .devices import entry_of
from .entity import is_main, kind_of
from .expiry import days_left

CONF_DAYS = "days"
DEFAULT_DAYS = 3


def entry_kind(hass: HomeAssistant, device_id: str) -> tuple[str, str] | None:
    """(id, kind) of a container, bag or pack; None for the main device and devices of others."""
    device = dr.async_get(hass).async_get(device_id)
    cc = larder_id(device) if device else None
    entry = entry_of(hass, cc)
    if entry is None or is_main(entry):
        return None
    return cc, kind_of(entry)


@callback
def read(hass: HomeAssistant, device_id: str) -> dict[str, Any] | None:
    """Content, best-before date and days left as they are now; None while the entry is not there (or loading)."""
    if (found := entry_kind(hass, device_id)) is None:
        return None
    registry = er.async_get(hass)

    def value(platform: str, key: str) -> str | None:
        entity_id = registry.async_get_entity_id(platform, DOMAIN, f"{found[0]}_{key}")
        state = hass.states.get(entity_id) if entity_id else None
        return state.state if state else None

    content = value("text", "content")
    if content in (None, STATE_UNAVAILABLE):
        return None
    content = "" if content == STATE_UNKNOWN else content.strip()
    try:
        best: date | None = date.fromisoformat(value("date", "best_before") or "")
    except ValueError:
        best = None
    return {
        "content": content,
        "best_before": best.isoformat() if best else None,
        "days_left": days_left(best) if best and content else None,
    }


def in_freezer(hass: HomeAssistant, device_id: str) -> bool:
    from .estimate import storage_context  # noqa: PLC0415

    if (found := entry_kind(hass, device_id)) is None:
        return False
    context = storage_context(hass, found[0])
    storage = shelf_life.classify_storage(context.area_name, None, context.label_texts, context.storage_hint)
    return storage is not None and storage.key == shelf_life.FREEZER
