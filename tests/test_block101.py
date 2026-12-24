"""7.16 (Block 101): public interface for add-ons (#429), entities for today's dish and what is due (#412)."""

from datetime import timedelta

import pytest

from custom_components.larder.meal_today import due_names
from custom_components.larder.plan import async_get_plan
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.recipe_pictures import async_get_recipe_pictures
from custom_components.larder.stock_data import async_get_stock
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError, Unauthorized
from homeassistant.util import dt as dt_util

from .test_block94 import _leisure, _packs
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

MINT = "Al Fakher Mint"


async def _call(hass, action, **data):
    return await hass.services.async_call("larder", action, data, blocking=True, return_response=True)


async def _settle(hass) -> None:
    from custom_components.larder.journal import async_get_journal

    await hass.async_block_till_done()
    await (await async_get_journal(hass)).async_flush()
    await hass.async_block_till_done()


async def _grams(hass) -> float:
    return (await _call(hass, "get_stock", product=MINT))["products"][0]["grams"]


async def test_get_stock_has_what_an_add_on_needs(hass: HomeAssistant, hass_ws_client) -> None:
    humidor, _bar = await _leisure(hass, hass_ws_client)
    await _packs(hass, hass_ws_client, [{"content": MINT, "quantity": 1, "unit": "pieces", "product": {"brand": "Al Fakher", "package": "200 g", "ean": "4006381333931", "price": 18}}], humidor.id)
    stock = await async_get_stock(hass)
    await stock.async_set_minimum(MINT, 9)
    res = await _call(hass, "get_stock", product=MINT)
    assert res["api_version"] == 1 and {"get_history", "undo", "take_strict"} <= set(res["features"])
    line = res["products"][0]
    assert line["pack_grams"] == 200 and line["min"] == 9 and line["low"] is True and line["price"] == 18
    assert line["unit_price"]
    packs = [c for a in line["areas"] for c in a["containers"]]
    for c in packs:
        assert (c["pack_grams"], c["brand"], c["package"], c["use_by"]) == (200, "Al Fakher", "200 g", False)
        assert "filled_at" in c and "image" in c
    assert "4006381333931" in {c["ean"] for c in packs}


async def test_take_note_undo_and_history(hass: HomeAssistant, hass_ws_client) -> None:
    await _leisure(hass, hass_ws_client)
    await _settle(hass)
    events = []
    hass.bus.async_listen("larder_stock_changed", lambda e: events.append(e.data))
    res = await _call(hass, "take", product=MINT, grams=12.5, note="Mix: Summer evening")
    assert res["grams"] == 12.5 and res["emptied"] is False and res["note"] == "Mix: Summer evening" and res["api_version"] == 1
    assert res["containers"] == [{"device_id": res["device_id"], "grams": 12.5, "left": 187.5, "emptied": False}]
    await hass.async_block_till_done()
    assert len(events) == 1
    event = events[0]
    assert (event["reason"], event["product"], event["brand"], event["device_id"]) == ("take", MINT, "Al Fakher", res["device_id"])
    assert event["grams_before"] - event["grams_after"] == 12.5 and event["area"] in ("Bar", "Humidor")
    assert event["note"] == "Mix: Summer evening" and event["undo_id"] == res["undo_id"] and event["outcome"] == "eaten"
    history = await _call(hass, "get_history")
    assert history["total"] == 1 and history["api_version"] == 1
    entry = history["entries"][0]
    assert entry["grams"] == 12.5 and entry["packs"] == 0 and entry["note"] == "Mix: Summer evening" and entry["undo_id"] == res["undo_id"]
    assert (await _call(hass, "get_history", product="Whisky"))["count"] == 0
    tomorrow = (dt_util.now() + timedelta(days=1)).date().isoformat()
    assert (await _call(hass, "get_history", since=tomorrow))["count"] == 0
    assert (await _call(hass, "get_history", since=dt_util.now().date().isoformat()))["count"] == 1
    # taken back: the pack is closed and full again, the history forgets it, an event says so
    assert await _grams(hass) == 587.5
    undone = await _call(hass, "undo", undo_id=res["undo_id"])
    await _settle(hass)
    assert undone["undone"] and undone["grams"] == 12.5 and await _grams(hass) == 600
    assert events[-1]["reason"] == "undo" and events[-1]["grams_after"] - events[-1]["grams_before"] == 12.5
    assert (await _call(hass, "get_history"))["count"] == 0
    with pytest.raises(HomeAssistantError):
        await _call(hass, "undo", undo_id=res["undo_id"])


async def test_take_across_packs_can_be_undone(hass: HomeAssistant, hass_ws_client) -> None:
    await _leisure(hass, hass_ws_client)
    await _settle(hass)
    res = await _call(hass, "take", product=MINT, grams=250)
    assert res["emptied"] is True and sum(c["grams"] for c in res["containers"]) == 250 and await _grams(hass) == 350
    await _settle(hass)
    await _call(hass, "undo", undo_id=res["undo_id"])
    await _settle(hass)
    assert await _grams(hass) == 600


async def test_strict_or_partial(hass: HomeAssistant, hass_ws_client) -> None:
    """Without `strict` everything stays as before: what is there is taken, `short` tells what was missing."""
    await _leisure(hass, hass_ws_client)
    await _settle(hass)
    with pytest.raises(ServiceValidationError) as err:
        await _call(hass, "take", product=MINT, grams=700, strict=True)
    assert err.value.translation_key == "not_enough" and await _grams(hass) == 600
    with pytest.raises(ServiceValidationError):
        await _call(hass, "take", product="Whisky", amount=2, strict=True)
    res = await _call(hass, "take", product=MINT, grams=700)
    assert res["grams"] == 600 and res["short"] == 100 and res["emptied"] is True


