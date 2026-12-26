"""Tests 7.39.1: move a part of a pack or container into a container (`larder.transfer`)."""

import pytest

from custom_components.larder.const import DOMAIN
from custom_components.larder.history import async_get_history
from custom_components.larder.journal import async_get_journal
from custom_components.larder.stock_data import async_get_stock
from homeassistant.core import Context, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError, Unauthorized
from homeassistant.helpers import device_registry as dr, entity_registry as er

from .test_block94 import _leisure, _packs
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

MINT = "Al Fakher Mint"


def _device(hass, cc: str) -> str:
    return dr.async_get(hass).async_get_device(identifiers={(DOMAIN, cc)}).id


def _eid(hass, platform: str, cc: str, key: str) -> str:
    return er.async_get(hass).async_get_entity_id(platform, DOMAIN, f"{cc}_{key}")


def _state(hass, platform: str, cc: str, key: str) -> str:
    return hass.states.get(_eid(hass, platform, cc, key)).state


async def _call(hass, name: str, context: Context | None = None, **data) -> dict:
    res = await hass.services.async_call(DOMAIN, name, data, blocking=True, return_response=True, context=context)
    await hass.async_block_till_done()
    return res


async def _tobacco(hass, client) -> tuple[str, str]:
    """2 × 200 g of mint and an empty container in the compartment "Reisetasche"."""
    humidor, _bar = await _leisure(hass, client)
    await _setup(hass, "TRIP")
    trip = _device(hass, "TRIP")
    dr.async_get(hass).async_update_device(trip, area_id=humidor.id)
    await hass.services.async_call("text", "set_value", {"entity_id": _eid(hass, "text", "TRIP", "compartment"), "value": "Reisetasche"}, blocking=True)
    await hass.async_block_till_done()
    await (await async_get_journal(hass)).async_flush()
    return next(c["device_id"] for c in await _mint(hass) if c["packs"] == 2), trip


async def _stock(hass) -> dict:
    return next(p for p in (await _call(hass, "get_stock", product=MINT))["products"])


async def _mint(hass) -> list[dict]:
    products = (await _call(hass, "get_stock", product=MINT))["products"]
    return [c for p in products for a in p["areas"] for c in a["containers"]]


async def _grams(hass) -> float:
    return sum(c["grams"] for c in await _mint(hass))


async def test_20_g_for_the_trip(hass: HomeAssistant, hass_ws_client) -> None:
    pack, trip = await _tobacco(hass, hass_ws_client)
    events = []
    hass.bus.async_listen("larder_stock_changed", callback(lambda e: events.append(e.data)))
    before = await _grams(hass)
    res = await _call(hass, "transfer", source=pack, target=trip, amount=20, note="Reise")
    assert (res["product"], res["amount"], res["unit"], res["note"]) == (MINT, 20, "g", "Reise")
    assert res["source"] == {"device_id": pack, "left": 380, "emptied": False} and res["target"] == {"device_id": trip, "amount": 20, "new": True}
    assert res["undo_action"]["action"] == f"LARDER_UNDO_{res['undo_id']}" and res["api_version"] == 1 and "transfer" in res["features"]
    # as much as before, at two places
    assert await _grams(hass) == before == 600
    box = next(c for c in await _mint(hass) if c["device_id"] == trip)
    assert (box["grams"], box["compartment"]) == (20, "Reisetasche")
    product = hass.states.get(_eid(hass, "text", "TRIP", "content")).attributes
    assert product["brand"] == "Al Fakher" and product["package"] == "20 g" and "opened" not in product and "left" not in product
    # one booking with both sides, and no consumption anywhere
    (record,) = [r for r in (await _ws(hass, hass_ws_client, type="larder/journal"))["result"]["records"] if r["content"] == MINT and r["kind"] != "added"]
    assert (record["id"], record["kind"], record["n"], record["grams"], record["note"], record["via"]) == (res["undo_id"], "transfer", 0, 20, "Reise", "automation")
    assert record["from"]["compartment"] == "Oben" and record["to"]["compartment"] == "Reisetasche" and record["can_undo"]
    assert (await async_get_stock(hass)).takes == [] and (await async_get_history(hass)).records == []
    assert (await _call(hass, "get_history"))["entries"] == []
    assert {(e["device_id"], e["reason"], e["outcome"], e["grams_before"], e["grams_after"]) for e in events} == {(pack, "moved", None, 400, 380), (trip, "moved", None, 0, 20)}
    assert {e["undo_id"] for e in events} == {res["undo_id"]}

    # more of it into the same container, then back step by step
    more = await _call(hass, "transfer", source=pack, target=trip, amount=12.5)
    assert more["target"] == {"device_id": trip, "amount": 32.5, "new": False} and await _grams(hass) == 600
    with pytest.raises(HomeAssistantError):
        await _call(hass, "undo", undo_id=res["undo_id"])  # changed since
    undone = await _call(hass, "undo", undo_id=more["undo_id"])
    assert (undone["undone"], undone["outcome"], undone["grams"]) == (True, "transfer", 12.5)
    assert next(c for c in await _mint(hass) if c["device_id"] == trip)["grams"] == 20
    await _call(hass, "undo", undo_id=res["undo_id"])
    assert _state(hass, "text", "TRIP", "content") in ("", "unknown") and _state(hass, "text", "TRIP", "compartment") == "Reisetasche"
    source = next(c for c in await _mint(hass) if c["device_id"] == pack)
    assert source["grams"] == 400 and not source["opened"] and (await async_get_stock(hass)).takes == []


