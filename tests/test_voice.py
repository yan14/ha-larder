"""7.0 (Block 85, #4, #348–#350): Larder by voice – intents for AI agents, the action and the blueprints."""

from datetime import timedelta
from importlib.util import find_spec
from pathlib import Path
import shutil

import pytest
import yaml

from custom_components.larder.const import DOMAIN
from custom_components.larder.voice import ALL_INTENTS, clean_name, match, spoken_date
from homeassistant.core import Context, HomeAssistant
from homeassistant.helpers import area_registry as ar, intent
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .test_block29 import _list
from .test_recipes import _fill, _options, _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs

ROOT = Path(__file__).parents[1]


async def _say(hass: HomeAssistant, what: str, user_id: str | None = None, **slots) -> dict:
    return await hass.services.async_call(
        DOMAIN, "voice", {"intent": what, **slots}, blocking=True, return_response=True, context=Context(user_id=user_id)
    )


async def _home(hass: HomeAssistant, hass_ws_client, language: str = "de"):
    hass.config.language = language
    todo = await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _setup(hass, "BBBB")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    areas = ar.async_get(hass)
    fridge, cellar = areas.async_create("Kühlschrank"), areas.async_create("Keller")
    await _fill(hass, "AAAA", "Chili con Carne", 2)
    await _packs(hass, hass_ws_client, [{"content": "Heinz Ketchup", "quantity": 2, "unit": "pieces"}], cellar.id, "Regal")
    await _packs(hass, hass_ws_client, [{"content": "Curry Ketchup", "quantity": 1, "unit": "pieces"}], fridge.id, "Tür")
    await _packs(hass, hass_ws_client, [{"content": "Joghurt", "quantity": 3, "unit": "pieces"}], fridge.id)
    return todo, fridge, cellar


def test_names_as_spoken() -> None:
    assert clean_name("den Joghurt") == "Joghurt"
    assert clean_name("the eggs?") == "eggs"
    assert clean_name("du lait") == "lait"
    assert clean_name("l'huile") == "huile"
    assert clean_name("de melk") == "melk"
    rows = [
        {"content": c, "group": g}
        for c, g in (("Heinz Ketchup", None), ("Curry Ketchup", None), ("Vollmilch", "Milch"), ("H-Milch", "Milch"), ("Joghurt", None))
    ]
    assert [r["content"] for r in match(rows, "Joghurts")[0]] == ["Joghurt"]  # close spelling
    found, ask = match(rows, "Ketchup")
    assert ask == ["Curry Ketchup", "Heinz Ketchup"]  # several products: ask back
    found, ask = match(rows, "Milch")
    assert ask == [] and {r["content"] for r in found} == {"Vollmilch", "H-Milch"}  # the group: no question
    assert match(rows, "curry ketchup")[0][0]["content"] == "Curry Ketchup"
    assert match(rows, "Senf") == ([], [])


def test_spoken_dates() -> None:
    year = dt_util.now().year
    assert spoken_date(f"{year}-12-14", "de") == "14. Dezember"
    assert spoken_date(f"{year}-12-14", "en") == "December 14"
    assert spoken_date(f"{year}-12-14", "fr") == "14 décembre"
    assert spoken_date(f"{year + 1}-01-02", "nl") == f"2 januari {year + 1}"


async def test_questions(hass: HomeAssistant, hass_ws_client) -> None:
    await _home(hass, hass_ws_client)
    out = await _say(hass, "have", product="noch Joghurt")
    assert out["speech"] == "Ja, Joghurt: 3 – in Kühlschrank." and out["ok"]
    out = await _say(hass, "have", product="Senf")
    assert out["speech"] == "Nein, Senf habe ich im Vorrat nicht gefunden." and not out["ok"]
    out = await _say(hass, "where", product="den Ketchup")
    assert out["speech"] == "Ketchup: 2 in Keller, Regal und 1 in Kühlschrank, Tür."
    out = await _say(hass, "have", product="Chili con Carne")
    assert out["speech"].startswith("Ja, Chili con Carne – in ") and out["speech"].endswith("Das erste läuft in 2 Tagen ab.")
    out = await _say(hass, "container", container="AAAA")
    until = spoken_date(dt_util.now().date() + timedelta(days=2), "de")
    assert out["speech"] == f"In Dose AAAA ist Chili con Carne, haltbar bis {until}."
    assert (await _say(hass, "container", container="Dose BBBB"))["speech"] == "Dose BBBB ist leer."
    assert (await _say(hass, "container", container="7"))["speech"] == "Einen Behälter 7 kenne ich nicht."
    assert "Chili con Carne" in (await _say(hass, "expiring"))["speech"]
    assert (await _say(hass, "cook_today"))["speech"].startswith("Geplant ist nichts. Bald verbraucht werden sollte: Chili con Carne")
    assert (await _say(hass, "running_low"))["speech"] == "Nichts ist unter dem Mindestbestand."
    assert (await _say(hass, "have"))["speech"] == "Das habe ich nicht verstanden. Sag bitte den Namen dazu."