async def test_events_for_other_changes(hass: HomeAssistant, hass_ws_client) -> None:
    humidor, _bar = await _leisure(hass, hass_ws_client)
    await _settle(hass)
    events = []
    hass.bus.async_listen("larder_stock_changed", lambda e: events.append(e.data))
    await _packs(hass, hass_ws_client, [{"content": "Zitrone Tabak", "quantity": 2, "unit": "pieces", "product": {"package": "50 g"}}], humidor.id)
    await _settle(hass)
    assert [(e["reason"], e["grams_before"], e["grams_after"], e["packs_after"]) for e in events] == [("put_away", 0, 100, 2)]
    events.clear()
    await _call(hass, "set_weight", product="Zitrone Tabak", left=20)
    await _settle(hass)
    assert [(e["reason"], e["grams_before"], e["grams_after"]) for e in events] == [("weighed", 100, 70)]
    assert (await _call(hass, "get_history"))["count"] == 0  # weighing takes nothing
    events.clear()
    await _call(hass, "mark_opened", product="Whisky", days=30)
    await _settle(hass)
    assert [e["reason"] for e in events] == ["opened"]
    events.clear()
    await _call(hass, "take", product="Minztee", outcome="thrown")  # the pantry: nobody's business
    await _settle(hass)
    assert events == [] and (await _call(hass, "get_history"))["count"] == 0


async def test_only_admins(hass: HomeAssistant, hass_ws_client, hass_read_only_user) -> None:
    await _leisure(hass, hass_ws_client)
    context = Context(user_id=hass_read_only_user.id)
    for action, data in (("get_history", {}), ("undo", {"undo_id": "x"})):
        with pytest.raises(Unauthorized):
            await hass.services.async_call("larder", action, data, blocking=True, return_response=True, context=context)


async def test_journal_hides_leisure_from_others(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    await _leisure(hass, hass_ws_client)
    await _settle(hass)
    await _call(hass, "take", product=MINT, grams=5, note="Mix")
    assert MINT in {r["content"] for r in (await _ws(hass, hass_ws_client, type="larder/journal"))["result"]["records"]}
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json({"id": 1, "type": "larder/journal"})
    contents = {r["content"] for r in (await client.receive_json())["result"]["records"]}
    assert "Minztee" in contents and MINT not in contents


async def test_cooking_grams_land_in_the_journal(hass: HomeAssistant, hass_ws_client) -> None:
    """Some grams of an opened pack are a booking too (they were missing in the journal before)."""
    from .test_block100 import _flour

    await _flour(hass, hass_ws_client)
    await _settle(hass)
    device_id = next(p for p in (await _ws(hass, hass_ws_client, type="larder/stock"))["result"]["products"] if p["name"] == "Mehl")["places"][0]["device_id"]
    await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[device_id], grams={device_id: 250})
    record = (await _ws(hass, hass_ws_client, type="larder/journal"))["result"]["records"][0]
    assert (record["kind"], record["n"], record["grams"], record["can_undo"]) == ("cooked", 0, 250, True)
    assert (await _ws(hass, hass_ws_client, type="larder/journal_undo", record_id=record["id"]))["success"]


async def _refresh(hass) -> None:
    await hass.data["larder"]["summary_data"]._refresh_now()
    await hass.async_block_till_done()


async def test_meal_today_entities(hass: HomeAssistant, hass_ws_client, hass_client) -> None:
    await _setup(hass, "AAAA")
    await hass.async_block_till_done()
    assert hass.states.get("sensor.larder_meal_today").state == "unknown"
    assert hass.states.get("binary_sensor.larder_expires_today").state == "off"
    assert hass.states.get("binary_sensor.larder_change_due").state == "off"
    recipe = await (await async_get_recipe_book(hass)).async_save(title="Lasagne", ingredients=["500 g Hackfleisch"], steps=["backen"])
    await (await async_get_recipe_pictures(hass)).async_save(recipe["id"], b"\xff\xd8photo")
    await (await async_get_plan(hass)).async_add(dt_util.now().date(), "Lasagne", [], recipe_id=recipe["id"], ingredients=["500 g Hackfleisch"], servings=4)
    await _refresh(hass)
    state = hass.states.get("sensor.larder_meal_today")
    assert state.state == "Lasagne" and state.attributes["servings"] == 4 and state.attributes["recipe_id"] == recipe["id"]
    assert state.attributes["missing"] == ["500 g Hackfleisch"]
    client = await hass_client()
    response = await client.get("/api/image_proxy/image.larder_meal_today")
    assert response.status == 200 and await response.read() == b"\xff\xd8photo"
    plans = (await _ws(hass, hass_ws_client, type="larder/plan_list"))["result"]["plans"]
    assert plans[0]["image"].startswith("/")


async def test_expires_today(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [{"content": "Joghurt", "quantity": 1, "unit": "pieces", "best_before": dt_util.now().date().isoformat()}], None)
    await _refresh(hass)
    state = hass.states.get("binary_sensor.larder_expires_today")
    assert state.state == "on" and state.attributes["items"] == ["Joghurt"]


def test_due_names() -> None:
    data = {
        "devices": [{"name": "Tür", "low": True}, {"name": "Fenster", "low": False}],
        "rechargeables": [{"name": "AA-Akkus", "due": True}],
        "changes": [{"name": "Wasserfilter", "days": 0}, {"name": "Zahnbürste", "days": 5}, {"name": "Neu", "days": None}],
    }
    assert due_names(data) == ["Tür", "AA-Akkus", "Wasserfilter"]
