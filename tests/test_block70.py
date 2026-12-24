"""Tests block 70 (6.22): batteries and rechargeables."""

from datetime import timedelta

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.larder.batteries import (
    EVENT_BATTERY_LOW,
    EVENT_CHARGE_DUE,
    async_check,
    normalize_type,
    parse_battery,
)
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

from .test_block18 import _create
from .test_block29 import _list
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401


def test_parse_battery() -> None:
    assert parse_battery("Varta Longlife AA 8er") == ("AA", 8)
    assert parse_battery("Duracell Plus Micro AAA") == ("AAA", None)
    assert parse_battery("2× CR2032") == ("CR2032", 2)
    assert parse_battery("Knopfzelle CR 2450") == ("CR2450", None)
    assert parse_battery("Mignon Batterien 4 Stück") == ("AA", 4)
    assert parse_battery("Baby Batterie C") == ("C", None)
    assert parse_battery("9V-Block") == ("9V", None)
    assert parse_battery("Vitamin C Brausetabletten") == (None, None)  # C only with "battery"
    assert parse_battery("Toilettenpapier") == (None, None)
    assert normalize_type("lr6") == "AA" and normalize_type("cr 2032") == "CR2032" and normalize_type("") is None


def _battery_device(hass: HomeAssistant, name: str, level: float | None, *, low: bool = False, attrs: dict | None = None) -> str:
    entry = MockConfigEntry(domain="test", title=name)
    entry.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(config_entry_id=entry.entry_id, identifiers={("test", name)}, name=name)
    registry = er.async_get(hass)
    slug = name.lower().replace(" ", "_")
    if level is not None:
        entity = registry.async_get_or_create("sensor", "test", f"{slug}_battery", device_id=device.id, suggested_object_id=f"{slug}_battery")
        hass.states.async_set(entity.entity_id, str(level), {"device_class": "battery", "unit_of_measurement": "%", **(attrs or {})})
    else:
        entity = registry.async_get_or_create("binary_sensor", "test", f"{slug}_battery_low", device_id=device.id, suggested_object_id=f"{slug}_battery_low")
        hass.states.async_set(entity.entity_id, "on" if low else "off", {"device_class": "battery"})
    return device.id


async def test_devices_stock_and_replaced(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    todo = await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    shelf = ar.async_get(hass).async_create("Abstellraum")
    await _create(hass, hass_ws_client, "household", [{"content": "Varta CR2032", "quantity": 3, "unit": "pieces"}], shelf.id)
    await _create(hass, hass_ws_client, "household", [{"content": "Eneloop Akkus", "quantity": 4, "unit": "pieces"}], shelf.id)
    hall = _battery_device(hass, "Bewegungsmelder Flur", 12)
    _battery_device(hass, "Thermostat Bad", 80, attrs={"battery_type": "AA", "battery_quantity": 2})
    door = _battery_device(hass, "Türsensor", None, low=True)
    events = []
    hass.bus.async_listen(EVENT_BATTERY_LOW, events.append)

    res = (await _ws(hass, hass_ws_client, type="larder/batteries"))["result"]
    names = [d["name"] for d in res["devices"]]
    assert names == ["Bewegungsmelder Flur", "Türsensor", "Thermostat Bad"]  # low ones first
    bath = res["devices"][2]
    assert (bath["type"], bath["count"], bath["source"], bath["low"]) == ("AA", 2, "auto", False)
    assert [(r["type"], r["count"]) for r in res["types"]] == [("AA", 0), ("CR2032", 3)]
    # set the type of the hall sensor
    res = (await _ws(hass, hass_ws_client, type="larder/battery_device_set", device_id=hall, battery="cr 2032", count=1))["result"]
    hall_row = next(d for d in res["devices"] if d["device_id"] == hall)
    assert (hall_row["type"], hall_row["in_stock"], hall_row["enough"], hall_row["source"]) == ("CR2032", 3, True, "own")
    # the check fires once per low device; the door has no type → nothing onto the list
    await async_check(hass)
    await hass.async_block_till_done()
    assert sorted(e.data["name"] for e in events) == ["Bewegungsmelder Flur", "Türsensor"]
    await async_check(hass)
    await hass.async_block_till_done()
    assert len(events) == 2
    # replaced: one CR2032 out of the stock, the day remembered
    res = (await _ws(hass, hass_ws_client, type="larder/battery_replaced", device_id=hall))["result"]
    assert (res["taken"], res["missing"], res["type"]) == (1, 0, "CR2032")
    assert [p["count"] for p in pack_entries(hass) if p["content"] == "Varta CR2032"] == [2]
    stock = await async_get_stock(hass)
    assert stock.battery_devices[hall]["replaced"] == [dt_util.now().date().isoformat()]
    # door: 2 × AA, none in stock → onto the shopping list once
    await _ws(hass, hass_ws_client, type="larder/battery_device_set", device_id=door, battery="AA", count=2)
    assert "Batterien AA" in todo.open()
    await async_check(hass)
    assert todo.open().count("Batterien AA") == 1
    res = (await _ws(hass, hass_ws_client, type="larder/battery_replaced", device_id=door))["result"]
    assert (res["taken"], res["missing"]) == (0, 2)
    # minimum per type
    res = (await _ws(hass, hass_ws_client, type="larder/battery_minimum", battery="CR2032", min=4))["result"]
    assert next(r for r in res["types"] if r["type"] == "CR2032")["minimum"] == 4
    assert "Batterien CR2032" in todo.open()
    # battery type by hand on a product: the Eneloops are AA
    res = (await _ws(hass, hass_ws_client, type="larder/battery_product_type", content="Eneloop Akkus", battery="AA"))["result"]
    assert res["changed"] == 1
    res = (await _ws(hass, hass_ws_client, type="larder/batteries"))["result"]
    assert next(r for r in res["types"] if r["type"] == "AA")["count"] == 4
    # the action
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call("larder", "battery_replaced", {"device_id": "nope"}, blocking=True)


async def test_rechargeables(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    events = []
    hass.bus.async_listen(EVENT_CHARGE_DUE, events.append)
    last = (dt_util.now().date() - timedelta(days=40)).isoformat()
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_save", name="Kamera-Akku", interval=30, last=last))["result"]
    key = res["saved"]
    row = res["rechargeables"][0]
    assert row["due"] and row["overdue_days"] == 10 and row["cycles"] == 0
    await async_check(hass)
    await async_check(hass)
    await hass.async_block_till_done()
    assert [e.data["name"] for e in events] == ["Kamera-Akku"]
    # charged by name (NFC, automation)
    res = await hass.services.async_call("larder", "charged", {"name": "kamera"}, blocking=True, return_response=True)
    assert res["cycles"] == 1 and not res["due"] and res["last"] == dt_util.now().date().isoformat()
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_charged", key=key))["result"]
    assert res["charged"]["cycles"] == 2
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call("larder", "charged", {"name": "Bohrmaschine"}, blocking=True)
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_delete", key=key))["result"]
    assert res["rechargeables"] == []
