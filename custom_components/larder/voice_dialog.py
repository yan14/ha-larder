"""Follow-up questions on Assist satellites and the speaker's area (7.5, #369, #370).

Home Assistant's built-in conversation agent answers once and stops listening. On a satellite that can start a
conversation (Voice PE and others), Larder asks a follow-up with the public action `assist_satellite.ask_question`
once the first answer has been spoken – "That was the last yoghurt. Onto the shopping list?" – "Yes" – and acts on
the answer: the same request with the chosen name, the shopping list, or today's plan. The result is spoken with
`assist_satellite.announce`. Phones, Alexa and text keep the one-sentence answer of 7.0; AI agents get the
question at the end of the answer, which keeps their conversation open.

The satellite's device area is the context for "here" and the place Larder prefers when booking.
"""

from __future__ import annotations

import asyncio
import logging
import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr, entity_registry as er

_LOGGER = logging.getLogger(__name__)

SATELLITE = "assist_satellite"
FEATURE_START_CONVERSATION = 2  # AssistSatelliteEntityFeature.START_CONVERSATION
IDLE_WAIT_S = 30.0
IDLE_POLL_S = 0.25


def satellite_of(hass: HomeAssistant, satellite: str | None, device_id: str | None) -> str | None:
    """The assist_satellite entity: given directly, or the one of the device that heard it."""
    if satellite and str(satellite).startswith(f"{SATELLITE}."):
        return satellite
    if device_id:
        for entry in er.async_entries_for_device(er.async_get(hass), device_id):
            if entry.domain == SATELLITE:
                return entry.entity_id
    return None


def area_of(hass: HomeAssistant, device_id: str | None, satellite: str | None = None) -> str | None:
    """The area of the speaker: the entity's own area, else its device's area."""
    if satellite and (entry := er.async_get(hass).async_get(satellite)):
        if entry.area_id:
            return entry.area_id
        device_id = device_id or entry.device_id
    if device_id and (device := dr.async_get(hass).async_get(device_id)):
        return device.area_id
    return None


def can_ask(hass: HomeAssistant, satellite: str | None) -> bool:
    state = hass.states.get(satellite) if satellite else None
    if state is None or not hass.services.has_service(SATELLITE, "ask_question"):
        return False
    return bool(int(state.attributes.get("supported_features") or 0) & FEATURE_START_CONVERSATION)


_PUNCT = re.compile(r"[^\w\s]", re.UNICODE)


def _sentence(text: str) -> str:
    """ask_question allows no punctuation in answers: "Heinz-Ketchup (scharf)" → "Heinz Ketchup scharf"."""
    return " ".join(_PUNCT.sub(" ", text).split()).lower()


def answers_for(ask: dict[str, Any], text: dict[str, Any]) -> list[dict[str, Any]]:
    """The answers the satellite listens for."""
    if ask["kind"] == "yes_no":
        return [{"id": "yes", "sentences": [_sentence(s) for s in text["yes"]]}, {"id": "no", "sentences": [_sentence(s) for s in text["no"]]}]
    options = [str(o) for o in ask.get("options") or []]
    words = [set(_sentence(o).split()) for o in options]
    common = set.intersection(*words) if words else set()
    out = []
    for i, option in enumerate(options):
        sentences = [_sentence(option)]
        # "Heinz" for "Heinz Ketchup" when the other one is "Curry Ketchup"
        others = set().union(*(w for j, w in enumerate(words) if j != i)) if len(words) > 1 else set()
        sentences += [w for w in words[i] - common - others if len(w) > 2]
        out.append({"id": str(i), "sentences": list(dict.fromkeys(s for s in sentences if s))})
    return out


