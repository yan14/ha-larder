"""Tests block 68 (6.18): quick put-away – GS1 2D codes, the one list, receipts and PDFs."""

from datetime import date

from custom_components.larder.content_photo import sniff_type
from custom_components.larder.gs1 import parse_gs1
from custom_components.larder.product import API
from custom_components.larder.receipt_photo import MAX_ITEMS, parse_items
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .test_block18 import _create
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

EAN = "4000000000001"


def test_gs1_codes() -> None:
    assert parse_gs1("]d201040000000000011727063010L4711") == {"gtin": "4000000000001", "best_before": "2027-06-30", "use_by": True, "batch": "L4711"}
    assert parse_gs1("0104000000000001\x1d10L1\x1d15270600")["best_before"] == "2027-06-30"  # day 00 = end of the month
    assert parse_gs1("(01)04000000000001(15)271231") == {"gtin": "4000000000001", "best_before": "2027-12-31", "use_by": False}
    assert parse_gs1("https://id.gs1.org/01/04000000000001/10/A1?15=270115")["best_before"] == "2027-01-15"
    assert parse_gs1("https://example.org/01/x") is None
    for plain in ("4000000000001", "LARDER:AAAA", "", "0123"):
        assert parse_gs1(plain) is None
    assert parse_gs1("(01)04000000000001(17)271399") == {"gtin": "4000000000001"}  # invalid month: no date


def test_receipt_reads_long_invoices_and_sniffs_files() -> None:
    items = parse_items({"found": True, "items": [{"name": f"Artikel {i}", "count": 1} for i in range(80)]})
    assert len(items) == 80 and MAX_ITEMS >= 100
    assert sniff_type(b"%PDF-1.7 ...") == "application/pdf"
    assert sniff_type(b"\xff\xd8\xff\xe0xx") == "image/jpeg"
    assert sniff_type(b"\x89PNG\r\n") == "image/png"
    assert sniff_type(b"hello") is None


async def test_put_away_with_a_gs1_code(hass: HomeAssistant, hass_ws_client, aioclient_mock) -> None:
    await _setup(hass, "AAAA")
    cellar = ar.async_get(hass).async_create("Keller")
    await _create(hass, hass_ws_client, "pack", [{"content": "Erbsen", "quantity": 2, "unit": "pieces", "product": {"ean": EAN}}], cellar.id)
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", code="]d20104000000000001152706301012"))["result"]
    assert res["status"] == "added" and res["date_scanned"] and res["best_before"] == "2027-06-30"
    erbsen = sorted((p["count"], p["best_before"]) for p in pack_entries(hass) if p["content"] == "Erbsen")
    assert erbsen == [(1, "2027-06-30"), (2, None)]
    # a plain EAN keeps working the same way
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", code=EAN))["result"]
    assert res["status"] == "added" and "date_scanned" not in res
    # unknown: the GTIN as code and the date for later
    aioclient_mock.get(API.format(code="5000000000002"), json={"status": 1, "product": {"product_name": "Senf"}})
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", code="(01)05000000000002(15)270101"))["result"]
    assert (res["status"], res["code"], res["name"], res["best_before"]) == ("unknown", "5000000000002", "Senf", "2027-01-01")


async def test_one_list_renames_and_changes_the_kind(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    made = await _create(hass, hass_ws_client, "pack", [{"content": "Develey Senf mittelscharf 250ml", "quantity": 1, "unit": "pieces"}, {"content": "Zahnpasta", "quantity": 1, "unit": "pieces"}])
    senf, paste = (m["device_id"] for m in made)
    res = await _ws(hass, hass_ws_client, type="larder/put_away_save", rows=[
        {"device_id": senf, "content": "Senf mittelscharf", "best_before": date(2027, 6, 30).isoformat()},
        {"device_id": paste, "kind": "household"},
    ])
    assert res["success"], res
    await hass.async_block_till_done()
    packs = {p["device_id"]: p for p in pack_entries(hass)}
    assert (packs[senf]["content"], packs[senf]["best_before"]) == ("Senf mittelscharf", "2027-06-30")
    assert packs[paste]["kind"] == "household"
    bad = await _ws(hass, hass_ws_client, type="larder/put_away_save", rows=[{"device_id": senf, "kind": "voucher"}])
    assert not bad["success"]
