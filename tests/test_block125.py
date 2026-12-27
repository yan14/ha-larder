"""Tests Block 125 (7.40): too warm and power cut (#188), empty containers in `larder.get_stock` (#498)."""

from datetime import timedelta
import json
from pathlib import Path
import shutil

import pytest

from custom_components.larder.food_safety import Food, rate
from custom_components.larder.history import async_get_history
from custom_components.larder.temperature import EVENT_OK, EVENT_WARNING, TemperatureWatch, async_get_temperature_watch
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar, device_registry as dr
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .test_block94 import _leisure, _packs
from .test_daily_summary import _notify
from .test_disposable import _ws
from .test_patch7391 import _call, _device
from .test_recipes import _fill, _setup, auto_enable_custom_integrations  # noqa: F401
from .test_temperature import _freezer

BLUEPRINT = Path(__file__).parents[1] / "blueprints/automation/larder/temperature_alert.yaml"


def _rate(content: str, storage: str, peak: float, minutes: float, warm: float = 0, **food) -> tuple:
    found = rate(Food(content, **food), storage, peak, minutes, warm)
    return (found["level"], found["reason"])


def test_the_fridge() -> None:
    # perishable food: two hours
    for content in ("Hackfleisch", "Milch", "Joghurt", "Lasagne", "Kochschinken", "Mozzarella", "Eier", "Lachs", "Tofu", "Kartoffelsalat"):
        assert _rate(content, "fridge", 9, 121)[0] == "discard", content
        assert _rate(content, "fridge", 9, 119)[0] == "today", content
    assert _rate("Hackfleisch", "fridge", 9, 60) == ("today", "fridge_raw")
    # what the sources say may be kept
    for content in ("Parmesan", "Butter", "Senf", "Ketchup", "Marmelade", "Äpfel", "Karotten", "Brot"):
        assert _rate(content, "fridge", 15, 600)[0] == "stay", content
    # a closed can needs no cooling, an opened one does; the same for what is cut or cooked in a container
    assert _rate("Thunfisch in Dosen", "fridge", 15, 600)[0] == "stay"
    assert _rate("Thunfisch in Dosen", "fridge", 15, 600, opened=True)[0] == "discard"
    assert _rate("Äpfel", "fridge", 15, 600, pack=False)[0] == "discard"
    assert _rate("Reis", "fridge", 15, 600, pack=False)[0] == "discard"
    assert _rate("Butter, Kochschinken", "fridge", 15, 600, pack=False)[0] == "discard"  # the most delicate part decides
    unknown = rate(Food("Xyzzy"), "fridge", 9, 121, 0)
    assert unknown == {"level": "discard", "reason": "fridge_long", "unknown": True}


def test_the_freezer() -> None:
    for content in ("Hackfleisch", "Vanilleeis", "Erbsen"):
        assert _rate(content, "freezer", -6, 5000)[0] == "stay", content  # still frozen solid
    assert _rate("Vanilleeis", "freezer", -3, 60) == ("discard", "ice_cream")
    assert _rate("Hackfleisch", "freezer", -1, 600) == ("stay", "soft")
    assert _rate("Hackfleisch", "freezer", 3, 600) == ("today", "thawed_raw")
    assert _rate("Bolognese", "freezer", 3, 600) == ("today", "thawed")
    assert _rate("Hackfleisch", "freezer", 8, 600, 121) == ("discard", "thawed_long")
    assert _rate("Bolognese", "freezer", 8, 600, 121) == ("discard", "thawed_long")
    assert _rate("Brokkoli", "freezer", 8, 600, 300) == ("today", "thawed_vegetable")
    assert _rate("Brokkoli", "freezer", 8, 600, 361) == ("discard", "vegetable_long")
    assert _rate("Himbeeren", "freezer", 8, 600, 361) == ("today", "thawed_fruit")
    assert _rate("Brot", "freezer", 8, 600, 361) == ("stay", "robust")


