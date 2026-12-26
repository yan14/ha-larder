"""7.38.1: Larder's intents as tools for AI conversation agents in newer versions of Home Assistant.

Home Assistant used to offer every intent to an agent that may control Assist. Newer versions only offer what an
integration provides in this platform; older ones never load this file.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import intent
from homeassistant.helpers.llm import LLM_API_ASSIST, IntentTool, LLMContext

from .const import DOMAIN
from .voice import ALL_INTENTS

if TYPE_CHECKING:
    from homeassistant.components.llm import LLMTools

# only answer: everything else books, plans, moves on or starts a timer
READ_ONLY = frozenset(
    f"Larder{name}"
    for name in (
        "BatteryStock BatteryType CookAmount CookMealie CookRepeat CookTimerLeft CookToday Container Expiring Have HowMuch InPlace "
        "OfferFor OffersNeeded PlanShow RecipeNutrition RescueMonth RunningLow ShelfLife ShopFor ShopList ShoppingList Streak Where"
    ).split()
)


@callback
def async_get_tools(hass: HomeAssistant, llm_context: LLMContext, api_id: str) -> LLMTools | None:
    if api_id != LLM_API_ASSIST:
        return None
    from homeassistant.components.llm import LLMTools  # noqa: PLC0415 - not there in older versions
    from homeassistant.helpers.llm import ToolAnnotations  # noqa: PLC0415

    tools = [
        IntentTool(
            f"{DOMAIN}__{handler.intent_type}",
            handler,
            title=handler.intent_type,
            integration=DOMAIN,
            annotations=ToolAnnotations(read_only=handler.intent_type in READ_ONLY, destructive=handler.intent_type not in READ_ONLY, open_world=False),
        )
        for handler in intent.async_get(hass)
        if handler.intent_type in ALL_INTENTS
    ]
    return LLMTools(tools=tools) if tools else None
