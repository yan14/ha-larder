"""7.8 (Block 93, #394–#398, #403): cooked history, kitchen equipment, step ingredients, liked recipes, place photos."""

import base64
from datetime import timedelta

from custom_components.larder.cooking import rank_recipes
from custom_components.larder.cooking_mode import step_ingredients
from custom_components.larder.equipment import clean_equipment, equipment_names, missing, needs, recognise
from custom_components.larder.plan_rules import fits_rule, liking, recipe_kinds
from custom_components.larder.recipe_book import MAX_HISTORY, async_get_recipe_book
from custom_components.larder.recipes import build_instructions
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

JPEG = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0" + b"1" * 200).decode()


async def _recipe(hass, client, title, ingredients, **extra):
    res = await _ws(hass, client, type="larder/recipe_save", title=title, ingredients=ingredients, **extra)
    assert res["success"], res
    return res["result"]["recipe"]


async def _recipes(hass, client):
    return (await _ws(hass, client, type="larder/recipes"))["result"]


# ----- #395 -----


def test_recognise_equipment() -> None:
    assert recognise({"title": "Pommes", "steps": ["In der Heißluftfritteuse 15 Minuten backen"]}) == ["airfryer"]
    assert recognise({"steps": ["Den Backofen auf 180 °C vorheizen", "Mit dem Pürierstab fein pürieren"]}) == ["oven", "blender"]
    assert recognise({"steps": ["Im Mixtopf 10 Sek./Stufe 5 zerkleinern, Varoma"]}) == ["thermomix"]
    assert recognise({"steps": ["Cook in the Instant Pot for 8 minutes"]}) == ["pressure_cooker"]
    assert recognise({"steps": ["Zwiebeln in der Pfanne anbraten"]}) == []
    assert recognise({"steps": ["Im Dörrautomat trocknen"]}, ["Dörrautomat"]) == ["Dörrautomat"]
    assert clean_equipment(["Oven", "oven", " Dörrautomat ", "", "x" * 40]) == ["oven", "Dörrautomat", "x" * 30]
    recipe = {"steps": ["Im Backofen backen", "In der Mikrowelle schmelzen"]}
    assert missing(recipe, None) == [] and missing(recipe, []) == []
    assert missing(recipe, ["oven"]) == ["microwave"]
    assert needs({**recipe, "equipment": []}) == [] and missing({**recipe, "equipment": []}, ["oven"]) == []
    assert equipment_names(["airfryer", "Dörrautomat"]) == ["air fryer", "Dörrautomat"] and equipment_names([]) is None


