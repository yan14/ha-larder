"""7.24 (#103): pet supplies as a side of their own – food, litter and the like.

A pet product is a household item (kind, forecast, spending and shopping work as for those); what makes it one for
pets is its name (cat food, litter, Whiskas …) or what the household said about the product. So nothing has to be
converted, and with the feature "pets" off (the default) everything stays with the household items.
"""

from __future__ import annotations

import re
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send

from .const import DATA_STOCK, DOMAIN, SIGNAL_STOCK_CHANGED

# also used by the dashboard (sent with the settings): lower case, no look-behind (older iPhones)
PATTERN = (
    r"(?:^|[^a-zäöüß])(?:"
    r"katzen|kater|kätzchen|hunde(?!rt)|welpen|haustier|tierfutter|tiernahrung|kleintier|nager|hamster|meerschwein|kaninchen(?!braten|keule|fleisch|filet)|"
    r"wellensittich|kanarien|papagei|vogel(?:futter|sand|streu)|fischfutter|aquari|terrari|einstreu|kaustange|kauknochen|"
    r"cat (?:food|litter|treat)|dog (?:food|treat|poop)|kitten|puppy|pet (?:food|supplies)|bird ?seed|fish food|"
    r"croquettes? (?:pour )?(?:chat|chien)|(?:pâtée|litière|nourriture|friandises?)[^,]*(?:chat|chien)|litière|"
    r"katten|honden|vogelvoer|visvoer|dierenvoer|"
    r"whiskas|sheba|kitekat|dreamies|catsan|pedigree|frolic|chappi|royal canin|animonda|rinti|josera|vitakraft|purina|gourmet gold"
    r")|(?:katzen|hunde|tier|vogel|nager)(?:futter|streu|snack|leckerli)|leckerlis?(?: für)? (?:hund|katze)"
)
_RE = re.compile(PATTERN)


def pets_on(hass: HomeAssistant) -> bool:
    return bool(getattr(hass.data.get(DOMAIN, {}).get("estimator"), "feature_pets", False))


def looks_pet(content: str | None) -> bool:
    return bool(_RE.search(" ".join((content or "").split()).lower()))


def is_pet(hass: HomeAssistant, content: str | None) -> bool:
    """For pets? What the household said about the product comes before its name."""
    from .stock import product_key  # noqa: PLC0415 - avoids an import cycle

    own = getattr(hass.data.get(DOMAIN, {}).get(DATA_STOCK), "pet_keys", None) or {}
    key = product_key(content)
    return own[key] if key in own else looks_pet(content)


def pets_list(hass: HomeAssistant) -> str | None:
    """The shopping list for pets of the settings (None: none chosen, gone, or the feature is off)."""
    if not pets_on(hass):
        return None
    chosen = getattr(hass.data.get(DOMAIN, {}).get("estimator"), "todo_pets", None)
    return chosen if chosen and hass.states.get(chosen) is not None else None


def settings_info(hass: HomeAssistant) -> dict[str, Any] | None:
    """For the dashboard, only while the feature is on."""
    if not pets_on(hass):
        return None
    return {"pattern": PATTERN, "own": dict(getattr(hass.data.get(DOMAIN, {}).get(DATA_STOCK), "pet_keys", None) or {})}


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pet_set",
        vol.Required("contents"): vol.All([vol.All(str, vol.Length(min=1, max=255))], vol.Length(min=1, max=100)),
        vol.Required("pet"): vol.Any(None, bool),  # None: by the name again
    }
)
@websocket_api.async_response
async def ws_pet_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Say of products that they are (not) for pets; only what the name does not say already is kept."""
    from .stock import async_get_stock, product_key  # noqa: PLC0415 - avoids an import cycle

    stock = await async_get_stock(hass)
    for content in msg["contents"]:
        if not (key := product_key(content)):
            continue
        stock.pet_keys.pop(key, None)
        if msg["pet"] is not None and msg["pet"] != looks_pet(content):
            stock.pet_keys[key] = msg["pet"]
    stock.save_now()
    async_dispatcher_send(hass, SIGNAL_STOCK_CHANGED)
    connection.send_result(msg["id"], {"pets": settings_info(hass)})


@callback
def async_setup_pets_websocket(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, ws_pet_set)
