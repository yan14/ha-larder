"""7.45.1: errors in the language of the person.

`str(err)` of Home Assistant is always English. So the dashboard also gets the key of the text (larder-requests.js puts it
into the language of the user); an answer over HTTP carries the text in the language of the system.
"""

from __future__ import annotations

from http import HTTPStatus
from typing import Any

from aiohttp import web

from homeassistant.components import websocket_api
from homeassistant.components.http import HomeAssistantView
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


async def async_photo_failed(view: HomeAssistantView, hass: HomeAssistant, err: Exception) -> web.Response:
    """The answer of every view that reads a photo: why, as a key and as text."""
    key = getattr(err, "translation_key", None) or "recipe_photo_failed"
    return view.json({"error": key, "message": await async_error_text(hass, err)}, HTTPStatus.UNPROCESSABLE_ENTITY)


def send_feature_off(connection: websocket_api.ActiveConnection, msg_id: int) -> None:
    connection.send_error(msg_id, "feature_off", "This feature is switched off")