async def test_everything_and_back(hass: HomeAssistant, hass_ws_client) -> None:
    """The pack is used up by it: gone, but neither eaten nor in the history; undo brings it back."""
    _pack, trip = await _tobacco(hass, hass_ws_client)
    single = next(c["device_id"] for c in await _mint(hass) if c["packs"] == 1)
    res = await _call(hass, "transfer", source=single, target=trip, amount=200)
    assert res["source"] == {"device_id": single, "left": 0, "emptied": True}
    assert dr.async_get(hass).async_get(single) is None and await _grams(hass) == 600
    assert (await async_get_stock(hass)).takes == [] and (await async_get_history(hass)).records == []
    await _call(hass, "undo", undo_id=res["undo_id"])
    assert await _grams(hass) == 600 and len([c for c in await _mint(hass) if c["packs"] == 1]) == 1 and (await async_get_stock(hass)).takes == []


async def test_between_packs_and_from_a_container(hass: HomeAssistant, hass_ws_client) -> None:
    pack, trip = await _tobacco(hass, hass_ws_client)
    # over the end of one pack: 1.5 of the 2 packs
    res = await _call(hass, "transfer", source=pack, target=trip, amount=300)
    assert res["source"]["left"] == 100 and not res["source"]["emptied"] and await _grams(hass) == 600 and (await async_get_stock(hass)).takes == []
    # from container to container, all of it
    other = _device(hass, "AAAA")
    res = await _call(hass, "transfer", source=trip, target=other, amount=300)
    assert res["source"]["emptied"] and _state(hass, "text", "TRIP", "content") in ("", "unknown")
    assert float(_state(hass, "number", "AAAA", "portions")) == 300 and (await async_get_history(hass)).records == []
    await _call(hass, "undo", undo_id=res["undo_id"])
    assert _state(hass, "text", "TRIP", "content") == MINT and float(_state(hass, "number", "TRIP", "portions")) == 300
    assert _state(hass, "text", "AAAA", "content") in ("", "unknown")


async def test_refused_without_changing_anything(hass: HomeAssistant, hass_ws_client) -> None:
    pack, trip = await _tobacco(hass, hass_ws_client)
    whisky = next(p["areas"][0]["containers"][0]["device_id"] for p in (await _call(hass, "get_stock", product="Whisky"))["products"])
    for data, key in (
        ({"source": pack, "target": trip, "amount": 400.5}, "not_enough"),
        ({"source": whisky, "target": trip, "amount": 5}, "weights_need_net"),  # nobody knows how much is in it
        ({"source": trip, "target": pack, "amount": 5}, "portion_source"),  # empty
        ({"source": pack, "target": pack, "amount": 5}, "portion_target"),
        ({"source": pack, "target": whisky, "amount": 5}, "portion_target"),  # a pack is no target
        ({"source": "nope", "target": trip, "amount": 5}, "portion_source"),
        ({"source": pack, "target": "nope", "amount": 5}, "portion_target"),
    ):
        with pytest.raises(ServiceValidationError) as err:
            await _call(hass, "transfer", **data)
        assert err.value.translation_key == key, data
    # something else inside, or the same counted in portions
    text = _eid(hass, "text", "TRIP", "content")
    for content in ("Al Fakher Apfel", MINT):
        await hass.services.async_call("text", "set_value", {"entity_id": text, "value": content}, blocking=True)
        await hass.async_block_till_done()
        with pytest.raises(ServiceValidationError) as err:
            await _call(hass, "transfer", source=pack, target=trip, amount=5)
        assert err.value.translation_key == "portion_target"
        assert hass.states.get(text).state == content
    assert next(c for c in await _mint(hass) if c["device_id"] == pack)["grams"] == 400


async def test_half_a_transfer_goes_back(hass: HomeAssistant, hass_ws_client, monkeypatch) -> None:
    from custom_components.larder import portion

    pack, trip = await _tobacco(hass, hass_ws_client)

    async def broken(*_args):
        raise HomeAssistantError("full")

    monkeypatch.setattr(portion, "_async_fill", broken)
    with pytest.raises(HomeAssistantError):
        await _call(hass, "transfer", source=pack, target=trip, amount=20)
    source = next(c for c in await _mint(hass) if c["device_id"] == pack)
    assert source["grams"] == 400 and not source["opened"]


