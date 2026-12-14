"""7.5 (Block 90, #369, #370): follow-up questions on satellites, the speaker's area."""

from custom_components.larder.voice_dialog import answers_for, area_of, satellite_of
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.helpers import device_registry as dr, entity_registry as er

from .test_recipes import auto_enable_custom_integrations  # noqa: F401
from .test_voice import _home, _say


def _satellite(hass: HomeAssistant, area_id: str | None, answer: str | None = "yes"):
    """A fake Voice PE: answers the question with `answer`, records what it announces."""
    asked, said = [], []
    config_entry_id = next(iter(hass.config_entries.async_entries("larder"))).entry_id
    device = dr.async_get(hass).async_get_or_create(config_entry_id=config_entry_id, identifiers={("test", "voice_pe")}, name="Voice PE")
    if area_id:
        dr.async_get(hass).async_update_device(device.id, area_id=area_id)
    er.async_get(hass).async_get_or_create("assist_satellite", "test", "voice_pe", device_id=device.id, suggested_object_id="kueche")
    hass.states.async_set("assist_satellite.kueche", "idle", {"supported_features": 3})

    async def ask_question(call: ServiceCall):
        asked.append(dict(call.data))
        return {"id": answer, "sentence": answer or ""}

    async def announce(call: ServiceCall):
        said.append(call.data["message"])

    hass.services.async_register("assist_satellite", "ask_question", ask_question, supports_response=SupportsResponse.ONLY)
    hass.services.async_register("assist_satellite", "announce", announce)
    return device, asked, said


def test_answers_for_the_satellite() -> None:
    text = {"yes": ["ja", "ja bitte"], "no": ["nein"]}
    assert answers_for({"kind": "yes_no"}, text) == [{"id": "yes", "sentences": ["ja", "ja bitte"]}, {"id": "no", "sentences": ["nein"]}]
    choice = answers_for({"kind": "choice", "options": ["Heinz Ketchup", "Curry-Ketchup (scharf)"]}, text)
    assert choice[0] == {"id": "0", "sentences": ["heinz ketchup", "heinz"]} and choice[1]["sentences"][0] == "curry ketchup scharf"
    assert "heinz" in choice[0]["sentences"] and "curry" in choice[1]["sentences"]


async def test_questions_in_the_answer(hass: HomeAssistant, hass_ws_client) -> None:
    await _home(hass, hass_ws_client)
    # several: which one
    out = await _say(hass, "used_up", product="2 Ketchup")
    assert out["ask"]["kind"] == "choice" and out["ask"]["options"] == ["Curry Ketchup", "Heinz Ketchup"]
    assert out["ask"]["question"] == "Welches: Curry Ketchup oder Heinz Ketchup?"
    # the last one: the question comes with the answer (an automation or a phone can use it)
    out = await _say(hass, "used_up", product="Curry Ketchup")
    assert out["speech"] == "Okay, Curry Ketchup ist ausgebucht. Das war das letzte."
    assert out["ask"] == {"kind": "yes_no", "question": "Auf die Einkaufsliste?", "then": {"intent": "LarderAddToShoppingList", "slots": {"product": "Curry Ketchup"}}}
    assert "ask" not in await _say(hass, "used_up", product="Joghurt")  # 2 left


async def test_follow_up_on_a_satellite(hass: HomeAssistant, hass_ws_client) -> None:
    todo, fridge, _cellar = await _home(hass, hass_ws_client)
    _device, asked, said = _satellite(hass, fridge.id)
    out = await _say(hass, "used_up", product="Curry Ketchup", satellite="assist_satellite.kueche")
    assert out["asking"] is True and out["speech"].endswith("Das war das letzte.")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert asked[0]["question"] == "Auf die Einkaufsliste?" and asked[0]["preannounce"] is False
    assert asked[0]["answers"][0] == {"id": "yes", "sentences": ["ja", "ja bitte", "gerne", "okay", "ok", "mach das", "bitte", "klar", "jawohl"]}
    assert said == ["Okay, Curry Ketchup steht auf der Einkaufsliste."] and "Curry Ketchup" in todo.open()


async def test_choice_on_a_satellite_keeps_the_amount(hass: HomeAssistant, hass_ws_client) -> None:
    await _home(hass, hass_ws_client)
    _device, asked, said = _satellite(hass, None, answer="1")
    out = await _say(hass, "used_up", product="2 Ketchup", satellite="assist_satellite.kueche")
    assert out["speech"] == "Ich habe mehrere Ketchup."
    await hass.async_block_till_done(wait_background_tasks=True)
    assert asked[0]["question"] == "Welches: Curry Ketchup oder Heinz Ketchup?"
    assert "heinz" in asked[0]["answers"][1]["sentences"]
    assert said == ["Okay, 2 Heinz Ketchup ausgebucht. Das waren die letzten."]


