"""7.60.1: the repair hints leave "Genuss / Hobby" and what is lent out alone."""

from __future__ import annotations

from datetime import timedelta

from custom_components.larder.const import DOMAIN
from custom_components.larder.household import async_set_area_scope
from custom_components.larder.lending import async_get_lending
from custom_components.larder.repair_hints import (
    ISSUE_LONG_EXPIRED,
    ISSUE_NO_DATE,
    async_get_repairs,
    find_problem_containers,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, device_registry as dr, issue_registry as ir
from homeassistant.util import dt as dt_util

from .test_recipes import _eid, _fill, _setup, auto_enable_custom_integrations  # noqa: F401


async def test_leisure_and_lent_need_no_date(hass: HomeAssistant) -> None:
    for cc in ("AAAA", "BBBB"):
        await _setup(hass, cc)
    area = ar.async_get(hass).async_create("Shisha Keller")
    devices = dr.async_get(hass)
    devices.async_update_device(devices.async_get_device(identifiers={(DOMAIN, "AAAA")}).id, area_id=area.id)
    await hass.services.async_call("text", "set_value", {"entity_id": _eid(hass, "text", "AAAA"), "value": "Hide Bloob"}, blocking=True)
    await _fill(hass, "BBBB", "Suppe", -20)
    await hass.async_block_till_done()
    repairs = await async_get_repairs(hass)

    def told() -> set[str]:
        repairs.async_update()
        return {key for key in (ISSUE_NO_DATE, ISSUE_LONG_EXPIRED) if ir.async_get(hass).async_get_issue(DOMAIN, key)}

    assert told() == {ISSUE_NO_DATE, ISSUE_LONG_EXPIRED}
    async_set_area_scope(hass, area.id, "leisure")  # the hint goes by itself
    assert find_problem_containers(hass)[ISSUE_NO_DATE] == [] and told() == {ISSUE_LONG_EXPIRED}
    await (await async_get_lending(hass)).async_lend("cc:BBBB", "Oma", dt_util.now().date() - timedelta(days=1), None)
    assert told() == set()


def test_hamburg_is_no_ham() -> None:
    from custom_components.larder.shelf_life import category_for, food_for  # noqa: PLC0415

    assert category_for("040 Hamburg") is None
    assert [food_for(t) for t in ("Ham", "gekookte ham", "Ham 200 g", "Hamburger")] == ["deli"] * 4
    assert food_for("Hamburger Brötchen") == "bread" and food_for("Hammelfleisch") == "meat"


async def test_leisure_has_no_food_section(hass: HomeAssistant, hass_ws_client) -> None:
    from .test_block103 import PlainTodo, _with_list  # noqa: PLC0415
    from .test_disposable import _ws  # noqa: PLC0415

    todo = await _with_list(hass, PlainTodo)
    area = ar.async_get(hass).async_create("Shisha Keller")
    async_set_area_scope(hass, area.id, "leisure")
    res = await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[{"content": "ByCandy Blue Mint", "quantity": 1, "unit": "pieces"}])
    assert res["success"], res
    await hass.async_block_till_done()
    devices = dr.async_get(hass)
    devices.async_update_device(res["result"]["items"][0]["device_id"], area_id=area.id)
    await hass.async_block_till_done()
    for text in ("ByCandy Blue Mint", "Candy"):
        await hass.services.async_call("todo", "add_item", {"entity_id": todo.entity_id, "item": text}, blocking=True)
    items = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]["items"]
    assert {i["summary"]: i["section"] for i in items} == {"ByCandy Blue Mint": "other", "Candy": "sweets"}
