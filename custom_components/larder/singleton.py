"""Shared helpers: exactly one instance per Home Assistant run, also with concurrent setup.

Home Assistant sets up the containers (config entries) in parallel. Without a guard several
instances of e.g. the calendar sync could appear, all of which would then react to changes.

7.27: whoever comes first creates it, everyone else waits for the same future and goes on together. With a lock the
waiting ones passed it one per turn of the event loop; with hundreds of entries and a busy start that took most of the time.
"""

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from typing import Any

from homeassistant.core import HomeAssistant

from .const import DOMAIN


async def async_singleton(hass: HomeAssistant, key: str, create: Callable[[], Awaitable[Any]]) -> Any:
    """Return the instance under `hass.data[DOMAIN][key]` and create it the first time (guarded)."""
    domain_data = hass.data.setdefault(DOMAIN, {})
    creating = f"{key}_creating"
    while (instance := domain_data.get(key)) is None:
        if (running := domain_data.get(creating)) is not None:
            await asyncio.wait([running])  # when it failed, the next one tries (and raises) itself
            continue
        running = domain_data[creating] = hass.loop.create_future()
        try:
            instance = domain_data[key] = await create()
        finally:
            domain_data.pop(creating, None)
            running.set_result(None)
        return instance
    return instance
