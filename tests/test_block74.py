"""Tests block 74 (6.31): change intervals – visible, in months, scan to change, sensors."""

from datetime import date, timedelta

from custom_components.larder.changes import EVENT_CHANGE_SCANNED, add_months, average_days
from custom_components.larder.nfc import async_get_nfc
from custom_components.larder.stock_data import EVENT_REPLACE_DUE, async_get_stock
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .test_block75 import blueprints  # noqa: F401
from .test_daily_summary import _notify
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

# the Data Matrix code on an Einhell Power X-Change battery (#318)
EINHELL = "Art.-Nr. 45.113.99\nSer.-Nr. 4WUMFZX"


def test_months_and_average() -> None:
    assert add_months(date(2026, 1, 31), 1) == date(2026, 2, 28)
    assert add_months(date(2026, 11, 15), 3) == date(2027, 2, 15)
    assert average_days([{"date": "2026-01-01"}, {"date": "2026-02-19"}, {"date": "2026-04-09"}]) == 49
    assert average_days([{"date": "2026-01-01"}]) is None


async def test_change_without_stock_in_months(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    today = dt_util.now().date()
    # #317: a thing without stock, every 6 months, last done long ago
    last = add_months(today, -7).isoformat()
    res = (await _ws(hass, hass_ws_client, type="larder/change_save", name="Rauchmelder testen", months=6, last=last))["result"]
    (row,) = res["changes"]
    assert (row["name"], row["months"], row["stock"], row["due_by"]) == ("Rauchmelder testen", 6, 0, "date")
    assert row["days"] < 0
    # it is in the batteries dialog and on the start page
    batteries = (await _ws(hass, hass_ws_client, type="larder/batteries"))["result"]
    assert [c["name"] for c in batteries["changes"]] == ["Rauchmelder testen"]
    due = (await _ws(hass, hass_ws_client, type="larder/replace_due"))["result"]["items"]
    assert due[0]["name"] == "Rauchmelder testen"
    # changed: no piece to take, the interval starts again, who did it is kept
    res = (await _ws(hass, hass_ws_client, type="larder/change_done", key=row["key"]))["result"]
    assert res["taken"] is False
    (row,) = res["changes"]
    assert row["last"] == today.isoformat() and row["count"] == 1 and row["history"][0]["date"] == today.isoformat()
    assert row["due"] == add_months(today, 6).isoformat()
    # nothing without an interval
    err = await _ws(hass, hass_ws_client, type="larder/change_save", name="Nichts", weeks=0)
    assert not err["success"]
    # weeks instead of months, renamed
    res = (await _ws(hass, hass_ws_client, type="larder/change_save", key=row["key"], name="Rauchmelder Flur", weeks=26))["result"]
    (row,) = res["changes"]
    assert (row["name"], row["weeks"], row.get("months"), row["count"]) == ("Rauchmelder Flur", 26, None, 1)
    res = (await _ws(hass, hass_ws_client, type="larder/change_delete", key=row["key"]))["result"]
    assert res["changes"] == []


async def test_old_interval_keeps_working(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    res = (await _ws(hass, hass_ws_client, type="larder/replace_interval", content="Wasserfilter", weeks=4))["result"]
    assert res["interval"]["weeks"] == 4 and res["interval"]["days"] == 28
    res = (await _ws(hass, hass_ws_client, type="larder/replaced", content="Wasserfilter"))["result"]
    assert res["interval"]["count"] == 1


async def test_scan_code_and_tag(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    # #318: the device's own code belongs to a rechargeable, a QR label to a change item
    res = (await _ws(hass, hass_ws_client, type="larder/rechargeable_save", name="Einhell 4 Ah", interval=90, code=EINHELL))["result"]
    akku = res["saved"]
    assert res["rechargeables"][0]["code"] is True
    res = (await _ws(hass, hass_ws_client, type="larder/change_save", name="Kaffeemaschine entkalken", weeks=7, code=" KAFFEE-1 "))["result"]
    coffee = res["saved"]
    found = (await _ws(hass, hass_ws_client, type="larder/code_lookup", code="Art.-Nr. 45.113.99 Ser.-Nr. 4WUMFZX"))["result"]
    assert found["kind"] == "rechargeable" and found["item"]["id"] == akku
    found = (await _ws(hass, hass_ws_client, type="larder/code_lookup", code="KAFFEE-1"))["result"]
    assert found["kind"] == "change" and found["item"]["key"] == coffee and found["item"]["code"] is True
    assert (await _ws(hass, hass_ws_client, type="larder/code_lookup", code="4006381333931"))["result"] == {}
    # a code belongs to one thing only
    await _ws(hass, hass_ws_client, type="larder/change_save", name="Wasserfilter", weeks=8, code=EINHELL)
    found = (await _ws(hass, hass_ws_client, type="larder/code_lookup", code=EINHELL))["result"]
    assert found["kind"] == "change"
    # the QR code of a Home Assistant tag also sets the tag: an NFC scan asks "changed today?"
    await _ws(hass, hass_ws_client, type="larder/change_save", key=coffee, name="Kaffeemaschine entkalken", code="https://www.home-assistant.io/tag/abc-123")
    nfc = await async_get_nfc(hass)
    assert nfc.is_known("abc-123")
    phone_entry = await _setup(hass, "BBBB")
    phone = dr.async_get(hass).async_get_or_create(config_entry_id=phone_entry.entry_id, identifiers={("mobile_app", "p1")}, name="Yan iPhone")
    calls = _notify(hass, "mobile_app_yan_iphone")
    events = []
    hass.bus.async_listen(EVENT_CHANGE_SCANNED, events.append)
    hass.bus.async_fire("tag_scanned", {"tag_id": "abc-123", "device_id": phone.id})
    await hass.async_block_till_done()
    assert events[0].data["name"] == "Kaffeemaschine entkalken"
    (push,) = calls["mobile_app_yan_iphone"]
    assert push["title"] == "🔁 Kaffeemaschine entkalken" and push["message"] == "Noch nie gewechselt. Heute gewechselt?"
    assert [a["action"] for a in push["data"]["actions"]] == [f"LARDER_REPLACED_{coffee}"]
    hass.bus.async_fire("mobile_app_notification_action", {"action": f"LARDER_REPLACED_{coffee}"})
    await hass.async_block_till_done()
    stock = await async_get_stock(hass)
    assert stock.interval_info("Kaffeemaschine entkalken")["count"] == 1


async def test_scan_webhook_opens_the_change(hass: HomeAssistant, hass_ws_client, hass_client_no_auth) -> None:
    await _setup(hass, "AAAA")
    await _ws(hass, hass_ws_client, type="larder/change_save", name="Filter", weeks=4, code="FILTER 7")
    client = await hass_client_no_auth()
    resp = await client.post(f"/api/webhook/{hass.data['larder']['webhook_id']}", json={"code": "FILTER 7"})
    data = await resp.json()
    assert data["kind"] == "change" and data["path"] == "/larder?code=FILTER%207"


async def test_sensor_threshold(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    events = []
    hass.bus.async_listen(EVENT_REPLACE_DUE, events.append)
    # #319: robot vacuum filter left in %, due at 5 %; the interval stays the fallback
    hass.states.async_set("sensor.robi_filter", "40")
    res = (await _ws(hass, hass_ws_client, type="larder/change_save", name="Robi Filter", weeks=26, sensor="sensor.robi_filter", sensor_mode="below", sensor_value=5))["result"]
    (row,) = res["changes"]
    assert (row["due_by"], row["sensor_now"], row["days"]) == ("date", 40, 182)
    hass.states.async_set("sensor.robi_filter", "4")
    await hass.async_block_till_done()
    assert [e.data["name"] for e in events] == ["Robi Filter"] and events[0].data["due_by"] == "sensor"
    hass.states.async_set("sensor.robi_filter", "3")
    await hass.async_block_till_done()
    assert len(events) == 1  # once per change
    # a counter: every 2000 l from the value at the last change, no interval
    hass.states.async_set("sensor.wasser", "10500")
    res = (await _ws(hass, hass_ws_client, type="larder/change_save", name="Wasserfilter Haus", sensor="sensor.wasser", sensor_mode="every", sensor_value=2000))["result"]
    row = next(r for r in res["changes"] if r["name"] == "Wasserfilter Haus")
    assert row["days"] is None and row["sensor_since"] == 0
    hass.states.async_set("sensor.wasser", "12600")
    await hass.async_block_till_done()
    assert events[-1].data["name"] == "Wasserfilter Haus"
    res = (await _ws(hass, hass_ws_client, type="larder/change_done", key=row["key"]))["result"]
    row = next(r for r in res["changes"] if r["name"] == "Wasserfilter Haus")
    assert row["sensor_since"] == 0 and row["days"] is None
    assert (dt_util.now().date() + timedelta(days=0)).isoformat() == row["last"]


async def test_battery_blueprint_pushes_changes(hass: HomeAssistant, hass_ws_client, blueprints) -> None:  # noqa: F811
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    calls = _notify(hass, "mobile_app_yan")
    assert await async_setup_component(
        hass,
        "automation",
        {"automation": [{"id": "larder_batteries", "alias": "Batterien", "use_blueprint": {"path": "larder/battery_alerts.yaml", "input": {"notify_action": "notify.mobile_app_yan"}}}]},
    )
    await hass.async_block_till_done()
    last = (dt_util.now().date() - timedelta(days=60)).isoformat()
    await _ws(hass, hass_ws_client, type="larder/change_save", name="Wasserfilter", weeks=4, last=last)
    (await async_get_stock(hass)).fire_replace_due()
    await hass.async_block_till_done()
    (push,) = calls["mobile_app_yan"]
    assert push["title"] == "🔁 Wechseln" and push["message"] == "Wasserfilter sollte gewechselt werden."
    assert push["data"]["actions"] == [{"action": "LARDER_REPLACED_wasserfilter", "title": "🔁 Gewechselt"}]
    assert push["data"]["tag"] == "larder_replace_due_wasserfilter"
