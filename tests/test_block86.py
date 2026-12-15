"""7.1 (Block 86, #351/#356/#357/#358): cooking in the kitchen."""

from datetime import timedelta

from pytest_homeassistant_custom_component.common import async_capture_events, async_fire_time_changed

from custom_components.larder.cooking_mode import EVENT_TIMER, get_cooking, step_timers
from custom_components.larder.kitchen import celsius_in, nice, substitute_set, substitutes_for, to_metric
from custom_components.larder.product_units import scale_line
from custom_components.larder.recipe_book import async_get_recipe_book
from homeassistant.core import Context, HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _fill, _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs

# ----- #358: units and rounding -----


def test_us_units_become_metric() -> None:
    assert to_metric("2 cups flour") == ("250 g flour", "2 cups flour")
    assert to_metric("1 cup sugar") == ("200 g sugar", "1 cup sugar")
    assert to_metric("1 cup milk") == ("250 ml milk", "1 cup milk")  # 240 ml → 250 ml
    assert to_metric("1/2 cup butter") == ("115 g butter", "1/2 cup butter")  # 113.5 g
    assert to_metric("8 oz cheddar") == ("225 g cheddar", "8 oz cheddar")
    assert to_metric("1 lb ground beef") == ("450 g ground beef", "1 lb ground beef")
    assert to_metric("2 sticks butter") == ("225 g butter", "2 sticks butter")
    assert to_metric("1 1/2 cups water") == ("350 ml water", "1 1/2 cups water")
    assert to_metric("2 tbsp olive oil") == ("2 tbsp olive oil", None)  # spoons stay spoons
    assert to_metric("500 g Mehl") == ("500 g Mehl", None)
    assert celsius_in("Bake at 350°F for 20 minutes") == "Bake at 175 °C (350 °F) for 20 minutes"
    assert celsius_in("Preheat to 425 F") == "Preheat to 220 °C (425 °F)"
    assert celsius_in("Room 21 °C") == "Room 21 °C"


def test_rounding_like_a_cook() -> None:
    assert scale_line("4 Eier", 1 / 3) == "1 Eier"  # 1.33 eggs → 1
    assert scale_line("1 Ei", 0.25) == "1 Ei"  # never less than one
    assert scale_line("3 Eier", 0.5) == "2 Eier"  # 1.5 → 2
    assert scale_line("200 ml Sahne", 1.185) == "250 ml Sahne"  # 237 ml → 250 ml
    assert scale_line("125 g Butter", 1 / 3) == "40 g Butter"  # 41.7 g
    assert scale_line("3 EL Öl", 1 / 3) == "1 EL Öl"
    assert scale_line("1 TL Salz", 0.75) == "1 TL Salz"  # 0.75 → 1 (halves)
    assert scale_line("1 TL Salz", 0.5) == "0,5 TL Salz"
    assert scale_line("500 g Hackfleisch", 0.5) == "250 g Hackfleisch"
    assert nice(6.3, "g") == 6.5 and nice(1234, "ml") == 1250


# ----- #357: substitutes -----


def test_substitutes_from_stock() -> None:
    assert "crème fraîche" in substitute_set("200 ml Sahne")
    assert substitute_set("frische Hefe") == substitute_set("Trockenhefe")
    assert substitute_set("Salz") is None
    items = [
        {"cc": "A", "content": "Crème fraîche", "days_left": 2},
        {"cc": "B", "content": "Schmand", "days_left": 9},
        {"cc": "C", "content": "Gouda"},
        {"cc": "D", "content": "Trockenhefe", "days_left": 200},
    ]
    found = substitutes_for("Sahne", items)
    assert [s["item"]["content"] for s in found] == ["Crème fraîche", "Schmand"]  # what expires first first
    yeast = substitutes_for("frische Hefe", items, lang="de")
    assert yeast[0]["item"]["content"] == "Trockenhefe" and "2 Päckchen Trockenhefe" in yeast[0]["note"]
    assert substitutes_for("Sahne", items, exclude={"A"})[0]["item"]["content"] == "Schmand"