def test_ice_cream_is_no_rice() -> None:
    for content in ("Vanilleeis", "Eis", "Eiscreme Schoko", "Ice cream", "Crème glacée", "Roomijs", "Zitronensorbet", "Sorbet"):
        assert rate(Food(content), "freezer", -3, 60, 0)["reason"] == "ice_cream" or content == "Zitronensorbet", content
    for content in ("Reis", "Milchreis", "Maiskolben", "Eisbergsalat", "Eisbein", "Preiselbeeren", "Fleischbällchen"):
        assert rate(Food(content), "freezer", -3, 60, 0)["reason"] != "ice_cream", content


def _temp(hass, value: str) -> None:
    hass.states.async_set("sensor.truhe", value, {"unit_of_measurement": "°C"})


async def _page(hass, client) -> dict:
    return (await _ws(hass, client, type="larder/temperature"))["result"]


async def _watch(hass, cc: str = "AAAA", content: str = "Hackfleisch") -> tuple[TemperatureWatch, str]:
    await _setup(hass, cc)
    await _fill(hass, cc, content, 60)
    area_id = await _freezer(hass, cc, "-18")
    await hass.async_block_till_done()
    return await async_get_temperature_watch(hass), area_id


async def test_what_happened_is_remembered(hass: HomeAssistant, hass_ws_client) -> None:
    watch, area_id = await _watch(hass)
    start = dt_util.utcnow()
    at = lambda m: start + timedelta(minutes=m)  # noqa: E731
    watch.async_check(start)
    assert (await _page(hass, hass_ws_client)) == {"places": [], "outage": None, "silent": []}
    # a door left open for a moment is nothing
    _temp(hass, "-8")
    watch.async_check(at(5))
    _temp(hass, "-18")
    watch.async_check(at(10))
    assert watch.incidents == {}
    for minute, temp in ((15, "-8"), (30, "2"), (45, "6"), (50, "6"), (200, "6"), (205, "-18")):
        _temp(hass, temp)
        watch.async_check(at(minute))
        if minute == 30:
            assert (await _page(hass, hass_ws_client))["places"] == []  # not yet warned
    (place,) = (await _page(hass, hass_ws_client))["places"]
    assert (place["peak"], place["temperature"], place["minutes"]) == (6, -18, 190) and place["ended"]
    items = (await _ws(hass, hass_ws_client, type="larder/temperature_items", area_id=area_id))["result"]["items"]
    assert [(i["content"], i["level"], i["reason"]) for i in items] == [("Hackfleisch", "discard", "thawed_long")]
    # over a restart, too
    stored = json.loads(json.dumps(watch._data()))
    again = TemperatureWatch(hass)
    again._load_data(stored)
    assert again.incidents[area_id]["peak"] == 6
    # and until somebody has looked after it
    assert (await _ws(hass, hass_ws_client, type="larder/temperature_done", area_id=area_id))["result"]["places"] == []
    assert not (await _ws(hass, hass_ws_client, type="larder/temperature_done", area_id=area_id))["success"]


async def test_still_warm_cannot_be_ticked_off(hass: HomeAssistant, hass_ws_client) -> None:
    watch, area_id = await _watch(hass)
    start = dt_util.utcnow()
    _temp(hass, "0")
    watch.async_check(start)
    watch.async_check(start + timedelta(minutes=31))
    assert (await _ws(hass, hass_ws_client, type="larder/temperature_done", area_id=area_id))["error"]["code"] == "still_warm"
    # warm again before anybody looked: the times add up
    for minute, temp in ((40, "-18"), (50, "0"), (60, "0")):
        _temp(hass, temp)
        watch.async_check(start + timedelta(minutes=minute))
    assert watch.incidents[area_id]["minutes"] == 50 and "ended" not in watch.incidents[area_id]


