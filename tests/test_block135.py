"""7.50 (Block 135, #504): several dishes, ticking off, start in time, working time."""

from datetime import date, datetime, timedelta

import pytest
from pytest_homeassistant_custom_component.common import async_capture_events, async_fire_time_changed

from custom_components.larder.cooking_mode import EVENT_TIMER, MAX_DISHES, STORAGE_KEY, CookingMode, get_cooking
from custom_components.larder.mealie import to_larder
from custom_components.larder.plan import async_get_plan, async_meal_today
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.recipe_import import from_paprika, from_tandoor
from custom_components.larder.recipe_link import parse_recipe
from custom_components.larder.recipe_photo import parse_recipe as parse_photo
from custom_components.larder.start_time import (
    clean_time,
    long_waits,
    remind_from,
    start_at,
    start_texts,
    step_wait,
    total_minutes,
)
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


async def _dishes(hass: HomeAssistant):
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    book = await async_get_recipe_book(hass)
    roast = await book.async_save(title="Schweinebraten", ingredients=["1 kg Fleisch", "200 g Zwiebeln"], steps=["Anbraten", "2 Stunden schmoren"], servings=4)
    cabbage = await book.async_save(title="Rotkohl", ingredients=["1 Rotkohl", "100 g Zwiebeln"], steps=["Schneiden", "45 Minuten kochen"], servings=4)
    return roast, cabbage


async def _say(hass: HomeAssistant, intent: str, **slots):
    return (await hass.services.async_call("larder", "voice", {"intent": intent, **slots}, blocking=True, return_response=True))["speech"]


async def test_two_dishes_side_by_side(hass: HomeAssistant, hass_ws_client) -> None:
    roast, cabbage = await _dishes(hass)

    async def ws(what, **data):
        return (await _ws(hass, hass_ws_client, type=f"larder/cooking_{what}", **data))["result"]

    one = await ws("start", recipe_id=roast["id"])
    assert "dishes" not in one and "session" not in one
    two = await ws("start", recipe_id=cabbage["id"], add=True)
    assert two["title"] == "Rotkohl" and [(d["title"], d["active"]) for d in two["dishes"]] == [("Schweinebraten", False), ("Rotkohl", True)]
    # the same dish again is only shown
    assert len((await ws("start", recipe_id=roast["id"], add=True))["dishes"]) == 2
    # a step of a dish that is not on the screen of this device
    moved = await ws("step", move=1, session=two["id"])
    assert moved["title"] == "Rotkohl" and moved["step"] == 1
    await ws("timer", seconds=60, name="Soße", session=one["id"])
    events = async_capture_events(hass, EVENT_TIMER)
    state = get_cooking(hass).state()
    assert state["title"] == "Rotkohl" and [(t["name"], t["dish"], t["session"]) for t in state["timers"]] == [("Soße", "Schweinebraten", one["id"])]
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=61))
    await hass.async_block_till_done()
    assert events[0].data == {"name": "Soße", "recipe": "Schweinebraten", "message": "Der Timer Soße (Schweinebraten) ist abgelaufen."}
    rest = await ws("stop", session=two["id"])
    assert rest["title"] == "Schweinebraten" and "dishes" not in rest
    # without "add" a start replaces everything, as ever
    await ws("start", recipe_id=cabbage["id"], add=True)
    assert "dishes" not in await ws("start", recipe_id=cabbage["id"])
    assert await ws("stop") is None and get_cooking(hass).state() is None
    assert await ws("switch", session="x") is None