async def test_bookings_with_journal_and_undo(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    todo, _fridge, _cellar = await _home(hass, hass_ws_client)
    out = await _say(hass, "used_up", hass_admin_user.id, product="den Joghurt")
    assert out["speech"] == "Okay, Joghurt ist ausgebucht. Noch 2 da." and out["booked"]
    # unclear: asked back, nothing booked
    out = await _say(hass, "thrown_away", product="Ketchup")
    assert out["speech"] == "Welches meinst du: Curry Ketchup oder Heinz Ketchup? Sag bitte den ganzen Namen."
    assert out["choices"] == ["Curry Ketchup", "Heinz Ketchup"] and not out["booked"]
    out = await _say(hass, "opened", product="Heinz Ketchup")
    assert out["speech"].startswith("Okay, Heinz Ketchup ist angebrochen")
    out = await _say(hass, "thrown_away", product="Curry Ketchup")
    assert out["speech"] == "Okay, Curry Ketchup ist als weggeworfen gebucht."
    out = await _say(hass, "add_to_list", product="Butter")
    assert out["speech"] == "Okay, Butter steht auf der Einkaufsliste." and todo.open() == ["Butter"]
    assert (await _say(hass, "add_to_list", product="Butter"))["speech"] == "Butter steht schon auf der Einkaufsliste."
    assert (await _say(hass, "shopping_list"))["speech"].endswith("Butter")
    out = await _say(hass, "fill", container="BBBB", content="Linsensuppe")
    assert out["speech"].startswith("Okay, Dose BBBB ist mit Linsensuppe gefüllt") and out["booked"]
    assert (await _say(hass, "fill", container="AAAA", content="Reis"))["speech"] == "Dose AAAA ist nicht leer, darin ist Chili con Carne."
    # the journal: by voice, with the person, and undo works
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/journal"})
    entries = (await client.receive_json())["result"]["records"]
    voice = [e for e in entries if e.get("via") == "voice"]
    assert {e["kind"] for e in voice} >= {"eaten", "thrown", "opened", "added"}
    eaten = next(e for e in voice if e["kind"] == "eaten")
    assert eaten["user_id"] == hass_admin_user.id
    await client.send_json({"id": 2, "type": f"{DOMAIN}/journal_undo", "record_id": eaten["id"]})
    undo = await client.receive_json()
    assert undo["success"], undo
    assert (await _say(hass, "have", product="Joghurt"))["speech"] == "Ja, Joghurt: 3 – in Kühlschrank."


@pytest.mark.parametrize(
    ("language", "expected"),
    [
        ("en", "Yes, Yoghurt: 3 – in Kühlschrank."),
        ("fr", "Oui, Yoghurt : 3 – dans Kühlschrank."),
        ("nl", "Ja, Yoghurt: 3 – in Kühlschrank."),
    ],
)
async def test_other_languages(hass: HomeAssistant, hass_ws_client, language, expected) -> None:
    hass.config.language = language
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [{"content": "Yoghurt", "quantity": 3, "unit": "pieces"}], fridge.id)
    assert (await _say(hass, "have", product="the yoghurt" if language == "en" else "Yoghurt"))["speech"] == expected


