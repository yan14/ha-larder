"""Block 116 (7.31): the own barcode list – lookup order, learning, bought again, file, action."""

from __future__ import annotations

import json
from unittest.mock import AsyncMock, patch

import pytest

from custom_components.larder.barcodes import Barcodes, code_key, read_file, same_product, valid_check_digit, write_csv
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers import area_registry as ar

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs

SMALL, BIG, OTHER = "4000000000006", "4000000000013", "4000000000020"
LOOKUP = "custom_components.larder.product.async_lookup"
NOTHING = {"found": False, "code": SMALL}


async def _gone(hass, hass_ws_client) -> None:
    for pack in pack_entries(hass):
        res = await _ws(hass, hass_ws_client, type="larder/pack_take", device_id=pack["device_id"], outcome="eaten")
        assert res["success"], res
    await hass.async_block_till_done()
    assert not pack_entries(hass)


def test_codes_and_check_digits() -> None:
    assert valid_check_digit(SMALL) and valid_check_digit("036000291452") and valid_check_digit("96385074")
    assert not valid_check_digit("4000000000007") and not valid_check_digit("123") and not valid_check_digit("٤٠٠٠٠٠٠٠٠٠٠٠٦")
    assert code_key("036000291452") == code_key("0036000291452") == code_key("00036000291452") == "0036000291452"
    assert same_product({"name": "Al Fakher Mint"}, {"brand": "Al Fakher", "name": "Mint", "pack_grams": 200})
    assert not same_product({"name": "Mint", "pack_grams": 200}, {"name": "Mint", "pack_grams": 1000})
    assert not same_product({"name": "Mint"}, {"name": "Lemon Mint"})


def test_file_format_unknown_columns_and_problems() -> None:
    text = f'\ufeffean,brand,name,pack_grams,aromas,origin\n{SMALL},Example,Example Mint,200,"mint,lemon",DE\n036000291452,,Cola,,,\n4000000000007,X,Wrong,,,\n{BIG},X,,,,\n{OTHER},A,One,,,\n{OTHER},A,Two,,,\n'
    rows, problems = read_file(text)
    assert rows[0] == {"ean": SMALL, "brand": "Example", "name": "Example Mint", "pack_grams": 200, "extra": {"aromas": "mint,lemon", "origin": "DE"}}
    assert [r["ean"] for r in rows] == [SMALL, "036000291452"]  # leading zeros stay, two names for one barcode: neither
    assert [p["reason"] for p in problems] == ["ean", "name", "duplicate"]
    out = write_csv(rows)
    assert out.splitlines()[0] == "ean,brand,name,pack_grams,aromas,origin" and f'{SMALL},Example,Example Mint,200,"mint,lemon",DE' in out
    assert read_file(out)[0] == rows
    assert write_csv(rows[1:]).splitlines()[0] == "ean,brand,name,pack_grams,aromas"
    # semicolons and a decimal comma, JSON with a list of aromas, a text that would be a formula
    assert read_file(f"EAN;Name;pack_grams\n{SMALL};Mint;62,5")[0][0]["pack_grams"] == 62.5
    assert read_file(json.dumps({"barcodes": [{"ean": SMALL, "name": "Mint", "aromas": ["mint", "ice"]}]}))[0][0]["extra"] == {"aromas": "mint,ice"}
    assert "'=1+1" in write_csv([{"ean": SMALL, "name": "=1+1"}])
    for wrong in ("", "name,brand\nA,B", "[1", '{"a": 1}'):
        with pytest.raises(ValueError):
            read_file(wrong)


