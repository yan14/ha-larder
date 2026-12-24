"""Tests Block 109 (7.24): calories, rotating the emergency supply, pet supplies."""

from datetime import timedelta

import pytest

from custom_components.larder.calories import async_calories, kcal_of
from custom_components.larder.devices import entry_of
from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.leisure_log import async_get_leisure_log
from custom_components.larder.pets import looks_pet
from custom_components.larder.shopping import shopping_list_for
from custom_components.larder.stats import async_statistics
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from custom_components.larder.supply import supply_report
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _fill, _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


async def _area(hass, name="Vorratsschrank"):
    await _setup(hass, "AAAA")
    return ar.async_get(hass).async_create(name)


def _pack(hass, name):
    return next(p for p in pack_entries(hass) if p["content"] == name)


async def _take(hass, **data):
    return await hass.services.async_call("larder", "take", data, blocking=True, return_response=True)


async def _household(hass, ws, area, *names):
    items = [{"content": n, "quantity": 3, "unit": "pieces"} for n in names]
    assert (await _ws(hass, ws, type="larder/create_items", kind="household", items=items, area_id=area.id))["success"]
    await hass.async_block_till_done()


def test_kcal_of() -> None:
    assert kcal_of({"kcal_100g": 370}, [250, "g"]) == 925
    assert kcal_of({"kcal_portion": 400}, None, 2) == 800
    assert kcal_of({"kcal_portion": 400}, [250, "g"]) is None and kcal_of({}, [1, "g"], 1) is None and kcal_of({"kcal_100g": 0}, [330, "ml"]) == 0


async def test_calories(hass: HomeAssistant, hass_ws_client) -> None:
    area = await _area(hass)
    await _packs(hass, hass_ws_client, [
        {"content": "Haferflocken", "quantity": 2, "unit": "pieces", "product": {"package": "500 g", "kcal_100g": 370}},
        {"content": "Schokolade", "quantity": 2, "unit": "pieces", "product": {"package": "100 g", "kcal_100g": 540}},
        {"content": "Brot", "quantity": 3, "unit": "pieces"},
    ], area.id)
    await _household(hass, hass_ws_client, area, "Klopapier")
    await _fill(hass, "AAAA", "Suppe", 5, 4, "portions")
    await entry_of(hass, "AAAA").runtime_data.resettable["content"].async_set_product({"kcal_portion": 300}, replace=False)
    await _take(hass, product="Haferflocken", grams=100)
    await _take(hass, product="Schokolade", outcome="thrown")
    await _take(hass, product="Brot")
    await _take(hass, product="Klopapier")
    from custom_components.larder.journal import async_get_journal

    await (await async_get_journal(hass)).async_flush()
    number = next(s.entity_id for s in hass.states.async_all("number") if s.state in ("4", "4.0"))
    await hass.services.async_call("number", "set_value", {"entity_id": number, "value": 2}, blocking=True)
    await (await async_get_journal(hass)).async_flush()
    got = (await async_statistics(hass, 30))["calories"]
    assert (got["eaten"], got["thrown"], got["known"], got["total"]) == (370 + 600, 540, 3, 4)
    assert (got["stock_known"], got["stock_total"]) == (2, 4)
    log = await async_get_leisure_log(hass)
    assert [e.get("kcal") for e in log.entries] == [370, 540, None, None, 600]
    # older bookings without the value: today's nutrition of the product
    log.entries[0].pop("kcal")
    assert (await async_calories(hass))["eaten"] == 970
    # only the period
    tomorrow = dt_util.now().date() + timedelta(days=1)
    assert (await async_calories(hass, tomorrow))["total"] == 0
    (await async_get_estimator(hass)).feature_calories = False
    assert "calories" not in await async_statistics(hass, 30)