async def test_intents_for_ai_agents(hass: HomeAssistant, hass_ws_client) -> None:
    """Every AI conversation agent with Assist control gets the intents as tools – with a description and slots."""
    await _home(hass, hass_ws_client, "en")
    handlers = {h.intent_type: h for h in intent.async_get(hass)}
    for intent_type in ALL_INTENTS:
        assert handlers[intent_type].description
    response = await intent.async_handle(
        hass, "test", "LarderWhere", {"product": {"value": "Joghurt"}}, language="en", assistant="conversation"
    )
    assert response.speech["plain"]["speech"] == "Joghurt: in Kühlschrank."
    response = await intent.async_handle(hass, "test", "LarderUsedUp", {"product": {"value": "Joghurt"}}, language="en")
    assert response.speech["plain"]["speech"] == "Okay, Joghurt is booked out. 2 left."
    from homeassistant.helpers import llm  # noqa: PLC0415

    assert await async_setup_component(hass, "homeassistant", {})
    if find_spec("homeassistant.components.llm"):  # newer versions of Home Assistant
        assert await async_setup_component(hass, "llm", {})
    api = await llm.async_get_api(hass, "assist", llm.LLMContext("test", None, "en", None, None))
    names = {tool.name.removeprefix("larder__") for tool in api.tools}
    assert set(ALL_INTENTS) <= names
    if find_spec("homeassistant.components.llm"):  # 7.38.1: offered by llm.py
        from custom_components.larder.llm import READ_ONLY  # noqa: PLC0415

        assert READ_ONLY < set(ALL_INTENTS)
        tools = {tool.name: tool for tool in api.tools}
        assert tools["larder__LarderHave"].annotations.read_only and not tools["larder__LarderUsedUp"].annotations.read_only
        result = await tools["larder__LarderWhere"].async_call(
            hass, llm.ToolInput("larder__LarderWhere", {"product": "Joghurt"}), llm.LLMContext("test", Context(), "en", "conversation", None)
        )
        assert "Joghurt: in Kühlschrank." in str(result)


def _blueprint(path: Path) -> dict:
    class Loader(yaml.SafeLoader):
        pass

    Loader.add_constructor("!input", lambda loader, node: f"!input {node.value}")
    return yaml.load(path.read_text(encoding="utf-8"), Loader=Loader)  # noqa: S506 - our own file


def test_voice_blueprint_has_every_intent_in_four_languages() -> None:
    from custom_components.larder.voice import _SHORT  # noqa: PLC0415

    bp = _blueprint(ROOT / "blueprints/automation/larder/voice.yaml")
    ids = {t["id"] for t in bp["triggers"]}
    here = {f"{what}|here|{lang}" for what in ("in_place", "expiring", "put_away") for lang in ("de", "en", "fr", "nl")}
    assert ids == {f"{what}|{lang}" for what in _SHORT for lang in ("de", "en", "fr", "nl")} | here
    for trigger in bp["triggers"]:
        what = trigger["id"].split("|")[0]
        if "|here|" in trigger["id"]:  # 7.5 (#370): the place is the speaker's area, never spoken
            assert all("{place}" not in s for s in trigger["command"])
            continue
        for sentence in trigger["command"]:
            needs = {"product"} if what in ("have", "where", "used_up", "thrown_away", "opened", "add_to_list", "cook_amount",
                                            "put_away", "freeze", "thaw", "shelf_life", "plan_add", "plan_move", "changed",
                                            "charged", "battery_type", "battery_stock", "offer_for", "recipe_nutrition", "how_much") else set()
            needs |= {"day"} if what in ("plan_add", "plan_move", "shop_for") else set()
            needs |= {"place"} if what == "shop_list" else set()
            needs |= {"container"} if what in ("container", "fill") else set()
            needs |= {"content"} if what == "fill" else set()
            needs |= {"minutes"} if what == "cook_timer" else set()
            needs |= {"place"} if what == "in_place" else set()
            used = {s for s in ("product", "container", "content", "minutes", "place", "day") if f"{{{s}}}" in sentence}
            if what == "cooked":  # the dish is optional
                assert used <= {"product"}, sentence
                continue
            assert used - {"place"} == needs - {"place"} if what == "put_away" else used == needs, sentence


async def test_voice_blueprint_answers_through_assist(hass: HomeAssistant, hass_ws_client) -> None:
    # conversation (and intent) register HTTP views: before the test client starts the server
    assert await async_setup_component(hass, "homeassistant", {})
    assert await async_setup_component(hass, "conversation", {})
    await _home(hass, hass_ws_client)
    target = Path(hass.config.path("blueprints/automation/larder"))
    target.mkdir(parents=True, exist_ok=True)
    shutil.copy(ROOT / "blueprints/automation/larder/voice.yaml", target / "voice.yaml")
    assert await async_setup_component(
        hass, "automation", {"automation": [{"id": "voice", "alias": "voice", "use_blueprint": {"path": "larder/voice.yaml", "input": {}}}]}
    )
    await hass.async_block_till_done()
    from homeassistant.components import conversation  # noqa: PLC0415

    async def ask(text: str, language: str = "de") -> str:
        result = await conversation.async_converse(hass, text, None, Context(), language=language)
        return result.response.speech["plain"]["speech"]

    assert await ask("Haben wir noch Joghurt") == "Ja, Joghurt: 3 – in Kühlschrank."
    assert await ask("Wo ist der Curry Ketchup") == "Curry Ketchup: in Kühlschrank, Tür."
    assert await ask("Ich habe den Joghurt gegessen") == "Okay, Joghurt ist ausgebucht. Noch 2 da."
    assert (await ask("Fülle Dose BBBB mit Linsensuppe")).startswith("Okay, Dose BBBB ist mit Linsensuppe gefüllt")
    assert await ask("Is there any Joghurt left", "en") == "Yes, Joghurt: 2 – in Kühlschrank."


