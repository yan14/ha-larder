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

from homeassistant.core import HomeAssistant, callback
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


async def async_ask(hass: HomeAssistant, satellite: str, ask: dict[str, Any], language: str | None, user_id: str | None, area_id: str | None,
                    qid: str | None = None) -> None:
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
    if qid is not None and take_question(hass, qid) is None:
        return  # 7.13 (#387): already answered in the kitchen view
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
    qid = register_question(hass, ask, language, user_id, area_id, satellite)  # 7.13 (#387): also answerable by tapping
    hass.async_create_background_task(async_ask(hass, satellite, ask, language, user_id, area_id, qid), f"larder voice question {satellite}")
    # a choice: the first answer only says that there are several, the satellite asks which
    return (ask.get("several") or answer.speech) if ask["kind"] == "choice" else answer.speech


# ----- 7.13 (#387): open follow-up questions, also answered by tapping in the kitchen view -----

QUESTION_SECONDS = 90  # a question is open this long (the satellite listens about as long)
DATA_QUESTIONS = "voice_questions"
DATA_QUESTION_LISTENERS = "voice_question_listeners"


def _questions(hass: HomeAssistant) -> dict[str, dict[str, Any]]:
    from .const import DOMAIN  # noqa: PLC0415

    return hass.data.setdefault(DOMAIN, {}).setdefault(DATA_QUESTIONS, {})


def open_questions(hass: HomeAssistant) -> list[dict[str, Any]]:
    """What the kitchen view shows: question, kind, options and when it ends."""
    return [
        {"id": qid, "question": q["ask"]["question"], "kind": q["ask"]["kind"], "options": list(q["ask"].get("options") or []), "until": q["until"]}
        for qid, q in sorted(_questions(hass).items(), key=lambda kv: kv[1]["until"])
    ]


def _changed(hass: HomeAssistant) -> None:
    from .const import DOMAIN  # noqa: PLC0415

    for listener in list(hass.data.get(DOMAIN, {}).get(DATA_QUESTION_LISTENERS, [])):
        listener(open_questions(hass))


def register_question(hass: HomeAssistant, ask: dict[str, Any], language: str | None, user_id: str | None, area_id: str | None,
                      satellite: str | None = None) -> str:
    """Remember an open follow-up question; it ends after QUESTION_SECONDS or with the first answer."""
    from uuid import uuid4  # noqa: PLC0415

    from homeassistant.helpers.event import async_call_later  # noqa: PLC0415
    from homeassistant.util import dt as dt_util  # noqa: PLC0415

    qid = uuid4().hex[:12]
    until = (dt_util.utcnow().timestamp() + QUESTION_SECONDS) * 1000
    questions = _questions(hass)
    # one question at a time per satellite (a new one replaces the old one)
    for old in [k for k, q in questions.items() if satellite and q.get("satellite") == satellite]:
        questions.pop(old, None)
    questions[qid] = {"ask": ask, "language": language, "user_id": user_id, "area_id": area_id, "satellite": satellite, "until": until}

    @callback
    def expire(_now: Any) -> None:
        if questions.pop(qid, None) is not None:
            _changed(hass)

    async_call_later(hass, QUESTION_SECONDS, expire)
    _changed(hass)
    return qid


def take_question(hass: HomeAssistant, qid: str | None) -> dict[str, Any] | None:
    """The question, once: whoever answers first (satellite or tablet) wins."""
    found = _questions(hass).pop(qid, None) if qid else None
    if found is not None:
        _changed(hass)
    return found


async def async_answer_question(hass: HomeAssistant, qid: str, answer_id: str) -> dict[str, Any] | None:
    """A tap in the kitchen view: act like the spoken answer; the satellite says the result when there is one."""
    question = take_question(hass, qid)
    if question is None:
        return None
    answer = await async_follow_up(hass, question["ask"], answer_id, question["language"], question["user_id"], question["area_id"])
    speech = answer.speech if answer is not None else ""
    satellite = question.get("satellite")
    if speech and satellite and hass.services.has_service(SATELLITE, "announce"):
        try:
            await hass.services.async_call(SATELLITE, "announce", {"entity_id": satellite, "message": speech, "preannounce": False}, blocking=False)
        except HomeAssistantError:
            pass
    return {"speech": speech, "booked": bool(answer and answer.booked)}


def async_setup_question_ws(hass: HomeAssistant) -> None:
    """`larder/voice_questions_subscribe` (open questions, live) and `larder/voice_question_answer` (a tap)."""
    import voluptuous as vol  # noqa: PLC0415

    from homeassistant.components import websocket_api  # noqa: PLC0415
    from homeassistant.core import callback  # noqa: PLC0415

    from .const import DOMAIN  # noqa: PLC0415

    @websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/voice_questions_subscribe"})
    @callback
    def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
        listeners = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_QUESTION_LISTENERS, [])

        @callback
        def send(questions: list[dict[str, Any]]) -> None:
            connection.send_message(websocket_api.event_message(msg["id"], {"questions": questions}))

        listeners.append(send)

        @callback
        def unsubscribe() -> None:
            if send in listeners:
                listeners.remove(send)

        connection.subscriptions[msg["id"]] = unsubscribe
        connection.send_result(msg["id"])
        send(open_questions(hass))

    @websocket_api.websocket_command(
        {
            vol.Required("type"): f"{DOMAIN}/voice_question_answer",
            vol.Required("question_id"): vol.All(str, vol.Length(min=1, max=40)),
            vol.Required("answer"): vol.All(str, vol.Length(min=1, max=10)),
        }
    )
    @websocket_api.async_response
    async def ws_answer(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
        result = await async_answer_question(hass, msg["question_id"], msg["answer"])
        if result is None:
            connection.send_error(msg["id"], "question_gone", "the question was already answered or has ended")
            return
        connection.send_result(msg["id"], result)

    websocket_api.async_register_command(hass, ws_subscribe)
    websocket_api.async_register_command(hass, ws_answer)
