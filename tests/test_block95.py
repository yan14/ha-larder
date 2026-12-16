"""7.10 (Block 95, #374–#377): Mealie bridge, recipe export import, Mealie ideas."""

from datetime import date, timedelta
import gzip
import io
import json
import zipfile

import pytest

from custom_components.larder import mealie
from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.plan import async_get_plan
from custom_components.larder.recipe_import import from_cooklang, parse_file, preview
from homeassistant.core import HomeAssistant, SupportsResponse
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _fill, _setup, auto_enable_custom_integrations  # noqa: F401


@pytest.fixture(autouse=True)
def _entry(monkeypatch):
    """The Mealie integration is not installed in the tests – its config entry is stood in for."""
    real = mealie.entry_id
    monkeypatch.setattr(mealie, "entry_id", lambda hass: hass.data.get("_mealie_entry") if hass.services.has_service("mealie", "get_recipe") else real(hass))


PASTA = {
    "recipe_id": "r-1",
    "slug": "tomaten-pasta",
    "name": "Tomaten-Pasta",
    "recipe_yield": "4 Portionen",
    "total_time": "PT35M",
    "original_url": "https://example.org/pasta",
    "tags": [{"name": "Schnell"}],
    "ingredients": [
        {"quantity": 400.0, "unit": "g", "food": "Spaghetti", "note": "", "is_food": True},
        {"quantity": 0.5, "unit": "l", "food": "Sahne", "note": "", "is_food": True},
        {"quantity": None, "unit": None, "food": None, "note": "Basilikum", "is_food": False},
        {"title": "Soße", "quantity": 1.0, "unit": None, "food": "Paprika", "note": "rot"},
    ],
    "instructions": [{"instruction_id": "1", "title": None, "text": "Nudeln kochen."}, {"text": "Mit Soße mischen."}],
}
CURRY = {"recipe_id": "r-2", "slug": "curry", "name": "Curry", "ingredients": [{"note": "1 Dose Kokosmilch"}, {"food": "Reis", "quantity": 200, "unit": "g"}], "instructions": []}


def _mealie(hass: HomeAssistant, plan: list | None = None) -> dict:
    """A loaded Mealie integration with its actions (as Home Assistant answers them)."""
    hass.data["_mealie_entry"] = "mealie-entry"
    calls: dict[str, list] = {}
    recipes = {"r-1": PASTA, "tomaten-pasta": PASTA, "r-2": CURRY, "curry": CURRY}

    def reg(name, answer):
        async def handler(call):
            calls.setdefault(name, []).append(dict(call.data))
            return answer(call.data)

        hass.services.async_register("mealie", name, handler, supports_response=SupportsResponse.OPTIONAL)

    reg("get_recipe", lambda d: {"recipe": recipes[d["recipe_id"]]})
    reg("get_recipes", lambda d: {"recipes": {"items": [{"recipe_id": r["recipe_id"], "slug": r["slug"], "name": r["name"]} for r in (PASTA, CURRY) if d.get("search_terms", "").casefold() in r["name"].casefold()], "page": 1}})
    reg("get_mealplan", lambda d: {"mealplan": plan or []})
    reg("set_mealplan", lambda d: {"mealplan": {"mealplan_id": 77, "entry_type": d["entry_type"]}})
    reg("delete_mealplan", lambda d: None)
    return calls


def test_mealie_recipe_shape() -> None:
    recipe = mealie.to_larder(PASTA)
    assert recipe["title"] == "Tomaten-Pasta" and recipe["servings"] == 4 and recipe["minutes"] == 35
    assert recipe["ingredients"] == ["400 g Spaghetti", "0,5 l Sahne", "Basilikum", "Soße:", "1 Paprika, rot"]
    assert recipe["steps"] == ["Nudeln kochen.", "Mit Soße mischen."]
    assert recipe["url"] == "https://example.org/pasta" and recipe["tags"] == ["Schnell"] and recipe["mealie_id"] == "r-1"
    assert mealie.minutes_of("1 hour 30 minutes") == 90 and mealie.minutes_of("1 Std. 15 Min.") == 75 and mealie.minutes_of(None, "45") == 45
    assert mealie.entry_type_for("Frühstück", ["Frühstück", "Mittag", "Abend"]) == "breakfast"
    assert mealie.entry_type_for("Abend", ["Frühstück", "Mittag", "Abend"]) == "dinner"
    assert mealie.meal_for("lunch", ["Frühstück", "Mittag", "Abend"]) == "Mittag" and mealie.meal_for("side", ["Essen"]) == "Essen"