async def test_cook_check_offers_substitutes(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    await _packs(hass, hass_ws_client, [{"content": "Crème fraîche", "quantity": 1, "unit": "pieces"}], fridge.id)
    book = await async_get_recipe_book(hass)
    recipe = await book.async_save(title="Pasta", ingredients=["200 ml Sahne", "1 cup flour", "Salz"], steps=["Bake at 350°F for 20 minutes"])
    res = (await _ws(hass, hass_ws_client, type="larder/cook_check", recipe_id=recipe["id"]))["result"]
    cream = res["ingredients"][0]
    assert cream["matches"] == [] and cream["substitutes"][0]["content"] == "Crème fraîche"
    assert "_subs" not in cream
    assert res["ingredients"][1]["line"] == "125 g flour"
    info = (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=recipe["id"]))["result"]
    assert info["parts"][1] == {"line": "125 g flour", "original": "1 cup flour"}
    assert info["steps"] == ["Bake at 175 °C (350 °F) for 20 minutes"]


# ----- #351/#356: the cooking mode -----


def test_step_timers() -> None:
    assert step_timers("20 Minuten köcheln lassen") == [{"seconds": 1200, "label": "20 Minuten"}]
    assert step_timers("10–12 min backen") == [{"seconds": 600, "label": "10–12 min"}]
    assert step_timers("1 Stunde ruhen, dann 15 Minuten backen") == [
        {"seconds": 3600, "label": "1 Stunde"},
        {"seconds": 900, "label": "15 Minuten"},
    ]
    assert step_timers("Simmer for 45 mins") == [{"seconds": 2700, "label": "45 mins"}]
    assert step_timers("Laisser reposer 2 heures") == [{"seconds": 7200, "label": "2 heures"}]
    assert step_timers("2 Eier verquirlen") == []


async def _cooking(hass: HomeAssistant, hass_ws_client):
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    book = await async_get_recipe_book(hass)
    recipe = await book.async_save(
        title="Nudeln mit Soße",
        ingredients=["400 g Nudeln", "200 ml Sahne", "Portionen: 4"],
        steps=["Wasser aufsetzen", "Nudeln 10 Minuten kochen", "Soße 5 Minuten köcheln"],
        servings=4,
    )
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": "larder/cooking_subscribe"})
    assert (await client.receive_json())["success"]
    assert (await client.receive_json())["event"] == {"session": None}
    await client.send_json({"id": 2, "type": "larder/cooking_start", "recipe_id": recipe["id"], "servings": 2})
    return client, recipe


async def test_cooking_session_steps_and_live_updates(hass: HomeAssistant, hass_ws_client) -> None:
    client, _recipe = await _cooking(hass, hass_ws_client)
    event = (await client.receive_json())["event"]["session"]
    started = (await client.receive_json())["result"]
    assert started["title"] == "Nudeln mit Soße" and started["servings"] == 2
    assert started["lines"] == ["200 g Nudeln", "100 ml Sahne"]
    assert started["steps"][1] == {"text": "Nudeln 10 Minuten kochen", "timers": [{"seconds": 600, "label": "10 Minuten"}], "ingredients": ["200 g Nudeln"]}
    assert event["step"] == 0
    await client.send_json({"id": 3, "type": "larder/cooking_step", "move": 1})
    assert (await client.receive_json())["event"]["session"]["step"] == 1
    assert (await client.receive_json())["result"]["step"] == 1
    # voice moves the same session – every open view follows
    out = await hass.services.async_call("larder", "voice", {"intent": "cook_next"}, blocking=True, return_response=True)
    assert out["speech"] == "Schritt 3 von 3: Soße 5 Minuten köcheln"
    assert (await client.receive_json())["event"]["session"]["step"] == 2
    out = await hass.services.async_call("larder", "voice", {"intent": "cook_next"}, blocking=True, return_response=True)
    assert out["speech"] == "Das war der letzte Schritt. Guten Appetit!"
    await client.receive_json()
    out = await hass.services.async_call("larder", "voice", {"intent": "cook_back"}, blocking=True, return_response=True)
    assert out["speech"] == "Schritt 2 von 3: Nudeln 10 Minuten kochen"
    await client.receive_json()
    out = await hass.services.async_call("larder", "voice", {"intent": "cook_amount", "product": "Sahne"}, blocking=True, return_response=True)
    assert out["speech"] == "100 ml Sahne."
    out = await hass.services.async_call("larder", "voice", {"intent": "cook_amount", "product": "Mehl"}, blocking=True, return_response=True)
    assert out["speech"] == "Mehl steht nicht im Rezept."
    await client.send_json({"id": 4, "type": "larder/cooking_stop"})
    assert (await client.receive_json())["event"] == {"session": None}
    out = await hass.services.async_call("larder", "voice", {"intent": "cook_next"}, blocking=True, return_response=True)
    assert out["speech"].startswith("Gerade läuft kein Kochmodus")


