"""7.49 (Block 134, #501, #503): more kitchen equipment, cookware, long timers that survive a restart."""

from datetime import timedelta
import time

import pytest
from pytest_homeassistant_custom_component.common import async_capture_events, async_fire_time_changed

from custom_components.larder.cooking_mode import EVENT_TIMER, STORAGE_KEY, CookingMode, get_cooking, step_timers
from custom_components.larder.equipment import (
    COOKWARE,
    FIRST,
    KNOWN,
    clean_cookware,
    clean_equipment,
    equipment_names,
    missing,
    needs_cookware,
    needs_thermometer,
    recognise,
    recognise_cookware,
)
from custom_components.larder.preheat import step_heat
from custom_components.larder.recipe_book import RecipeBook, async_get_recipe_book
from custom_components.larder.recipes import build_instructions
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


@pytest.mark.parametrize(
    ("step", "devices", "cookware"),
    [
        # wrong before 7.49
        ("Im Dutch Oven schmoren", [], ["dutch_oven"]),
        ("Pizza im Pizzaofen backen", ["pizza_oven"], []),
        ("Gasgrill auf 200 °C vorheizen", ["grill"], []),
        ("Im Smoker 12 Stunden garen", ["smoker"], []),
        # no grill
        ("Den Backofen mit Grillfunktion nutzen", ["oven"], []),
        ("Unter dem Backofengrill bräunen", ["oven"], []),
        ("In der Grillpfanne braten", [], ["grill_pan"]),
        ("Mit BBQ-Sauce bestreichen", [], []),
        ("Napper de sauce barbecue", [], []),
        ("Den Raclette-Grill anheizen", ["raclette"], []),
        # no deep fryer, no smoker, no raclette grill
        ("In die Heißluft-Fritteuse geben", ["airfryer"], []),
        ("In de heteluchtfriteuse", ["airfryer"], []),
        ("Geräucherten Lachs und Raclettekäse schneiden", [], []),
        # both
        ("Im Bräter bei 180 °C in den Ofen", ["oven"], ["roaster"]),
        ("Bake in the Dutch oven for 40 minutes", ["oven"], ["dutch_oven"]),
        # every language
        ("Den Reis im Reiskocher garen", ["rice_cooker"], []),
        ("Brown in a cast-iron skillet", [], ["cast_iron_pan"]),
        ("Cook over the campfire with a tripod", ["fire_pit"], []),
        ("Churn in the ice cream maker", ["ice_cream_maker"], []),
        ("Cuire au four à pizza", ["pizza_oven"], []),
        ("Beurrer le moule à charnière", [], ["springform"]),
        ("Cuire dans le cuiseur vapeur", ["steamer"], []),
        ("Verwarm de pizzaoven voor", ["pizza_oven"], []),
        ("Leg het deeg op de pizzasteen", [], ["pizza_stone"]),
        ("Bak de wafels in het wafelijzer", ["waffle_iron"], []),
        ("In de stoomoven garen", ["steamer"], []),
        ("Zwiebeln in der Pfanne im Topf anbraten", [], []),
    ],
)
def test_recognised(step: str, devices: list[str], cookware: list[str]) -> None:
    assert recognise({"steps": [step]}) == devices
    assert recognise_cookware({"steps": [step]}) == cookware


def test_own_names_become_known_ones() -> None:
    assert clean_equipment(["oven", "Smoker", "Pizzaofen", "Entsafter", "Wok"]) == ["oven", "smoker", "pizza_oven", "Entsafter"]
    assert clean_cookware(["Wok", "Pizzastein", "Paellapfanne", "oven"]) == ["wok", "pizza_stone", "Paellapfanne"]
    # chosen by hand before 7.49
    assert needs_cookware({"steps": [], "equipment": ["oven", "Wok"]}) == ["wok"]
    assert needs_cookware({"steps": ["Im Wok braten"], "cookware": []}) == []
    assert set(FIRST) < set(KNOWN) and not set(KNOWN) & set(COOKWARE)
    assert needs_thermometer({"steps": ["bis zu einer Kerntemperatur von 58 °C"]}) and not needs_thermometer({"steps": ["bei 58 °C"]})


def test_not_asked_is_not_missing() -> None:
    recipe = {"steps": ["Im Smoker garen", "In der Mikrowelle erwärmen"]}
    assert missing(recipe, ["oven"], FIRST) == ["microwave"]
    assert missing(recipe, ["oven"], KNOWN) == ["microwave", "smoker"]


def test_heat_of_a_pizza_oven() -> None:
    assert step_heat("Pizzaofen auf 450 °C vorheizen") == {"equipment": "pizza_oven", "temperature": 450, "mode": None}
    assert step_heat("Backofen auf 450 °C vorheizen") is None


def test_ai_knows_cookware() -> None:
    assert equipment_names(["pizza_oven", "cast_iron_pan", "Entsafter"]) == ["pizza oven", "cast-iron pan", "Entsafter"]
    text = build_instructions([], language="de", servings=None, max_recipes=3, cookware=["Dutch oven"])
    assert "Dutch oven" in text


