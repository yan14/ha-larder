"""7.3 (Block 88, #352, #359–#362): in the shop and at the checkout."""

from datetime import timedelta
from http import HTTPStatus

from custom_components.larder.checkout import (
    async_get_checkout,
    barcode_svg,
    code128_values,
    ean13_digits,
    expected_total,
    guess_format,
    packs_of,
)
from custom_components.larder.receipt_photo import URL as RECEIPT_URL, parse_total
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_block27 import _voucher
from .test_block29 import _list
from .test_disposable import _ws
from .test_recipe_photo import _fake_ai, _form, ready  # noqa: F401
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


def test_barcodes_are_drawn_locally() -> None:
    assert ean13_digits("400638133393") == "4006381333931"  # check digit added
    assert ean13_digits("4006381333931") == "4006381333931"
    assert ean13_digits("4006381333932") is None  # wrong check digit
    assert ean13_digits("12345") is None
    svg = barcode_svg("ean13", "4006381333931")
    assert svg.startswith('<svg xmlns="http://www.w3.org/2000/svg"') and "4 006381 333931" in svg
    # Code 128: set C for an even number of digits, set B otherwise; check digit and stop
    assert code128_values("12345678")[:5] == [105, 12, 34, 56, 78]
    assert code128_values("ABC-123")[:4] == [104, 33, 34, 35]
    assert code128_values("ABC")[-1] == 106 and code128_values("Grüße") is None
    assert barcode_svg("code128", "PAYBACK 1234") and barcode_svg("code128", "") is None
    assert '<svg xmlns="http://www.w3.org/2000/svg"' in barcode_svg("qr", "https://example.com/card/42")
    assert barcode_svg("qr", "") is None and barcode_svg("aztec", "1") is None
    assert guess_format("4006381333931") == "ean13" and guess_format("GUT-2026-XY") == "code128"


def test_packs_and_expected_total() -> None:
    assert packs_of({"description": "3× · groß"}) == 3 and packs_of({"summary": "Senf (2× · scharf)"}) == 2
    assert packs_of({"description": "500 g"}) == 1
    total, missing = expected_total([
        {"summary": "Senf", "price": 1.5, "description": "2×"},
        {"summary": "Salz (fein)", "price": None},
        {"summary": "Milch", "price": 1.19},
    ])
    assert total == 4.19 and missing == ["Salz"]
    assert parse_total({"total": "23.4"}) == 23.4 and parse_total({"total": 0}) is None and parse_total(None) is None


