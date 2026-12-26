"""Tests 7.37.1: many requests ask for all packs – the rows are kept as long as nothing about them changed."""

import copy

import pytest

from custom_components.larder.const import DOMAIN
from custom_components.larder.journal import async_get_journal
from custom_components.larder.stock_view import _pack_row, _read_pack, pack_entries
from homeassistant.helpers import area_registry as ar, device_registry as dr

from .test_disposable import _ws
from .test_recipes import _setup


@pytest.fixture(autouse=True)
def _enable(enable_custom_integrations):
    yield


async def test_a_kept_row_is_always_the_current_one(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    areas = ar.async_get(hass)
    cellar, kitchen = areas.async_create("Keller"), areas.async_create("Küche")
    res = await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", area_id=cellar.id, items=[{"content": "Milch", "quantity": 3, "unit": "pieces", "product": {"price": 1.0}}, {"content": "Reis"}])
    assert res["success"], res
    await hass.async_block_till_done()
    milk, rice = res["result"]["items"]
    hass.data[DOMAIN]["pack_rows"].clear() if "pack_rows" in hass.data[DOMAIN] else None

    def row(content: str) -> dict:
        kept = {r["content"]: r for r in pack_entries(hass)}
        hass.data[DOMAIN].pop("pack_rows", None)
        assert kept == {r["content"]: r for r in pack_entries(hass)}  # the same as read anew
        return kept[content]

    first = pack_entries(hass)
    first[0]["content"] = "changed by the caller"
    assert row("Milch")["area"] == "Keller"
    pack_entries(hass)
    dr.async_get(hass).async_update_device(milk["device_id"], area_id=kitchen.id)
    assert row("Milch")["area"] == "Küche"
    pack_entries(hass)
    areas.async_update(kitchen.id, name="Wohnküche")
    assert row("Milch")["area"] == "Wohnküche"
    pack_entries(hass)
    await _ws(hass, hass_ws_client, type="larder/pack_open", device_id=milk["device_id"])
    await hass.async_block_till_done()
    assert row("Milch")["opened"]
    entry = next(e for e in hass.config_entries.async_entries(DOMAIN) if e.data.get("cc") == rice["cc"])
    pack_entries(hass)
    hass.config_entries.async_update_entry(entry, data={**entry.data, "kind": "household"})
    assert row("Reis")["kind"] == "household"
    assert _pack_row is not _read_pack


async def test_an_old_journal_is_made_small_after_the_start(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    journal = await async_get_journal(hass)
    await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[{"content": "Milch"}])
    await hass.async_block_till_done()
    await journal.async_flush()
    known = copy.deepcopy(journal.records)
    journal._write_due = False
    journal._load_data(journal._data())
    assert known and journal.records == known and not journal._write_due
    journal._load_data({"records": known})
    assert journal.records == known and journal._write_due
