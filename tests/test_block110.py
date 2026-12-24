"""Tests Block 110 (7.25): one row for the stocktake and the compartment view."""

from datetime import timedelta

import pytest

from custom_components.larder.journal import async_get_journal
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_block94 import _leisure
from .test_block106 import _fill
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


async def _house(hass, ws):
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Keller")
    product = {"brand": "Mutti", "ean": "4000000000006", "price": 1.5}
    best = (dt_util.now().date() + timedelta(days=100)).isoformat()
    await _packs(hass, ws, [{"content": "Tomaten", "quantity": 4, "unit": "pieces", "product": product, "best_before": best}, {"content": "Mehl", "quantity": 1000, "unit": "grams"}], area.id)
    await hass.async_block_till_done()
    return area, best


def _of(hass, name):
    return sorted((p for p in pack_entries(hass) if p["content"] == name), key=lambda p: p["count"])


async def _set(hass, ws, name, amount, **more):
    res = await _ws(hass, ws, type="larder/shelf_set", device_id=_of(hass, name)[-1]["device_id"], amount=amount, **more)
    await hass.async_block_till_done()
    return res


async def _undo(hass, ws, res):
    out = await _ws(hass, ws, type="larder/shelf_undo", undo_id=res["result"]["undo_id"])
    await hass.async_block_till_done()
    return out


@pytest.mark.parametrize(("outcome", "kind", "takes"), [("eaten", "eaten", 2), ("thrown", "thrown", 2), ("never", "removed", 0)])
async def test_less(hass: HomeAssistant, hass_ws_client, outcome, kind, takes) -> None:
    await _house(hass, hass_ws_client)
    stock = await async_get_stock(hass)
    res = await _set(hass, hass_ws_client, "Tomaten", 2, outcome=outcome)
    assert res["success"], res
    assert _of(hass, "Tomaten")[0]["count"] == 2
    record = (await async_get_journal(hass)).records[-1]
    assert (record["kind"], record["n"]) == (kind, 2)
    assert sum(t.get("n", 1) for t in stock.takes_of("tomaten")) == takes
    assert (await _undo(hass, hass_ws_client, res))["success"]
    assert _of(hass, "Tomaten")[0]["count"] == 4
    # everything gone, and back again
    res = await _set(hass, hass_ws_client, "Tomaten", 0, outcome=outcome)
    assert not _of(hass, "Tomaten") and (await async_get_journal(hass)).records[-1]["kind"] == kind
    assert (await _undo(hass, hass_ws_client, res))["success"]
    assert _of(hass, "Tomaten")[0]["count"] == 4


async def test_less_grams(hass: HomeAssistant, hass_ws_client) -> None:
    await _house(hass, hass_ws_client)
    await (await async_get_journal(hass)).async_flush()
    res = await _set(hass, hass_ws_client, "Mehl", 700, outcome="never")
    added = next(r for r in (await async_get_journal(hass)).records if r["content"] == "Mehl")
    assert (added["kind"], added["n"]) == ("added", 1)  # one pack, not 1000
    record = (await async_get_journal(hass)).records[-1]
    assert (_of(hass, "Mehl")[0]["measured"]["amount"], record["kind"], record["n"], record["grams"]) == (700, "removed", 0, 300)
    assert (await _undo(hass, hass_ws_client, res))["success"]
    assert _of(hass, "Mehl")[0]["measured"]["amount"] == 1000
    await _set(hass, hass_ws_client, "Mehl", 900)
    record = (await async_get_journal(hass)).records[-1]
    assert (record["kind"], record["grams"]) == ("eaten", 100)
    # #470: an amount
    res = await _ws(hass, hass_ws_client, type="larder/shelf_take", device_id=_of(hass, "Mehl")[0]["device_id"], amount=150)
    await hass.async_block_till_done()
    assert (res["result"]["left"], _of(hass, "Mehl")[0]["opened"]) == (750, dt_util.now().date().isoformat())
    assert (await _undo(hass, hass_ws_client, res))["success"]
    assert _of(hass, "Mehl")[0]["measured"]["amount"] == 900
    await _set(hass, hass_ws_client, "Mehl", 950)
    assert _of(hass, "Mehl")[0]["measured"]["amount"] == 950