async def test_no_answer_or_no_does_nothing_and_a_phone_is_not_asked(hass: HomeAssistant, hass_ws_client) -> None:
    todo, _fridge, _cellar = await _home(hass, hass_ws_client)
    _device, asked, said = _satellite(hass, None, answer="no")
    await _say(hass, "used_up", product="Curry Ketchup", satellite="assist_satellite.kueche")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert asked and not said and "Curry Ketchup" not in todo.open()
    # a satellite that cannot start a conversation: one sentence, no question
    hass.states.async_set("assist_satellite.kueche", "idle", {"supported_features": 1})
    out = await _say(hass, "used_up", product="Heinz Ketchup", satellite="assist_satellite.kueche")
    assert "asking" not in out


async def test_cook_today_plans_on_yes(hass: HomeAssistant, hass_ws_client) -> None:
    from custom_components.larder.plan import async_get_plan  # noqa: PLC0415
    from homeassistant.util import dt as dt_util  # noqa: PLC0415

    from .test_disposable import _ws  # noqa: PLC0415

    await _home(hass, hass_ws_client)
    await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Joghurt mit Ketchup", ingredients=["Joghurt", "Heinz Ketchup"])
    _satellite(hass, None)
    out = await _say(hass, "cook_today", satellite="assist_satellite.kueche")
    assert out["ask"]["then"]["action"] == "plan_today" and out["asking"]
    await hass.async_block_till_done(wait_background_tasks=True)
    plans = (await async_get_plan(hass)).list()
    assert [p["title"] for p in plans] == ["Joghurt mit Ketchup"] and plans[0]["date"] == dt_util.now().date().isoformat()
    assert plans[0]["ingredients"] == ["Joghurt", "Heinz Ketchup"]


async def test_here_is_the_speakers_area(hass: HomeAssistant, hass_ws_client) -> None:
    _todo, fridge, cellar = await _home(hass, hass_ws_client)
    device, _asked, _said = _satellite(hass, fridge.id)
    assert satellite_of(hass, None, device.id) == "assist_satellite.kueche"
    assert area_of(hass, device.id) == fridge.id and area_of(hass, None, "assist_satellite.kueche") == fridge.id
    out = await _say(hass, "in_place", place="here", device_id=device.id)
    assert out["speech"] == "Kühlschrank: Curry Ketchup und Joghurt (3)."
    assert (await _say(hass, "in_place", place="hier"))["speech"].startswith("Ich weiß nicht, wo dieser Lautsprecher steht")
    out = await _say(hass, "expiring", place="here", device_id=device.id)
    assert out["ok"]
    # "put the butter here"
    out = await _say(hass, "put_away", product="Butter", place="hierher", satellite="assist_satellite.kueche")
    assert out["speech"].startswith("Okay, Butter eingeräumt – in Kühlschrank.")
    # bookings prefer the speaker's area: yoghurt in the cellar too
    await _say(hass, "put_away", product="Joghurt", place="Keller")
    dr.async_get(hass).async_update_device(device.id, area_id=cellar.id)
    await _say(hass, "used_up", product="Joghurt", device_id=device.id)
    have = (await _say(hass, "have", product="Joghurt"))["speech"]
    assert have == "Ja, Joghurt: 3 – in Kühlschrank."


async def test_intents_for_ai_agents_and_the_built_in_agent(hass: HomeAssistant, hass_ws_client) -> None:
    from homeassistant.core import Context  # noqa: PLC0415
    from homeassistant.helpers import intent  # noqa: PLC0415

    todo, fridge, _cellar = await _home(hass, hass_ws_client)
    # an AI agent: the question at the end keeps its conversation open
    res = await intent.async_handle(hass, "openai_conversation", "LarderUsedUp", {"product": {"value": "Curry Ketchup"}}, language="de", context=Context())
    assert res.speech["plain"]["speech"] == "Okay, Curry Ketchup ist ausgebucht. Das war das letzte. Auf die Einkaufsliste?"
    # the built-in agent on a satellite: the satellite asks, "here" is its area
    device, asked, said = _satellite(hass, fridge.id)
    res = await intent.async_handle(
        hass, "conversation", "LarderUsedUp", {"product": {"value": "Heinz Ketchup"}}, language="de", context=Context(),
        device_id=device.id, satellite_id="assist_satellite.kueche",
    )
    assert res.speech["plain"]["speech"] == "Okay, Heinz Ketchup ist ausgebucht. Noch 1 da."
    res = await intent.async_handle(
        hass, "conversation", "LarderUsedUp", {"product": {"value": "Heinz Ketchup"}}, language="de", context=Context(),
        device_id=device.id, satellite_id="assist_satellite.kueche",
    )
    assert res.speech["plain"]["speech"].endswith("Das war das letzte.")
    await hass.async_block_till_done(wait_background_tasks=True)
    assert said == ["Okay, Heinz Ketchup steht auf der Einkaufsliste."] and "Heinz Ketchup" in todo.open()
    res = await intent.async_handle(hass, "conversation", "LarderInPlace", {"place": {"value": "hier"}}, language="de", context=Context(), device_id=device.id)
    assert res.speech["plain"]["speech"] == "Kühlschrank: Joghurt (3)."