async def test_own_list_wins_and_works_offline(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    text = f'ean,brand,name,pack_grams,aromas\n{SMALL},Example,Example Mint,200,"mint,lemon"'
    seen = await _ws(hass, hass_ws_client, type="larder/barcodes_preview", text=text)
    assert (seen["result"]["new"], seen["result"]["known"], seen["result"]["conflict_count"]) == (1, 0, 0)
    assert not (await async_get_stock(hass)).barcodes.imported  # a preview saves nothing
    assert (await _ws(hass, hass_ws_client, type="larder/barcodes_import", text=text))["result"]["added"] == 1
    with patch(LOOKUP, AsyncMock(side_effect=AssertionError("asked the internet"))):
        res = (await _ws(hass, hass_ws_client, type="larder/product", code=SMALL))["result"]
        assert res["found"] and res["name"] == "Example Mint" and res["brand"] == "Example" and res["quantity"] == "200 g"
        assert res["remembered"] == {"list": "imported", "net": 200, "unit": "g"} and res["product"]["ean"] == SMALL
        away = (await _ws(hass, hass_ws_client, type="larder/put_away", code=SMALL))["result"]
        assert away["status"] == "unknown" and away["name"] == "Example Mint" and away["remembered"]["net"] == 200
    # your own entry counts before the imported one; aromas still come from the file
    await _ws(hass, hass_ws_client, type="larder/barcode_set", ean=SMALL, name="Mint of mine", brand="Example", pack_grams=250)
    assert (await _ws(hass, hass_ws_client, type="larder/product", code=SMALL))["result"]["name"] == "Mint of mine"
    # a wrong check digit is not entered
    assert not (await _ws(hass, hass_ws_client, type="larder/barcode_set", ean="4000000000007", name="x"))["success"]
    # not in the list: as before
    with patch(LOOKUP, AsyncMock(return_value={**NOTHING, "code": OTHER})) as asked:
        assert not (await _ws(hass, hass_ws_client, type="larder/product", code=OTHER))["result"]["found"]
        assert asked.called


async def test_contradictions_are_decided_by_the_user(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [{"content": "Example Mint", "quantity": 1, "product": {"ean": SMALL}}])
    text = f"ean,brand,name,pack_grams,aromas\n{SMALL},Other,Lemon,50,lemon\n{BIG},Other,Grape,50,grape"
    seen = (await _ws(hass, hass_ws_client, type="larder/barcodes_preview", text=text))["result"]
    assert seen["new"] == 1 and seen["conflicts"][0]["have"]["name"] == "Example Mint" and seen["conflicts"][0]["file"]["name"] == "Lemon"
    res = (await _ws(hass, hass_ws_client, type="larder/barcodes_import", text=text))["result"]
    assert (res["added"], res["changed"], res["kept"]) == (1, 0, 1)
    codes = (await async_get_stock(hass)).barcodes
    assert codes.get(SMALL)["name"] == "Example Mint" and "extra" not in codes.get(SMALL)
    res = (await _ws(hass, hass_ws_client, type="larder/barcodes_import", text=text, replace=[SMALL]))["result"]
    assert res["changed"] == 1 and codes.get(SMALL)["name"] == "Lemon" and codes.get(SMALL)["extra"] == {"aromas": "lemon"}
    # nothing in stock is renamed
    assert pack_entries(hass)[0]["content"] == "Example Mint"


async def test_bought_again_after_the_last_pack_is_gone(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    cellar = ar.async_get(hass).async_create("Keller")
    made = await _packs(hass, hass_ws_client, [
        {"content": "Mint", "quantity": 200, "unit": "grams", "best_before": "2027-05-01", "product": {"ean": SMALL, "brand": "Example", "price": 20}},
        {"content": "Mint", "quantity": 1000, "unit": "grams", "product": {"ean": BIG, "brand": "Example"}},
    ], cellar.id, "Regal")
    for item, tare in zip(made, (35, 90), strict=True):
        res = await _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=item["device_id"], tare=tare)
        assert res["success"], res
    await _gone(hass, hass_ws_client)
    with patch(LOOKUP, AsyncMock(side_effect=AssertionError("asked the internet"))):
        scans = {code: (await _ws(hass, hass_ws_client, type="larder/put_away", code=code))["result"] for code in (SMALL, BIG)}
        plans = {code: (await _ws(hass, hass_ws_client, type="larder/put_away_plan", items=[{"name": "Mint", "ean": code}]))["result"]["items"][0] for code in scans}
        for code, net, tare in ((SMALL, 200, 35), (BIG, 1000, 90)):
            res, plan = scans[code], plans[code]
            assert res["status"] == "unknown" and res["name"] == "Mint"
            memory = res["remembered"]
            assert (memory["net"], memory["unit"], memory["counted"], memory["tare"]) == (net, "g", "g", tare)
            assert memory["area_id"] == cellar.id and memory["compartment"] == "Regal" and memory["kind"] == "pack"
            # opening date, rest, date and price belong to the single pack
            assert not {"price", "opened", "left", "best_before", "store"} & (set(memory) | set(res["product"]))
            assert plan["area_id"] == cellar.id and plan["compartment"] == "Regal" and plan["remembered"]["net"] == net
            await _packs(hass, hass_ws_client, [{"content": "Mint", "quantity": 2, "unit": "pieces", "product": res["product"], "remembered": True}], cellar.id, "Regal")
    packs = pack_entries(hass)
    assert sorted(p["measured"]["amount"] for p in packs) == [200, 200, 1000, 1000]
    for pack in packs:
        attrs = hass.states.get(next(s.entity_id for s in hass.states.async_all("text") if s.attributes.get("ean") == pack["ean"] and s.state == "Mint")).attributes
        assert attrs["tare_grams"] == (35 if pack["ean"] == SMALL else 90) and attrs["weights_source"]["tare"] == "remembered"
        assert not pack["opened"] and pack["price"] is None


async def test_the_other_size_does_not_join_the_first(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [{"content": "Mint", "quantity": 1, "product": {"ean": SMALL, "package": "200 g"}}])
    await _ws(hass, hass_ws_client, type="larder/barcode_set", ean=BIG, name="Mint", pack_grams=1000)
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", code=BIG))["result"]
    assert res["status"] == "added" and res["new_entry"]
    assert {p["ean"]: (p["package"], p["count"]) for p in pack_entries(hass)} == {SMALL: ("200 g", 1), BIG: ("1000 g", 1)}
    # the same size joins as before
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", code=SMALL))["result"]
    assert not res["new_entry"] and res["count"] == 2


async def test_never_the_rest_and_corrections_count(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    made = await _packs(hass, hass_ws_client, [{"content": "Mint", "quantity": 200, "unit": "grams", "product": {"ean": SMALL}}])
    device = made[0]["device_id"]
    await _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=device, left=80)
    codes = (await async_get_stock(hass)).barcodes
    assert codes.get(SMALL)["net"] == 200
    # the size was typed wrong: corrected on the pack
    await _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=device, net=250, tare=30, full=True)
    assert (codes.get(SMALL)["net"], codes.get(SMALL)["tare"], codes.get(SMALL)["gross"]) == (250, 30, 280)
    assert codes.get(SMALL)["pack_grams"] == 250
    # … or on the product
    stock = await async_get_stock(hass)
    stock.set_size("Mint", 300, "g")
    assert codes.get(SMALL)["net"] == 300


