"""6.38 (#343): who may use the AI features.

Administrators always; everyone else only with the setting *AI for everyone in the household*
(off by default – AI may cost money). Automations and scripts (no user) are always allowed: an
administrator set them up. Every AI endpoint asks here, so dashboard, panel and backend agree.
"""

from __future__ import annotations

from http import HTTPStatus
from typing import Any

from aiohttp import web

from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.core import HomeAssistant

from .estimate import async_get_estimator

ERROR = "ai_admin_only"


async def async_ai_everyone(hass: HomeAssistant) -> bool:
    """Is the setting *AI for everyone in the household* on?"""
    return bool(getattr(await async_get_estimator(hass), "ai_everyone", False))


async def async_ai_allowed(hass: HomeAssistant, user: Any) -> bool:
    """May this user (None = automation/script) use the AI?"""
    if user is None or getattr(user, "is_admin", False):
        return True
    return await async_ai_everyone(hass)


async def async_ai_allowed_for_id(hass: HomeAssistant, user_id: str | None) -> bool:
    """Like `async_ai_allowed` for a service call's context (user id or None)."""
    if not user_id:
        return True
    return await async_ai_allowed(hass, await hass.auth.async_get_user(user_id))


async def refuse_ai(view: HomeAssistantView, request: web.Request) -> web.Response | None:
    """For the photo readers: the finished 403 response if this user may not use the AI, else None."""
    if await async_ai_allowed(request.app[KEY_HASS], request.get("hass_user")):
        return None
    return view.json({"error": ERROR}, HTTPStatus.FORBIDDEN)