async def test_rotate_the_supply(hass: HomeAssistant, hass_ws_client) -> None:
    area = await _area(hass)
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    today = dt_util.now().date()

    def item(name, days, **extra):
        return {"content": name, "quantity": 1, "unit": "pieces", "best_before": (today + timedelta(days=days)).isoformat(), "product": {"package": "200 g", **extra}}

    await _packs(hass, hass_ws_client, [item("Thunfisch", 60), item("Nudeln", 200), item("Frische Milch", 20), item("Toastbrot", 9), item("Dosentomaten", 12), item("Bohnen", 30, opened="2026-12-01"), item("Gummibärchen", 40)], area.id)
    await _packs(hass, hass_ws_client, [item("Butter", 30)], fridge.id)
    await _fill(hass, "AAAA", "Linsensuppe", 30, 500, "grams")  # cooked today: fresh, not from the supply
    await entry_of(hass, "AAAA").runtime_data.resettable["filled_at"].async_set_value(dt_util.now())
    rows = supply_report(hass, 1, 10, "de")["rotate"]
    # not: later than three months, fresh milk, opened, sweets, from the fridge, cooked today
    assert [(r["content"], r["days_left"], r["group"], r["amount"], r["unit"], r["buy"]) for r in rows] == [
        ("Dosentomaten", 12, "vegetables", 0.2, "kg", True), ("Thunfisch", 60, "protein", 0.2, "kg", True),
    ]
    rows = rows[1:]
    assert rows[0]["device_id"] == _pack(hass, "Thunfisch")["device_id"] and rows[0]["area"] == "Vorratsschrank"
    # plenty of it: nothing has to be bought again
    await _packs(hass, hass_ws_client, [{"content": "Thunfisch in Öl", "quantity": 20, "unit": "pieces", "product": {"package": "200 g"}}], area.id)
    assert supply_report(hass, 1, 10, "de")["rotate"][-1]["buy"] is False
    assert (await _ws(hass, hass_ws_client, type="larder/supply"))["result"]["rotate"]


@pytest.mark.parametrize(("name", "pet"), [
    ("Katzenfutter Huhn", True), ("Whiskas 12x85 g", True), ("Bio-Hundefutter", True), ("Katzenstreu", True), ("Vogelfutter", True), ("cat litter", True),
    ("Dog food", True), ("Litière pour chat", True), ("Kattenvoer", True), ("Leckerli für Hunde", True),
    ("Klopapier", False), ("Hundert Servietten", False), ("Müllbeutel", False), ("Spülmittel", False), ("Hustensaft", False), ("Kerzen", False),
])
def test_looks_pet(name: str, pet: bool) -> None:
    assert looks_pet(name) is pet


async def test_pets(hass: HomeAssistant, hass_ws_client) -> None:
    area = await _area(hass)
    await _household(hass, hass_ws_client, area, "Katzenfutter", "Klopapier", "Napfmatte")
    for name in ("Katzenfutter", "Klopapier", "Napfmatte"):
        await _take(hass, product=name)
    settings = (await _ws(hass, hass_ws_client, type="larder/settings"))["result"]
    assert "pets" not in settings and settings["features"]["pets"] is False  # off by default
    est = await async_get_estimator(hass)
    est.todo_entity, est.todo_household, est.todo_pets = "todo.essen", "todo.haus", "todo.tiere"
    for entity in ("todo.essen", "todo.haus", "todo.tiere"):
        hass.states.async_set(entity, "0")
    assert shopping_list_for(hass, "Katzenfutter", "household") == "todo.haus"
    est.feature_pets = True
    assert shopping_list_for(hass, "Katzenfutter", "household") == "todo.tiere" and shopping_list_for(hass, "Klopapier", "household") == "todo.haus"
    settings = (await _ws(hass, hass_ws_client, type="larder/settings"))["result"]
    assert settings["pets"]["own"] == {} and settings["pets"]["pattern"]

    async def names(**extra):
        res = (await _ws(hass, hass_ws_client, type="larder/household_statistics", **extra))["result"]
        return sorted(p["name"] for p in res["products"])

    assert await names() == ["Katzenfutter", "Klopapier", "Napfmatte"]
    assert await names(pets=True) == ["Katzenfutter"] and await names(pets=False) == ["Klopapier", "Napfmatte"]
    # said by the household; what the name says already is not kept
    res = await _ws(hass, hass_ws_client, type="larder/pet_set", contents=["Napfmatte", "Katzenfutter"], pet=True)
    assert res["result"]["pets"]["own"] == {"napfmatte": True} and await names(pets=True) == ["Katzenfutter", "Napfmatte"]
    await _ws(hass, hass_ws_client, type="larder/pet_set", contents=["Katzenfutter"], pet=False)
    assert await names(pets=True) == ["Napfmatte"]
    stock = await async_get_stock(hass)
    assert stock.pet_keys == {"napfmatte": True, "katzenfutter": False}
    await _ws(hass, hass_ws_client, type="larder/pet_set", contents=["Katzenfutter", "Napfmatte"], pet=None)
    assert stock.pet_keys == {}
    # still household items for everything else
    res = await hass.services.async_call("larder", "get_stock", {"scope": "household"}, blocking=True, return_response=True)
    assert [p["product"] for p in res["products"]] == ["Katzenfutter", "Klopapier", "Napfmatte"]
