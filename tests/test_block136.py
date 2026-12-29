"""7.51 (Block 136, #505): core temperature, baking tins, own substitutes, copies and earlier versions."""

from datetime import timedelta

import pytest
from pytest_homeassistant_custom_component.common import async_capture_events, async_fire_time_changed

from custom_components.larder.cooking_mode import EVENT_TIMER, CookingMode, get_cooking
from custom_components.larder.core_temp import LOWEST, SOURCES, TABLE, named_core, step_core
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.recipe_versions import MAX_VERSIONS, clean_substitutes, rules_for
from custom_components.larder.tins import factor, recognise
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


@pytest.mark.parametrize(
    ("text", "value"),
    [
        ("Garen, bis die Kerntemperatur 92 °C erreicht.", 92), ("Bis 56–58 °C Kerntemperatur im Ofen", 56), ("until the internal temperature is 165°F", 74),
        ("Kerntemperatur von 70 Grad", 70), ("Bei 180 °C backen", None), ("Ofen auf 200 °C, Kerntemperatur prüfen", None), ("Kerntemperatur 20 °C", None),
    ],
)
def test_named_core(text, value) -> None:
    assert named_core(text) == value


def test_step_core() -> None:
    beef = step_core("Roastbeef im Ofen bis 56 °C Kerntemperatur garen")
    assert (beef["kind"], beef["recipe"], beef["below"]) == ("beef", 56, 63)
    assert "below" not in step_core("Schweinebraten im Ofen garen, Kerntemperatur 75 °C")
    assert step_core("Hähnchenbrust von beiden Seiten braten")["levels"] == [{"level": "safe", "c": 74, "source": "USDA"}]
    # what it is comes from the recipe when the step does not say it
    assert step_core("Bis 72 °C Kerntemperatur grillen", {"title": "Burger", "ingredients": []})["kind"] == "minced"
    for text in ("Zwiebeln anbraten", "Hähnchenbrühe aufkochen", "Rindergulasch 2 Stunden schmoren", "Den Teig backen"):
        assert step_core(text) is None, text


def test_only_safe_values() -> None:
    """No "rare" anywhere, one value for poultry and minced meat, every value with a source."""
    assert len(TABLE["poultry"]) == len(TABLE["minced"]) == 1
    assert TABLE["poultry"][0]["c"] >= 74 and TABLE["minced"][0]["c"] >= 71
    assert all(row["c"] >= 63 and row["source"] in ("USDA", "BfR") for rows in TABLE.values() for row in rows)
    assert LOWEST["poultry"] == LOWEST["minced"] == 70 and all(s["url"].startswith("https://") for s in SOURCES)


@pytest.mark.parametrize(
    ("text", "tin"),
    [
        ("Eine Springform (26 cm) fetten", {"shape": "round", "a": 26.0}), ("In a 9 x 13 inch pan", {"shape": "rect", "a": 33.0, "b": 22.9}),
        ("Kastenform (30 x 11 cm) fetten", {"shape": "loaf", "a": 30.0, "b": 11.0}), ("8-inch square pan", {"shape": "square", "a": 20.3}),
        ("Backblech 40 x 30 cm", {"shape": "tray", "a": 40.0, "b": 30.0}), ("Teig 2 cm dick ausrollen", None), ("60 Minuten in der Springform backen", None),
    ],
)
def test_tin(text, tin) -> None:
    assert recognise({"title": "x", "steps": [text]}) == tin


def test_tin_factor() -> None:
    small, big = {"shape": "round", "a": 18}, {"shape": "round", "a": 26}
    assert factor(big, small) == 0.479
    assert factor({**big, "h": 6}, {**small, "h": 12}) == 0.959
    assert factor({**big, "h": 6}, small) == 0.479


def test_substitute_rules() -> None:
    rules = clean_substitutes([{"for": " Sahne ", "use": ["Hafersahne", "sahne", ""]}, {"for": "Ei", "use": []}, "x", {"for": "Sahne", "use": ["Quark"], "recipe_id": "r1"}])
    assert [(r["for"], r["use"]) for r in rules] == [("Sahne", ["Hafersahne"]), ("Sahne", ["Quark"])]
    assert [r["use"][0] for r in rules_for("200 ml Sahne", rules, "r1")] == ["Quark", "Hafersahne"]
    assert [r["use"][0] for r in rules_for("200 ml Sahne", rules, "r2")] == ["Hafersahne"]
    assert rules_for("Butter", rules, "r1") == []