def test_speaker_blueprint() -> None:
    bp = _blueprint(ROOT / "blueprints/script/larder/speaker_answer.yaml")
    assert bp["blueprint"]["domain"] == "script"
    options = [o["value"] for o in bp["blueprint"]["input"]["question"]["selector"]["select"]["options"]]
    assert options == ["expiring", "running_low", "cook_today", "shopping_list"]
    assert bp["sequence"][0]["action"] == "larder.voice"


def test_voice_blueprint_is_generated(tmp_path) -> None:
    """The sentences live in scripts/voice_blueprint.py – the blueprint must be its current output."""
    import subprocess  # noqa: PLC0415
    import sys  # noqa: PLC0415

    out = tmp_path / "voice.yaml"
    subprocess.run([sys.executable, str(ROOT / "scripts/voice_blueprint.py"), str(out)], check=True)  # noqa: S603
    assert out.read_text(encoding="utf-8") == (ROOT / "blueprints/automation/larder/voice.yaml").read_text(encoding="utf-8")


@pytest.mark.parametrize(
    ("text", "expected", "slots"),
    [
        ("Haben wir noch Milch", "have|de", {"product": "Milch"}),
        ("Was ist in Dose 3", "container|de", {"container": "3"}),
        ("Fülle Dose 3 mit Chili con Carne", "fill|de", {"container": "3", "content": "Chili con Carne"}),
        ("Is there any milk left", "have|en", {"product": "milk"}),
        ("J'ai entamé le ketchup", "opened|fr", {"product": "le ketchup"}),
        ("Zet boter op de boodschappenlijst", "add_to_list|nl", {"product": "boter"}),
        # 7.1 (#356): the cooking mode
        ("Nächster Schritt", "cook_next|de", {}),
        ("Einen Schritt zurück", "cook_back|de", {}),
        ("Lies den Schritt noch mal vor", "cook_repeat|de", {}),
        ("Wie viel Mehl brauche ich", "cook_amount|de", {"product": "Mehl"}),
        ("Kochtimer 10 Minuten für Nudeln", "cook_timer|de", {"minutes": "10", "name": "Nudeln"}),
        ("Kochtimer zehn Minuten", "cook_timer|de", {"minutes": "zehn"}),
        ("How much flour do I need", "cook_amount|en", {"product": "flour"}),
        ("Cooking timer 12 minutes for pasta", "cook_timer|en", {"minutes": "12", "name": "pasta"}),
        ("Kooktimer 5 minuten voor pasta", "cook_timer|nl", {"minutes": "5", "name": "pasta"}),
        # 7.2 (#363–#368)
        ("Ich habe 2 Joghurts gegessen", "used_up|de", {"product": "2 Joghurts"}),
        ("Ich habe die Hälfte vom Chili gegessen", "used_up|de", {"product": "die Hälfte vom Chili"}),
        ("Was ist in Dose drei", "container|de", {"container": "drei"}),
        ("Ich habe Milch gekauft", "put_away|de", {"product": "Milch"}),
        ("Pack 2 Packungen Nudeln in den Keller", "put_away|de", {"product": "2 Packungen Nudeln", "place": "Keller"}),
        ("Was haben wir im Kühlschrank", "in_place|de", {"place": "Kühlschrank"}),
        ("Ich habe das Chili eingefroren", "freeze|de", {"product": "das Chili"}),
        ("Ich habe das Hackfleisch zum Auftauen rausgenommen", "thaw|de", {"product": "das Hackfleisch"}),
        ("Wie lange hält offene Sahne", "shelf_life|de", {"product": "offene Sahne"}),
        ("Mach das rückgängig", "undo|de", {}),
        ("I bought milk", "put_away|en", {"product": "milk"}),
        ("What do we have in the fridge", "in_place|en", {"place": "fridge"}),
        ("How long does opened cream keep", "shelf_life|en", {"product": "opened cream"}),
        ("Undo that", "undo|en", {}),
        ("J'ai congelé le chili", "freeze|fr", {"product": "le chili"}),
        ("Wat hebben we in de koelkast", "in_place|nl", {"place": "koelkast"}),
        # 7.6 (#371–#373)
        ("Was gibt es morgen", "plan_show|de", {}),
        ("Was essen wir am Freitag", "plan_show|de", {}),
        ("Was ist diese Woche geplant", "plan_show|de", {}),
        ("What's for dinner tomorrow", "plan_show|en", {}),
        ("Plane Lasagne für Freitag", "plan_add|de", {"product": "Lasagne", "day": "Freitag"}),
        ("Plan lasagne for Friday", "plan_add|en", {"product": "lasagne", "day": "Friday"}),
        ("Schieb das Curry auf morgen", "plan_move|de", {"product": "das Curry", "day": "morgen"}),
        ("Wir haben gekocht", "cooked|de", {}),
        ("Ich habe die Lasagne gekocht", "cooked|de", {"product": "die Lasagne"}),
        ("Füll die Woche", "plan_fill|de", {}),
        ("Fill the week", "plan_fill|en", {}),
        ("Was fehlt noch bei dm", "shop_list|de", {"place": "dm"}),
        ("What do we need at Aldi", "shop_list|en", {"place": "Aldi"}),
        ("Was brauche ich für Freitag", "shop_for|de", {"day": "Freitag"}),
        ("Milch ist im Wagen", "put_away|de", {"product": "Milch"}),
        ("Milk is in the cart", "put_away|en", {"product": "Milk"}),
        ("Wasserfilter gewechselt", "changed|de", {"product": "Wasserfilter"}),
        ("Ich habe die Batterien der Fernbedienung getauscht", "changed|de", {"product": "die Batterien der Fernbedienung"}),
        ("Bohrer-Akku geladen", "charged|de", {"product": "Bohrer-Akku"}),
        ("Welche Batterien braucht der Rauchmelder", "battery_type|de", {"product": "der Rauchmelder"}),
        ("Wie viele AA Batterien haben wir", "battery_stock|de", {"product": "AA"}),
        ("Haben wir noch AA-Batterien", "have|de", {"product": "AA-Batterien"}),
        ("Which batteries does the smoke detector need", "battery_type|en", {"product": "the smoke detector"}),
        ("Qu'est-ce qu'on mange demain", "plan_show|fr", {}),
        ("Wat eten we morgen", "plan_show|nl", {}),
    ],
)
def test_sentences_match(text, expected, slots) -> None:
    """The blueprint's sentences as Assist reads them (hassil, the library of Home Assistant's conversation agent)."""
    hassil = pytest.importorskip("hassil")
    found = _recognize(hassil, text)
    assert {name for name, _ in found} == {expected}, found
    assert any(all(f.get(k, "").casefold() == v.casefold() for k, v in slots.items()) for _, f in found), found


