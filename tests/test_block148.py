"""Block 148 (7.63, #517): the daily reminder without a blueprint."""

from __future__ import annotations

from datetime import timedelta
from unittest.mock import patch

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from custom_components.larder import daily_reminder
from custom_components.larder.daily_reminder import DailyReminder, async_get_daily, async_message
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

PHONE = "notify.mobile_app_yan"
OTHER = "notify.mobile_app_anna"


@pytest.fixture
def morning(freezer: FrozenDateTimeFactory) -> FrozenDateTimeFactory:
    freezer.move_to(dt_util.now().replace(hour=7, minute=0, second=0, microsecond=0))
    return freezer


def _result(**more):
    return {"count": 1, "thaw": [], "start": [], "summary": "Milch: heute", "labels": {"recipes": "R", "dashboard": "D", "thawed": "T", "started": "S"}, **more}


def _expiring(hass: HomeAssistant, result) -> None:
    from homeassistant.core import SupportsResponse

    hass.services.async_register("larder", "get_expiring", lambda call: result, supports_response=SupportsResponse.ONLY)


async def _at(hass: HomeAssistant, freezer, **clock) -> None:
    freezer.move_to(dt_util.now().replace(second=0, microsecond=0, **clock))
    async_fire_time_changed(hass, dt_util.utcnow())
    await hass.async_block_till_done(wait_background_tasks=True)


async def test_once_a_day_at_the_time(hass: HomeAssistant, morning) -> None:
    await _setup(hass, "000001")
    calls, other = async_mock_service(hass, "notify", "mobile_app_yan"), async_mock_service(hass, "notify", "mobile_app_anna")
    _expiring(hass, _result(thaw=[{"a": 1}]))
    daily = await async_get_daily(hass)
    await daily.async_set(PHONE, daily_reminder._clock("08:15"))
    await daily.async_set(OTHER, daily_reminder._clock("18:00:00"))
    await _at(hass, morning, hour=8, minute=14)
    assert not calls
    await _at(hass, morning, hour=8, minute=15)
    assert len(calls) == 1 and not other
    data = calls[0].data
    assert data["message"] == "Milch: heute"
    assert [a["action"] for a in data["data"]["actions"]] == ["LARDER_THAWED", "URI", "URI"] and data["data"]["url"] == "/larder"
    await daily.async_send_due()
    assert len(calls) == 1  # once a day
    await _at(hass, morning, hour=18, minute=0)
    assert len(other) == 1
    morning.tick(timedelta(days=1))
    await _at(hass, morning, hour=8, minute=15)
    assert len(calls) == 2
    # off again
    await daily.async_set(PHONE, None)
    morning.tick(timedelta(days=1))
    await _at(hass, morning, hour=8, minute=15)
    assert len(calls) == 2


async def test_nothing_to_say(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "000001")
    calls = async_mock_service(hass, "notify", "mobile_app_yan")
    _expiring(hass, _result(count=0, summary="nothing"))
    daily = await async_get_daily(hass)
    daily.phones[PHONE] = {"time": dt_util.now().strftime("%H:%M"), "last": ""}
    assert await daily.async_send_due() == 0 and daily.phones[PHONE]["last"] and not calls
    # the test always comes, and says so
    assert (await _ws(hass, hass_ws_client, type="larder/daily_reminder_test", phone=PHONE))["result"] == {"sent": True, "nothing": True}
    assert "no reminder" in calls[0].data["message"]
    assert (await _ws(hass, hass_ws_client, type="larder/daily_reminder_test", phone=OTHER))["result"]["sent"] is False


async def test_the_real_action(hass: HomeAssistant) -> None:
    await _setup(hass, "000001")
    assert await async_message(hass) is None or (await async_message(hass))["message"]


async def test_later_today_and_late(hass: HomeAssistant, morning) -> None:
    """A time that is over starts tomorrow; after a restart it is sent up to three hours late."""
    await _setup(hass, "000001")
    calls = async_mock_service(hass, "notify", "mobile_app_yan")
    _expiring(hass, _result())
    daily = await async_get_daily(hass)
    await daily.async_set(PHONE, daily_reminder._clock("06:00"))
    assert await daily.async_send_due() == 0 and not calls
    daily.phones[PHONE]["last"] = ""
    assert await daily.async_send_due() == 1
    daily.phones[PHONE] = {"time": "03:30", "last": ""}
    assert await daily.async_send_due() == 0 and len(calls) == 1


async def test_a_failure_does_not_stop_it(hass: HomeAssistant, morning) -> None:
    await _setup(hass, "000001")
    _expiring(hass, _result())
    good = async_mock_service(hass, "notify", "mobile_app_yan")

    async def broken(_call) -> None:
        raise ValueError("no")

    hass.services.async_register("notify", "mobile_app_anna", broken)
    daily = await async_get_daily(hass)
    daily.phones = {p: {"time": "07:00", "last": ""} for p in (OTHER, "notify.mobile_app_gone", PHONE)}
    assert await daily.async_send_due() == 1 and len(good) == 1
    daily.phones[PHONE]["last"] = ""
    with patch.object(daily_reminder, "async_message", side_effect=ValueError):
        assert await daily.async_send_due() == 0


async def test_store_and_limits(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "000001")
    for bad in ({"phone": "light.turn_on", "time": "08:00"}, {"phone": PHONE, "time": "soon"}, {"phone": PHONE, "time": "25:00"}):
        assert not (await _ws(hass, hass_ws_client, type="larder/daily_reminder_set", **bad))["success"]
    daily = await async_get_daily(hass)
    for i in range(daily_reminder.MAX_PHONES):
        await daily.async_set(f"notify.mobile_app_p{i}", daily_reminder._clock("08:00"))
    assert len(daily._unsubs) == 1  # one listener per time
    assert not (await _ws(hass, hass_ws_client, type="larder/daily_reminder_set", phone=PHONE, time="08:00"))["success"]
    assert (await _ws(hass, hass_ws_client, type="larder/daily_reminder_set", phone="notify.mobile_app_p1", time="09:00"))["success"]
    res = (await _ws(hass, hass_ws_client, type="larder/daily_reminder_set", phone="notify.mobile_app_p0", time=None))["result"]
    assert {"phone": "notify.mobile_app_p1", "time": "09:00"} in res["reminders"] and len(res["reminders"]) == daily_reminder.MAX_PHONES - 1 and res["automations"] == []
    again = DailyReminder(hass)
    await again.async_load()
    assert again.phones == daily.phones
    again.phones = {}
    again._load_data({"phones": {"a": 5, "b": {}, "c": {"time": "x"}, PHONE: {"time": "08:30"}}})
    assert again.phones == {PHONE: {"time": "08:30", "last": ""}}


async def test_names_the_blueprint(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "000001")
    hass.states.async_set("automation.daily", "on", {"friendly_name": "Abends"})
    hass.states.async_set("automation.other", "on")
    paths = {"automation.daily": "yan14/expiry_notification.yaml", "automation.other": None}
    with patch("homeassistant.components.automation.blueprint_in_automation", side_effect=lambda _h, e: paths[e]):
        res = (await _ws(hass, hass_ws_client, type="larder/daily_reminder"))["result"]
    assert res["automations"] == [{"entity_id": "automation.daily", "name": "Abends", "on": True}]
