"""Tests block 67 (6.17): balance and goals – rescued, goal, trends, year review, the meal plan on paper."""

from datetime import date
from pathlib import Path
import shutil

import pytest

from custom_components.larder.balance import (
    build_year_review,
    category_trends,
    default_year,
    goal_progress,
    is_rescued,
    rescued,
)
from custom_components.larder.history import async_get_history
from custom_components.larder.plan_print import build_page
from custom_components.larder.stats import build_monthly_report, build_weekly_review
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .test_block43 import _move
from .test_daily_summary import _notify
from .test_disposable import _ws
from .test_recipes import _fill, _options, _setup, auto_enable_custom_integrations  # noqa: F401

BLUEPRINT = Path(__file__).parents[1] / "blueprints/automation/larder/year_review.yaml"


def _rec(content, best, emptied, outcome, price=None, kind=None):
    record = {"content": content, "best_before": best, "emptied": f"{emptied}T12:00:00+01:00", "outcome": outcome, "expired": best < emptied}
    if price:
        record["product"] = {"price": price}
    if kind:
        record["kind"] = kind
    return record


def test_rescued_and_goal() -> None:
    assert is_rescued(_rec("Joghurt", "2026-11-05", "2026-11-03", "eaten"), 3)
    assert not is_rescued(_rec("Joghurt", "2026-11-20", "2026-11-03", "eaten"), 3)  # long before the date
    assert not is_rescued(_rec("Joghurt", "2026-11-02", "2026-11-03", "eaten"), 3)  # after the date
    assert not is_rescued(_rec("Joghurt", "2026-11-05", "2026-11-03", "thrown"), 3)
    records = [
        _rec("Joghurt", "2026-11-05", "2026-11-03", "eaten", 0.89),
        _rec("Brot", "2026-11-04", "2026-11-06", "thrown", 2.5),
        _rec("Nudeln", "2027-11-04", "2026-11-06", "eaten"),
        _rec("Klopapier", "2026-11-05", "2026-11-04", "eaten", kind="household"),
    ]
    rescues = [{"content": "Hack", "emptied": "2026-11-10T08:00:00+01:00", "how": "frozen", "product": {"price": 4.0}}]
    saved = rescued(records, rescues, 3, date(2026, 11, 1), date(2026, 11, 30))
    assert [r["content"] for r in saved] == ["Joghurt", "Hack"]
    goal = goal_progress(records, rescues, 3, date(2026, 11, 20), 20)
    assert goal == {"goal": 20, "month": "2026-11", "percent": 33, "eaten": 2, "thrown": 1, "reached": False}
    assert goal_progress(records, rescues, 3, date(2026, 11, 20), 0) is None

    report = build_monthly_report(records, [], "2026-11", "de", rescues, 3, 40)
    assert report["rescued"] == 2 and report["rescued_value"] == 4.89 and report["goal_reached"] is True
    assert "🛟 2 gerettet (ca. 4,89 €)" in report["summary"] and "🎯 Ziel erreicht: unter 40 % weggeworfen" in report["summary"]
    week = build_weekly_review(records, [], date(2026, 11, 8), "de", goal)
    assert "🎯 Diesen Monat 33 % weggeworfen – Ziel: unter 20 %" in week["summary"]


def test_trends_per_category() -> None:
    today = date(2026, 12, 2)
    records = [_rec("Brot", "2026-11-01", f"2026-{m:02d}-10", "thrown") for m in (10, 11, 11, 12)]
    records += [_rec("Brötchen", "2026-07-01", "2026-07-10", "thrown")]
    records += [_rec("Milch", "2026-11-01", "2026-11-03", "thrown"), _rec("Milch", "2026-12-01", "2026-12-01", "thrown"), _rec("Milch", "2026-09-01", "2026-09-03", "thrown"), _rec("Milch", "2026-09-01", "2026-09-05", "thrown")]
    trends = category_trends(records, today, "de")
    bread = next(c for c in trends if c["category"] == "bread")
    assert bread["thrown"] == 4 and bread["before"] == 1 and bread["trend"] == "up" and "einfrieren" in bread["tip"]
    dairy = next(c for c in trends if c["category"] == "dairy")
    assert dairy["thrown"] == 2 and dairy["before"] == 2 and dairy["trend"] == "same"


def test_year_review() -> None:
    records = [
        _rec("Lachs", "2026-03-05", "2026-03-04", "eaten", 5.0),
        _rec("Lachs", "2026-05-05", "2026-05-01", "eaten"),
        _rec("Brot", "2026-06-01", "2026-06-03", "thrown", 2.0),
        _rec("Brot", "2025-06-01", "2025-06-03", "thrown"),
        _rec("Brot", "2025-06-01", "2025-06-03", "thrown"),
        _rec("Käse", "2025-06-10", "2025-06-03", "eaten"),
    ]
    review = build_year_review(records, [], 2026, 3, "de")
    assert (review["eaten"], review["rescued"], review["thrown"], review["waste_percent"]) == (2, 1, 1, 33)
    assert review["previous"]["waste_percent"] == 67 and review["trend"] == "better"
    assert review["top_eaten"][0] == {"content": "Lachs", "count": 2}
    assert "🛟 1 gerettet (ca. 5,00 €)" in review["summary"] and "Weggeworfen: 33 % (Vorjahr 67 %)" in review["summary"]
    assert "weniger als im Vorjahr" in review["speech"] and not review["empty"]
    assert "€" not in build_year_review(records, [], 2026, 3, "de", prices=False)["summary"]
    assert build_year_review([], [], 2026, 3, "en")["empty"]
    assert default_year(date(2027, 1, 1)) == 2026 and default_year(date(2026, 12, 2)) == 2026