async def test_named_timers_run_in_home_assistant(hass: HomeAssistant, hass_ws_client) -> None:
    client, _recipe = await _cooking(hass, hass_ws_client)
    await client.receive_json()
    await client.receive_json()
    events = async_capture_events(hass, EVENT_TIMER)
    out = await hass.services.async_call(
        "larder", "voice", {"intent": "cook_timer", "minutes": "zehn", "name": "Nudeln"}, blocking=True, return_response=True,
        context=Context(),
    )
    assert out["speech"] == "Timer Nudeln: 10 Minuten."
    await client.send_json({"id": 5, "type": "larder/cooking_timer", "seconds": 300, "name": "Soße"})
    while (msg := await client.receive_json()).get("id") != 5 or msg["type"] != "result":
        pass
    timers = [t for t in get_cooking(hass).state()["timers"]]
    assert [t["name"] for t in timers] == ["Nudeln", "Soße"]
    out = await hass.services.async_call("larder", "voice", {"intent": "cook_timer_left"}, blocking=True, return_response=True)
    assert out["speech"] == "Noch Nudeln 10 Minuten und Soße 5 Minuten."
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=301))
    await hass.async_block_till_done()
    assert [e.data for e in events] == [{"name": "Soße", "recipe": "Nudeln mit Soße", "message": "Der Timer Soße ist abgelaufen."}]
    state = get_cooking(hass).state()
    assert [t.get("done", False) for t in state["timers"]] == [False, True]
    # cancel
    nudeln = state["timers"][0]["id"]
    await client.send_json({"id": 6, "type": "larder/cooking_timer", "cancel": nudeln})
    while (msg := await client.receive_json()).get("id") != 6 or msg["type"] != "result":
        pass
    assert msg["result"] == {"cancelled": True}
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=700))
    await hass.async_block_till_done()
    assert len(events) == 1


async def test_cook_amount_follows_servings(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "en"
    await _setup(hass, "AAAA")
    await _fill(hass, "AAAA", "Gulasch", 3)
    book = await async_get_recipe_book(hass)
    recipe = await book.async_save(title="Cake", ingredients=["2 cups flour", "3 eggs"], steps=["Mix", "Bake 30 minutes"], servings=6)
    await get_cooking(hass).async_start(recipe, 2, None)
    out = await hass.services.async_call("larder", "voice", {"intent": "cook_amount", "product": "eggs"}, blocking=True, return_response=True)
    assert out["speech"] == "1 eggs."
    out = await hass.services.async_call("larder", "voice", {"intent": "cook_amount", "product": "flour"}, blocking=True, return_response=True)
    assert out["speech"] == "85 g flour."  # 2 cups = 250 g, a third → 83 g → 85 g (steps of 5 g below 200 g)


def test_cooking_timer_blueprint() -> None:
    from pathlib import Path  # noqa: PLC0415

    from .test_voice import _blueprint  # noqa: PLC0415

    bp = _blueprint(Path(__file__).parents[1] / "blueprints/automation/larder/cooking_timer.yaml")
    assert bp["triggers"] == [{"trigger": "event", "event_type": EVENT_TIMER}]
    assert set(bp["blueprint"]["input"]) == {"voice_action", "voice_data", "notify_action"}
    # inputs are read before the lists that use them
    names = list(bp["variables"])
    assert names.index("voice_action") < names.index("voice_targets") and names.index("notify_action") < names.index("push_targets")
