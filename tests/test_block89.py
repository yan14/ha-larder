"""7.4 (Block 89, #353–#355): plan rules without AI, seasonal calendar, CO₂ of thrown-away food."""

from datetime import date, timedelta

from custom_components.larder.co2 import co2_of, footprint, record_co2
from custom_components.larder.plan_rules import clean_rules, recipe_kinds
from custom_components.larder.recipes import build_instructions
from custom_components.larder.season import async_get_season
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_block29 import _list
from .test_disposable import _ws
from .test_recipes import _fill, _options, _setup, auto_enable_custom_integrations  # noqa: F401


def test_recipe_kinds() -> None:
    assert recipe_kinds({"title": "Lachs mit Spinat", "ingredients": ["2 Lachsfilets", "Spinat"], "minutes": 20}) >= {"fish", "quick"}
    assert "vegetarian" not in recipe_kinds({"title": "Bolognese", "ingredients": ["500 g Rinderhack"]})
    assert "meat" in recipe_kinds({"title": "Bolognese", "ingredients": ["500 g Rinderhack"]})
    veg = recipe_kinds({"title": "Tomatensalat", "ingredients": ["4 Fleischtomaten", "Zwiebel"], "minutes": 45})
    assert "vegetarian" in veg and "meat" not in veg and "quick" not in veg
    assert "meat" not in recipe_kinds({"title": "Curry", "ingredients": ["vegane Würstchen", "1 EL Fischsauce"]})
    assert "fish" not in recipe_kinds({"title": "Pad Thai", "ingredients": ["Tofu", "1 EL Fischsauce"]})
    assert recipe_kinds({"title": "Pasta", "ingredients": ["Nudeln"], "tags": ["Kinder", "Pasta"]}) >= {"#kinder", "#pasta", "vegetarian"}
    assert "vegetarian" in recipe_kinds({"title": "Chili sin Carne", "diets": ["vegan"], "ingredients": ["Sojahack"]})
    rules = clean_rules({"weekdays": {"0": "vegetarian", "4": "fish", "5": "#Pasta", "6": "nonsense", "9": "fish"}, "no_repeat_days": 99})
    assert rules["weekdays"] == {"0": "vegetarian", "4": "fish", "5": "#pasta"} and rules["no_repeat_days"] == 60


async def _recipe(hass, client, title, ingredients, **extra):
    res = await _ws(hass, client, type="larder/recipe_save", title=title, ingredients=ingredients, **extra)
    assert res["success"], res
    return res["result"]["recipe"]