async def _book(hass: HomeAssistant):
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    return await async_get_recipe_book(hass)


async def test_scale(hass: HomeAssistant, hass_ws_client) -> None:
    book = await _book(hass)
    cake = await book.async_save(title="Käsekuchen", ingredients=["500 g Quark", "4 Eier"], steps=["Springform (26 cm) füllen"], servings=12)
    plain = (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=cake["id"]))["result"]
    assert plain["lines"][0] == "500 g Quark"
    half = (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=cake["id"], scale=0.5))["result"]
    assert half["lines"][0] == "250 g Quark" and half["for"] == 6
    assert not (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=cake["id"], scale=50))["success"]
    session = (await _ws(hass, hass_ws_client, type="larder/cooking_start", recipe_id=cake["id"], scale=0.5, tin="⌀ 18 cm"))["result"]
    assert session["scale"] == 0.5 and session["tin"] == "⌀ 18 cm" and session["lines"][0] == "250 g Quark" and "core_kind" not in session
    recipes = (await _ws(hass, hass_ws_client, type="larder/recipes"))["result"]
    assert recipes["recipes"][0]["tin"] == {"shape": "round", "a": 26.0} and recipes["substitutes"] == []


async def test_versions_and_copy(hass: HomeAssistant, hass_ws_client) -> None:
    book = await _book(hass)
    recipe = await book.async_save(title="Suppe", ingredients=["1 Karotte"], steps=["Kochen"], servings=2, note="gut")
    rid = recipe["id"]

    async def versions():
        return (await _ws(hass, hass_ws_client, type="larder/recipe_versions", recipe_id=rid))["result"]["versions"]

    async def save(title):
        old = book.get(rid)
        assert (await _ws(hass, hass_ws_client, type="larder/recipe_save", recipe_id=rid, title=title, ingredients=old["ingredients"], steps=old["steps"], servings=2))["success"]

    await save("Suppe")
    assert await versions() == []  # nothing changed
    for i in range(MAX_VERSIONS + 2):
        await save(f"Suppe {i}")
    kept = await versions()
    assert len(kept) == MAX_VERSIONS and kept[0]["title"] == f"Suppe {MAX_VERSIONS}" and kept[0]["until"]
    assert not (await _ws(hass, hass_ws_client, type="larder/recipe_restore", recipe_id=rid, version="nope"))["success"]
    back = (await _ws(hass, hass_ws_client, type="larder/recipe_restore", recipe_id=rid, version=kept[-1]["id"]))["result"]["recipe"]
    assert back["title"] == kept[-1]["title"] and back["id"] == rid
    assert (await versions())[0]["title"] == f"Suppe {MAX_VERSIONS + 1}"  # what it replaced is kept
    copy = (await _ws(hass, hass_ws_client, type="larder/recipe_copy", recipe_id=rid, title="Suppe (Kopie)"))["result"]["recipe"]
    assert copy["id"] != rid and copy["ingredients"] == ["1 Karotte"] and "rating" not in copy
    copy["ingredients"].append("x")
    assert book.get(rid)["ingredients"] == ["1 Karotte"]  # really a copy
    assert not (await _ws(hass, hass_ws_client, type="larder/recipe_copy", recipe_id="nope", title="x"))["success"]
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_delete", recipe_id=rid))["success"]
    assert await versions() == []


async def test_own_substitutes(hass: HomeAssistant, hass_ws_client) -> None:
    book = await _book(hass)
    recipe = await book.async_save(title="Soße", ingredients=["200 ml Sahne"], steps=["Kochen"], servings=2)
    saved = await _ws(hass, hass_ws_client, type="larder/substitute_save", **{"for": "Sahne", "use": ["Hafersahne"], "note": "gleiche Menge"})
    rule = saved["result"]["substitutes"][0]
    row = (await _ws(hass, hass_ws_client, type="larder/cook_check", recipe_id=recipe["id"]))["result"]["ingredients"][0]
    assert row["own_substitutes"] == [{"use": ["Hafersahne"], "note": "gleiche Menge"}]
    session = (await _ws(hass, hass_ws_client, type="larder/cooking_start", recipe_id=recipe["id"]))["result"]
    assert session["swaps"] == {"200 ml Sahne": {"use": "Hafersahne", "note": "gleiche Menge"}}
    for bad in ({"for": "Sahne", "use": []}, {"for": "Sahne", "use": ["x"], "recipe_id": "nope"}):
        assert not (await _ws(hass, hass_ws_client, type="larder/substitute_save", **bad))["success"]
    gone = await _ws(hass, hass_ws_client, type="larder/substitute_save", **{"substitute_id": rule["id"], "for": "Sahne", "use": []})
    assert gone["result"]["substitutes"] == []


