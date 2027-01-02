"""Block 149 (7.64, #518): away – what expires before, quiet meanwhile, what is needed afterwards."""

from __future__ import annotations

from datetime import date, timedelta
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest
import yaml

from custom_components.larder import daily_reminder, holiday
from custom_components.larder.consumption import forecast, forecast_amount
from custom_components.larder.holiday import Holiday, async_get_holiday, away_ages, away_info, holiday_status, is_away
from custom_components.larder.keys import product_key
from custom_components.larder.low_alert import async_check_low_alerts
from custom_components.larder.shopping_mode import async_check_recurring
from custom_components.larder.stock import async_check_auto_reorder, async_check_running_low
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.tidy import async_check_due
from homeassistant.core import HomeAssistant
from homeassistant.helpers.template import Template
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

BLUEPRINTS = Path(__file__).parent.parent / "blueprints/automation/larder"


def day(plus: int = 0) -> date:
    return dt_util.now().date() + timedelta(days=plus)


async def _away(hass: HomeAssistant, start: int = -2, back: int = 5) -> Holiday:
    found = await async_get_holiday(hass)
    await found.async_set(day(start), day(back))
    return found



async def test_phases(hass: HomeAssistant) -> None:
    await _setup(hass, "000001")
    assert holiday_status(hass) is None and not is_away(hass) and away_info(hass) == {} and away_ages(hass) == ()
    found = await _away(hass, 2, 9)
    assert holiday_status(hass) == {"phase": "planned", "start": day(2).isoformat(), "back": day(9).isoformat()}
    await found.async_end()  # cancelled
    assert found.current is None and found.past == []
    await _away(hass, 0, 1)
    assert is_away(hass) and away_info(hass) == {"away": {"start": day().isoformat(), "back": day(1).isoformat()}}
    await found.async_end()  # not even one day
    assert found.current is None
    await _away(hass, -3, 4)
    assert away_ages(hass) == (0, 1, 2, 3)
    await found.async_end()
    assert holiday_status(hass)["phase"] == "back" and away_ages(hass) == (1, 2, 3) and away_info(hass) == {}
    await found.async_end()  # read
    assert holiday_status(hass) is None and away_ages(hass) == (1, 2, 3)
    await _away(hass, 1, 3)  # the next one: the old one stays for the consumption
    assert away_ages(hass) == (1, 2, 3) and len(found.past) == 1
    again = Holiday(hass)
    await again.async_load()
    assert (again.current, again.past) == (found.current, found.past)
    again._load_data({"current": {"start": "x"}, "past": [5, {"start": "2026-01-05", "back": "2026-01-01"}], "basics": ["Milch", ""]})
    assert again.current is None and again.past == [] and again.basics == ["Milch"]


async def test_a_correction_does_not_count_twice(hass: HomeAssistant) -> None:
    await _setup(hass, "000001")
    found = await _away(hass, -8, -1)
    await found.async_set(day(-6), day(-2))
    assert found.past == [] and away_ages(hass) == (3, 4, 5, 6)


def test_days_away_do_not_count() -> None:
    today = date(2027, 3, 1)
    takes = [{"day": (today - timedelta(days=n)).isoformat(), "n": 1} for n in (20, 22, 24, 26, 28, 30, 32, 34)]
    plain = forecast(takes, 4, today)
    away = forecast(takes, 4, today, tuple(range(1, 19)))
    assert away["per_week"] > plain["per_week"] * 1.5 and away["lasts_days"] < plain["lasts_days"]
    assert forecast(takes, 4, today, ()) == plain
    # never less than two weeks: a single weekend at home is no consumption of months
    assert forecast(takes, 4, today, tuple(range(400)))["per_week"] < 7 * 8
    uses = [{"ts": f"{t['day']}T12:00:00+00:00", "packs": 1} for t in takes]
    size = {"amount": 500, "unit": "g"}
    assert forecast_amount(uses, 2000, size, today, tuple(range(1, 19)))["per_week"] > forecast_amount(uses, 2000, size, today)["per_week"] * 1.5