def test_print_page() -> None:
    plans = [
        {"date": "2026-12-02", "title": "Spaghetti <Bolognese>", "meal": "Abend", "servings": 4, "containers": [{"content": "Bolognese", "frozen": True, "thawed": False}]},
        {"date": "2026-12-03", "title": "Müsli", "meal": "Frühstück", "containers": []},
    ]
    page = build_page(plans, ["Frühstück", "Mittag", "Abend"], date(2026, 12, 2), 7, [("Sahne", "200 ml"), ("Eier", "")], "de")
    assert "<title>Wochenplan 2.12. – 8.12.</title>" in page
    assert "Spaghetti &lt;Bolognese&gt;" in page and "4 Pers. · 🧊 auftauen: Bolognese" in page
    assert page.index("Frühstück</th>") < page.index("Abend</th>")
    assert "<li>Sahne (200 ml)</li><li>Eier</li>" in page and "@page { size: A4 landscape" in page


async def test_freeze_counts_as_rescued_and_services(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    entry = await _setup(hass, "AAAA")
    areas = ar.async_get(hass)
    fridge, _freezer = areas.async_create("Kühlschrank"), areas.async_create("Gefrierschrank")
    _move(hass, "AAAA", fridge.id)
    await hass.async_block_till_done()
    await _fill(hass, "AAAA", "Hackfleisch", 1)
    device_id = (await _ws(hass, hass_ws_client, type="larder/rescue_list"))["result"]["items"][0]["device_id"]
    assert (await _ws(hass, hass_ws_client, type="larder/freeze", device_id=device_id))["success"]
    history = await async_get_history(hass)
    assert [(r["content"], r["how"]) for r in history.rescues] == [("Hackfleisch", "frozen")]
    await _options(hass, entry, waste_goal=10)
    stats = (await _ws(hass, hass_ws_client, type="larder/statistics"))["result"]
    assert stats["rescued"] == 1 and stats["goal"]["percent"] is None  # nothing eaten or thrown away this month yet
    history.records.append(_rec("Brot", dt_util.now().date().isoformat(), dt_util.now().date().isoformat(), "thrown"))
    stats = (await _ws(hass, hass_ws_client, type="larder/statistics"))["result"]
    assert stats["goal"]["percent"] == 100 and stats["goal"]["reached"] is False
    year = (await _ws(hass, hass_ws_client, type="larder/year_review", year=dt_util.now().year))["result"]  # in January it shows the last one by itself
    assert year["rescued"] == 1 and year["thrown"] == 1
    res = await hass.services.async_call("larder", "get_year_review", {"year": dt_util.now().year}, blocking=True, return_response=True)
    assert res["year"] == dt_util.now().year and res["rescued"] == 1


async def test_print_view(hass: HomeAssistant, hass_client, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    today = dt_util.now().date().isoformat()
    assert (await _ws(hass, hass_ws_client, type="larder/plan_add", date=today, title="Linseneintopf", ingredients=["Linsen"], steps=[]))["success"]
    client = await hass_client()
    resp = await client.get("/api/larder/week_plan.html?days=3")
    assert resp.status == 200
    text = await resp.text()
    assert "Linseneintopf" in text and text.count("<th>") == 3


@pytest.fixture
async def blueprint(hass: HomeAssistant):
    target = Path(hass.config.path("blueprints/automation/larder"))
    target.mkdir(parents=True, exist_ok=True)
    shutil.copy(BLUEPRINT, target / BLUEPRINT.name)
    yield
    shutil.rmtree(Path(hass.config.path("blueprints")), ignore_errors=True)


async def test_year_review_blueprint(hass: HomeAssistant, blueprint, freezer) -> None:
    freezer.move_to("2027-01-01 20:00:00+00:00")  # 1 January in the test time zone too
    await _setup(hass, "AAAA")
    history = await async_get_history(hass)
    history.records.append(_rec("Lachs", "2026-06-05", "2026-06-04", "eaten"))
    calls = _notify(hass, "mobile_app_yan", "alexa")
    assert await async_setup_component(
        hass,
        "automation",
        {"automation": {"id": "larder_year", "alias": "Larder year", "use_blueprint": {"path": f"larder/{BLUEPRINT.name}", "input": {
            "notify_action": "notify.mobile_app_yan", "voice_action": "notify.alexa"}}}},
    )
    await hass.async_block_till_done()
    await hass.services.async_call("automation", "trigger", {"entity_id": "automation.larder_year", "skip_condition": False}, blocking=True)
    await hass.async_block_till_done()
    (push,) = calls["mobile_app_yan"]
    assert push["title"] == "Larder: year review 2026" and "1 eaten" in push["message"] and "1 rescued" in push["message"]
    assert calls["alexa"] and "1 of them just in time" in calls["alexa"][0]["message"]
