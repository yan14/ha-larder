"""Tests Block 61 (6.15): recipes in detail."""

from custom_components.larder.cooking import expand_recipe
from custom_components.larder.product_units import parse_nutrients
from custom_components.larder.recipe_book import async_get_recipe_book
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


def test_parse_nutrients_and_expand() -> None:
    assert parse_nutrients("Fett 28 g, davon gesättigte Fettsäuren 18 g, Kohlenhydrate 1,5 g, Eiweiß 25 g (pro 100 g)") == {"fat": 28, "carbs": 1.5, "protein": 25}
    assert parse_nutrients(None) == {}
    dough = {"id": "d", "title": "Pizzateig", "ingredients": ["500 g Mehl", "1 Würfel Hefe"]}
    pizza = {"id": "p", "title": "Pizza", "ingredients": ["2 Pizzateig", "200 g Käse"], "check_only": ["käse"]}
    assert expand_recipe(pizza, [dough, pizza]) == [("1000 g Mehl", False, "Pizzateig"), ("2 Würfel Hefe", False, "Pizzateig"), ("200 g Käse", True, None)]
    # no endless loops
    a = {"id": "a", "title": "A", "ingredients": ["B"]}
    b = {"id": "b", "title": "B", "ingredients": ["A", "Salz"]}
    assert expand_recipe(a, [a, b]) == [("A", False, "B"), ("Salz", False, "B")]


async def test_recipe_in_recipe_check_only_and_nutrition(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    cheese = {"kcal_100g": 350, "nutrients": "Fett 28 g, Kohlenhydrate 1 g, Eiweiß 25 g (pro 100 g)", "package": "200 g"}
    await _packs(hass, hass_ws_client, [{"content": "Käse", "quantity": 2, "unit": "pieces", "product": cheese}], fridge.id)
    await _packs(hass, hass_ws_client, [{"content": "Mehl", "quantity": 1, "unit": "pieces", "product": {"package": "1 kg"}}], fridge.id)
    book = await async_get_recipe_book(hass)
    await book.async_save(title="Pizzateig", ingredients=["500 g Mehl", "1 Würfel Hefe"], steps=[])
    pizza = await book.async_save(title="Pizza", ingredients=["Pizzateig", "200 g Käse", "Oregano"], steps=[], servings=2)
    info = (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=pizza["id"]))["result"]
    assert [(p["line"], p.get("from")) for p in info["parts"]] == [("500 g Mehl", "Pizzateig"), ("1 Würfel Hefe", "Pizzateig"), ("200 g Käse", None), ("Oregano", None)]
    # 200 g cheese for 2: 350 kcal, 25 g protein per serving; flour has no nutrition → incomplete
    assert info["nutrition"] == {"kcal": 350, "protein": 25.0, "fat": 28.0, "carbs": 1.0, "complete": False, "missing": 3}
    # only check: counts as there, but Cooked takes nothing
    res = await _ws(hass, hass_ws_client, type="larder/recipe_check_only", recipe_id=pizza["id"], line="200 g Käse", check_only=True)
    assert res["result"]["check_only"] == ["käse"]
    check = (await _ws(hass, hass_ws_client, type="larder/cook_check", recipe_id=pizza["id"]))["result"]
    rows = {r["line"]: r for r in check["ingredients"]}
    assert rows["200 g Käse"]["check_only"] is True and rows["200 g Käse"]["pick"] is None and rows["200 g Käse"]["matches"]
    assert rows["500 g Mehl"]["from"] == "Pizzateig" and rows["500 g Mehl"]["pick"]
    assert "_items" not in rows["500 g Mehl"]
    ranking = (await _ws(hass, hass_ws_client, type="larder/cook_ranking"))["result"]["recipes"]
    pizza_rank = next(r for r in ranking if r["recipe_id"] == pizza["id"])
    assert (pizza_rank["have"], pizza_rank["total"]) == (2, 4)
    # editing the recipe keeps the mark
    await book.async_save(title="Pizza", ingredients=["Pizzateig", "250 g Käse"], steps=[], recipe_id=pizza["id"])
    assert book._recipes[pizza["id"]]["check_only"] == ["käse"]  # noqa: SLF001
