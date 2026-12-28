"""7.45.1: errors in the language of the person.

`str(err)` of Home Assistant is always English. So the dashboard also gets the key of the text (larder-requests.js puts it
into the language of the user); an answer over HTTP carries the text in the language of the system.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.translation import async_get_translations

from .const import DOMAIN


def larder_error(key: str, **placeholders: str) -> HomeAssistantError:
    return HomeAssistantError(translation_domain=DOMAIN, translation_key=key, translation_placeholders=placeholders or None)


def send_error(connection: websocket_api.ActiveConnection, msg_id: int, code: str, err: Exception) -> None:
    if key := getattr(err, "translation_key", None):
        connection.send_error(
            msg_id, code, str(err), translation_key=key, translation_domain=getattr(err, "translation_domain", None),
            translation_placeholders=getattr(err, "translation_placeholders", None),
        )
    else:
        connection.send_error(msg_id, code, str(err))


async def async_error_text(hass: HomeAssistant, err: Exception) -> str:
    key = getattr(err, "translation_key", None)
    if key and getattr(err, "translation_domain", None) == DOMAIN:
        texts: dict[str, Any] = await async_get_translations(hass, hass.config.language, "exceptions", {DOMAIN})
        if text := texts.get(f"component.{DOMAIN}.exceptions.{key}.message"):
            for name, value in (getattr(err, "translation_placeholders", None) or {}).items():
                text = text.replace(f"{{{name}}}", str(value))
            return text
    return str(err)