async def test_everything_waits(hass: HomeAssistant) -> None:
    await _setup(hass, "000001")
    stock = await async_get_stock(hass)
    stock.recurring = {"milch": {"name": "Milch", "every_days": 1}}
    stock.low_alerts = {"reis": {"name": "Reis", "phones": ["notify.mobile_app_yan"], "told": False}}
    stock.intervals = {"filter": {"name": "Filter", "weeks": 1, "last": day(-30).isoformat()}}
    stock.auto_reorder = {"reis": {"name": "Reis"}}
    events = []
    for name in ("larder_low_alert", "larder_replace_due", "larder_running_low"):
        hass.bus.async_listen(name, lambda ev: events.append(ev.event_type))
    found = await _away(hass)
    assert await async_check_recurring(hass) == [] and "last" not in stock.recurring["milch"]
    assert await async_check_low_alerts(hass) == [] and not stock.low_alerts["reis"]["told"]
    assert await async_check_running_low(hass) == [] and await async_check_auto_reorder(hass) == []
    saturday = dt_util.now() + timedelta(days=(5 - dt_util.now().weekday()) % 7)
    assert await async_check_due(hass, saturday) is None
    stock._check_replace_due()
    await hass.async_block_till_done()
    assert events == [] and not found.current.get("resumed")
    # back: what waited comes now, once
    await found.async_end()
    with patch("custom_components.larder.stock.async_check_running_low", AsyncMock(return_value=[])) as low:
        assert await holiday.async_resume(hass, now=True) is True
        await hass.async_block_till_done()
        assert await holiday.async_resume(hass) is False
    assert low.await_count == 1
    assert sorted(events) == ["larder_low_alert", "larder_replace_due"] and stock.recurring["milch"]["last"] == day().isoformat()


async def test_the_daily_reminder_waits_and_the_service_says_so(hass: HomeAssistant) -> None:
    await _setup(hass, "000001")
    daily = await daily_reminder.async_get_daily(hass)
    daily.phones = {"notify.mobile_app_yan": {"time": dt_util.now().strftime("%H:%M"), "last": ""}}

    async def ask(service: str):
        return await hass.services.async_call("larder", service, {}, blocking=True, return_response=True)

    before = await ask("get_expiring")
    assert "away" not in before and "away" not in await ask("get_expiring_medicines")
    found = await _away(hass)
    assert await daily.async_send_due() == 0 and daily.phones["notify.mobile_app_yan"]["last"] == ""
    now = await ask("get_expiring")
    assert now.pop("away") == {"start": day(-2).isoformat(), "back": day(5).isoformat()} and now == before  # only added
    assert "away" in await ask("get_expiring_medicines")
    await found.async_end()
    assert "away" not in await ask("get_expiring")


async def test_websocket(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "000001")
    empty = (await _ws(hass, hass_ws_client, type="larder/holiday"))["result"]
    assert empty == {"holiday": None, "basics": [], "automations": []}
    assert "holiday" not in (await _ws(hass, hass_ws_client, type="larder/settings"))["result"]
    for start, back in ((3, 3), (3, 1), (0, 400), (-500, -490)):
        assert not (await _ws(hass, hass_ws_client, type="larder/holiday_set", start=day(start).isoformat(), back=day(back).isoformat()))["success"]
    assert not (await _ws(hass, hass_ws_client, type="larder/holiday_set", start="soon", back=day(3).isoformat()))["success"]
    res = (await _ws(hass, hass_ws_client, type="larder/holiday_set", start=day(1).isoformat(), back=day(8).isoformat(), basics=["  Milch ", "Brot"]))["result"]
    assert res["holiday"]["phase"] == "planned" and res["basics"] == ["Milch", "Brot"] and res["freezable"] == [] and res["recipes"] == [] and "needed" not in res
    assert (await _ws(hass, hass_ws_client, type="larder/settings"))["result"]["holiday"] == res["holiday"]
    res = (await _ws(hass, hass_ws_client, type="larder/holiday_set", start=day(-1).isoformat(), back=day(8).isoformat()))["result"]
    assert res["holiday"]["phase"] == "away" and [(n["name"], n["why"]) for n in res["needed"]] == [("Milch", "basic"), ("Brot", "basic")]
    res = (await _ws(hass, hass_ws_client, type="larder/holiday_end"))["result"]
    assert res["holiday"] == {"phase": "back", "start": day(-1).isoformat(), "back": day().isoformat()} and res["needed"]
    assert (await _ws(hass, hass_ws_client, type="larder/holiday_end"))["result"]["holiday"] is None


