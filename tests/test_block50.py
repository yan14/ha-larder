"""Tests block 50 (6.26): order in the stock – stocktake in rhythm, contents list, long untouched packs."""

from datetime import date, datetime, timedelta

from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.tidy import (
    EMPTY_LINES,
    EVENT_STOCKTAKE_DUE,
    async_check_due,
    build_contents_page,
    remember_packs,
    stocktake_due,
    stored_items,
    untouched_items,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


async def _two_places(hass, hass_ws_client):
    areas = ar.async_get(hass)
    freezer, pantry = areas.async_create("Gefriertruhe"), areas.async_create("Vorrat")
    await _packs(hass, hass_ws_client, [{"content": "Erbsen", "quantity": 2, "unit": "pieces"}], freezer.id, "Schublade 2")
    await _packs(hass, hass_ws_client, [{"content": "Linsen", "quantity": 1, "unit": "pieces"}], pantry.id, "Regal")
    return freezer, pantry


async def test_stocktake_in_rhythm(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    freezer, pantry = await _two_places(hass, hass_ws_client)
    stock = await async_get_stock(hass)
    today = dt_util.now().date()
    # never checked: by name
    due = stocktake_due(hass, stock, today)
    assert due["place"] == "Gefriertruhe · Schublade 2" and due["days"] is None and due["count"] == 1
    assert due["url"].endswith("&stocktake=1") and f"place={freezer.id}" in due["url"]
    res = await _ws(hass, hass_ws_client, type="larder/stocktake_done", area_id=freezer.id, compartment="schublade 2")
    assert res["result"]["due"]["place"] == "Vorrat · Regal"
    await _ws(hass, hass_ws_client, type="larder/stocktake_done", area_id=pantry.id, compartment="Regal")
    assert stocktake_due(hass, stock, today) is None  # everything checked within four weeks
    # six weeks later: the one checked longest ago
    stock.checked[next(k for k in stock.checked if k.startswith(pantry.id))] = (today - timedelta(days=50)).isoformat()
    stock.checked[next(k for k in stock.checked if k.startswith(freezer.id))] = (today - timedelta(days=42)).isoformat()
    due = stocktake_due(hass, stock, today)
    assert due["place"] == "Vorrat · Regal" and due["days"] == 50
    # the service for own automations
    res = await hass.services.async_call("larder", "get_stocktake_due", {}, blocking=True, return_response=True)
    assert res["due"] is True and res["compartment"] == "Regal"


async def test_stocktake_due_push_once_a_week(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _two_places(hass, hass_ws_client)
    events = []
    hass.bus.async_listen(EVENT_STOCKTAKE_DUE, lambda e: events.append(e.data))
    saturday = dt_util.as_local(datetime(2026, 12, 5, 10, 0, tzinfo=dt_util.get_default_time_zone()))
    assert await async_check_due(hass, saturday - timedelta(days=1)) is None  # only on Saturday
    due = await async_check_due(hass, saturday)
    await hass.async_block_till_done()
    assert due and len(events) == 1
    assert events[0]["message"] == "Diese Woche: Gefriertruhe · Schublade 2 (noch nie geprüft)"
    assert events[0]["title"] == "📋 Inventur der Woche" and events[0]["button"] == "Inventur starten"
    assert await async_check_due(hass, saturday + timedelta(hours=2)) is None  # once per week
    assert await async_check_due(hass, saturday + timedelta(days=7))  # next week again
    assert (await async_get_stock(hass)).stocktake_week == "2026-W50"


async def test_contents_list_page(hass: HomeAssistant, hass_ws_client, hass_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    freezer, _pantry = await _two_places(hass, hass_ws_client)
    items = stored_items(hass)
    assert {i["content"] for i in items} == {"Erbsen", "Linsen"}
    page = build_contents_page(items, freezer.id, "Schublade 2", date(2026, 12, 5), "de")
    assert "Inhalt – Gefriertruhe · Schublade 2" in page and "Stand 5.12.2026" in page
    assert "Erbsen" in page and "Linsen" not in page and "window.print()" in page
    assert page.count("<tr><td></td><td></td><td></td><td></td></tr>") == EMPTY_LINES
    everything = build_contents_page(items, None, None, date(2026, 12, 5), "en")
    assert "Contents – All areas" in everything and "Erbsen" in everything and "Linsen" in everything
    assert "Nothing stored." in build_contents_page([], "x", None, date(2026, 12, 5), "en")
    client = await hass_client()
    resp = await client.get(f"/api/larder/contents.html?area={freezer.id}")
    assert resp.status == 200
    text = await resp.text()
    assert "Gefriertruhe · Schublade 2" in text and "Linsen" not in text


async def test_long_untouched_packs(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _two_places(hass, hass_ws_client)
    stock = await async_get_stock(hass)
    today = dt_util.now().date()
    assert untouched_items(hass, stock, today) == []  # packs age from the day Larder saw them
    assert len(stock.pack_seen) == 2
    for seen in stock.pack_seen.values():
        seen[1] = (today - timedelta(days=400)).isoformat()
    rows = untouched_items(hass, stock, today)
    assert [r["content"] for r in rows] == ["Erbsen", "Linsen"] and rows[0]["months"] == 13
    assert rows[0]["place"] == "Gefriertruhe · Schublade 2" and rows[0]["count"] == 2
    # taken from since → no longer untouched
    stock.takes.append({"key": "erbsen", "day": (today - timedelta(days=10)).isoformat(), "n": 1})
    assert [r["content"] for r in untouched_items(hass, stock, today)] == ["Linsen"]
    res = (await _ws(hass, hass_ws_client, type="larder/data_gaps"))["result"]
    assert res["counts"]["untouched"] == 1 and res["untouched"][0]["content"] == "Linsen"
    # taking it out (used up / given away) removes it
    await _ws(hass, hass_ws_client, type="larder/pack_take", device_id=res["untouched"][0]["device_id"], outcome="eaten", amount=1)
    await hass.async_block_till_done()
    assert untouched_items(hass, stock, today) == []
    remember_packs(hass, stock, today)
    assert len(stock.pack_seen) == 1  # the emptied pack is forgotten