async def test_price_and_date_go_along(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [{"content": "Mehl", "quantity": 1, "unit": "pieces", "best_before": "2027-05-01", "product": {"package": "1 kg", "price": 2.0, "kcal_100g": 340}}], None)
    await _packs(hass, hass_ws_client, [{"content": "Mehl", "quantity": 1, "unit": "pieces", "best_before": "2027-03-01", "product": {"package": "500 g", "price": 2.0}}], None)
    packs = {p["best_before"]: p["device_id"] for p in __import__("custom_components.larder.stock_view", fromlist=["x"]).pack_entries(hass)}
    jar = _device(hass, "AAAA")
    await _call(hass, "transfer", source=packs["2027-05-01"], target=jar, amount=250)
    product = hass.states.get(_eid(hass, "text", "AAAA", "content")).attributes
    assert (product["package"], product["price"], product["kcal_100g"], _state(hass, "date", "AAAA", "best_before")) == ("250 g", 0.5, 340, "2027-05-01")
    second = await _call(hass, "transfer", source=packs["2027-03-01"], target=jar, amount=100)
    product = hass.states.get(_eid(hass, "text", "AAAA", "content")).attributes
    assert (product["package"], product["price"], product["kcal_100g"], _state(hass, "date", "AAAA", "best_before")) == ("350 g", 0.9, 340, "2027-03-01")
    await _call(hass, "undo", undo_id=second["undo_id"])
    product = hass.states.get(_eid(hass, "text", "AAAA", "content")).attributes
    assert (product["package"], product["price"], _state(hass, "date", "AAAA", "best_before")) == ("250 g", 0.5, "2027-05-01")


async def test_undo_removes_a_date_that_came_along(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    for best in ({}, {"best_before": "2027-05-01"}):
        await _packs(hass, hass_ws_client, [{"content": "Mehl", "quantity": 1, "unit": "pieces", **best, "product": {"package": "1 kg"}}], None)
    packs = {p["best_before"]: p["device_id"] for p in __import__("custom_components.larder.stock_view", fromlist=["x"]).pack_entries(hass)}
    jar = _device(hass, "AAAA")
    await _call(hass, "transfer", source=packs[None], target=jar, amount=100)
    assert _state(hass, "date", "AAAA", "best_before") == "unknown"
    res = await _call(hass, "transfer", source=packs["2027-05-01"], target=jar, amount=100)
    assert _state(hass, "date", "AAAA", "best_before") == "2027-05-01"
    await _call(hass, "undo", undo_id=res["undo_id"])
    assert _state(hass, "date", "AAAA", "best_before") == "unknown" and float(_state(hass, "number", "AAAA", "portions")) == 100


async def test_who_may(hass: HomeAssistant, hass_ws_client, hass_read_only_user, hass_admin_user, hass_read_only_access_token) -> None:
    pack, trip = await _tobacco(hass, hass_ws_client)
    member = Context(user_id=hass_read_only_user.id)
    with pytest.raises(Unauthorized):
        await _call(hass, "transfer", member, source=pack, target=trip, amount=5)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    async def ask(**msg):
        await client.send_json_auto_id(msg)
        return await client.receive_json()

    assert not (await ask(type="larder/transfer_info", device_id=pack))["success"]
    assert not (await ask(type="larder/transfer_amount", device_id=pack, target=trip, amount=5))["success"]
    assert await _grams(hass) == 600
    res = await _call(hass, "transfer", Context(user_id=hass_admin_user.id), source=pack, target=trip, amount=5, user_id=hass_read_only_user.id)
    record = next(r for r in (await async_get_journal(hass)).records if r["id"] == res["undo_id"])
    assert record["user_id"] == hass_read_only_user.id


async def test_the_dialog(hass: HomeAssistant, hass_ws_client) -> None:
    pack, trip = await _tobacco(hass, hass_ws_client)
    info = (await _ws(hass, hass_ws_client, type="larder/transfer_info", device_id=pack))["result"]
    assert (info["product"], info["amount"], info["unit"]) == (MINT, 400, "g")
    assert {t["device_id"]: (t["held"], t["compartment"]) for t in info["targets"]} == {trip: (0, "Reisetasche"), _device(hass, "AAAA"): (0, None)}
    msg = {"type": "larder/transfer_amount", "device_id": pack, "target": trip, "amount": 20, "request_id": "0123456789abcdef"}
    first = (await _ws(hass, hass_ws_client, **msg))["result"]
    assert (await _ws(hass, hass_ws_client, **msg))["result"]["undo_id"] == first["undo_id"]  # sent twice, booked once
    info = (await _ws(hass, hass_ws_client, type="larder/transfer_info", device_id=pack))["result"]
    assert info["amount"] == 380 and (info["targets"][0]["device_id"], info["targets"][0]["held"]) == (trip, 20)
