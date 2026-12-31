"""7.55 (Block 140, #509): settings where one needs them, "tell me when it runs low", containers move like packs."""

from datetime import timedelta

import pytest
from pytest_homeassistant_custom_component.common import (
    async_capture_events,
    async_fire_time_changed,
    async_mock_service,
)

from custom_components.larder.batteries import stock_by_type
from custom_components.larder.const import DATA_STOCK, DOMAIN
from custom_components.larder.low_alert import alert_text, async_check_low_alerts, is_low
from custom_components.larder.stock_data import Stock
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, device_registry as dr
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

PHONE = "notify.mobile_app_iphone_yan"


def test_when_it_is_low() -> None:
    assert is_low(1, 0, None, 7) and is_low(0, 0, None, 7) and not is_low(2, 0, None, 7)
    assert is_low(2, 3, None, 7) and not is_low(3, 3, None, 7) and not is_low(1, 1, None, 7)
    assert is_low(5, 1, 7, 7) and not is_low(5, 1, 8, 7)


@pytest.mark.parametrize("language", ["de", "en", "fr", "nl", "xx"])
def test_the_text(language) -> None:
    for args in ((0, 0, None), (1, 2, 3), (4, 2, 1), (4, 0, 5)):
        text = alert_text(language, "Milch {x}", *args)
        assert text["title"].startswith("🔔") and "Milch {x}" in text["message"]
    assert alert_text("de", "Milch", 1, 2, 3)["message"] == "Milch: noch 1. Mindestens 2 sollen da sein."
    assert alert_text("de", "Milch", 4, 2, 1)["message"] == "Milch: noch 4. Reicht noch ca. 1 Tag."


async def _packs(hass, client, content, count):
    res = await _ws(hass, client, type="larder/create_items", kind="pack", items=[{"content": content, "quantity": count, "unit": "pieces"}])
    assert res["success"], res
    await hass.async_block_till_done()
    return res["result"]["items"][0]["device_id"]