async def test_loyalty_cards(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    res = await _ws(hass, hass_ws_client, type="larder/loyalty_card_save", name="Payback", store="Rewe", number="4006381333932", format="ean13")
    assert not res["success"] and res["error"]["code"] == "invalid_number"
    res = await _ws(hass, hass_ws_client, type="larder/loyalty_card_save", name="Payback", store="Rewe", number="400638133393", format="ean13")
    assert res["success"], res
    card = res["result"]["card"]
    assert card["number"] == "400638133393" and card["svg"].startswith("<svg")
    # a card from an image entity of another integration: no number needed, no SVG
    res = await _ws(hass, hass_ws_client, type="larder/loyalty_card_save", name="Lidl Plus", store="Lidl", entity="image.lidl_plus_card", zone="zone.lidl")
    lidl = res["result"]["card"]
    assert lidl["entity"] == "image.lidl_plus_card" and "svg" not in lidl and lidl["zone"] == "zone.lidl"
    # editing keeps the id; the shop becomes known
    res = await _ws(hass, hass_ws_client, type="larder/loyalty_card_save", card_id=card["id"], name="PAYBACK", store="Rewe", number="ABC 123", format="code128")
    assert [c["name"] for c in res["result"]["cards"]] == ["Lidl Plus", "PAYBACK"]
    res = await _ws(hass, hass_ws_client, type="larder/stores")
    assert {"Rewe", "Lidl"} <= {s["name"] for s in res["result"]["stores"]}
    res = await _ws(hass, hass_ws_client, type="larder/loyalty_card_delete", card_id=lidl["id"])
    assert [c["name"] for c in res["result"]["cards"]] == ["PAYBACK"]
    res = await _ws(hass, hass_ws_client, type="larder/loyalty_cards")
    assert res["result"]["cards"][0]["svg"].startswith("<svg")


async def test_checkout_card_and_vouchers_of_the_shop(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _ws(hass, hass_ws_client, type="larder/loyalty_card_save", name="Payback", store="Rewe", number="400638133393", format="ean13")
    await _ws(hass, hass_ws_client, type="larder/loyalty_card_save", name="dm Payback", store="dm", number="12345678", format="code128")
    late = await _voucher(hass, hass_ws_client, "Rewe", 10, 60)
    soon = await _voucher(hass, hass_ws_client, "REWE Gutschein", 5, 3)
    await _voucher(hass, hass_ws_client, "Rewe", 20, -2)  # expired: not shown
    await _voucher(hass, hass_ws_client, "Thalia", 25, 10)
    await _ws(hass, hass_ws_client, type="larder/voucher_update", device_id=soon["device_id"], code="GUT-42")
    res = (await _ws(hass, hass_ws_client, type="larder/checkout", store="Rewe City"))["result"]
    assert [c["name"] for c in res["cards"]] == ["Payback"]
    assert [(v["name"], v["value"], v["days"]) for v in res["vouchers"]] == [("REWE Gutschein", 5, 3), ("Rewe", 10, 60)]
    assert res["vouchers"][0]["code"] == "GUT-42" and res["vouchers"][0]["svg"].startswith("<svg")
    assert res["vouchers"][1]["device_id"] == late["device_id"]
    # without a shop: every card and every valid voucher
    res = (await _ws(hass, hass_ws_client, type="larder/checkout"))["result"]
    assert len(res["cards"]) == 2 and [v["name"] for v in res["vouchers"]] == ["REWE Gutschein", "Thalia", "Rewe"]
    # codes only for administrators
    hass_admin_user.groups = []
    res = (await _ws(hass, hass_ws_client, type="larder/checkout", store="Rewe"))["result"]
    assert "code" not in res["vouchers"][0] and "svg" not in res["vouchers"][0]


async def test_didnt_get_it_and_expected_total(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    todo = await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    pantry = ar.async_get(hass).async_create("Vorrat")
    await _packs(hass, hass_ws_client, [{"content": "Senf", "quantity": 1, "unit": "pieces"}, {"content": "Hefe", "quantity": 1, "unit": "pieces"}], pantry.id, "")
    for store, price in (("Aldi", 0.99), ("dm", 1.29)):
        await _ws(hass, hass_ws_client, type="larder/receipt_add", area_id=pantry.id, store=store, items=[{"content": "Senf", "quantity": 1, "product": {"price": price, "price_source": "receipt"}}])
    await _ws(hass, hass_ws_client, type="larder/receipt_add", area_id=pantry.id, store="Aldi", items=[{"content": "Hefe", "quantity": 1, "product": {"price": 0.15, "price_source": "receipt"}}])
    for summary in ("Senf", "Hefe", "Salz"):
        await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": summary}, blocking=True)
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode", store="Aldi"))["result"]
    assert view["missing_prices"] == ["Salz"]
    checkout = await async_get_checkout(hass)
    today = dt_util.now().date()
    assert checkout.expected_for("aldi", today)["total"] == 1.14
    # the receipt is compared with it
    _fake_ai(hass, {"found": True, "store": "ALDI", "total": 3.5, "items": [{"name": "Senf", "count": 1, "price": 0.99}]})
    # "didn't get it" – kept for the next trip: hidden today, still open on the list
    res = await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Senf", action="next", store="Aldi")
    assert res["result"] == {"content": "Senf", "missing": 1}
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode", store="Aldi"))["result"]
    senf = next(i for i in view["items"] if i["summary"] == "Senf")
    assert senf["kept"] is True and "Senf" in todo.open()
    # missing a second time (another day) → "often missing here – dm?"
    checkout.missed["senf"]["stores"]["aldi"][0] = (today - timedelta(days=10)).isoformat()
    await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Senf", action="clear")
    await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Senf", action="next", store="Aldi")
    await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Senf", action="clear")
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode", store="Aldi"))["result"]
    senf = next(i for i in view["items"] if i["summary"] == "Senf")
    assert "kept" not in senf and senf["often_missing"] == {"count": 2, "try": "dm"}
    # get it at another shop: elsewhere at Aldi, here at dm
    res = await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Senf", action="store", store="Aldi", target="dm")
    assert res["success"]
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode", store="Aldi"))["result"]
    senf = next(i for i in view["items"] if i["summary"] == "Senf")
    assert senf["here"] is False and senf["prefer"] == "dm" and "often_missing" not in senf
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode", store="dm"))["result"]
    assert next(i for i in view["items"] if i["summary"] == "Senf")["here"] is True
    res = await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Senf", action="store", store="Aldi")
    assert not res["success"]
    # a new day is a new trip
    checkout.next_trip["hefe"] = {"name": "Hefe", "store": "aldi", "day": (today - timedelta(days=1)).isoformat()}
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]
    assert "kept" not in next(i for i in view["items"] if i["summary"] == "Hefe")


async def test_receipt_total_compared_with_the_expected_one(hass: HomeAssistant, hass_client, ready) -> None:  # noqa: F811
    checkout = await async_get_checkout(hass)
    today = dt_util.now().date()
    checkout.remember_expected("Aldi", 21.8, ["Salz"], today)
    checkout.remember_expected("Aldi", 12.0, [], today)  # later in the trip the list is shorter: the higher one stays
    _fake_ai(hass, {"found": True, "store": "ALDI", "total": 23.4, "items": [{"name": "Milch", "count": 2, "price": 1.19}]})
    client = await hass_client()
    resp = await client.post(RECEIPT_URL, data=_form(("bon.jpg", "image/jpeg", b"\xff\xd8x")))
    assert resp.status == HTTPStatus.OK
    data = await resp.json()
    assert data["total"] == 23.4 and data["expected"] == {"day": today.isoformat(), "total": 21.8, "missing": ["Salz"]}
    # an old expectation is not compared
    checkout.expected["aldi"]["day"] = (today - timedelta(days=5)).isoformat()
    resp = await client.post(RECEIPT_URL, data=_form(("bon.jpg", "image/jpeg", b"\xff\xd8x")))
    assert (await resp.json())["expected"] is None