async def async_follow_up(hass: HomeAssistant, ask: dict[str, Any], answer_id: str | None, language: str | None, user_id: str | None, area_id: str | None):
    """Act on the answer: None (no answer, "no") does nothing."""
    from . import voice  # noqa: PLC0415

    lang = voice._lang(language or hass.config.language)
    text = voice.pick(voice._TEXT, lang)
    then = ask.get("then") or {}
    if answer_id in (None, "no"):
        return None
    if ask["kind"] == "choice":
        try:
            choice = ask["options"][int(answer_id)]
        except (ValueError, IndexError, TypeError):
            return None
        raw, name = then.get("raw") or "", then.get("name") or ""
        # keep the amount: "2 ketchup" → "2 Heinz Ketchup"
        product = raw.replace(name, choice, 1) if name and name in raw else choice
        return await voice.async_answer(hass, then["intent"], {**(then.get("slots") or {}), "product": product}, lang, user_id, area_id)
    if then.get("intent"):
        return await voice.async_answer(hass, then["intent"], then.get("slots") or {}, lang, user_id, area_id)
    if then.get("action") in ("plan_delete", "shop_add"):
        from .voice_household import async_follow_up_action  # noqa: PLC0415

        return await async_follow_up_action(hass, then, lang)
    if then.get("action") == "plan_today":
        from homeassistant.util import dt as dt_util  # noqa: PLC0415

        from .plan import async_get_plan  # noqa: PLC0415
        from .recipe_book import async_get_recipe_book  # noqa: PLC0415

        recipe = next((r for r in (await async_get_recipe_book(hass)).as_list() if r["id"] == then.get("recipe_id")), None)
        await (await async_get_plan(hass)).async_add(
            dt_util.now().date(), then["title"], [], recipe_id=then.get("recipe_id"), ingredients=(recipe or {}).get("ingredients")
        )
        return voice.Answer(text["planned"](then["title"]), booked=True)
    return None


async def _wait_idle(hass: HomeAssistant, satellite: str) -> bool:
    """Until the satellite has spoken the first answer (its state is back to idle)."""
    await asyncio.sleep(IDLE_POLL_S)
    waited = IDLE_POLL_S
    while waited < IDLE_WAIT_S:
        state = hass.states.get(satellite)
        if state is None:
            return False
        if state.state == "idle":
            return True
        await asyncio.sleep(IDLE_POLL_S)
        waited += IDLE_POLL_S
    return False


async def async_ask(hass: HomeAssistant, satellite: str, ask: dict[str, Any], language: str | None, user_id: str | None, area_id: str | None) -> None:
    from . import voice  # noqa: PLC0415

    lang = voice._lang(language or hass.config.language)
    text = voice.pick(voice._TEXT, lang)
    if not await _wait_idle(hass, satellite):
        return
    try:
        response = await hass.services.async_call(
            SATELLITE,
            "ask_question",
            {"entity_id": satellite, "question": ask["question"], "preannounce": False, "answers": answers_for(ask, text)},
            blocking=True,
            return_response=True,
        )
    except (HomeAssistantError, ValueError) as err:
        _LOGGER.debug("No answer from %s: %s", satellite, err)
        return
    answer = await async_follow_up(hass, ask, (response or {}).get("id"), lang, user_id, area_id)
    if answer is None or not answer.speech:
        return
    try:
        await hass.services.async_call(SATELLITE, "announce", {"entity_id": satellite, "message": answer.speech, "preannounce": False}, blocking=True)
    except HomeAssistantError as err:
        _LOGGER.debug("Could not say the answer on %s: %s", satellite, err)


def async_start_question(hass: HomeAssistant, satellite: str, answer, language: str | None, user_id: str | None, area_id: str | None) -> str:
    """Start the follow-up on the satellite in the background; returns what to say first."""
    if not can_ask(hass, satellite):
        return answer.speech
    ask = answer.ask
    hass.async_create_background_task(async_ask(hass, satellite, ask, language, user_id, area_id), f"larder voice question {satellite}")
    # a choice: the first answer only says that there are several, the satellite asks which
    return (ask.get("several") or answer.speech) if ask["kind"] == "choice" else answer.speech
