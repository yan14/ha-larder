"""Tests 6.15.1: the steps of a planned dish (#290), diets (#291)."""

from custom_components.larder.recipe_book import async_get_recipe_book, fits_diets
from custom_components.larder.recipes import build_instructions, parse_recipes
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401


def test_diets_fit_and_ai() -> None:
    assert fits_diets(["vegan"], ["vegetarian", "lactose_free"])
    assert not fits_diets(["vegetarian"], ["vegan"])
    assert fits_diets(None, [])
    text = build_instructions([], language="de", servings=2, max_recipes=3, diets=["vegan", "gluten_free"])
    assert "Every recipe must strictly be: vegan, gluten-free." in text
    recipes = parse_recipes({"recipes": [{"title": "Linsen", "uses": [], "steps": ["kochen"], "diets": ["Vegan", "gluten-free", "paleo"]}]}, 3)
    assert recipes[0]["diets"] == ["vegan", "gluten_free"]


async def test_plan_keeps_steps_and_book_diets(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    today = dt_util.now().date().isoformat()
    await _ws(hass, hass_ws_client, type="larder/plan_add", date=today, title="Linsen-Paprika-Eintopf", ingredients=["Linsen", "Paprika"], steps=["Linsen kochen", "Paprika dazu"])
    plans = (await _ws(hass, hass_ws_client, type="larder/plan_list"))["result"]["plans"]
    assert plans[0]["steps"] == ["Linsen kochen", "Paprika dazu"]
    res = await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Chili sin Carne", ingredients=["Bohnen"], steps=["kochen"], diets=["vegan", "gluten_free"])
    assert res["result"]["recipe"]["diets"] == ["vegan", "gluten_free"]
    res = await _ws(hass, hass_ws_client, type="larder/recipe_save", recipe_id=res["result"]["recipe"]["id"], title="Chili sin Carne", ingredients=["Bohnen"], steps=["kochen"], diets=[])
    assert "diets" not in res["result"]["recipe"]
    bad = await _ws(hass, hass_ws_client, type="larder/recipe_save", title="X", ingredients=[], steps=[], diets=["paleo"])
    assert not bad["success"]
    assert len((await async_get_recipe_book(hass)).as_list()) == 1


async def test_week_suggestion_keeps_to_the_diets(hass: HomeAssistant, hass_ws_client) -> None:
    from .test_recipes import _fill

    hass.config.language = "de"
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, plan_source="book", diets=["vegetarian"])
    await _fill(hass, "AAAA", "Bohnen", 2)
    book = await async_get_recipe_book(hass)
    await book.async_save(title="Bohnen mit Speck", ingredients=["Bohnen", "Speck"], steps=[])
    await book.async_save(title="Bohnensuppe", ingredients=["Bohnen"], steps=[], diets=["vegan"])
    res = (await _ws(hass, hass_ws_client, type="larder/plan_suggest", days=2))["result"]
    titles = {d["title"] for d in res["days"]} | {o["title"] for o in res["others"]}
    assert titles == {"Bohnensuppe"}