async def test_without_a_barcode_the_name_counts(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    made = await _packs(hass, hass_ws_client, [{"content": "Loose tea", "quantity": 1}])
    await _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=made[0]["device_id"], net=100, tare=10)
    await _gone(hass, hass_ws_client)
    await _packs(hass, hass_ws_client, [{"content": "Loose tea", "quantity": 1}])
    state = next(s for s in hass.states.async_all("text") if s.state == "Loose tea")
    assert state.attributes["net_grams"] == 100 and state.attributes["weights_source"]["net"] == "remembered"
    assert not (await async_get_stock(hass)).barcodes.own


async def test_take_over_once_and_double_barcodes_are_reported(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [
        {"content": "Mint", "quantity": 1, "product": {"ean": SMALL}},
        {"content": "Lemon", "quantity": 1, "product": {"ean": BIG}},
        {"content": "Orange", "quantity": 1, "product": {"ean": BIG}},
    ])
    stock = await async_get_stock(hass)
    stock.barcodes.own = {}  # as after the update from 7.30
    stock.ean_names[OTHER] = "Old name"
    res = (await _ws(hass, hass_ws_client, type="larder/barcodes"))["result"]
    assert res["take_over"] == 3 and res["double"] == [{"ean": BIG, "names": ["Lemon", "Orange"]}]
    assert (await _ws(hass, hass_ws_client, type="larder/barcodes_take_over"))["result"]["added"] == 3
    res = (await _ws(hass, hass_ws_client, type="larder/barcodes", search="old"))["result"]
    assert res["take_over"] == 0 and res["total"] == 3 and [i["name"] for i in res["items"]] == ["Old name"]
    # a name alone still asks the product databases for the rest
    with patch(LOOKUP, AsyncMock(return_value={"found": True, "name": "Other", "product": {"ean": OTHER, "brand": "B"}, "product_type": "food"})):
        found = (await _ws(hass, hass_ws_client, type="larder/product", code=OTHER))["result"]
    assert found["name"] == "Old name" and found["product"]["brand"] == "B"
    # removed: gone from both
    await _ws(hass, hass_ws_client, type="larder/barcode_remove", ean=OTHER)
    assert OTHER not in stock.ean_names and stock.barcodes.get(OTHER) is None