async def test_thermometer(hass: HomeAssistant, hass_ws_client) -> None:
    book = await _book(hass)
    roast = await book.async_save(title="Schweinebraten", ingredients=["1 kg Schweinenacken"], steps=["Im Ofen garen, Kerntemperatur 75 °C"], servings=4)
    session = (await _ws(hass, hass_ws_client, type="larder/cooking_start", recipe_id=roast["id"]))["result"]
    assert session["steps"][0]["core"]["recipe"] == 75 and session["core_kind"] == "pork" and "probes" not in session

    def put(value, unit="°C"):
        hass.states.async_set("sensor.meat", value, {"unit_of_measurement": unit, "friendly_name": "Fleisch"})

    put("150.8", "°F")
    hass.states.async_set("sensor.hum", "50", {"unit_of_measurement": "%"})
    for bad in ({"entity_id": "sensor.hum", "target": 75}, {"entity_id": "sensor.nope", "target": 75}, {"entity_id": "sensor.meat"}, {"entity_id": "sensor.meat", "target": 300}, {"entity_id": "switch.oven", "target": 75}):
        assert not (await _ws(hass, hass_ws_client, type="larder/cooking_probe", **bad))["success"], bad
    state = (await _ws(hass, hass_ws_client, type="larder/cooking_probe", entity_id="sensor.meat", target=75))["result"]
    assert (state["probes"][0]["now"], state["probes"][0]["to_go"]) == (66.0, 9.0)
    events = async_capture_events(hass, EVENT_TIMER)
    calls = async_capture_events(hass, "call_service")
    for value in ("70", "75.2", "76", "74", "77"):
        put(value)
        await hass.async_block_till_done()
    assert len(events) == 1 and calls == []  # said once; nothing is controlled
    assert events[0].data["core"] == {"entity_id": "sensor.meat", "target": 75.0, "temperature": 75.2, "lost": False}
    assert "Schweinebraten" in events[0].data["message"] and "75" in events[0].data["message"]
    # a restart keeps it, and it is not said again
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()
    assert get_cooking(hass).state()["probes"][0]["reached"] is True
    again = CookingMode(hass)
    await again.async_load()
    assert again.state()["probes"][0]["target"] == 75.0 and again.state()["probes"][0]["reached"] is True
    again.stop(notify=False)
    assert "probes" not in (await _ws(hass, hass_ws_client, type="larder/cooking_probe", entity_id=None))["result"]


async def test_thermometer_goes_silent(hass: HomeAssistant, freezer) -> None:
    book = await _book(hass)
    roast = await book.async_save(title="Braten", ingredients=["1 kg Rindfleisch"], steps=["Garen"], servings=4)
    cooking = get_cooking(hass)
    await cooking.async_start(roast, None, None)
    hass.states.async_set("sensor.meat", "50", {"unit_of_measurement": "°C"})
    cooking.set_probe("sensor.meat", 70)
    events = async_capture_events(hass, EVENT_TIMER)

    async def later(minutes: int) -> None:
        freezer.tick(timedelta(minutes=minutes))
        async_fire_time_changed(hass)
        await hass.async_block_till_done()

    await later(16)
    assert cooking.state()["probes"][0]["quiet"] == 16 and events == []
    hass.states.async_set("sensor.meat", "unavailable", {"unit_of_measurement": "°C"})
    await hass.async_block_till_done()
    assert cooking.state()["probes"][0]["lost"] is True and events == []  # not for a short gap
    await later(6)
    await later(6)
    assert len(events) == 1 and events[0].data["core"]["lost"] is True
    hass.states.async_set("sensor.meat", "71", {"unit_of_measurement": "°C"})
    await hass.async_block_till_done()
    assert len(events) == 2 and events[1].data["core"]["lost"] is False
    cooking.stop()
    assert cooking._unprobe is None