async def test_without_mealie_everything_is_hidden(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    assert (await _ws(hass, hass_ws_client, type="larder/mealie_status"))["result"] == {"available": False, "plan": False}
    res = await hass.services.async_call("larder", "mealie_ideas", {}, blocking=True, return_response=True)
    assert res["available"] is False and res["recipes"] == []


async def test_search_with_stock_check_and_take(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _fill(hass, "AAAA", "Spaghetti", 2)
    calls = _mealie(hass)
    assert (await _ws(hass, hass_ws_client, type="larder/mealie_status"))["result"]["available"] is True
    hits = (await _ws(hass, hass_ws_client, type="larder/mealie_search", query="pasta"))["result"]["recipes"]
    assert [h["title"] for h in hits] == ["Tomaten-Pasta"]
    assert hits[0]["have"] == 1 and "0,5 l Sahne" in hits[0]["missing"] and hits[0]["minutes"] == 35
    assert calls["get_recipes"][0]["search_terms"] == "pasta"
    taken = (await _ws(hass, hass_ws_client, type="larder/mealie_take", recipe_id="tomaten-pasta"))["result"]["recipe"]
    assert taken["source"] == "mealie" and taken["mealie_id"] == "r-1" and taken["url"] == "https://example.org/pasta"
    again = (await _ws(hass, hass_ws_client, type="larder/mealie_take", recipe_id="r-1"))["result"]
    assert again["existing"] is True and again["recipe"]["id"] == taken["id"]
    hits = (await _ws(hass, hass_ws_client, type="larder/mealie_search", query="pasta"))["result"]["recipes"]
    assert hits[0]["book_id"] == taken["id"]
    # editing keeps where it came from
    edited = (await _ws(hass, hass_ws_client, type="larder/recipe_save", recipe_id=taken["id"], title="Pasta", ingredients=["Nudeln"]))["result"]["recipe"]
    assert edited["mealie_id"] == "r-1"


async def test_take_only_for_administrators(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    _mealie(hass)
    hass_admin_user.groups = []
    assert (await _ws(hass, hass_ws_client, type="larder/mealie_take", recipe_id="r-1"))["error"]["code"] == "unauthorized"
    assert "result" in await _ws(hass, hass_ws_client, type="larder/mealie_search", query="")


async def test_ideas_by_what_expires(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _setup(hass, "BBBB")
    await _fill(hass, "AAAA", "Reis", 1)
    await _fill(hass, "BBBB", "Spaghetti", 40)
    _mealie(hass)
    ideas = (await _ws(hass, hass_ws_client, type="larder/mealie_ideas"))["result"]["recipes"]
    assert [i["title"] for i in ideas] == ["Curry", "Tomaten-Pasta"]  # rice expires tomorrow
    assert ideas[0]["soon"] == 1 and ideas[0]["soon_names"] == ["Reis"]
    res = await hass.services.async_call("larder", "mealie_ideas", {"max_recipes": 1}, blocking=True, return_response=True)
    assert res["count"] == 1 and "Aus Mealie" in res["summary"] and "Curry" in res["speech"]
    answer = await hass.services.async_call("larder", "voice", {"intent": "cook_mealie", "language": "de"}, blocking=True, return_response=True)
    assert "Curry" in answer["speech"] and "Reis" in answer["speech"]


async def test_meal_plan_both_ways(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    tomorrow = dt_util.now().date() + timedelta(days=1)
    entries = [
        {"mealplan_id": 5, "entry_type": "dinner", "mealplan_date": tomorrow, "title": "", "recipe": {"recipe_id": "r-1", "name": "Tomaten-Pasta", "slug": "tomaten-pasta"}},
        {"mealplan_id": 6, "entry_type": "lunch", "mealplan_date": tomorrow, "title": "Reste", "description": "vom Vortag", "recipe": None},
    ]
    calls = _mealie(hass, entries)
    overview = (await _ws(hass, hass_ws_client, type="larder/plan_list"))["result"]
    assert overview["plans"] == []  # the setting is off
    await (await async_get_estimator(hass)).async_update_settings({"mealie_plan": True})
    assert (await _ws(hass, hass_ws_client, type="larder/mealie_status"))["result"]["plan"] is True
    plan = await async_get_plan(hass)
    assert await mealie.async_sync_plan(hass, plan, force=True) == 2
    overview = (await _ws(hass, hass_ws_client, type="larder/plan_list"))["result"]
    by_title = {p["title"]: p for p in overview["plans"]}
    assert by_title["Tomaten-Pasta"]["source"] == "mealie" and by_title["Tomaten-Pasta"]["meal"] == "Abend" and by_title["Tomaten-Pasta"]["kind"] == "dish"
    assert "400 g Spaghetti" in by_title["Tomaten-Pasta"]["missing"]
    assert by_title["Reste"]["meal"] == "Mittag" and by_title["Reste"]["kind"] == "note" and by_title["Reste"]["note"] == "vom Vortag"
    assert await mealie.async_sync_plan(hass, plan, force=True) == 0  # once
    # deleted in Larder: stays away, and goes in Mealie too
    assert (await _ws(hass, hass_ws_client, type="larder/plan_delete", plan_id=by_title["Reste"]["id"]))["success"]
    assert calls["delete_mealplan"] == [{"config_entry_id": calls["get_recipe"][0]["config_entry_id"], "mealplan_id": 6}]
    assert await mealie.async_sync_plan(hass, plan, force=True) == 0
    # deleted in Mealie: away in Larder
    entries.pop(0)
    await mealie.async_sync_plan(hass, plan, force=True)
    assert not [p for p in plan.plans if p.get("title") == "Tomaten-Pasta"]
    # planned in Larder: into Mealie too (a recipe from Mealie as the recipe, anything else as a note)
    taken = (await _ws(hass, hass_ws_client, type="larder/mealie_take", recipe_id="r-2"))["result"]["recipe"]
    day = (date.today() + timedelta(days=3)).isoformat()
    added = (await _ws(hass, hass_ws_client, type="larder/plan_add", date=day, title="Curry", recipe_id=taken["id"], meal="Frühstück"))["result"]["plan"]
    assert calls["set_mealplan"][-1] == {"config_entry_id": calls["set_mealplan"][-1]["config_entry_id"], "date": day, "entry_type": "breakfast", "recipe_id": "r-2"}
    assert plan.get(added["id"])["mealie_plan_id"] == "77"
    await _ws(hass, hass_ws_client, type="larder/plan_add", date=day, title="Pizza essen")
    assert calls["set_mealplan"][-1]["note_title"] == "Pizza essen" and calls["set_mealplan"][-1]["entry_type"] == "dinner"


def _zip(files: dict[str, bytes]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as archive:
        for name, data in files.items():
            archive.writestr(name, data)
    return buf.getvalue()


PAPRIKA = {"name": "Linsensuppe", "ingredients": "200 g Linsen\n1 Zwiebel\n\n1 l Brühe", "directions": "Zwiebel anschwitzen.\n\nLinsen kochen.",
           "servings": "4 servings", "total_time": "45 mins", "source_url": "https://example.org/suppe", "categories": ["Suppe"], "rating": 4}
TANDOOR = {"name": "Pfannkuchen", "servings": 2, "working_time": 10, "waiting_time": 5, "keywords": [{"name": "süß"}],
           "steps": [{"instruction": "Alles verrühren.", "time": 5, "ingredients": [
               {"is_header": True, "food": {"name": "Teig"}},
               {"food": {"name": "Mehl"}, "unit": {"name": "g"}, "amount": 250, "note": ""},
               {"food": {"name": "Salz"}, "unit": None, "amount": 0, "no_amount": True, "note": "eine Prise"},
           ]}, {"instruction": "Ausbacken.", "ingredients": []}]}
COOK = """---
title: Rührei
servings: 2
---
>> time: 10 min
Schlage @Eier{3} in eine #Schüssel{} und gib @Salz{} dazu. -- ein Kommentar

Brate alles in @Butter{1%EL} für ~{3%Minuten}.
"""


def test_import_formats() -> None:
    paprika = parse_file("export.paprikarecipes", _zip({"Linsensuppe.paprikarecipe": gzip.compress(json.dumps(PAPRIKA).encode())}))
    assert paprika == [{"title": "Linsensuppe", "ingredients": ["200 g Linsen", "1 Zwiebel", "1 l Brühe"], "steps": ["Zwiebel anschwitzen.", "Linsen kochen."],
                        "format": "paprika", "minutes": 45, "servings": 4, "rating": 4, "url": "https://example.org/suppe", "tags": ["Suppe"]}]
    tandoor = parse_file("tandoor.zip", _zip({"1.zip": _zip({"recipe.json": json.dumps(TANDOOR).encode(), "image.jpg": b"x"})}))
    assert tandoor[0]["ingredients"] == ["Teig:", "250 g Mehl", "Salz, eine Prise"] and tandoor[0]["minutes"] == 15 and tandoor[0]["format"] == "tandoor"
    meal = parse_file("mealie.zip", _zip({"recipes/pasta/pasta.json": json.dumps({**PASTA, "recipeIngredient": PASTA["ingredients"]}).encode(), "database.json": b"{}"}))
    assert meal[0]["title"] == "Tomaten-Pasta" and meal[0]["format"] == "mealie" and "400 g Spaghetti" in meal[0]["ingredients"]
    cook = from_cooklang(COOK, "Rührei.cook")
    assert cook["title"] == "Rührei" and cook["servings"] == 2 and cook["minutes"] == 10
    assert cook["ingredients"] == ["3 Eier", "Salz", "1 EL Butter"]
    assert cook["steps"] == ["Schlage Eier in eine Schüssel und gib Salz dazu.", "Brate alles in Butter für 3 Minuten."]
    assert parse_file("x.cook", b"Nur @Wasser{1%l} kochen.")[0]["title"] == "x"
    assert parse_file("schema.json", json.dumps({"@context": "https://schema.org", "@type": "Recipe", "name": "Tee", "recipeIngredient": ["1 Beutel Tee"]}).encode())[0]["title"] == "Tee"
    assert parse_file("bild.jpg", b"\xff\xd8\xff") == [] and parse_file("kaputt.zip", b"PK\x03\x04kaputt") == []
    shown = preview([*paprika, *paprika], [{"title": "linsensuppe"}])
    assert shown["count"] == 2 and shown["duplicates"] == 2 and shown["formats"] == ["paprika"]


async def test_import_upload_and_take(hass: HomeAssistant, hass_ws_client, hass_client, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    client = await hass_client()
    body = _zip({"a.paprikarecipe": gzip.compress(json.dumps(PAPRIKA).encode()), "b.cook": COOK.encode()})
    res = await client.post("/api/larder/recipe_import?name=export.paprikarecipes", data=body)
    data = await res.json()
    assert res.status == 200 and data["count"] == 2 and data["duplicates"] == 0
    assert (await client.post("/api/larder/recipe_import?name=x.txt", data=b"hallo")).status == 400
    result = (await _ws(hass, hass_ws_client, type="larder/recipe_import", recipes=data["recipes"]))["result"]
    assert result == {"added": 2, "skipped": 0, "full": False}
    book = {r["title"]: r for r in (await _ws(hass, hass_ws_client, type="larder/recipes"))["result"]["recipes"]}
    assert book["Linsensuppe"]["source"] == "import" and book["Linsensuppe"]["rating"] == 4 and book["Rührei"]["servings"] == 2
    again = (await _ws(hass, hass_ws_client, type="larder/recipe_import", recipes=data["recipes"]))["result"]
    assert again == {"added": 0, "skipped": 2, "full": False}
    hass_admin_user.groups = []
    assert (await client.post("/api/larder/recipe_import?name=a.cook", data=COOK.encode())).status == 401
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_import", recipes=data["recipes"]))["error"]["code"] == "unauthorized"