async def test_a_silent_sensor_is_no_all_clear(hass: HomeAssistant, hass_ws_client) -> None:
    watch, area_id = await _watch(hass)
    events = []
    hass.bus.async_listen(EVENT_OK, callback(lambda e: events.append(e.data)))
    start = dt_util.utcnow()
    _temp(hass, "0")
    watch.async_check(start)
    watch.async_check(start + timedelta(minutes=31))
    hass.states.async_set("sensor.truhe", "unavailable")
    watch.async_check(start + timedelta(minutes=40))
    assert events == [] and watch.silent == {} and (await _page(hass, hass_ws_client))["places"][0]["ended"] is None
    watch.async_check(start + timedelta(minutes=101))
    (silent,) = (await _page(hass, hass_ws_client))["silent"]
    assert silent["area_id"] == area_id and "last" not in silent
    # a sensor that repeats the same value for half a day
    _temp(hass, "-18")
    watch.async_check(dt_util.utcnow() + timedelta(hours=11))
    assert watch.silent == {}
    watch.async_check(dt_util.utcnow() + timedelta(hours=13))
    assert watch.silent[area_id]["last"] == -18


async def _after_gap(hass, area_id: str, minutes: float, after: str, stopped: bool = False, temps: dict | None = None) -> tuple[TemperatureWatch, object]:
    now = dt_util.utcnow()
    watch = TemperatureWatch(hass)
    watch._load_data({"alive": (now - timedelta(minutes=minutes)).isoformat(), "stopped": stopped, "temps": {area_id: -18.0} if temps is None else temps})
    _temp(hass, after)
    watch.async_check(now)
    return watch, now


async def test_power_cut(hass: HomeAssistant, hass_ws_client) -> None:
    _watch0, area_id = await _watch(hass)
    # a restart, an update and a short interruption are none
    for minutes, stopped in ((3, True), (110, True), (20, False)):
        watch, _ = await _after_gap(hass, area_id, minutes, "-10", stopped)
        assert watch.outage is None and not watch.incidents.get(area_id, {}).get("open"), (minutes, stopped)
    assert (await _after_gap(hass, area_id, 600, "5", temps={}))[0].outage is None  # no sensor before
    assert (await _after_gap(hass, area_id, 130, "-18", True))[0].outage["areas"][area_id] == {"name": "Gefrierschrank", "before": -18, "after": -18}

    watch, now = await _after_gap(hass, area_id, 300, "5")
    assert watch.outage["areas"][area_id]["after"] == 5
    incident = watch.incidents[area_id]
    assert incident["open"] and incident["outage"] and (incident["minutes"], incident["warm_minutes"], incident["peak"]) == (300, 300, 5)
    # yes: it stays
    watch.async_answer_outage(True)
    assert watch.outage is None and watch.incidents[area_id]["minutes"] == 300
    # no: only what was measured counts
    watch, now = await _after_gap(hass, area_id, 300, "5")
    watch.async_check(now + timedelta(minutes=10))
    watch.async_answer_outage(False)
    assert (watch.incidents[area_id]["minutes"], watch.incidents[area_id].get("open")) == (10, None)
    watch.async_check(now + timedelta(minutes=31))
    assert watch.incidents[area_id]["open"] and watch.incidents[area_id]["minutes"] == 31  # the usual warning


async def test_power_cut_waits_for_the_sensor(hass: HomeAssistant) -> None:
    _watch0, area_id = await _watch(hass)
    watch, now = await _after_gap(hass, area_id, 300, "unavailable")
    assert watch.outage is None
    watch.async_check(now + timedelta(minutes=5))
    assert watch.outage is None
    _temp(hass, "-2")
    watch.async_check(now + timedelta(minutes=10))
    assert watch.outage["areas"][area_id]["after"] == -2 and watch.incidents[area_id]["minutes"] == 310
    # it never comes: asked all the same, without a value
    watch, now = await _after_gap(hass, area_id, 300, "unavailable")
    watch.async_check(now + timedelta(minutes=31))
    assert watch.outage["areas"][area_id] == {"name": "Gefrierschrank", "before": -18} and area_id not in watch.incidents