async def test_old_data_moves_over(hass: HomeAssistant, hass_storage) -> None:
    hass_storage["larder.recipes"] = {
        "version": 1, "key": "larder.recipes",
        "data": {"recipes": [{"id": "a", "title": "Rippchen", "steps": ["Im Smoker"], "equipment": ["Smoker"]}],
                 "equipment": ["oven", "Smoker", "Wok"], "equipment_scripts": {"Smoker": "script.smoker"}},
    }
    book = RecipeBook(hass)
    await book.async_load()
    assert book.equipment == ["oven", "smoker"] and book.cookware == ["wok"]
    assert book.equipment_scripts == {"smoker": "script.smoker"}
    assert "smoker" not in book.equipment_new and "pizza_oven" in book.equipment_new
    assert book.missing_equipment(book.get("a")) == []


async def test_asked_once_and_never_left_out_for_cookware(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    book = await async_get_recipe_book(hass)
    smoked = await book.async_save(title="Pulled Pork", ingredients=["Nacken"], steps=["Im Smoker garen", "Im Bräter ruhen lassen"])

    async def save(**data):
        return (await _ws(hass, hass_ws_client, type="larder/equipment_save", **data))["result"]

    async def recipe():
        return (await _ws(hass, hass_ws_client, type="larder/recipes"))["result"]["recipes"][0]

    assert (await _ws(hass, hass_ws_client, type="larder/recipes"))["result"]["equipment_new"] == []  # nothing ticked
    # an older page: nothing about the new devices
    res = await save(equipment=["oven"])
    assert "smoker" in res["equipment_new"]
    assert "missing_equipment" not in await recipe() and (await recipe())["needs"] == ["smoker"]
    res = await save(equipment=["oven"], cookware=["wok"], asked=True)
    assert res["equipment_new"] == [] and res["cookware"] == ["wok"]
    got = await recipe()
    assert got["missing_equipment"] == ["smoker"] and got["missing_cookware"] == ["roaster"]
    await save(equipment=["oven", "smoker"], asked=True)  # cookware stays without the field
    got = await recipe()
    assert "missing_equipment" not in got and got["missing_cookware"] == ["roaster"]
    assert book.missing_equipment(book.get(smoked["id"])) == []  # cookware never leaves a recipe out
    # chosen by hand stays, also when it is edited without the field
    kept = await book.async_save(title="Pulled Pork", ingredients=["Nacken"], steps=["Im Bräter"], recipe_id=smoked["id"], cookware=[])
    assert kept["cookware"] == []
    kept = await book.async_save(title="Pulled Pork", ingredients=["Nacken"], steps=["Im Bräter"], recipe_id=smoked["id"])
    assert kept["cookware"] == []


async def test_get_ready(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    book = await async_get_recipe_book(hass)
    recipe = await book.async_save(title="Braten", ingredients=["Nacken"], steps=["Im Smoker bei 110 °C 12 Stunden garen, Kerntemperatur 90 °C", "Im Bräter servieren"])
    await book.async_set_equipment(["smoker"], cookware=["wok"], asked=True)
    session = (await _ws(hass, hass_ws_client, type="larder/cooking_start", recipe_id=recipe["id"]))["result"]
    assert session["ready"] == [{"key": "smoker"}, {"key": "roaster", "missing": True}, {"key": "thermometer"}]
    assert session["steps"][0]["timers"] == [{"seconds": 43200, "label": "12 Stunden"}]
    get_cooking(hass).stop()


def test_long_timers() -> None:
    assert step_timers("24 Stunden einlegen")[0]["seconds"] == 86400
    assert step_timers("36 Stunden einlegen") == []


async def test_timers_survive_a_restart(hass: HomeAssistant, hass_storage) -> None:
    now = time.time()
    hass_storage[STORAGE_KEY] = {
        "version": 1, "key": STORAGE_KEY,
        "data": {"session": {
            "recipe_id": "a", "title": "Brisket", "steps": [{"text": "x", "timers": []}], "step": 0, "started": now - 40000,
            "timers": [
                {"id": "1", "name": "Fleisch", "seconds": 43200, "ends": now + 600, "step": 0},
                {"id": "2", "name": "Holz", "seconds": 3600, "ends": now - 300, "step": 0},
                {"id": "3", "name": "Alt", "seconds": 60, "ends": now - 9000, "step": 0, "done": True},
            ],
        }},
    }
    events = async_capture_events(hass, EVENT_TIMER)
    mode = CookingMode(hass)
    await mode.async_load()
    await hass.async_block_till_done()
    assert [e.data["name"] for e in events] == ["Holz"] and 290 <= events[0].data["late"] <= 320
    assert [n for n, _left in mode.timers_left()] == ["Fleisch"]
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=605))
    await hass.async_block_till_done()
    assert [e.data["name"] for e in events] == ["Holz", "Fleisch"] and "late" not in events[1].data
    mode.stop()
    await hass.async_block_till_done()
    assert hass_storage[STORAGE_KEY]["data"] == {}


@pytest.mark.parametrize("session", [None, "x", {"steps": "x"}, {"steps": [], "started": 1, "timers": [{"id": "1"}]}])
async def test_old_or_broken_session_is_dropped(hass: HomeAssistant, hass_storage, session) -> None:
    hass_storage[STORAGE_KEY] = {"version": 1, "key": STORAGE_KEY, "data": {"session": session}}
    mode = CookingMode(hass)
    await mode.async_load()
    assert mode.session is None