async def test_left_of_an_opened_pack(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Keller")
    await _packs(hass, hass_ws_client, [{"content": "Senf", "quantity": 1, "unit": "pieces", "product": {"net": 200}}], area.id)
    device = _of(hass, "Senf")[0]["device_id"]
    assert (await _ws(hass, hass_ws_client, type="larder/pack_weight", device_id=device, left=150))["success"]
    for amount, outcome in ((100, "eaten"), (60, "never"), (80, "eaten")):
        assert (await _set(hass, hass_ws_client, "Senf", amount, left=True, outcome=outcome))["success"]
        assert (_of(hass, "Senf")[0]["left"], _of(hass, "Senf")[0]["count"]) == (amount, 1)
    assert (await _set(hass, hass_ws_client, "Senf", 500, left=True))["error"]["code"] == "shelf_failed"
    await _set(hass, hass_ws_client, "Senf", 0, left=True, outcome="never")
    assert not _of(hass, "Senf")


async def test_containers(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    from custom_components.larder.devices import device_of
    from custom_components.larder.history import async_get_history

    number = await _fill(hass, "Reis", 500)
    device = device_of(hass, "AAAA").id
    say = lambda **m: _ws(hass, hass_ws_client, type="larder/shelf_set", device_id=device, **m)  # noqa: E731
    assert (await say(amount=300))["success"]
    await hass.async_block_till_done()
    assert float(hass.states.get(number).state) == 300
    res = await say(amount=0, outcome="never")
    await hass.async_block_till_done()
    assert float(hass.states.get(number).state) == 0 and not (await async_get_history(hass)).records
    assert (await _undo(hass, hass_ws_client, res))["success"]
    assert float(hass.states.get(number).state) == 300


async def test_found_more(hass: HomeAssistant, hass_ws_client) -> None:
    _area, best = await _house(hass, hass_ws_client)
    stock = await async_get_stock(hass)
    logged = len(stock.put_away_log)
    res = await _set(hass, hass_ws_client, "Tomaten", 6)
    assert [(p["count"], p["best_before"]) for p in _of(hass, "Tomaten")] == [(6, best)] and res["result"]["undo_id"]
    other = (dt_util.now().date() + timedelta(days=30)).isoformat()
    res = await _set(hass, hass_ws_client, "Tomaten", 8, best_before=other, price=0.99)
    new, old = _of(hass, "Tomaten")
    assert (new["count"], new["best_before"], new["price"], new["brand"], new["ean"]) == (2, other, 0.99, "Mutti", "4000000000006")
    assert (old["count"], old["best_before"], old["price"]) == (6, best, 1.5) and new["device_id"] == res["result"]["new_device_id"]
    assert len(stock.put_away_log) == logged and not getattr(stock, "buy_days", {}).get("tomaten")
    assert (await _undo(hass, hass_ws_client, res))["success"]
    assert [p["count"] for p in _of(hass, "Tomaten")] == [6]


async def test_missing_product_and_move(hass: HomeAssistant, hass_ws_client) -> None:
    area, best = await _house(hass, hass_ws_client)
    kitchen = ar.async_get(hass).async_create("Küche")
    other = (dt_util.now().date() + timedelta(days=30)).isoformat()
    res = await _ws(hass, hass_ws_client, type="larder/shelf_add", content="Tomaten", packs=2, area_id=kitchen.id, compartment="Regal", best_before=other)
    await hass.async_block_till_done()
    new = _of(hass, "Tomaten")[0]
    assert res["success"] and (new["count"], new["area_id"], new["compartment"], new["best_before"], new["brand"]) == (2, kitchen.id, "Regal", other, "Mutti")
    assert not (await _ws(hass, hass_ws_client, type="larder/shelf_add", content="Unbekannt", area_id=kitchen.id))["success"]

    items = [{"device_id": _of(hass, "Tomaten")[-1]["device_id"], "count": 3}, {"device_id": _of(hass, "Mehl")[0]["device_id"]}]
    res = await _ws(hass, hass_ws_client, type="larder/shelf_move", items=items, area_id=kitchen.id, compartment="Oben")
    await hass.async_block_till_done()
    there = {p["content"]: p["count"] for p in pack_entries(hass) if p["compartment"] == "Oben"}
    assert res["result"]["moved"] == 2 and there == {"Tomaten": 3, "Mehl": 1}
    assert (await _undo(hass, hass_ws_client, res))["result"]["undone"] == 2
    assert not [p for p in pack_entries(hass) if p["compartment"] == "Oben"]
    assert sorted((p["count"], p["area_id"] == area.id) for p in _of(hass, "Tomaten")) == [(2, False), (4, True)]


async def test_rights(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    from custom_components.larder.devices import device_of

    await _house(hass, hass_ws_client)
    res = await _set(hass, hass_ws_client, "Tomaten", 3)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    async def ask(**msg):
        await client.send_json_auto_id(msg)
        return await client.receive_json()

    assert (await ask(type="larder/shelf_undo", undo_id=res["result"]["undo_id"]))["error"]["code"] == "unauthorized"
    assert (await ask(type="larder/shelf_move", items=[{"device_id": device_of(hass, "AAAA").id}], compartment="X"))["error"]["code"] == "unauthorized"
    own = await ask(type="larder/shelf_set", device_id=_of(hass, "Tomaten")[0]["device_id"], amount=2)
    assert own["success"] and (await ask(type="larder/shelf_undo", undo_id=own["result"]["undo_id"]))["success"]


async def test_no_date_made_up_in_genuss(hass: HomeAssistant, hass_ws_client) -> None:
    """#471: opening something in a Genuss / Hobby area notes the day and leaves the date alone."""
    await _leisure(hass, hass_ws_client)
    packs = [p for p in pack_entries(hass) if not p["opened"] and p["content"] != "Minztee"]
    assert packs
    for how, pack in zip(("pack_open", "service"), [packs[0], packs[-1]], strict=True):
        if how == "pack_open":
            res = await _ws(hass, hass_ws_client, type="larder/pack_open", device_id=pack["device_id"])
            assert res["result"]["best_before"] == pack["best_before"]
        else:
            await hass.services.async_call("larder", "mark_opened", {"product": pack["content"]}, blocking=True, return_response=True)
        await hass.async_block_till_done()
        assert {p["best_before"] for p in pack_entries(hass) if p["content"] == pack["content"]} == {pack["best_before"]}
        assert any(p["opened"] for p in pack_entries(hass) if p["content"] == pack["content"])
