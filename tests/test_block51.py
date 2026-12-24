"""Tests Block 51 (6.14): meal plan complete."""

from datetime import timedelta
from pathlib import Path
import shutil

from custom_components.larder.plan import COOKED_ACTION, async_get_plan
from custom_components.larder.product_units import base_name, line_count, scale_line
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .test_block29 import _list
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


def test_scale_and_names() -> None:
    assert scale_line("500 g Hackfleisch", 0.5) == "250 g Hackfleisch"
    assert scale_line("1,5 l Milch", 2) == "3 l Milch"
    assert scale_line("½ Zwiebel", 2) == "1 Zwiebel"
    assert scale_line("Salz", 3) == "Salz"
    assert base_name("400 g passierte Tomaten (Dose)") == "passierte Tomaten"
    assert line_count("2 Eier") == 2 and line_count("200 g Mehl") is None


async def _recipe(hass: HomeAssistant, **extra) -> dict:
    book = await async_get_recipe_book(hass)
    return await book.async_save(title="Burger", ingredients=["500 g Hackfleisch", "2 Eier", "Salz", "200 ml Sahne"], steps=["braten"], **extra)


async def test_portions_cost_and_cook_amounts(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    fridge = ar.async_get(hass).async_create("Kühlschrank")
    await _packs(hass, hass_ws_client, [{"content": "Hackfleisch", "quantity": 2, "unit": "pieces", "product": {"package": "500 g", "price": 5.0}}], fridge.id)
    await _packs(hass, hass_ws_client, [{"content": "Eier", "quantity": 10, "unit": "pieces", "product": {"pack_size": 10, "price": 3.0}}], fridge.id)
    recipe = await _recipe(hass, servings=4)
    info = (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=recipe["id"], servings=2))["result"]
    assert info["servings"] == 4 and info["for"] == 2 and info["factor"] == 0.5
    assert info["lines"] == ["250 g Hackfleisch", "1 Eier", "Salz", "100 ml Sahne"]
    # 5 € × 250/500 + 3 € × 1/10 = 2.80 €; Sahne has no price
    assert info["cost"] == {"total": 2.8, "unpriced": 1, "per_serving": 1.4}
    # for 8 persons: 1000 g = two packs of 500 g are taken
    check = (await _ws(hass, hass_ws_client, type="larder/cook_check", recipe_id=recipe["id"], servings=8))["result"]
    hack = check["ingredients"][0]
    assert hack["line"] == "1000 g Hackfleisch" and hack["take"] == 2
    await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[hack["pick"]], amounts={hack["pick"]: hack["take"]})
    await hass.async_block_till_done()
    assert not [p for p in pack_entries(hass) if p["content"] == "Hackfleisch"]
    # a recipe photo keeps the servings as a line
    book = await async_get_recipe_book(hass)
    photo = await book.async_save(title="Suppe", ingredients=["Portionen: 2", "1 l Brühe"], steps=[])
    info = (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=photo["id"], servings=4))["result"]
    assert info["servings"] == 2 and info["lines"] == ["2 l Brühe"]


async def test_meals_notes_products_cost_and_week_shopping(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    todo = await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    pantry = ar.async_get(hass).async_create("Vorrat")
    made = await _packs(hass, hass_ws_client, [{"content": "Tiefkühlpizza", "quantity": 2, "unit": "pieces", "product": {"price": 2.5}}], pantry.id)
    recipe = await _recipe(hass, servings=4)
    today = dt_util.now().date()
    add = lambda **m: _ws(hass, hass_ws_client, type="larder/plan_add", **m)  # noqa: E731
    await add(date=today.isoformat(), title="Burger", recipe_id=recipe["id"], ingredients=recipe["ingredients"], meal="Abend")
    await add(date=(today + timedelta(days=1)).isoformat(), title="Burger", recipe_id=recipe["id"], ingredients=recipe["ingredients"], meal="Abend", servings=2)
    await add(date=today.isoformat(), title="Reste", meal="Mittag")
    await add(date=(today + timedelta(days=2)).isoformat(), title="Pizza", device_ids=[made[0]["device_id"]])
    data = (await _ws(hass, hass_ws_client, type="larder/plan_list"))["result"]
    assert data["meals"] == ["Frühstück", "Mittag", "Abend"]
    assert [(p["title"], p["meal"], p["kind"]) for p in data["plans"]] == [("Reste", "Mittag", "note"), ("Burger", "Abend", "dish"), ("Burger", "Abend", "dish"), ("Pizza", "Abend", "products")]
    assert "cost" not in data["plans"][0] and data["plans"][3]["cost"] == {"total": 2.5, "unpriced": 0}
    assert data["week_cost"]["total"] == 2.5 and data["week_cost"]["unpriced"] >= 4
    # one shopping list for the week: merged, scaled (400 ml + 100 ml cream), nothing twice
    res = (await _ws(hass, hass_ws_client, type="larder/plan_week_shopping"))["result"]
    assert sorted(res["added"]) == ["Eier (3×)", "Hackfleisch (750 g)", "Sahne (300 ml)"]
    assert sorted(todo.open()) == ["Eier (3×)", "Hackfleisch (750 g)", "Sahne (300 ml)"]
    res = (await _ws(hass, hass_ws_client, type="larder/plan_week_shopping"))["result"]
    assert res["added"] == [] and len(res["already"]) == 3
    # move a plan by a day
    plan_id = data["plans"][0]["id"]
    res = (await _ws(hass, hass_ws_client, type="larder/plan_move", plan_id=plan_id, days=1))["result"]
    assert res["date"] == (today + timedelta(days=1)).isoformat()


async def test_meal_today_service_push_buttons_and_blueprint(hass: HomeAssistant, hass_ws_client, freezer) -> None:
    from .test_daily_summary import _at, _notify

    hass.config.language = "de"
    path = Path(__file__).parents[1] / "blueprints/automation/larder/meal_today.yaml"
    target = Path(hass.config.path("blueprints/automation/larder"))
    target.mkdir(parents=True, exist_ok=True)
    shutil.copy(path, target / path.name)
    await _setup(hass, "AAAA")
    tomorrow = (dt_util.now() + timedelta(days=1)).date().isoformat()
    added = (await _ws(hass, hass_ws_client, type="larder/plan_add", date=tomorrow, title="Lasagne", ingredients=["Lasagneplatten"]))["result"]["plan"]
    calls = _notify(hass, "mobile_app_yan")
    assert await async_setup_component(hass, "automation", {"automation": {"id": "meal", "alias": "meal", "use_blueprint": {
        "path": f"larder/{path.name}", "input": {"notify_action": "notify.mobile_app_yan", "send_time": "16:00:00"}}}})
    await hass.async_block_till_done()
    await _at(hass, freezer, "16:00:00", days=1)
    assert len(calls["mobile_app_yan"]) == 1
    push = calls["mobile_app_yan"][0]
    assert push["title"] == "🍽 Was gibt's heute?" and "Abend: Lasagne – fehlt: Lasagneplatten" in push["message"]
    assert [a["action"] for a in push["data"]["actions"]] == [f"{COOKED_ACTION}{added['id']}", f"LARDER_PLAN_TOMORROW_{added['id']}"]
    # the button "Cooked" in the push
    hass.bus.async_fire("mobile_app_notification_action", {"action": f"{COOKED_ACTION}{added['id']}"})
    await hass.async_block_till_done()
    assert (await async_get_plan(hass)).get(added["id"]).get("cooked")
    shutil.rmtree(Path(hass.config.path("blueprints")), ignore_errors=True)