async def test_a_push_only_for_the_chosen_product(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    calls = async_mock_service(hass, "notify", "mobile_app_iphone_yan")
    events = async_capture_events(hass, "larder_low_alert")
    milk = await _packs(hass, hass_ws_client, "Milch", 3)
    rice = await _packs(hass, hass_ws_client, "Reis", 2)

    async def take(device_id):
        assert (await _ws(hass, hass_ws_client, type="larder/pack_take", device_id=device_id))["success"]
        await hass.async_block_till_done()
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
        await hass.async_block_till_done()

    res = (await _ws(hass, hass_ws_client, type="larder/low_alert_set", content="Milch", phones=[PHONE, PHONE]))["result"]
    assert res["phones"] == [PHONE] and res["low"] is False
    assert (await _ws(hass, hass_ws_client, type="larder/product_history", content="milch"))["result"]["low_alert"] == [PHONE]
    await take(rice)
    await take(milk)
    assert not calls  # 2 left, and nobody asked about rice
    await take(milk)
    assert len(calls) == len(events) == 1
    assert calls[0].data["message"] == "Milch: noch 1." and calls[0].data["data"]["tag"] == "larder_low_milch"
    await async_check_low_alerts(hass)
    assert len(calls) == 1  # once
    more = await _packs(hass, hass_ws_client, "Milch", 1)  # enough again – and low again after the next one
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()
    await take(more)
    assert len(calls) == 2

    # kept over a restart, taken back, and only phones of the app
    stock = hass.data[DOMAIN][DATA_STOCK]
    again = Stock(hass)
    again._load_data(stock._data())
    assert again.low_alerts == stock.low_alerts and again.low_alerts["milch"]["phones"] == [PHONE]
    again._load_data({"low_alerts": {"a": 5, "b": {"name": "B"}, "c": {"name": "C", "phones": [1, PHONE]}}})
    assert again.low_alerts == {"c": {"name": "C", "phones": [PHONE], "told": False}}
    assert not (await _ws(hass, hass_ws_client, type="larder/low_alert_set", content="Milch", phones=["light.turn_on"]))["success"]
    assert (await _ws(hass, hass_ws_client, type="larder/low_alerts"))["result"]["alerts"] == [{"name": "Milch", "phones": [PHONE]}]
    assert (await _ws(hass, hass_ws_client, type="larder/low_alert_set", content="Milch", phones=[]))["result"]["alerts"] == []
    assert not stock.low_alerts


async def test_low_already_and_a_phone_that_is_gone(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, "Coffee", 1)
    res = (await _ws(hass, hass_ws_client, type="larder/low_alert_set", content="Coffee", phones=[PHONE]))["result"]
    assert res["low"] is True
    assert await async_check_low_alerts(hass) == []  # they know already
    hass.data[DOMAIN][DATA_STOCK].low_alerts["coffee"]["told"] = False
    assert await async_check_low_alerts(hass) == ["Coffee"]  # no such phone: no error


async def test_settings_on_their_page(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    hass.states.async_set("todo.food", "0", {"friendly_name": "Food"})
    res = (await _ws(hass, hass_ws_client, type="larder/page_settings", group="shopping"))["result"]
    assert res["lists"] == [{"entity_id": "todo.food", "name": "Food"}] and res["values"]["todo_entity"] is None
    save = {"type": "larder/page_settings_save"}
    res = await _ws(hass, hass_ws_client, **save, group="shopping", values={"todo_entity": "todo.food", "stock_lead_days": 4})
    assert res["result"]["values"]["todo_entity"] == "todo.food"
    res = await _ws(hass, hass_ws_client, **save, group="money", values={"waste_goal": 10, "monthly_budget": 400})
    assert res["result"]["values"] == {"waste_goal": 10, "monthly_budget": 400}
    estimator = hass.data[DOMAIN]["estimator"]
    assert (estimator.todo_entity, estimator.stock_lead_days, estimator.waste_goal) == ("todo.food", 4, 10)
    mode = estimator.mode
    assert (await _ws(hass, hass_ws_client, **save, group="dates", values={"soon_days": 5}))["success"]
    assert estimator.soon_days == 5 and estimator.mode == mode
    # a chosen list that is gone for the moment may stay, an unknown one is refused; so is what does not belong here
    hass.states.async_remove("todo.food")
    assert (await _ws(hass, hass_ws_client, **save, group="shopping", values={"todo_entity": "todo.food"}))["success"]
    for group, values in (("shopping", {"todo_household": "todo.x"}), ("money", {"waste_goal": 99}), ("dates", {"ai_task_entity": "x"}), ("money", {"soon_days": 1})):
        assert not (await _ws(hass, hass_ws_client, **save, group=group, values=values))["success"]


async def test_settings_are_for_administrators(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass, hass_read_only_access_token)
    for i, msg in enumerate(({"type": "larder/page_settings", "group": "money"}, {"type": "larder/page_settings_save", "group": "money", "values": {}}), 1):
        await client.send_json({"id": i, **msg})
        assert (await client.receive_json())["error"]["code"] == "unauthorized"


async def test_a_container_moves_as_a_whole(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Keller")
    device = next(iter(dr.async_get(hass).devices.values()))
    res = await _ws(hass, hass_ws_client, type="larder/pack_move", device_id=device.id, count=1, area_id=area.id, compartment="Regal")
    assert res["result"]["moved"] == 1
    assert dr.async_get(hass).async_get(device.id).area_id == area.id
    client = await hass_ws_client(hass, hass_read_only_access_token)  # since 7.56 (#510) everyone in the household
    await client.send_json({"id": 1, "type": "larder/pack_move", "device_id": device.id, "count": 9999, "area_id": None})
    assert (await client.receive_json())["result"]["moved"] == 1
    assert dr.async_get(hass).async_get(device.id).area_id is None


def test_where_the_batteries_are(hass: HomeAssistant) -> None:
    item = {"content": "Varta AA", "kind": "household", "package": None, "count": 4, "opened": False, "best_before": None, "area": "Flur", "compartment": "Schublade"}
    row = stock_by_type(hass, [item, {**item, "count": 2}])["AA"]
    assert row["places"] == {"Varta AA": ["Flur · Schublade"]}
