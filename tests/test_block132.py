"""Tests Block 132 (7.47): combined blueprints, new ones and the texts in the events (#500)."""

import asyncio
from datetime import datetime, timedelta
from pathlib import Path

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant_custom_component.common import async_capture_events, async_fire_time_changed

from custom_components.larder.event_texts import budget_text, put_away_text, shopping_done_text
from homeassistant.components.automation.config import AUTOMATION_BLUEPRINT_SCHEMA
from homeassistant.components.blueprint.models import Blueprint, BlueprintInputs
from homeassistant.core import HomeAssistant, SupportsResponse
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from homeassistant.util.yaml import parse_yaml

from .test_block18 import _create
from .test_daily_summary import _notify
from .test_disposable import _ws
from .test_recipes import _fill, _setup, auto_enable_custom_integrations  # noqa: F401

FOLDER = Path(__file__).parents[1] / "blueprints" / "automation" / "larder"
ALL = sorted(p.name for p in FOLDER.glob("*.yaml"))
PHONES = "notify.mobile_app_a, notify.mobile_app_b"


def _blueprint(name: str) -> Blueprint:
    return Blueprint(parse_yaml((FOLDER / name).read_text(encoding="utf-8")), expected_domain="automation", schema=AUTOMATION_BLUEPRINT_SCHEMA)


async def _automation(hass: HomeAssistant, name: str, **inputs) -> None:
    filled = BlueprintInputs(_blueprint(name), {"use_blueprint": {"path": name, "input": inputs}})
    filled.validate()
    config = {k: v for k, v in filled.async_substitute().items() if k != "blueprint"}
    assert await async_setup_component(hass, "automation", {"automation": {"id": "bp", "alias": "Test", **config}})
    await hass.async_block_till_done()
    assert hass.states.get("automation.test").state == "on"


async def _run(hass: HomeAssistant) -> None:
    await hass.services.async_call("automation", "trigger", {"entity_id": "automation.test"}, blocking=True)
    await hass.async_block_till_done()


async def _go(hass: HomeAssistant, freezer: FrozenDateTimeFactory, when: datetime) -> None:
    freezer.move_to(when)
    async_fire_time_changed(hass, when)
    await hass.async_block_till_done()


async def _settle() -> None:
    """While an automation waits, `async_block_till_done` would not return."""
    for _ in range(300):
        await asyncio.sleep(0)


async def _later(hass: HomeAssistant, freezer: FrozenDateTimeFactory, minutes: float) -> None:
    then = dt_util.utcnow() + timedelta(minutes=minutes, seconds=1)
    freezer.move_to(then)
    async_fire_time_changed(hass, then)
    await _settle()


def _local(day: str, time: str) -> datetime:
    return dt_util.parse_datetime(f"{day}T{time}").replace(tzinfo=dt_util.get_default_time_zone())


def _answer(hass: HomeAssistant, name: str, answer: dict, asked: list | None = None) -> None:
    async def handler(call):
        if asked is not None:
            asked.append(dict(call.data))
        return answer

    hass.services.async_register("larder", name, handler, supports_response=SupportsResponse.ONLY)


@pytest.mark.parametrize("name", ALL)
def test_every_blueprint_is_valid(name: str) -> None:
    """Also: its address is its own, and a description for everybody who does not read English."""
    blueprint = _blueprint(name)
    assert blueprint.metadata["source_url"].endswith(f"/{name}")
    assert blueprint.name.startswith("Larder – ")
    assert not blueprint.validate()


# ----- alerts -----