async def test_the_list_survives_a_restart_and_old_data(hass) -> None:
    codes = Barcodes(hass)
    await codes.async_load()  # no file yet
    assert codes.rows() == []
    codes.learn(SMALL, "Mint", {"net": 200, "unit": "g", "pack_grams": 200, "tare": 35})
    codes.take_file(f"ean,name,aromas\n{SMALL},Mint,mint", set())
    await codes._store.async_save(codes._data())  # noqa: SLF001
    again = Barcodes(hass)
    await again.async_load()
    assert again.get(SMALL)["tare"] == 35 and again.get(SMALL)["extra"] == {"aromas": "mint"}
    await again._store.async_save({"own": {SMALL: "broken", BIG: {"name": "Fine"}}, "imported": None})  # noqa: SLF001
    third = Barcodes(hass)
    await third.async_load()
    assert list(third.own) == [BIG]


async def test_action_for_other_integrations(hass, hass_ws_client, hass_read_only_user) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [{"content": "Example Mint", "quantity": 2, "product": {"ean": SMALL, "brand": "Example", "package": "200 g"}}])
    text = f'ean,brand,name,pack_grams,aromas\n{SMALL},Example,Mint,200,"mint, lemon"\n{BIG},Example,Grape,50,'
    await _ws(hass, hass_ws_client, type="larder/barcodes_import", text=text)
    res = await hass.services.async_call("larder", "get_barcodes", {}, blocking=True, return_response=True)
    assert res["count"] == 2 and "get_barcodes" in res["features"] and res["api_version"] == 1
    by_code = {r["ean"]: r for r in res["barcodes"]}
    assert by_code[SMALL] == {"ean": SMALL, "brand": "Example", "name": "Example Mint", "pack_grams": 200, "aromas": ["mint", "lemon"], "in_stock": True, "packs": 2, "list": "own"}
    assert by_code[BIG]["in_stock"] is False and by_code[BIG]["aromas"] == [] and by_code[BIG]["list"] == "imported"
    one = await hass.services.async_call("larder", "get_barcodes", {"ean": BIG}, blocking=True, return_response=True)
    assert one["count"] == 1
    from homeassistant.core import Context  # noqa: PLC0415

    with pytest.raises(Unauthorized):
        await hass.services.async_call("larder", "get_barcodes", {}, blocking=True, return_response=True, context=Context(user_id=hass_read_only_user.id))


async def test_export_only_for_administrators(hass, hass_ws_client, hass_client, hass_client_no_auth) -> None:
    await _setup(hass, "AAAA")
    await _ws(hass, hass_ws_client, type="larder/barcode_set", ean=SMALL, name="Mint", brand="Example", pack_grams=200)
    resp = await (await hass_client()).get("/api/larder/export/barcodes.csv")
    assert resp.status == 200 and (await resp.text()).splitlines() == ["ean,brand,name,pack_grams,aromas", f"{SMALL},Example,Mint,200,"]
    assert (await (await hass_client_no_auth()).get("/api/larder/export/barcodes.csv")).status == 401


async def test_automation_puts_away_like_before(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    cellar = ar.async_get(hass).async_create("Keller")
    await _packs(hass, hass_ws_client, [{"content": "Mint", "quantity": 200, "unit": "grams", "product": {"ean": SMALL}}], cellar.id)
    await _gone(hass, hass_ws_client)
    await hass.services.async_call("larder", "add_stock", {"code": SMALL, "packs": 2}, blocking=True, return_response=True)
    assert [(p["measured"]["amount"], p["area_id"]) for p in pack_entries(hass)] == [(200, cellar.id)] * 2
