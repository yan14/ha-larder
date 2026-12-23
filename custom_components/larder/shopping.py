"""Shopping lists: put things on Home Assistant to-do lists.

* **Default lists** (settings): one for food and, optionally, one for household items (empty = the food list).
* **List per product**: a product can use another list (e.g. pharmacy, butcher), chosen on its card or in the
  add dialog and remembered by product name, so the next pack of the same product goes there too.

`shopping_list_for` picks the list for every way onto the list: emptied containers (switch "Shopping list",
off by default so leftovers are not bought again), minimum stock, running low, meal plan, "Again …?" and 🛒.
"""

from __future__ import annotations

import logging

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er

from .const import DATA_STOCK, DOMAIN, KIND_HOUSEHOLD, KIND_MEDICINE
from .pets import is_pet, pets_list

_LOGGER = logging.getLogger(__name__)


def _key(content: str | None) -> str:
    return " ".join((content or "").split()).casefold()


def default_list(hass: HomeAssistant, kind: str | None = None) -> str | None:
    """Default list of the settings: household items use their own list if one is chosen, else the food list."""
    estimator = hass.data.get(DOMAIN, {}).get("estimator")
    food = getattr(estimator, "todo_entity", None)
    if kind == KIND_HOUSEHOLD:
        return getattr(estimator, "todo_household", None) or food
    if kind == KIND_MEDICINE:
        return getattr(estimator, "todo_pharmacy", None) or food
    return food


def product_list(hass: HomeAssistant, content: str | None) -> str | None:
    """List chosen for this product (None = default); a list that no longer exists counts as none."""
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    chosen = (getattr(stock, "lists", None) or {}).get(_key(content))
    return chosen if chosen and hass.states.get(chosen) is not None else None


def leisure_list(hass: HomeAssistant) -> str | None:
    """7.13 (#425): the list for "Genuss / Hobby" of the settings (None = none chosen or gone)."""
    chosen = getattr(hass.data.get(DOMAIN, {}).get("estimator"), "todo_leisure", None)
    return chosen if chosen and hass.states.get(chosen) is not None else None


def is_leisure_product(hass: HomeAssistant, content: str | None) -> bool:
    """A product in a "Genuss / Hobby" area now – or the last time it was seen (remembered, also once used up)."""
    from homeassistant.helpers import device_registry as dr  # noqa: PLC0415

    from .const import CONF_CC  # noqa: PLC0415
    from .household import leisure_area_ids  # noqa: PLC0415
    from .stock import product_key  # noqa: PLC0415

    key = product_key(content or "")
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    remembered = set(getattr(stock, "leisure_keys", None) or [])
    leisure = leisure_area_ids(hass)
    if not key or not leisure:
        return False
    registry, devices = er.async_get(hass), dr.async_get(hass)
    places: set[bool] = set()
    for entry in hass.config_entries.async_entries(DOMAIN):
        cc = entry.data.get(CONF_CC)
        text_id = registry.async_get_entity_id("text", DOMAIN, f"{cc}_content") if cc else None
        state = hass.states.get(text_id) if text_id else None
        if state is None or product_key(state.state or "") != key:
            continue
        device = next(iter(dr.async_entries_for_config_entry(devices, entry.entry_id)), None)
        places.add(bool(device and device.area_id in leisure))
    if places and stock is not None:
        if True in places and key not in remembered:
            stock.leisure_keys.append(key)
            stock.save_now()
        elif True not in places and key in remembered:
            stock.leisure_keys.remove(key)
            stock.save_now()
        return True in places
    return key in remembered


def shopping_list_for(hass: HomeAssistant, content: str | None, kind: str | None = None) -> str | None:
    """The list a product goes onto: its own list, else (7.13) the Genuss list for leisure products, else the default for its kind."""
    if kind is None:
        stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        known = (getattr(stock, "minimums", None) or {}).get(_key(content)) or {}
        kind = (known.get("product") or {}).get("kind")
    if own := product_list(hass, content):
        return own
    if (leisure := leisure_list(hass)) and is_leisure_product(hass, content):
        return leisure
    if kind == KIND_HOUSEHOLD and (pets := pets_list(hass)) and is_pet(hass, content):
        return pets  # 7.24 (#103)
    return default_list(hass, kind)


def any_list(hass: HomeAssistant) -> bool:
    """Is any shopping list set up (a default list or a list for a product)?"""
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    return bool(
        default_list(hass) or default_list(hass, KIND_HOUSEHOLD) or default_list(hass, KIND_MEDICINE) or leisure_list(hass) or pets_list(hass)
        or (getattr(stock, "lists", None) or {})
    )


def _base(item: str) -> str:
    """Item without the addition in brackets: "Haferflocken (Kölln, 500 g)" counts as "Haferflocken"."""
    return item.split(" (", 1)[0].strip().casefold()


async def async_add_to_shopping_list(hass: HomeAssistant, entity_id: str, item: str) -> bool:
    """Put an item on the to-do list. True if an item was created.

    If the same item (case and addition in brackets do not matter) is already open on the list, nothing is
    created twice. Errors of the list (not reachable, read-only) are only logged,
    emptying the container must not fail because of them.
    """
    item = item.strip()
    if not item:
        return False
    try:
        listed = await hass.services.async_call(
            "todo",
            "get_items",
            {"entity_id": entity_id, "status": "needs_action"},
            blocking=True,
            return_response=True,
        )
        open_items = ((listed or {}).get(entity_id) or {}).get("items") or []
        if any(_base(str(i.get("summary", ""))) == _base(item) for i in open_items):
            return False
        await hass.services.async_call(
            "todo", "add_item", {"entity_id": entity_id, "item": item}, blocking=True
        )
    except HomeAssistantError:
        _LOGGER.warning("Eintrag konnte nicht auf %s gesetzt werden", entity_id, exc_info=True)
        return False
    return True