async def test_fill_the_week_by_rules(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _fill(hass, "AAAA", "Spinat", 1)
    lachs = await _recipe(hass, hass_ws_client, "Lachs mit Spinat", ["2 Lachsfilets", "300 g Spinat"])
    forelle = await _recipe(hass, hass_ws_client, "Forelle blau", ["2 Forellen"])
    gemuese = await _recipe(hass, hass_ws_client, "Gemüsecurry", ["Kokosmilch", "Zucchini"], tags=["Curry", "curry", "  Schnell "])
    assert gemuese["tags"] == ["Curry", "Schnell"]
    await _recipe(hass, hass_ws_client, "Bolognese", ["500 g Rinderhack", "Tomaten"])
    # editing without tags keeps them, an empty list removes them
    kept = await _recipe(hass, hass_ws_client, "Gemüsecurry", ["Kokosmilch", "Zucchini"], recipe_id=gemuese["id"])
    assert kept["tags"] == ["Curry", "Schnell"]
    res = await _ws(hass, hass_ws_client, type="larder/plan_rules")
    assert res["result"]["tags"] == ["Curry", "Schnell"] and res["result"]["rules"]["no_repeat_days"] == 14
    start = dt_util.now().date()
    friday = start + timedelta(days=(4 - start.weekday()) % 7)
    monday = start + timedelta(days=(0 - start.weekday()) % 7)
    await _ws(hass, hass_ws_client, type="larder/plan_rules_save", weekdays={"4": "fish", "0": "#curry", "2": None}, no_repeat_days=14)
    res = (await _ws(hass, hass_ws_client, type="larder/plan_fill", days=7))["result"]
    by_day = {d["date"]: d for d in res["days"]}
    assert by_day[friday.isoformat()]["rule"] == "fish" and by_day[friday.isoformat()]["title"] in ("Lachs mit Spinat", "Forelle blau")
    assert by_day[monday.isoformat()]["title"] == "Gemüsecurry"
    # use what expires first: the spinach dish comes on the first fitting day (not Monday – that is curry)
    # (days with a rule are filled first: when Friday comes before the next free day, the fish rule takes it)
    first = next(d for d in res["days"] if d["rule"] in (None, "fish"))
    lachs_day = next(d for d in res["days"] if d["title"] == "Lachs mit Spinat")
    assert lachs_day in (first, by_day[friday.isoformat()]) and lachs_day["uses"][0]["content"] == "Spinat"
    # four recipes, seven days, no repeat within 14 days: the rest stays empty with a reason
    titles = [d["title"] for d in res["days"]]
    assert len(titles) == len(set(titles)) == 4
    assert {e["reason"] for e in res["empty"]} <= {"repeat", "no_recipe"} and len(res["empty"]) == 3
    assert all(len(d["alternatives"]) <= 5 for d in res["days"])
    # a planned day is skipped; a planned recipe counts for "no repeat"
    await _ws(hass, hass_ws_client, type="larder/plan_add", date=start.isoformat(), title="Forelle blau", recipe_id=forelle["id"])
    res = (await _ws(hass, hass_ws_client, type="larder/plan_fill", days=7))["result"]
    assert start.isoformat() not in {d["date"] for d in res["days"]}
    assert "Forelle blau" not in [d["title"] for d in res["days"]]
    # without repeat window every day gets something
    await _ws(hass, hass_ws_client, type="larder/plan_rules_save", no_repeat_days=0, weekdays={})
    res = (await _ws(hass, hass_ws_client, type="larder/plan_fill", days=5))["result"]
    assert len(res["days"]) == 4 and not res["empty"] and lachs["id"]


async def test_seasonal_calendar(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    todo = await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    season = await async_get_season(hass)
    assert season.match("Speisekartoffeln", 10)["id"] == "potatoes"
    assert season.match("Spargel weiß", 5)["id"] == "asparagus" and season.match("Spargel", 11) is None
    assert season.match("Apfelsaft", 10) is None and season.match("Tomatenmark", 8) is None
    assert season.match("Grünkohl", 1)["name"] == "Grünkohl"  # across the turn of the year
    assert "Erdbeeren" in season.now(6) and "Erdbeeren" not in season.now(12)
    # the household changes months, adds and removes entries
    res = await _ws(hass, hass_ws_client, type="larder/season_save", season_id="strawberries", name="Erdbeeren", months=[5, 6])
    assert next(e for e in res["result"]["entries"] if e["id"] == "strawberries")["changed"] is True
    assert season.match("Erdbeeren", 7) is None
    res = await _ws(hass, hass_ws_client, type="larder/season_save", name="Topinambur", months=[10, 11, 12, 1, 2, 3])
    own = next(e for e in res["result"]["entries"] if e["name"] == "Topinambur")
    assert own["builtin"] is False and season.match("Topinambur", 11)
    await _ws(hass, hass_ws_client, type="larder/season_delete", season_id="kale")
    assert season.match("Grünkohl", 1) is None
    res = await _ws(hass, hass_ws_client, type="larder/season_delete", reset=True)
    assert season.match("Grünkohl", 1) and season.match("Topinambur", 11) is None
    # shopping list and recipe book mark what is in season now
    month = dt_util.now().month
    now_item = next(e for e in res["result"]["entries"] if month in e["months"])
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": now_item["name"]}, blocking=True)
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": "Salz"}, blocking=True)
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]
    marks = {i["summary"]: i.get("seasonal", False) for i in view["items"]}
    assert marks == {now_item["name"]: True, "Salz": False} and todo.open()
    await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Saisonal", ingredients=[f"500 g {now_item['name']}", "Salz"])
    recipes = (await _ws(hass, hass_ws_client, type="larder/recipes"))["result"]["recipes"]
    assert recipes[0]["seasonal"] == [now_item["name"]]
    # the AI is told what is in season
    text = build_instructions([], language="de", servings=None, max_recipes=3, seasonal=["Kürbis", "Grünkohl"])
    assert "In season here now" in text and "Kürbis, Grünkohl" in text


def test_co2_estimate() -> None:
    assert footprint("Butter")[0] == 9.0 and footprint("Rinderhack")[0] == 9.0 and footprint("Karotten")[0] == 0.2
    assert footprint("Quantenschaum") == (2.0, None)
    # weight from the pack size × packs, from the container amount, else typical
    kg, assumed = record_co2({"content": "Butter", "kind": "pack", "unit": "pieces", "quantity": 2, "product": {"package": "250 g"}})
    assert round(kg, 2) == 4.5 and not assumed
    kg, assumed = record_co2({"content": "Chili con Carne", "unit": "grams", "quantity": 500})
    assert round(kg, 2) == 1.0 and not assumed
    kg, assumed = record_co2({"content": "Salat"})
    assert assumed and round(kg, 2) == 0.09
    assert co2_of([]) is None
    total = co2_of([{"content": "Butter", "product": {"package": "250 g"}}, {"content": "Salat"}])
    assert total == {"kg": 2.3, "count": 2, "assumed": 1, "source": "ifeu 2020", "estimate": True}


async def test_statistics_show_co2(hass: HomeAssistant, hass_ws_client) -> None:
    from custom_components.larder.stats import build_statistics  # noqa: PLC0415

    await _setup(hass, "AAAA")
    day = (dt_util.now() - timedelta(days=2)).isoformat()
    records = [
        {"content": "Butter", "outcome": "thrown", "emptied": day, "kind": "pack", "unit": "pieces", "quantity": 1, "product": {"package": "250 g"}},
        {"content": "Joghurt", "outcome": "eaten", "emptied": day},
        {"content": "Spülmittel", "outcome": "thrown", "kind": "household", "emptied": day},
    ]
    st = build_statistics(hass, records, 30)
    assert st["thrown_co2"]["kg"] == 2.2 and st["thrown_co2"]["count"] == 1 and st["thrown_co2"]["estimate"]
    assert build_statistics(hass, [], 30)["thrown_co2"] is None
    assert date.today()