async def test_nothing_is_written_without_a_sensor(hass: HomeAssistant, hass_storage) -> None:
    await _setup(hass, "AAAA")
    watch = await async_get_temperature_watch(hass)
    watch.async_check()
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STOP)
    await hass.async_block_till_done()
    assert "larder.temperature" not in hass_storage


async def test_a_stop_is_noted(hass: HomeAssistant, hass_storage) -> None:
    watch, area_id = await _watch(hass)
    watch.async_check()
    await watch._async_stop_noted(None)
    data = hass_storage["larder.temperature"]["data"]
    assert data["stopped"] and data["temps"] == {area_id: -18.0}


async def test_discard_several(hass: HomeAssistant, hass_ws_client) -> None:
    watch, area_id = await _watch(hass)
    await _packs(hass, hass_ws_client, [{"content": "Vanilleeis", "quantity": 2, "unit": "pieces"}, {"content": "Brot", "quantity": 1, "unit": "pieces"}], area_id)
    await _packs(hass, hass_ws_client, [{"content": "Senf", "quantity": 1, "unit": "pieces"}], None)
    start = dt_util.utcnow()
    _temp(hass, "8")
    for minute in (0, 31, 200):
        watch.async_check(start + timedelta(minutes=minute))
    ask = lambda **msg: _ws(hass, hass_ws_client, **msg)  # noqa: E731
    result = (await ask(type="larder/temperature_items", area_id=area_id))["result"]
    assert {i["content"]: i["level"] for i in result["items"]} == {"Hackfleisch": "discard", "Vanilleeis": "discard", "Brot": "stay"}
    ids = [i["device_id"] for i in result["items"] if i["level"] == "discard"]
    # nothing at all when one of them is not in this place
    mustard = next(p["device_id"] for p in __import__("custom_components.larder.stock_view", fromlist=["x"]).pack_entries(hass) if p["content"] == "Senf")
    assert (await ask(type="larder/temperature_discard", area_id=area_id, device_ids=[*ids, mustard]))["error"]["code"] == "changed"
    res = (await ask(type="larder/temperature_discard", area_id=area_id, device_ids=ids))["result"]
    await hass.async_block_till_done()
    assert res["thrown"] == 2 and [i["content"] for i in (await ask(type="larder/temperature_items", area_id=area_id))["result"]["items"]] == ["Brot"]
    assert {r["content"]: r["outcome"] for r in (await async_get_history(hass)).records} == {"Hackfleisch": "thrown", "Vanilleeis": "thrown"}
    records = [r for r in (await ask(type="larder/journal"))["result"]["records"] if r["kind"] == "thrown"]
    assert {(r["content"], r["note"]) for r in records} == {("Hackfleisch", "🌡 8 °C"), ("Vanilleeis", "🌡 8 °C")}
    await _call(hass, "undo", undo_id=res["undo_id"])
    assert {i["content"] for i in (await ask(type="larder/temperature_items", area_id=area_id))["result"]["items"]} == {"Hackfleisch", "Vanilleeis", "Brot"}


async def test_switched_off(hass: HomeAssistant, hass_ws_client) -> None:
    from custom_components.larder.estimate import async_get_estimator  # noqa: PLC0415

    watch, _area = await _watch(hass)
    _temp(hass, "8")
    start = dt_util.utcnow()
    watch.async_check(start)
    watch.async_check(start + timedelta(minutes=31))
    await (await async_get_estimator(hass)).async_update_settings({"temperature_warning": False})
    assert (await _page(hass, hass_ws_client)) == {"places": [], "outage": None, "silent": []}


