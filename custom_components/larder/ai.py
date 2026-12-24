"""7.27: the one place where Larder asks "AI Task" – photos, recipes, groups, translation and estimates use it."""

from __future__ import annotations

import asyncio
from typing import Any

from homeassistant.core import HomeAssistant


def ai_available(hass: HomeAssistant) -> bool:
    return hass.services.has_service("ai_task", "generate_data")


async def async_generate(
    hass: HomeAssistant,
    entity_id: str | None,
    task_name: str,
    instructions: str,
    structure: dict[str, Any],
    timeout: float,  # noqa: ASYNC109 - a limit for the whole answer of the provider
    attachments: list[dict[str, Any]] | None = None,
) -> Any:
    """`data` of the answer. `entity_id`: the AI chosen in the settings, else the default of Home Assistant.

    Errors (TimeoutError, HomeAssistantError, errors of the provider) go to the caller: each has its own message.
    """
    data: dict[str, Any] = {"task_name": task_name, "instructions": instructions, "structure": structure}
    if attachments:
        data["attachments"] = attachments
    if entity_id:
        data["entity_id"] = entity_id
    async with asyncio.timeout(timeout):
        response = await hass.services.async_call("ai_task", "generate_data", data, blocking=True, return_response=True)
    return (response or {}).get("data")