async def test_not_too_many_dishes(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    book = await async_get_recipe_book(hass)
    for i in range(MAX_DISHES + 1):
        recipe = await book.async_save(title=f"G{i}", ingredients=[], steps=["x"])
        res = await _ws(hass, hass_ws_client, type="larder/cooking_start", recipe_id=recipe["id"], add=True)
    assert res["error"]["code"] == "too_many" and len(get_cooking(hass).dishes) == MAX_DISHES
    get_cooking(hass).stop()


async def test_voice_names_the_dish(hass: HomeAssistant) -> None:
    roast, cabbage = await _dishes(hass)
    mode = get_cooking(hass)
    await mode.async_start(roast, None, None)
    assert await _say(hass, "cook_next") == "Schritt 2 von 2: 2 Stunden schmoren"  # one dish: as ever
    assert await _say(hass, "cook_repeat", name="Kuchen") == "Schritt 2 von 2: 2 Stunden schmoren"
    await mode.async_start(cabbage, None, None, add=True)
    assert await _say(hass, "cook_next") == "Rotkohl: Schritt 2 von 2: 45 Minuten kochen"
    assert await _say(hass, "cook_back", name="Braten") == "Schweinebraten: Schritt 1 von 2: Anbraten"
    assert await _say(hass, "cook_next", name="Kuchen") == "Welches Gericht meinst du: Schweinebraten und Rotkohl?"
    assert await _say(hass, "cook_amount", product="Zwiebeln") == "Schweinebraten: 200 g Zwiebeln. Rotkohl: 100 g Zwiebeln."
    assert await _say(hass, "cook_timer", minutes="45", name="Rotkohl") == "Timer Rotkohl: 45 Minuten."
    assert mode.dishes[1]["timers"] and not mode.dishes[0]["timers"]
    mode.stop()


async def test_ticks_and_restart(hass: HomeAssistant, hass_ws_client, hass_storage) -> None:
    roast, cabbage = await _dishes(hass)
    mode = get_cooking(hass)
    await mode.async_start(roast, None, None)
    first = mode.session["id"]
    await mode.async_start(cabbage, None, None, add=True)

    async def tick(kind, index, done, **data):
        return (await _ws(hass, hass_ws_client, type="larder/cooking_tick", kind=kind, index=index, done=done, **data))["result"]

    assert (await tick("lines", 1, True))["ticked"] == {"lines": [1]}
    assert (await tick("steps", 0, True))["ticked"] == {"lines": [1], "steps": [0]}
    assert (await tick("lines", 1, False))["ticked"] == {"lines": [], "steps": [0]}
    assert "ticked" not in await tick("lines", 99, True, session=first)
    await hass.async_block_till_done()
    stored = hass_storage[STORAGE_KEY]["data"]
    assert stored["session"]["title"] == "Rotkohl" and len(stored["dishes"]) == 2
    again = CookingMode(hass)
    await again.async_load()
    assert again.session["title"] == "Rotkohl" and again.session["ticked"]["steps"] == [0] and len(again.dishes) == 2
    mode.stop()


@pytest.mark.parametrize(
    ("step", "minutes"),
    [
        ("Über Nacht marinieren", 720), ("Teig 24 Stunden ruhen lassen", 1440), ("2 Tage marinieren", 2880), ("12–14 Stunden smoken", 720),
        ("Soak the beans overnight", 720), ("Marinate for 2-3 days", 2880), ("Laisser reposer toute la nuit", 720), ("Een nacht laten weken", 720),
        ("8 Stunden bei 90 °C garen", 480),
        # no waiting time
        ("20 Minuten kochen", 0), ("1 Stunde ruhen lassen", 0), ("Hält sich 3 Tage im Kühlschrank", 0), ("Innerhalb von 24 Stunden verbrauchen", 0),
        ("Keeps for 3 days", 0), ("Am 2. Tag aufwärmen", 0), ("Se conserve 2 jours", 0), ("3 dagen houdbaar", 0),
    ],
)
def test_long_waits(step: str, minutes: int) -> None:
    assert step_wait(step) == minutes


def test_when_to_start() -> None:
    night = ["Über Nacht marinieren", "Braten"]
    assert total_minutes(None, night) is None  # no guess
    assert total_minutes(60, night) == 780 and total_minutes(800, night) == 800
    assert [clean_time(v) for v in ("18:00", "7:05", "25:00", "", None, "18:00:00")] == ["18:00", "07:05", None, None, None, "18:00"]
    start = start_at("2026-12-30", "18:00", 780)
    assert start.isoformat(timespec="minutes")[:16] == "2026-12-30T05:00"
    waits = long_waits(night)
    assert remind_from("2026-12-30", waits, start) == date(2026, 12, 29)  # five in the morning: the day before
    assert remind_from("2026-12-30", waits, None) == date(2026, 12, 29)
    assert remind_from("2026-12-30", [{"minutes": 2880}], None) == date(2026, 12, 28)
    assert remind_from("2026-12-30", [{"minutes": 300}], None) == date(2026, 12, 30)
    assert remind_from("2026-12-30", [], start) is None
    items = [{"title": "Braten", "days_until": 1, "waits": waits}]
    assert start_texts(items, "de", date(2026, 12, 29))[0] == "Rechtzeitig anfangen:\n⏳ Braten (morgen): braucht 12 Std. Vorlauf"
    for lang in ("de", "en", "fr", "nl"):
        assert all(start_texts([*items, {**items[0], "start": start.isoformat()}], lang, date(2026, 12, 29)))


async def test_reminder_until_started(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    book = await async_get_recipe_book(hass)
    ribs = await book.async_save(title="Rippchen", ingredients=[], steps=["Über Nacht marinieren", "Grillen"], minutes=60)
    quick = await book.async_save(title="Nudeln", ingredients=[], steps=["10 Minuten kochen"], minutes=20)
    plan = await async_get_plan(hass)
    today = dt_util.now().date()
    for day in (today + timedelta(days=1), today + timedelta(days=3)):
        for recipe in (ribs, quick):
            await plan.async_add(day, recipe["title"], [], recipe["id"])
    items = await plan.async_start_items()
    assert [(i["title"], i["days_until"]) for i in items] == [("Rippchen", 1)]
    out = await hass.services.async_call("larder", "get_expiring", {}, blocking=True, return_response=True)
    assert out["count"] == 0 and out["thaw"] == [] and out["start"][0]["title"] == "Rippchen"
    assert out["summary"].startswith("Rechtzeitig anfangen:") and out["labels"]["started"] == "Angefangen" and "Rippchen" in out["speech"]
    # switched off
    estimator = hass.data["larder"]["estimator"]
    await estimator.async_update_settings({"start_reminder": False})
    assert await plan.async_start_items() == []
    await estimator.async_update_settings({"start_reminder": True})
    # the button in the push
    plan.async_start()
    hass.bus.async_fire("mobile_app_notification_action", {"action": "LARDER_STARTED"})
    await hass.async_block_till_done()
    assert await plan.async_start_items() == [] and plan.plans[0]["started"] and "started" not in plan.plans[2]


async def test_dinner_at(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    book = await async_get_recipe_book(hass)
    roast = await book.async_save(title="Braten", ingredients=[], steps=["Schmoren"], minutes=180, work_minutes=30)
    plan = await async_get_plan(hass)
    today = dt_util.now().date()
    a = await plan.async_add(today, "Braten", [], roast["id"])
    b = await plan.async_add(today, "Salat", [])
    lunch = await plan.async_add(today, "Suppe", [], meal="Mittag")

    async def ws(what, **data):
        return await _ws(hass, hass_ws_client, type=f"larder/plan_{what}", **data)

    assert (await ws("time", plan_id=a["id"], time="18:00"))["result"] == {"plans": 2}
    assert b["time"] == "18:00" and "time" not in lunch
    assert (await ws("time", plan_id=a["id"], time="26:00"))["error"]["code"] == "invalid_format"
    assert (await ws("time", plan_id="x", time="18:00"))["error"]["code"] == "not_found"
    late = await plan.async_add(today, "Knödel", [])
    assert late["time"] == "18:00"  # one more dish of the same meal
    res = (await ws("list"))["result"]
    got = {p["title"]: p for p in res["plans"]}
    assert got["Braten"]["start"][11:16] == "15:00" and got["Braten"]["total_minutes"] == 180 and got["Braten"]["work_minutes"] == 30
    assert "start" not in got["Salat"] and res["meal_times"] == {"Abend": "18:00"} and res["start"] == []
    meal = await async_meal_today(hass)
    assert "Braten – ⏱ gegen 15:00 Uhr anfangen" in meal["message"]
    assert datetime.fromisoformat(got["Braten"]["start"]).tzinfo is not None
    await ws("time", plan_id=a["id"], time=None)
    assert "time" not in a and "time" not in late


async def test_working_time(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")

    async def save(**data):
        return (await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Brot", **data))["result"]["recipe"]

    bread = await save(minutes=780, work_minutes=30)
    assert (bread["minutes"], bread["work_minutes"]) == (780, 30)
    assert (await save(minutes=780, recipe_id=bread["id"]))["work_minutes"] == 30  # an older page keeps it
    assert "work_minutes" not in await save(minutes=780, recipe_id=bread["id"], work_minutes=None)
    page = '<script type="application/ld+json">{"@type":"Recipe","name":"Brot","recipeIngredient":["Mehl"],"prepTime":"PT20M","cookTime":"PT50M"}</script>'
    link = parse_recipe(page)
    assert (link["minutes"], link["work_minutes"]) == (70, 20)
    assert parse_recipe(page.replace('"prepTime":"PT20M",', "")) .get("work_minutes") is None
    assert from_paprika({"name": "Brot", "ingredients": "Mehl", "total_time": "2 hours", "prep_time": "20 min"})["work_minutes"] == 20
    assert from_tandoor({"name": "Brot", "steps": [{"instruction": "Backen"}], "working_time": 15, "waiting_time": 60})["work_minutes"] == 15
    assert to_larder({"name": "Brot", "total_time": "1 hour", "prep_time": "10 minutes"})["work_minutes"] == 10
    photo = {"found": True, "title": "Brot", "ingredients": ["Mehl"], "minutes": 60}
    assert parse_photo({**photo, "work_minutes": 15}, "de")["work_minutes"] == 15
    assert "work_minutes" not in parse_photo({**photo, "work_minutes": "x"}, "de")