@pytest.mark.parametrize(("extra", "critical"), [({}, False), ({"critical": True}, True)])
async def test_blueprint(hass: HomeAssistant, tmp_path, extra, critical) -> None:
    hass.config.config_dir = str(tmp_path)
    target = tmp_path / "blueprints/automation/larder"
    target.mkdir(parents=True)
    shutil.copy(BLUEPRINT, target / BLUEPRINT.name)
    hass.config.language = "de"
    calls = _notify(hass, "mobile_app_iphone")["mobile_app_iphone"]
    assert await async_setup_component(hass, "automation", {"automation": {"alias": "Warm", "use_blueprint": {"path": f"larder/{BLUEPRINT.name}", "input": {"notify_action": "notify.mobile_app_iphone", **extra}}}})
    await hass.async_block_till_done()
    watch, area_id = await _watch(hass)
    start = dt_util.utcnow()
    _temp(hass, "-5")
    watch.async_check(start)
    watch.async_check(start + timedelta(minutes=31))
    await hass.async_block_till_done()
    _temp(hass, "-18")
    watch.async_check(start + timedelta(minutes=40))
    await hass.async_block_till_done()
    assert [c["message"] for c in calls] == [
        "Gefrierschrank: -5.0 °C, zu warm (Grenze -12.0 °C). Einträge darin: 1. Tür zu? Strom da? Antippen zeigt, was jetzt zu tun ist.",
        "Gefrierschrank ist wieder kalt (-18.0 °C). Sieh trotzdem nach, was zu warm war.",
    ]
    assert calls[0]["data"]["url"] == "/larder?view=temperature" and calls[0]["data"]["tag"] == calls[1]["data"]["tag"] == f"larder_temperature_{area_id}"
    assert ("push" in calls[0]["data"]) is critical and "push" not in calls[1]["data"]
    # the area is gone: nothing says that it is cold
    hass.bus.async_fire(EVENT_OK, {"area_id": area_id})
    hass.bus.async_fire(EVENT_WARNING, {"area_id": area_id, "area": "X", "temperature": 1, "limit": 2, "containers": []})
    await hass.async_block_till_done()
    assert len(calls) == 3 and calls[2]["message"].startswith("X: 1 °C, too warm")


async def test_empty_containers(hass: HomeAssistant, hass_ws_client) -> None:
    humidor, bar = await _leisure(hass, hass_ws_client)  # AAAA: empty, without an area
    for cc in ("TRIP", "FULL", "FOOD", "HOME"):
        await _setup(hass, cc)
    pantry = next(a for a in ar.async_get(hass).async_list_areas() if a.name == "Vorratskammer")
    kitchen = ar.async_get(hass).async_create("Küche")
    for cc, area in (("TRIP", humidor), ("FULL", bar), ("FOOD", kitchen), ("HOME", pantry)):
        dr.async_get(hass).async_update_device(_device(hass, cc), area_id=area.id)
    await _ws(hass, hass_ws_client, type="larder/area_scope_set", area_id=kitchen.id, scope="food")
    await _fill(hass, "FULL", "Tabak", 60)
    plain = await _call(hass, "get_stock")
    assert "empty" not in plain and "empty_containers" in plain["features"]
    found = await _call(hass, "get_stock", empty=True)
    assert found["empty"] == [{"device_id": _device(hass, "TRIP"), "name": "Dose TRIP", "area_id": humidor.id, "area": "Humidor", "compartment": None}]
    assert {k: v for k, v in found.items() if k != "empty"} == plain
    names = {}
    for scope in ("leisure", "food", "household", "all"):
        names[scope] = [c["name"] for c in (await _call(hass, "get_stock", empty=True, scope=scope))["empty"]]
    assert names == {"leisure": ["Dose TRIP"], "food": ["Dose FOOD", "Dose HOME"], "household": ["Dose HOME"], "all": ["Dose AAAA", "Dose TRIP", "Dose FOOD", "Dose HOME"]}
    assert [c["name"] for c in (await _call(hass, "get_stock", empty=True, scope="all", area_id=kitchen.id))["empty"]] == ["Dose FOOD"]
    assert (await _call(hass, "get_stock", empty=True, product="Whisky"))["empty"] == found["empty"]
    # what it names is what larder.transfer takes
    pack = next(c["device_id"] for p in plain["products"] if p["product"] == "Al Fakher Mint" for a in p["areas"] for c in a["containers"])
    assert (await _call(hass, "transfer", source=pack, target=found["empty"][0]["device_id"], amount=5))["target"]["new"]