async def test_what_the_first_days_need(hass: HomeAssistant) -> None:
    await _setup(hass, "000001")
    stock = await async_get_stock(hass)
    found = await _away(hass, -5, 0)
    found.basics = ["Brot", "Reis", "Eier"]
    place = [{"area_id": "kitchen"}]
    products = [
        {"key": product_key(n), "name": n, "count": c, "min": m, "low": c < m, "places": p, **({"usage": {"lasts_days": d}} if d is not None else {})}
        for n, c, m, d, p in (
            ("Milch", 2, 0, None, place),  # both expired, used regularly
            ("Reis", 3, 0, None, place),  # a basic, but there
            ("Nudeln", 1, 4, None, place),  # below its minimum
            ("Mehl", 5, 2, 3, place),  # nearly used up
            ("Senf", 1, 0, None, place),  # expired, never used: nobody misses it
            ("Kaffee", 0, 2, None, []),  # on the list already
            ("Tabak", 0, 2, None, []),  # Genuss / Hobby
            ("Shisha", 1, 2, None, [{"area_id": "secret"}]),
        )
    ]
    stock.takes = [{"key": "milch", "day": day(-10).isoformat(), "n": 1}]
    stock.tracked = {"kaffee": {"content": "Kaffee"}}
    stock.leisure_keys = ["tabak"]
    with (
        patch("custom_components.larder.stock_view.stock_overview", side_effect=lambda _h, _m, _s, keys=None: [p for p in products if keys is None or p["key"] in keys]),
        patch.object(holiday, "_expired", return_value={"milch": 2, "senf": 1}),
    ):
        assert holiday.remember_gone(hass, found) and not holiday.remember_gone(hass, found)
        assert found.current["gone"] == {"milch": "Milch"}
        result = {n["name"]: n["why"] for n in holiday.needed(hass, found, {"secret"})}
        assert result == {"Brot": "basic", "Eier": "basic", "Milch": "expired", "Nudeln": "low", "Mehl": "low"}
        products[0]["count"] = 0  # thrown away: still needed
        products.pop(0)
        assert "Milch" in {n["name"] for n in holiday.needed(hass, found, {"secret"})}


@pytest.mark.parametrize("name", ["expiry_notification", "ending_soon", "morning_briefing", "medicine_reminder", "opened_reminder"])
def test_blueprints_ask_for_it(name: str) -> None:
    class Loader(yaml.SafeLoader):
        pass

    Loader.add_constructor("!input", lambda loader, node: loader.construct_scalar(node))
    text = (BLUEPRINTS / f"{name}.yaml").read_text()
    assert yaml.load(text, Loader)["actions"] and "away | default(false)" in text


async def test_the_condition(hass: HomeAssistant) -> None:
    """Also with an older Larder that does not say `away`."""
    condition = Template("{{ not result.away | default(false) }}", hass)
    assert condition.async_render({"result": {"count": 1}}) is True
    assert condition.async_render({"result": {"count": 1, "away": {"start": "a", "back": "b"}}}) is False


async def test_before_leaving_with_real_food(hass: HomeAssistant, hass_ws_client) -> None:
    """Freezable within the whole time away, and recipes of the book that use it up."""
    from homeassistant.helpers import area_registry as ar, device_registry as dr

    from .test_block43 import _move
    from .test_recipes import _fill

    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _setup(hass, "BBBB")
    areas = ar.async_get(hass)
    fridge = areas.async_create("Kühlschrank")
    areas.async_create("Gefrierschrank")
    _move(hass, "AAAA", fridge.id)
    _move(hass, "BBBB", fridge.id)
    await hass.async_block_till_done()
    await _fill(hass, "AAAA", "Hackfleisch", 5)
    await _fill(hass, "BBBB", "Lachs", 30)
    saved = await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Hackbällchen", ingredients=["500 g Hackfleisch", "1 Zwiebel"])
    assert saved["success"], saved
    res = (await _ws(hass, hass_ws_client, type="larder/holiday_set", start=day(1).isoformat(), back=day(9).isoformat()))["result"]
    mince = dr.async_get(hass).async_get_device(identifiers={("larder", "AAAA")})
    assert res["freezable"] == [mince.id]
    assert [(r["title"], r["soon"], r["have"], r["total"]) for r in res["recipes"]] == [("Hackbällchen", 1, 1, 2)]
    # back: it expired meanwhile
    await _fill(hass, "AAAA", "Hackfleisch", -2)
    found = await async_get_holiday(hass)
    await found.async_set(day(-5), day(0))
    assert holiday._expired(hass, -1) == {product_key("Hackfleisch"): 1}