async def test_equipment_in_the_book(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    pommes = await _recipe(hass, hass_ws_client, "Pommes", ["Kartoffeln"], steps=["In der Heißluftfritteuse 15 Minuten"])
    assert "equipment" not in pommes  # recognised – not kept
    same = await _recipe(hass, hass_ws_client, "Pommes", ["Kartoffeln"], steps=["In der Heißluftfritteuse 15 Minuten"], recipe_id=pommes["id"], equipment=["airfryer"])
    assert "equipment" not in same
    chosen = await _recipe(hass, hass_ws_client, "Pommes", ["Kartoffeln"], steps=["In der Heißluftfritteuse 15 Minuten"], recipe_id=pommes["id"], equipment=["oven"])
    assert chosen["equipment"] == ["oven"]
    kept = await _recipe(hass, hass_ws_client, "Pommes", ["Kartoffeln"], steps=["x"], recipe_id=pommes["id"])
    assert kept["equipment"] == ["oven"]  # editing without the field keeps it
    data = await _recipes(hass, hass_ws_client)
    assert data["equipment"] is None and data["recipes"][0]["needs"] == ["oven"] and "missing_equipment" not in data["recipes"][0]
    res = await _ws(hass, hass_ws_client, type="larder/equipment_save", equipment=["airfryer", "Dörrautomat"])
    assert res["result"]["equipment"] == ["airfryer", "Dörrautomat"]
    data = await _recipes(hass, hass_ws_client)
    assert data["equipment"] == ["airfryer", "Dörrautomat"] and data["recipes"][0]["missing_equipment"] == ["oven"]
    # left out of the ideas from the book
    ranked = (await _ws(hass, hass_ws_client, type="larder/cook_ranking"))["result"]["recipes"]
    assert pommes["id"] not in [r["recipe_id"] for r in ranked]
    hass_admin_user.groups = []
    res = await _ws(hass, hass_ws_client, type="larder/equipment_save", equipment=[])
    assert res["error"]["code"] == "unauthorized"


def test_ai_gets_equipment_and_favourites() -> None:
    text = build_instructions([], language="de", servings=None, max_recipes=3, equipment=["air fryer"], favorites=["Lasagne"])
    assert "Kitchen equipment of the household besides a stove: air fryer" in text and "Lasagne" in text
    assert "Kitchen equipment" not in build_instructions([], language="de", servings=None, max_recipes=3)


# ----- #394 -----


async def test_cooked_history(hass: HomeAssistant, hass_ws_client, tmp_path) -> None:
    hass.config.config_dir = str(tmp_path)
    await _setup(hass, "AAAA")
    pasta = await _recipe(hass, hass_ws_client, "Pasta", ["Nudeln"])
    res = await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[], recipe_id=pasta["id"], servings=3)
    assert res["result"] == {"emptied": 0, "taken": 0}
    recipe = (await _recipes(hass, hass_ws_client))["recipes"][0]
    assert recipe["cooked_count"] == 1 and recipe["cooked"][0]["servings"] == 3 and recipe["cooked"][0]["by"]
    # the plate (the whole household), on the newest entry
    res = await _ws(hass, hass_ws_client, type="larder/recipe_plate", recipe_id=pasta["id"], data=JPEG)
    assert "recipe_picture" in res["result"]["plate_url"]
    recipe = (await _recipes(hass, hass_ws_client))["recipes"][0]
    assert recipe["cooked"][0]["plate_url"] and recipe["cooked"][0]["plate"]
    plate_file = tmp_path / "larder_recipe_photos" / f"{recipe['cooked'][0]['plate']}.jpg"
    assert plate_file.exists()
    # the week plan's ✓ Cooked counts too
    tomorrow = (dt_util.now().date() + timedelta(days=1)).isoformat()
    plan = (await _ws(hass, hass_ws_client, type="larder/plan_add", date=tomorrow, title="Pasta", recipe_id=pasta["id"]))["result"]
    res = await _ws(hass, hass_ws_client, type="larder/plan_cooked", plan_id=plan["plan"]["id"] if "plan" in plan else plan["id"])
    assert res["result"]["recipe_id"] == pasta["id"]
    recipe = (await _recipes(hass, hass_ws_client))["recipes"][0]
    assert recipe["cooked_count"] == 2 and len(recipe["cooked"]) == 2
    # editing keeps the history
    edited = await _recipe(hass, hass_ws_client, "Pasta", ["Nudeln", "Salz"], recipe_id=pasta["id"])
    assert edited["cooked_count"] == 2
    # only the last MAX_HISTORY entries stay, the count goes on, old plates go
    book = await async_get_recipe_book(hass)
    for _ in range(MAX_HISTORY):
        await book.async_note_cooked(pasta["id"], None, None)
    recipe = book.get(pasta["id"])
    assert len(recipe["cooked"]) == MAX_HISTORY and recipe["cooked_count"] == MAX_HISTORY + 2
    assert not plate_file.exists()
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_plate", recipe_id="nope", data=JPEG))["error"]["code"] == "not_found"


async def test_plate_by_household_and_deleted_with_recipe(hass: HomeAssistant, hass_ws_client, hass_admin_user, tmp_path) -> None:
    hass.config.config_dir = str(tmp_path)
    await _setup(hass, "AAAA")
    soup = await _recipe(hass, hass_ws_client, "Suppe", ["Kürbis"])
    await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[], recipe_id=soup["id"])
    hass_admin_user.groups = []
    res = await _ws(hass, hass_ws_client, type="larder/recipe_plate", recipe_id=soup["id"], data=JPEG)
    assert res["success"]
    hass_admin_user.groups = [await hass.auth.async_get_group("system-admin")]
    await _ws(hass, hass_ws_client, type="larder/recipe_delete", recipe_id=soup["id"])
    assert not list((tmp_path / "larder_recipe_photos").glob("*.jpg"))


# ----- #396 -----


def test_step_ingredients() -> None:
    lines = ["200 g Mehl", "2 Eier", "1 Zwiebel", "400 g Tomaten", "2 EL Tomatenmark", "100 ml Buttermilch"]
    assert step_ingredients("Mehl und Eier verrühren", lines) == ["200 g Mehl", "2 Eier"]
    assert step_ingredients("Die Zwiebeln würfeln", lines) == ["1 Zwiebel"]
    assert step_ingredients("Tomatenmark kurz anrösten", lines) == ["2 EL Tomatenmark"]
    assert step_ingredients("Butter schmelzen", lines) == []
    assert step_ingredients("", lines) == []


# ----- #398 -----


def test_liking_and_favourite_rule() -> None:
    assert liking({"favorite": True, "rating": 5}) == 1.6
    assert liking({"rating": 1}) < 0 < liking({"rating": 4})
    assert liking({}) == 0
    assert "favorite" in recipe_kinds({"title": "x", "rating": 4}) and fits_rule({"title": "x", "favorite": True}, "favorite")
    assert not fits_rule({"title": "x", "rating": 3}, "favorite")