async def test_alerts(hass: HomeAssistant) -> None:
    calls = _notify(hass, "mobile_app_a", "mobile_app_b")
    await _automation(hass, "alerts.yaml", notify_action=PHONES, budget=False, critical=True)

    async def push(event: str, **data) -> dict | None:
        calls["mobile_app_a"].clear()
        calls["mobile_app_b"].clear()
        hass.bus.async_fire(event, data)
        await hass.async_block_till_done()
        assert calls["mobile_app_a"] == calls["mobile_app_b"]
        return calls["mobile_app_a"][0] if calls["mobile_app_a"] else None

    low = await push("larder_running_low", title="🛒 Bald leer", message="Milch: noch 1", name="Milch")
    assert (low["title"], low["message"], low["data"]["url"], low["data"]["actions"]) == ("🛒 Bald leer", "Milch: noch 1", "/larder", [])
    assert (await push("larder_recall", title="Salami", notification_title="⚠️ Rückruf", message="Salami, Listerien"))["title"] == "⚠️ Rückruf"
    battery = await push("larder_battery_low", title="🔋", message="Flur: 12 %", device_id="d1")
    assert battery["data"]["tag"] == "larder_battery_low_d1" and battery["data"]["url"] == "/larder?batteries=1"
    assert (await push("larder_charge_due", title="🔌", message="Kamera", id="k1"))["data"]["tag"] == "larder_charge_due_k1"
    change = await push("larder_replace_due", title="🔁 Wechseln", message="Wasserfilter", key="c1", url="/larder?view=x")
    assert change["data"]["actions"] == [{"action": "LARDER_REPLACED_c1", "title": "🔁 Gewechselt"}]
    assert (change["data"]["tag"], change["data"]["url"]) == ("larder_replace_due_c1", "/larder?view=x")
    count = await push("larder_stocktake_due", title="📋", message="Diese Woche: Keller", button="Inventur", url="/larder?place=k")
    assert count["data"]["actions"] == [{"action": "URI", "title": "Inventur", "uri": "/larder?place=k"}]
    warm = await push("larder_temperature_warning", area="Keller", area_id="keller", temperature=-9.5, limit=-15, containers=["a", "b"], language="de")
    assert warm["message"].startswith("Keller: -9.5 °C, zu warm (Grenze -15 °C). Einträge darin: 2.")
    assert warm["data"]["push"]["sound"]["critical"] == 1 and warm["data"]["tag"] == "larder_temperature_keller"
    cold = await push("larder_temperature_ok", area="Keller", area_id="keller", temperature=-18, language="de")
    assert "wieder kalt" in cold["message"] and "push" not in cold["data"]
    assert await push("larder_temperature_ok", area="Keller", area_id="keller") is None  # nobody knows whether it is cold
    assert await push("larder_budget", title="x", message="y") is None  # switched off
    calls["mobile_app_a"].clear()
    await _run(hass)
    assert calls["mobile_app_a"][0]["message"].startswith("Test:")


async def test_budget_with_and_without_a_text(hass: HomeAssistant) -> None:
    calls = _notify(hass, "mobile_app_a")
    await _automation(hass, "alerts.yaml", notify_action="notify.mobile_app_a")
    hass.config.language = "de"
    hass.config.currency = "EUR"
    budget = {"amount": 450, "spent": 361.5, "left": 88.5, "percent": 80}
    hass.bus.async_fire("larder_budget", {**budget, **budget_text(hass, budget)})
    await hass.async_block_till_done()
    assert calls["mobile_app_a"][0]["message"] == "361,50 € von 450,00 € ausgegeben (80 %), 88,50 € übrig."
    hass.bus.async_fire("larder_budget", budget)  # an older Larder
    await hass.async_block_till_done()
    assert calls["mobile_app_a"][1]["message"] == "361.5 / 450 (80 %)"
    assert budget_text(hass, {"amount": 450, "spent": 460, "left": -10, "percent": 102})["message"].endswith("10,00 € darüber.")


# ----- reviews -----

WEEK = {"title": "Woche", "summary": "Woche lang", "summary_short": "Woche kurz", "speech": "Die Woche.", "eaten": 3, "thrown": 0, "expiring_count": 2}
REPORT = {"empty": False, "summary_short": "kurz", "speech": "Bericht."}


