"""Tests block 69 (6.21): Larder for automations – actions, the meal plan as a to-do list, Larder's own calendar."""

from datetime import timedelta

import pytest

from custom_components.larder.journal import async_get_journal
from custom_components.larder.plan import async_get_plan
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from .test_block18 import _create
from .test_block29 import _list
from .test_disposable import _ws
from .test_recipes import _fill, _options, _setup, auto_enable_custom_integrations  # noqa: F401


async def _call(hass, service, **data):
    return await hass.services.async_call("larder", service, data, blocking=True, return_response=True)


async def test_take_and_add_stock(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    pantry = ar.async_get(hass).async_create("Vorrat")
    soon = (dt_util.now().date() + timedelta(days=3)).isoformat()
    later = (dt_util.now().date() + timedelta(days=9)).isoformat()
    await _create(hass, hass_ws_client, "pack", [{"content": "Milch", "quantity": 2, "unit": "pieces", "best_before": later}], fridge.id)
    await _create(hass, hass_ws_client, "pack", [{"content": "Milch", "quantity": 1, "unit": "pieces", "best_before": soon}], fridge.id)
    # the earliest date first
    res = await _call(hass, "take", product="milch")
    assert res["product"] == "Milch" and res["left"] == 0
    assert sorted(p["count"] for p in pack_entries(hass) if p["content"] == "Milch") == [2]
    res = await _call(hass, "take", product="Milch", amount=1, outcome="thrown")
    assert res["left"] == 1
    with pytest.raises(ServiceValidationError):
        await _call(hass, "take", product="Kaviar")
    with pytest.raises(ServiceValidationError):
        await _call(hass, "take")
    # put away: a known product at its usual place, with a date; an unknown one as a new pack where told
    res = await _call(hass, "add_stock", product="Milch", packs=2, best_before=(dt_util.now().date() + timedelta(days=12)).isoformat())
    assert res["product"] == "Milch" and res["added"] == 2 and res["new"] is False
    assert sum(p["count"] for p in pack_entries(hass) if p["content"] == "Milch") == 3
    res = await _call(hass, "add_stock", product="Haferflocken", area_id=pantry.id, compartment="oben")
    assert res["new"] is True
    oats = next(p for p in pack_entries(hass) if p["content"] == "Haferflocken")
    assert (oats["area_id"], oats["compartment"], oats["count"]) == (pantry.id, "oben", 1)
    # in the journal as an automation
    await hass.async_block_till_done()
    await (await async_get_journal(hass)).async_flush()
    records = (await _ws(hass, hass_ws_client, type="larder/journal"))["result"]["records"]
    assert any(r.get("via") == "automation" for r in records)


async def test_cooked_and_missing_onto_the_list(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    todo = await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _fill(hass, "AAAA", "Tomatensoße", 2, quantity=3, unit="portions")
    pantry = ar.async_get(hass).async_create("Vorrat")
    await _create(hass, hass_ws_client, "pack", [{"content": "Spaghetti", "quantity": 2, "unit": "pieces"}], pantry.id)
    book = await async_get_recipe_book(hass)
    await book.async_save(title="Spaghetti Napoli", ingredients=["500 g Spaghetti", "1 Glas Tomatensoße", "Salz", "Basilikum"], steps=["Kochen"])
    res = await _call(hass, "cooked", recipe="napoli")
    assert res["recipe"] == "Spaghetti Napoli" and res["taken"] == 2 and res["missing"] == ["Basilikum"]
    assert [p["count"] for p in pack_entries(hass) if p["content"] == "Spaghetti"] == [1]
    with pytest.raises(ServiceValidationError):
        await _call(hass, "cooked", recipe="Gibt es nicht")
    # below the minimum: onto the list, once
    assert (await _ws(hass, hass_ws_client, type="larder/stock_min", content="Spaghetti", min=3))["success"]
    await _options(hass, entry, todo_entity="todo.einkaufen")
    res = await _call(hass, "add_missing_to_shopping_list")
    assert len(res["added"]) == 1 and "Spaghetti" in res["added"][0]
    assert any("Spaghetti" in i for i in todo.open())
    res = await _call(hass, "add_missing_to_shopping_list", kind="food")
    assert res["added"] == [] and res["already"] == ["Spaghetti"]
    assert (await _call(hass, "add_missing_to_shopping_list", kind="household"))["added"] == []


async def test_meal_plan_todo(hass: HomeAssistant, hass_ws_client, main_entry) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _fill(hass, "AAAA", "Bolognese", 2, quantity=2, unit="portions")
    await hass.async_block_till_done()
    today = dt_util.now().date()
    plan = await async_get_plan(hass)
    added = await plan.async_add(today, "Spaghetti Bolognese", ["AAAA"], meal="Abend")
    await plan.async_add(today + timedelta(days=1), "Müsli", [], meal="Frühstück")
    await hass.async_block_till_done()
    state = hass.states.get("todo.larder_meal_plan")
    assert state is not None and state.state == "2" and state.name == "Larder Wochenplan"
    items = (await hass.services.async_call("todo", "get_items", {"entity_id": "todo.larder_meal_plan"}, blocking=True, return_response=True))[
        "todo.larder_meal_plan"
    ]["items"]
    assert [(i["summary"], i["due"]) for i in items] == [("Abend: Spaghetti Bolognese", today.isoformat()), ("Frühstück: Müsli", (today + timedelta(days=1)).isoformat())]
    # ticked off = cooked: one portion taken
    await hass.services.async_call("todo", "update_item", {"entity_id": "todo.larder_meal_plan", "item": added["id"], "status": "completed"}, blocking=True)
    await hass.async_block_till_done()
    assert plan.get(added["id"]).get("cooked")
    assert hass.states.get("todo.larder_meal_plan").state == "1"
    # a new item is a note for that day; moving and renaming
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.larder_meal_plan", "item": "Mittag: Reste", "due_date": (today + timedelta(days=2)).isoformat()}, blocking=True)
    note = next(p for p in plan.plans if p["title"] == "Reste")
    assert note["meal"] == "Mittag" and note["date"] == (today + timedelta(days=2)).isoformat()
    await hass.services.async_call(
        "todo", "update_item", {"entity_id": "todo.larder_meal_plan", "item": note["id"], "rename": "Mittag: Reste vom Grillen", "due_date": (today + timedelta(days=3)).isoformat()}, blocking=True
    )
    assert plan.get(note["id"])["title"] == "Reste vom Grillen" and plan.get(note["id"])["date"] == (today + timedelta(days=3)).isoformat()
    await hass.services.async_call("todo", "remove_item", {"entity_id": "todo.larder_meal_plan", "item": [note["id"]]}, blocking=True)
    assert plan.get(note["id"]) is None


async def test_own_calendar(hass: HomeAssistant, main_entry) -> None:
    hass.config.language = "de"
    entry = await _setup(hass, "AAAA")
    await _fill(hass, "AAAA", "Lachs", 4)
    await hass.async_block_till_done()
    today = dt_util.now().date()
    plan = await async_get_plan(hass)
    await plan.async_add(today + timedelta(days=2), "Lasagne", [], meal="Abend")
    await hass.async_block_till_done()
    # no calendar chosen: calendar.larder is there
    state = hass.states.get("calendar.larder")
    assert state is not None
    events = (await hass.services.async_call(
        "calendar", "get_events", {"entity_id": "calendar.larder", "start_date_time": f"{today}T00:00:00", "duration": {"days": 7}}, blocking=True, return_response=True
    ))["calendar.larder"]["events"]
    summaries = {e["summary"]: e["start"] for e in events}
    assert summaries["⏳ Lachs"] == (today + timedelta(days=4)).isoformat()
    assert summaries["🍽 Abend: Lasagne"] == (today + timedelta(days=2)).isoformat()
    assert state.attributes["message"] == "🍽 Abend: Lasagne"
    # switched off in the settings: gone
    await _options(hass, entry, own_calendar=False)
    await hass.async_block_till_done()
    assert hass.states.get("calendar.larder") is None
    await _options(hass, entry, own_calendar=True)
    await hass.async_block_till_done()
    assert hass.states.get("calendar.larder") is not None
