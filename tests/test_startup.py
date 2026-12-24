"""7.24.1: the start of Home Assistant with many entries – one listener for all, nothing booked, nothing lost."""

from datetime import timedelta

from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed, mock_restore_cache

from custom_components.larder.journal import async_get_journal
from custom_components.larder.shelf_life import find_entry
from custom_components.larder.stock_data import async_get_stock
from homeassistant.core import CoreState, HomeAssistant, State
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

from .test_recipes import _eid, _fill, _setup, auto_enable_custom_integrations  # noqa: F401


def _listeners(hass: HomeAssistant) -> int:
    listeners = hass.bus.async_listeners()
    return sum(listeners.get(k, 0) for k in ("state_changed", "device_registry_updated"))


async def test_listeners_do_not_grow_with_the_entries(hass: HomeAssistant) -> None:
    await _setup(hass, "AAAA")
    before = _listeners(hass)
    for cc in ("BBBB", "CCCC", "DDDD"):
        await _setup(hass, cc)
    assert _listeners(hass) == before


async def test_days_left_and_place_still_follow(hass: HomeAssistant) -> None:
    for cc in ("AAAA", "BBBB"):
        await _setup(hass, cc)
    registry = er.async_get(hass)
    days = {cc: registry.async_get_entity_id("sensor", "larder", f"{cc}_days_left") for cc in ("AAAA", "BBBB")}
    await _fill(hass, "AAAA", "Milch", 5)
    await hass.async_block_till_done()
    assert (hass.states.get(days["AAAA"]).state, hass.states.get(days["BBBB"]).state) == ("5", "unknown")
    # a renamed entity too
    registry.async_update_entity(_eid(hass, "date", "AAAA"), new_entity_id="date.neu")
    await hass.async_block_till_done()
    await hass.services.async_call("date", "set_value", {"entity_id": "date.neu", "date": (dt_util.now().date() + timedelta(days=9)).isoformat()}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get(days["AAAA"]).state == "9"
    # into the freezer
    area = ar.async_get(hass).async_create("Gefriertruhe")
    device = next(d for d in dr.async_get(hass).devices.values() if ("larder", "AAAA") in d.identifiers)
    dr.async_get(hass).async_update_device(device.id, area_id=area.id)
    await hass.async_block_till_done()
    assert hass.states.get("date.neu").attributes.get("storage") == "freezer"
    ar.async_get(hass).async_update(area.id, name="Wohnzimmer")
    await hass.async_block_till_done()
    assert hass.states.get("date.neu").attributes.get("storage") != "freezer"


async def test_start_books_nothing_but_the_first_change_counts(hass: HomeAssistant) -> None:
    hass.set_state(CoreState.starting)
    entry = MockConfigEntry(domain="larder", unique_id="P1", title="Mehl", data={"cc": "P1", "tc": None, "size": None, "kind": "pack"})
    entry.add_to_hass(hass)
    registry = er.async_get(hass)
    ids = {d: registry.async_get_or_create(d, "larder", f"P1_{k}", config_entry=entry).entity_id for d, k in (("text", "content"), ("number", "portions"), ("select", "unit"))}
    mock_restore_cache(hass, [State(ids["text"], "Mehl"), State(ids["number"], "3"), State(ids["select"], "pieces")])
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    hass.set_state(CoreState.running)
    hass.bus.async_fire("homeassistant_started")
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=10))
    await hass.async_block_till_done()
    journal = await async_get_journal(hass)
    assert journal.records == [] and hass.states.get(ids["number"]).state in ("3", "3.0")
    await hass.services.async_call("number", "set_value", {"entity_id": ids["number"], "value": 2}, blocking=True)
    booked = await journal.async_flush()
    assert [(r["content"], r["n"]) for r in booked] == [("Mehl", 1)]


async def test_takes_index(hass: HomeAssistant) -> None:
    await _setup(hass, "AAAA")
    stock = await async_get_stock(hass)
    assert stock.takes_of("mehl") == []
    stock.log_take("Mehl", 2)
    stock.log_take("Milch")
    stock.log_take("Mehl")
    assert [t["n"] for t in stock.takes_of("mehl")] == [2, 1]
    stock.unlog_take("Mehl", 1, dt_util.now().date().isoformat())
    assert sum(t["n"] for t in stock.takes_of("mehl")) == 2 and len(stock.takes_of("milch")) == 1


def test_keywords_without_a_pattern_for_each() -> None:
    found = {t: (e.id if (e := find_entry(t, "de")) else None) for t in ("Bratwürste", "Bratwurst", "Nüsse", "Nuss", "Milchreis", "Kreis", "Brötchen", "Schraube")}
    assert found["Bratwürste"] == found["Bratwurst"] is not None and found["Nüsse"] == found["Nuss"] is not None
    assert found["Milchreis"] is not None and found["Kreis"] is None and found["Schraube"] is None
