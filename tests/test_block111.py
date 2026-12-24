"""Tests Block 111 (7.26): finish a stocktake – kept in Home Assistant, together, summary, undo, overview, old gram bookings."""

from copy import deepcopy
from datetime import timedelta

from custom_components.larder.journal import async_get_journal
from custom_components.larder.journal_fix import async_fix_grams
from custom_components.larder.leisure_log import async_get_leisure_log
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from custom_components.larder.stocktakes import Stocktakes, async_get_stocktakes
from custom_components.larder.tidy import stocktake_due
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_block94 import _leisure
from .test_block110 import _house, _of, _set, _undo
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


async def _start(hass, ws, area_id, compartment=""):
    res = await _ws(hass, ws, type="larder/stocktake_start", area_id=area_id, compartment=compartment)
    assert res["success"], res
    return res["result"]["stocktake"]


async def _ask(hass, ws, name, take, **more):
    res = await _ws(hass, ws, type=f"larder/stocktake_{name}", stocktake=take["id"], **more)
    await hass.async_block_till_done()
    return res


async def test_kept_and_together(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    area, _best = await _house(hass, hass_ws_client)
    take = await _start(hass, hass_ws_client, area.id)
    assert {i["content"] for i in take["items"]} == {"Tomaten", "Mehl"} and not take["marks"]
    tomatoes, flour = _of(hass, "Tomaten")[0]["device_id"], _of(hass, "Mehl")[0]["device_id"]

    # somebody else joins the same one and hears of it at once
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id({"type": "larder/stocktake_start", "area_id": area.id})
    assert (await client.receive_json())["result"]["stocktake"]["id"] == take["id"]
    await client.send_json_auto_id({"type": "larder/stocktake_subscribe", "stocktake": take["id"]})
    assert (await client.receive_json())["success"]
    assert (await client.receive_json())["event"]["stocktake"]["marks"] == {}
    await _ask(hass, hass_ws_client, "mark", take, marks={tomatoes: {"status": "ok"}, flour: {"counted": 1}})
    marks = (await client.receive_json())["event"]["stocktake"]["marks"]
    assert marks[tomatoes]["status"] == "ok" and marks[tomatoes]["user"] and marks[flour]["counted"] == 1
    await _ask(hass, hass_ws_client, "mark", take, marks={flour: {"status": None}})
    assert flour not in (await client.receive_json())["event"]["stocktake"]["marks"]

    # kept over a restart
    takes = await async_get_stocktakes(hass)
    again = Stocktakes(hass)
    again._load_data(deepcopy({"open": list(takes.open.values()), "done": [], "x": 1}))
    assert again.open[take["id"]]["marks"][tomatoes]["status"] == "ok"
    again.open[take["id"]]["changed"] = (dt_util.now() - timedelta(days=31)).isoformat()
    again._prune()
    assert not again.open
    Stocktakes(hass)._load_data({"open": [None, {"id": 1}], "done": ["x"]})

    listed = (await _ws(hass, hass_ws_client, type="larder/stocktake_places"))["result"]
    assert [(o["place"], o["checked"], o["total"]) for o in listed["open"]] == [("Keller", 1, 2)] and listed["open"][0]["users"]
    await _ask(hass, hass_ws_client, "discard", take)
    assert (await client.receive_json())["event"]["closed"] == "discarded"
    assert (await _ask(hass, hass_ws_client, "mark", take, marks={}))["error"]["code"] == "not_found"


async def test_summary_and_undo(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    area, best = await _house(hass, hass_ws_client)
    kitchen = ar.async_get(hass).async_create("Küche")
    await _packs(hass, hass_ws_client, [{"content": "Reis", "quantity": 2, "unit": "pieces"}], area.id)
    await hass.async_block_till_done()
    await (await async_get_journal(hass)).async_flush()
    take = await _start(hass, hass_ws_client, area.id)
    tid = {"stocktake": take["id"]}
    await _set(hass, hass_ws_client, "Tomaten", 2, outcome="never", **tid)
    await _set(hass, hass_ws_client, "Tomaten", 0, outcome="thrown", **tid)
    res = await _set(hass, hass_ws_client, "Mehl", 700, **tid)
    await _undo(hass, hass_ws_client, res)  # taken back on the way: not a difference
    await _set(hass, hass_ws_client, "Mehl", 1100, **tid)
    assert (await _ws(hass, hass_ws_client, type="larder/shelf_move", items=[{"device_id": _of(hass, "Reis")[0]["device_id"], "count": 1}], area_id=kitchen.id, **tid))["success"]
    await hass.async_block_till_done()
    done = (await _ask(hass, hass_ws_client, "finish", take))["result"]
    lines = [(x["content"], x["kind"], x.get("before"), x.get("after"), x.get("unit"), x.get("value")) for x in done["lines"]]
    assert lines == [
        ("Tomaten", "removed", 4, 2, "", -3.0), ("Tomaten", "thrown", 2, 0, "", -3.0), ("Mehl", "added", 1000, 1100, "g", None), ("Reis", "moved", None, None, None, None),
    ]
    assert (done["missing"], done["found"], done["unpriced"]) == (6.0, 0, 1) and done["lines"][3]["to"] == "Küche"
    listed = (await _ws(hass, hass_ws_client, type="larder/stocktake_places"))["result"]
    assert not listed["open"] and listed["done"][0]["id"] == take["id"]
    assert [p["place"] for p in listed["places"]] == ["Küche", "Keller"] and [p["due"] for p in listed["places"]] == [True, False]

    # only for those who counted, or administrators
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id({"type": "larder/stocktake_undo", "stocktake": take["id"]})
    assert (await client.receive_json())["error"]["code"] == "unauthorized"

    # changed since: stays; everything else comes back, also what went in two steps
    number = _of(hass, "Mehl")[0]["device_id"]
    await _ws(hass, hass_ws_client, type="larder/shelf_set", device_id=number, amount=500)
    await hass.async_block_till_done()
    back = (await _ask(hass, hass_ws_client, "undo", take))["result"]
    assert back == {"undone": 3, "kept": ["Mehl"]}
    assert [(p["count"], p["best_before"]) for p in _of(hass, "Tomaten")] == [(4, best)]
    assert [(p["count"], p["area_id"]) for p in _of(hass, "Reis")] == [(2, area.id)]
    assert _of(hass, "Mehl")[0]["measured"]["amount"] == 500
    assert (await _ask(hass, hass_ws_client, "summary", take))["result"]["undone"]


async def test_genuss_stays_hidden(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    await _leisure(hass, hass_ws_client)
    pack = next(p for p in pack_entries(hass) if p["content"] != "Minztee")
    take = await _start(hass, hass_ws_client, pack["area_id"], pack["compartment"])
    mine = (await _ws(hass, hass_ws_client, type="larder/stocktake_places"))["result"]
    assert pack["area_id"] in {p["area_id"] for p in mine["places"]} and mine["open"]
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id({"type": "larder/stocktake_places"})
    theirs = (await client.receive_json())["result"]
    assert pack["area_id"] not in {p["area_id"] for p in theirs["places"]} and not theirs["open"]
    for msg in ({"type": "larder/stocktake_start", "area_id": pack["area_id"]}, {"type": "larder/stocktake_subscribe", "stocktake": take["id"]}):
        await client.send_json_auto_id(msg)
        assert (await client.receive_json())["error"]["code"] == "not_found"
    due = stocktake_due(hass, await async_get_stock(hass), dt_util.now().date())
    assert due is None or due["area_id"] != pack["area_id"]


async def test_old_gram_bookings(hass: HomeAssistant, hass_ws_client) -> None:
    """#478: 1000 g flour stood there as 1000 packs, and the first take out of it as 999."""
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Keller")
    product = {"price": 2.0}
    await _packs(hass, hass_ws_client, [{"content": "Mehl", "quantity": 1000, "unit": "grams", "product": product}], area.id)
    await _packs(hass, hass_ws_client, [{"content": "Windeln", "quantity": 100, "unit": "pieces", "product": product}], area.id)
    await hass.async_block_till_done()
    journal = await async_get_journal(hass)
    await journal.async_flush()
    await _set(hass, hass_ws_client, "Mehl", 900)
    log = await async_get_leisure_log(hass)
    flour = [r for r in journal.records if r["content"] == "Mehl"]
    right = deepcopy(flour)
    assert [(r["kind"], r["n"], r.get("grams")) for r in flour] == [("added", 1, None), ("eaten", 0, 100)]
    # as 7.24 had written it
    for snap in (flour[0]["parts"][0]["after"], flour[1]["parts"][0]["before"]):
        snap.update(unit="portions", held=None)
        snap.pop("amount", None)
    flour[0]["n"], flour[1]["n"] = 1000, 999
    flour[1].pop("grams")
    next(b for b in log.buys if b["id"] == flour[0]["id"])["packs"] = 1000
    entry = next(e for e in log.entries if e["id"] == flour[1]["id"])
    entry["packs"] = 999
    entry.pop("grams"), entry.pop("used", None)

    assert await async_fix_grams(hass, journal) == 2 and journal.grams_fixed
    assert [(r["kind"], r["n"], r.get("grams"), r["was_n"]) for r in flour] == [("added", 1, None, 1000), ("eaten", 0, 100, 999)]
    assert flour[1]["ts"] == right[1]["ts"] and flour[1]["user_id"] == right[1]["user_id"]
    assert sorted((b["product"], b["packs"]) for b in log.buys) == [("Mehl", 1), ("Windeln", 100)]
    assert (entry["packs"], entry["grams"], entry["used"]) == (0, 100, [100, "g"])
    assert await async_fix_grams(hass, journal) == 0  # nothing left to do
    assert (await _ws(hass, hass_ws_client, type="larder/shelf_undo", undo_id=flour[1]["id"]))["success"]
    assert _of(hass, "Mehl")[0]["measured"]["amount"] == 1000