@pytest.mark.parametrize(
    "text",
    ["Wie viel Uhr ist es", "Wie viel Grad ist es draußen", "Wie lange noch", "Weiter", "Timer 10 Minuten", "What time is it",
     "How much is the fish", "Ist das Fenster offen", "Das Fenster ist geöffnet", "Stelle einen Timer auf 5 Minuten",
     "Was steht im Kalender", "Was ist im Wohnzimmer an", "What's on the calendar",
     "Wie wird das Wetter morgen", "What's the weather tomorrow", "Was steht diese Woche im Kalender", "Wie spät ist es morgen in Tokio"],
)
def test_sentences_leave_home_assistant_alone(text) -> None:
    """Triggers win over Home Assistant's own sentences – Larder must not catch time, weather, timers or windows."""
    hassil = pytest.importorskip("hassil")
    assert _recognize(hassil, text) == []


def _recognize(hassil, text: str) -> list[tuple[str, dict[str, str]]]:
    bp = _blueprint(ROOT / "blueprints/automation/larder/voice.yaml")
    data = {
        "language": "xx",
        "intents": {t["id"]: {"data": [{"sentences": t["command"]}]} for t in bp["triggers"]},
        "lists": {name: {"wildcard": True} for name in ("product", "container", "content", "minutes", "name", "place", "day")},
    }
    intents = hassil.Intents.from_dict(data)
    return [
        (r.intent.name, {k: str(v.value).strip() for k, v in r.entities.items()})
        for r in hassil.recognize_all(text, intents)
    ]