def test_ranking_prefers_liked_and_puts_bad_last() -> None:
    recipes = [
        {"id": "a", "title": "A Pasta", "ingredients": ["Nudeln"], "rating": 1},
        {"id": "b", "title": "B Pasta", "ingredients": ["Nudeln"]},
        {"id": "c", "title": "C Pasta", "ingredients": ["Nudeln"], "favorite": True},
    ]
    ranked = rank_recipes(recipes, [{"content": "Nudeln", "days_left": 10, "device_id": "d", "cc": "A"}], 3)
    assert [r["recipe_id"] for r in ranked] == ["c", "b", "a"]


async def test_fill_prefers_liked_long_ago_and_respects_equipment(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    liked = await _recipe(hass, hass_ws_client, "Lieblingscurry", ["Kokosmilch"])
    plain = await _recipe(hass, hass_ws_client, "Eintopf", ["Kartoffeln"])
    bad = await _recipe(hass, hass_ws_client, "Misslungen", ["Reis"])
    thermo = await _recipe(hass, hass_ws_client, "Risotto", ["Reis"], steps=["Im Thermomix 20 Minuten"])
    await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id=liked["id"], favorite=True)
    await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id=bad["id"], rating=1)
    await _ws(hass, hass_ws_client, type="larder/equipment_save", equipment=["oven"])
    await _ws(hass, hass_ws_client, type="larder/plan_rules_save", no_repeat_days=14, weekdays={}, use_expiring=False, prefer_seasonal=False)
    res = (await _ws(hass, hass_ws_client, type="larder/plan_fill", days=3))["result"]
    titles = [d["title"] for d in res["days"]]
    assert titles == ["Lieblingscurry", "Eintopf", "Misslungen"] and "Risotto" not in titles and thermo["id"]
    # cooked yesterday: the favourite moves behind the one not cooked for long
    await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[], recipe_id=liked["id"])
    await _ws(hass, hass_ws_client, type="larder/plan_rules_save", no_repeat_days=0)
    res = (await _ws(hass, hass_ws_client, type="larder/plan_fill", days=1))["result"]
    assert res["days"][0]["title"] == "Lieblingscurry"  # liked +1 still beats a bonus of up to 0.8
    await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id=liked["id"], favorite=False)
    res = (await _ws(hass, hass_ws_client, type="larder/plan_fill", days=1))["result"]
    assert res["days"][0]["title"] == "Eintopf" and plain["id"]
    # the rule "Favourite"
    weekday = str(dt_util.now().date().weekday())
    await _ws(hass, hass_ws_client, type="larder/recipe_rate", recipe_id=bad["id"], rating=5)
    await _ws(hass, hass_ws_client, type="larder/plan_rules_save", weekdays={weekday: "favorite"})
    res = (await _ws(hass, hass_ws_client, type="larder/plan_fill", days=1))["result"]
    assert res["days"][0]["title"] == "Misslungen" and res["days"][0]["rule"] == "favorite"


# ----- #403 -----


async def test_place_pictures(hass: HomeAssistant, hass_ws_client, hass_admin_user, tmp_path) -> None:
    hass.config.config_dir = str(tmp_path)
    await _setup(hass, "AAAA")
    res = await _ws(hass, hass_ws_client, type="larder/place_picture", area_id="kitchen", compartment="Schublade 1", data=JPEG)
    assert "/api/larder/place_picture/" in res["result"]["url"]
    await _ws(hass, hass_ws_client, type="larder/place_picture", area_id="kitchen", compartment=" schublade  1 ", data=JPEG)
    places = (await _ws(hass, hass_ws_client, type="larder/place_pictures"))["result"]["places"]
    assert [(p["area_id"], p["compartment"]) for p in places] == [("kitchen", "Schublade 1")]
    assert len(list((tmp_path / "larder_place_photos").glob("*.jpg"))) == 1
    bad = await _ws(hass, hass_ws_client, type="larder/place_picture", area_id="kitchen", compartment="X", data="data:image/png;base64,AAAA")
    assert bad["error"]["code"] == "invalid"
    hass_admin_user.groups = []
    assert (await _ws(hass, hass_ws_client, type="larder/place_pictures"))["success"]
    res = await _ws(hass, hass_ws_client, type="larder/place_picture", area_id="kitchen", compartment="Schublade 1", data=None)
    assert res["error"]["code"] == "unauthorized"
    hass_admin_user.groups = [await hass.auth.async_get_group("system-admin")]
    res = await _ws(hass, hass_ws_client, type="larder/place_picture", area_id="kitchen", compartment="Schublade 1", data=None)
    assert res["result"] == {"url": None}
    assert (await _ws(hass, hass_ws_client, type="larder/place_pictures"))["result"]["places"] == []
    assert not list((tmp_path / "larder_place_photos").glob("*.jpg"))