async def test_reviews(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(_local("2026-12-30", "12:00:00"))
    calls = _notify(hass, "mobile_app_a", "alexa")
    _answer(hass, "get_weekly_review", WEEK)
    _answer(hass, "get_monthly_report", {**REPORT, "title": "Monat", "summary": "Monat lang"})
    _answer(hass, "get_year_review", {**REPORT, "title": "Jahr", "summary": "Jahr lang"})
    _answer(hass, "suggest_recipes", {"summary": "Idee: Suppe", "speech": "Idee Suppe."})
    await _automation(hass, "reviews.yaml", notify_action="notify.mobile_app_a", voice_action="notify.alexa", recipes=True)

    async def titles(day: str) -> list[str]:
        calls["mobile_app_a"].clear()
        calls["alexa"].clear()
        await _go(hass, freezer, _local(day, "18:00:00"))
        return [c["title"] for c in calls["mobile_app_a"]]

    assert await titles("2026-12-31") == []
    assert await titles("2027-01-01") == ["Monat", "Jahr"]
    assert calls["alexa"][0]["message"] == "Bericht. Bericht."
    assert await titles("2027-01-03") == ["Woche"]  # a Sunday
    assert calls["mobile_app_a"][0]["message"] == "Woche lang\n\nIdee: Suppe" and calls["alexa"][0]["message"] == "Die Woche. Idee Suppe."
    assert await titles("2027-02-01") == ["Monat"]
    calls["mobile_app_a"].clear()
    await _run(hass)  # by hand: everything that is switched on
    assert [c["title"] for c in calls["mobile_app_a"]] == ["Woche", "Monat", "Jahr"]


async def test_reviews_say_nothing_without_anything(hass: HomeAssistant) -> None:
    calls = _notify(hass, "mobile_app_a")
    _answer(hass, "get_weekly_review", {**WEEK, "eaten": 0, "expiring_count": 0})
    _answer(hass, "get_monthly_report", {"empty": True})
    await _automation(hass, "reviews.yaml", notify_action="notify.mobile_app_a", year=False)
    await _run(hass)
    assert calls["mobile_app_a"] == []


# ----- what ends soon -----


async def test_ending_soon(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    soon = (dt_util.now().date() + timedelta(days=20)).isoformat()
    await _create(hass, hass_ws_client, "medicine", [{"content": "Hustensaft", "quantity": 1, "unit": "pieces", "best_before": soon}])
    await _create(hass, hass_ws_client, "voucher", [{"content": "Kino", "quantity": 1, "unit": "pieces", "best_before": soon}])
    calls = _notify(hass, "mobile_app_a", "alexa")
    _answer(hass, "get_appliances", {"count": 1, "summary": "• Mixer: noch 5 Tage", "speech": "Mixer noch 5 Tage."})
    items = [{"content": "Mayo", "opened_days": 9, "line": "Mayo (lang)", "line_short": "Mayo: morgen"}, {"content": "Lachs", "line": "Lachs", "line_short": "Lachs"}]
    _answer(hass, "get_expiring", {"items": items})
    await _automation(hass, "ending_soon.yaml", notify_action="notify.mobile_app_a", voice_action="notify.alexa", opened=True, medicines=False)
    await _run(hass)
    text = calls["mobile_app_a"][0]["message"]
    assert "Kino" in text and "Hustensaft" not in text  # medicines are switched off
    assert "🛡 Mixer: noch 5 Tage" in text and text.endswith("🔓 Mayo (lang)") and "Lachs" not in text
    assert calls["alexa"][0]["message"].endswith("Mixer noch 5 Tage. Mayo: morgen.")
    both = await hass.services.async_call("larder", "get_expiring_medicines", {}, blocking=True, return_response=True)
    assert {i["content"] for i in both["items"]} == {"Kino", "Hustensaft"}  # as before


async def test_ending_soon_asks_an_older_larder_only_what_it_knows(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(_local("2026-12-27", "12:00:00"))
    asked: list[dict] = []
    calls = _notify(hass, "mobile_app_a")
    _answer(hass, "get_expiring_medicines", {"count": 0, "summary": "", "speech": ""}, asked)
    await _automation(hass, "ending_soon.yaml", notify_action="notify.mobile_app_a", warranties=False)
    await _go(hass, freezer, _local("2026-12-28", "09:00:00"))  # a Monday
    assert asked == [{"include_expired": True, "include_vouchers": True}] and calls["mobile_app_a"] == []
    await _go(hass, freezer, _local("2026-12-29", "09:00:00"))
    assert len(asked) == 1


# ----- new ones -----


async def test_shopping_done(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    hass.config.language = "de"
    hass.config.currency = "EUR"
    await _setup(hass, "AAAA")
    calls = _notify(hass, "mobile_app_a")
    own = async_capture_events(hass, "own_action")
    hass.states.async_set("person.anna", "home", {"user_id": "anna"})
    hass.states.async_set("person.yan", "home", {"user_id": hass_admin_user.id})
    await _automation(
        hass, "shopping_done.yaml", notify_action="notify.mobile_app_a", person=["person.anna"],
        actions=[{"event": "own_action", "event_data": {"count": "{{ count }}", "store": "{{ store }}"}}],
    )
    assert (await _ws(hass, hass_ws_client, type="larder/shopping_done", store="Rewe", count=12, total=34.5))["success"]
    await hass.async_block_till_done()
    push = calls["mobile_app_a"][0]
    assert "war bei Rewe: 12 Artikel, 34,50 €." in push["message"] and push["data"]["actions"][0]["uri"] == "/larder?putaway=1"
    assert own[0].data == {"count": 12, "store": "Rewe"}
    hass.bus.async_fire("larder_shopping_done", {"user_id": "anna", "who": "Anna", "store": None, "count": 2, "total": None, "open": None})
    await hass.async_block_till_done()
    assert len(calls["mobile_app_a"]) == 1 and len(own) == 2  # not to Anna's phone, her own actions still run


def test_shopping_done_text(hass: HomeAssistant) -> None:
    for lang, said in (("de", "Jemand war einkaufen: 1 Artikel. Die Liste ist leer."), ("en", "Someone was shopping: 1 item. The list is empty."),
                       ("fr", "Quelqu'un a fait les courses : 1 article. La liste est vide."), ("nl", "Iemand was boodschappen doen: 1 artikel. De lijst is leeg.")):
        hass.config.language = lang
        assert shopping_done_text(hass, None, None, 1, None, 0)["message"] == said
    assert shopping_done_text(hass, "Yan", None, 2, None, None)["message"].endswith("2 artikelen.")


async def test_put_away_in_one_message(hass: HomeAssistant, hass_ws_client, freezer: FrozenDateTimeFactory) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    calls = _notify(hass, "mobile_app_a")
    events = async_capture_events(hass, "larder_put_away")
    await _create(hass, hass_ws_client, "pack", [{"content": "Nudeln", "quantity": 3, "unit": "pieces"}, {"content": "Milch", "quantity": 1, "unit": "pieces", "best_before": "2027-05-01"}])
    await hass.async_block_till_done()
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=10))
    await hass.async_block_till_done()
    assert {i["product"] for i in events[-1].data["recent"]} == {"Nudeln", "Milch"} and events[-1].data["recent"][1]["best_before"] and events[-1].data["title"] == "📥 Eingeräumt"
    await _automation(hass, "put_away.yaml", notify_action="notify.mobile_app_a", undated=True)
    for event in list(events):
        hass.bus.async_fire("larder_put_away", event.data)
        await _settle()
    assert calls["mobile_app_a"] == []
    await _later(hass, freezer, 2)
    assert [c["message"] for c in calls["mobile_app_a"]] == ["• 3× Nudeln"]


def test_a_pause_starts_a_new_message(hass: HomeAssistant) -> None:
    now = dt_util.utcnow()
    assert len(put_away_text(hass, {"product": "A"}, now)["recent"]) == 1
    assert len(put_away_text(hass, {"product": "B"}, now + timedelta(seconds=90))["recent"]) == 2
    assert [r["product"] for r in put_away_text(hass, {"product": "C"}, now + timedelta(seconds=220))["recent"]] == ["C"]


async def test_door_open(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    calls = _notify(hass, "mobile_app_a", "alexa")
    _answer(hass, "get_expiring", {"language": "de"})
    hass.states.async_set("binary_sensor.door", "off", {"friendly_name": "Kühlschrank"})
    hass.states.async_set("sensor.temp", "8.46", {"unit_of_measurement": "°C"})
    await _automation(hass, "door_open.yaml", door="binary_sensor.door", notify_action="notify.mobile_app_a", voice_action="notify.alexa", temperature="sensor.temp", minutes=3)

    async def wait(minutes: float) -> int:
        await _later(hass, freezer, minutes)
        return len(calls["mobile_app_a"])

    hass.states.async_set("binary_sensor.door", "on", {"friendly_name": "Kühlschrank"})
    await _settle()
    assert await wait(2) == 0
    assert await wait(1) == 1
    assert calls["mobile_app_a"][0]["message"] == "Kühlschrank: seit 3 Minuten offen. 8,5 °C." == calls["alexa"][0]["message"]
    assert await wait(3) == 2 and "seit 6 Minuten" in calls["mobile_app_a"][1]["message"]
    hass.states.async_set("binary_sensor.door", "off", {"friendly_name": "Kühlschrank"})
    await _settle()
    assert await wait(10) == 2


async def test_door_open_stops_after_three(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    calls = _notify(hass, "mobile_app_a")  # an older Larder: no language, no temperature sensor
    _answer(hass, "get_expiring", {})
    hass.states.async_set("binary_sensor.door", "off")
    await _automation(hass, "door_open.yaml", door="binary_sensor.door", notify_action="notify.mobile_app_a")
    hass.states.async_set("binary_sensor.door", "on")
    await _settle()
    for _ in range(6):
        await _later(hass, freezer, 3)
    assert [c["message"] for c in calls["mobile_app_a"]] == [f"binary_sensor.door: open for {n} minutes." for n in (3, 6, 9)]


async def test_morning_briefing(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(_local("2026-12-27", "12:00:00"))
    calls = _notify(hass, "alexa")
    _answer(hass, "get_expiring", {"language": "de", "count": 1, "thaw": [], "speech": "Heute läuft Lachs ab."})
    _answer(hass, "get_meal_today", {"count": 1, "plans": [{"title": "Lasagne", "missing": ["Käse"]}]})
    await _automation(hass, "morning_briefing.yaml", voice_action="notify.alexa", someone_home=["person.yan"])
    hass.states.async_set("person.yan", "not_home")
    await _go(hass, freezer, _local("2026-12-28", "07:30:00"))
    assert calls["alexa"] == []
    hass.states.async_set("person.yan", "home")
    await _go(hass, freezer, _local("2026-12-29", "07:30:00"))
    assert calls["alexa"][0]["message"] == "Guten Morgen. Heute gibt es Lasagne. Dafür fehlt noch Käse. Heute läuft Lachs ab."
    _answer(hass, "get_expiring", {"language": "de", "count": 0, "thaw": [], "speech": "Nichts."})
    _answer(hass, "get_meal_today", {"count": 0, "plans": []})
    await _run(hass)
    assert len(calls["alexa"]) == 1  # nothing to say


async def test_get_expiring_names_the_language(hass: HomeAssistant) -> None:
    hass.config.language = "de-AT"
    await _setup(hass, "AAAA")
    await _fill(hass, "AAAA", "Lachs", 1)
    res = await hass.services.async_call("larder", "get_expiring", {}, blocking=True, return_response=True)
    assert res["language"] == "de" and res["labels"]["recipes"] == "Rezepte"
