"""Block 115 (7.30, #476): code no other test ever ran – found while the list of manual tests was shortened."""

from __future__ import annotations

from datetime import date, datetime

from custom_components.larder.const import DOMAIN
from custom_components.larder.household import area_scope
from custom_components.larder.offers import _day
from custom_components.larder.plan import async_get_plan
from custom_components.larder.repair_hints import ISSUE_AREA_SCOPES
from custom_components.larder.repairs import async_create_fix_flow
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, label_registry as lr
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401
from .test_shopping import _todo


async def test_an_order_goes_onto_the_shopping_list(hass: HomeAssistant, hass_ws_client) -> None:
    entry = await _setup(hass, "AAAA")
    res = await _ws(hass, hass_ws_client, type="larder/order_to_list", names=["Butter"])
    assert not res["success"] and res["error"]["code"] == "no_list"
    todo = await _todo(hass)
    await _options(hass, entry, todo_entity="todo.einkaufen")
    res = await _ws(hass, hass_ws_client, type="larder/order_to_list", names=["Butter", "Brot"])
    assert res["result"]["added"] == todo.summaries and len(todo.summaries) == 2
    # already there: not twice
    res = await _ws(hass, hass_ws_client, type="larder/order_to_list", names=["Butter"])
    assert res["result"]["added"] == [] and len(todo.summaries) == 2


async def test_battery_threshold_is_saved(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    assert (await _ws(hass, hass_ws_client, type="larder/battery_threshold", value=35))["result"]["threshold"] == 35
    assert not (await _ws(hass, hass_ws_client, type="larder/battery_threshold", value=0))["success"]


async def test_own_weight_of_a_piece_is_set_and_removed(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _ws(hass, hass_ws_client, type="larder/stock")
    units = {"tbsp": 12.0, "pcs": 80.0}
    for unit, grams in units.items():
        res = await _ws(hass, hass_ws_client, type="larder/conversion_set", content="Zwiebeln", unit=unit, grams=grams)
        assert res["success"], res
    assert res["result"]["conversions"] == units
    res = await _ws(hass, hass_ws_client, type="larder/conversion_set", content="Zwiebeln", unit="tbsp", grams=0)
    assert res["result"]["conversions"] == {"pcs": 80.0}
    res = await _ws(hass, hass_ws_client, type="larder/conversion_set", content="Zwiebeln", unit="pcs", grams=0)
    assert res["result"]["conversions"] == {}


async def test_a_meal_ticked_off_by_mistake_is_opened_again(hass: HomeAssistant) -> None:
    await _setup(hass, "AAAA")
    plan = await async_get_plan(hass)
    meal = await plan.async_add(dt_util.now().date(), "Curry", [])
    await hass.async_block_till_done()
    for status, state in (("completed", "0"), ("needs_action", "1")):
        await hass.services.async_call("todo", "update_item", {"entity_id": "todo.larder_meal_plan", "item": meal["id"], "status": status}, blocking=True)
        await hass.async_block_till_done()
        assert hass.states.get("todo.larder_meal_plan").state == state
    assert not plan.get(meal["id"]).get("cooked")
    assert not await plan.async_reopen("nope")


async def test_the_repair_for_area_uses_shows_the_areas_and_sets_them(hass: HomeAssistant) -> None:
    await _setup(hass, "AAAA")
    areas = ar.async_get(hass)
    label = lr.async_get(hass).async_create("Larder: Gefrierschrank", description="Storage: freezer\nTemperature: -18 °C")
    freezer = areas.async_create("Truhe", labels={label.label_id})
    flow = await async_create_fix_flow(hass, ISSUE_AREA_SCOPES, None)
    flow.hass, flow.issue_id, flow.handler, flow.flow_id = hass, ISSUE_AREA_SCOPES, DOMAIN, "x"
    form = await flow.async_step_init()
    assert form["type"] == "form" and form["step_id"] == "scopes" and "Truhe" in form["description_placeholders"]["areas"]
    await flow.async_step_scopes({})
    assert area_scope(hass, areas.async_get_area(freezer.id)) == "food"


def test_dates_of_offer_sensors() -> None:
    assert _day(datetime(2026, 12, 24, 22)) == _day(date(2026, 12, 24)) == _day("2026-12-24T10:00:00") == "2026-12-24"
    assert _day("24.12.26") == _day("24.12.2026") == "2026-12-24"
    assert _day("31.02.2026") is None and _day("") is None and _day("bald") is None
