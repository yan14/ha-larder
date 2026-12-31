"""Block 144 (7.59, #513): fill up to, the stock for all planned dishes, ingredients to choose."""

from __future__ import annotations

from datetime import timedelta

import pytest

from custom_components.larder.const import DATA_STOCK, DOMAIN
from custom_components.larder.cooking import expand_recipe, rank_recipes
from custom_components.larder.ingredient_choice import clean_choices, parse_choice
from custom_components.larder.order import prepare_order
from custom_components.larder.planned_stock import PlannedStock, packs_named
from custom_components.larder.recipe_book import async_get_recipe_book
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_block103 import PlainTodo, _open, _with_list
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


async def _packs(hass, client, content, count, package=None, kind="pack", **product):
    item = {"content": content, "quantity": count, "unit": "pieces", "product": {**({"package": package} if package else {}), **product}}
    res = await _ws(hass, client, type="larder/create_items", kind=kind, items=[item])
    assert res["success"], res
    await hass.async_block_till_done()
    return res["result"]["items"][0]["device_id"]


async def _plan(hass, client, title, days, ingredients=(), **more):
    day = (dt_util.now().date() + timedelta(days=days)).isoformat()
    res = await _ws(hass, client, type="larder/plan_add", date=day, title=title, ingredients=list(ingredients), **more)
    assert res["success"], res
    return res["result"]["plan"]


# ----- fill up to -----


async def test_fill_up_to(hass: HomeAssistant, hass_ws_client) -> None:
    todo = await _with_list(hass, PlainTodo)
    milk = await _packs(hass, hass_ws_client, "Milch", 2)
    row = lambda res, name: next(p for p in res["result"]["products"] if p["name"] == name)  # noqa: E731
    res = await _ws(hass, hass_ws_client, type="larder/stock_min", content="Milch", min=2, fill=6)
    assert row(res, "Milch")["fill"] == 6 and _open(todo) == {}
    await _ws(hass, hass_ws_client, type="larder/pack_take", device_id=milk)
    await hass.async_block_till_done()
    assert list(_open(todo)) == ["Milch (5×)"]
    stock = hass.data[DOMAIN][DATA_STOCK]
    assert stock.tracked["milch (5×)"]["count"] == 5
    # an older caller leaves it alone; one at or below the minimum means nothing
    assert row(await _ws(hass, hass_ws_client, type="larder/stock_min", content="Milch", min=3), "Milch")["fill"] == 6
    assert "fill" not in row(await _ws(hass, hass_ws_client, type="larder/stock_min", content="Milch", min=6), "Milch")
    assert "fill" not in row(await _ws(hass, hass_ws_client, type="larder/stock_min", content="Milch", min=2, fill=2), "Milch")
    assert "fill" not in row(await _ws(hass, hass_ws_client, type="larder/stock_min", content="Milch", min=2, fill=None), "Milch")


async def test_without_a_target_as_before(hass: HomeAssistant, hass_ws_client) -> None:
    todo = await _with_list(hass, PlainTodo)
    await _packs(hass, hass_ws_client, "Reis", 1)
    await _ws(hass, hass_ws_client, type="larder/stock_min", content="Reis", min=4)
    assert list(_open(todo)) == ["Reis"] and hass.data[DOMAIN][DATA_STOCK].tracked["reis"]["count"] == 3


async def test_fill_up_with_packs_of_several_and_for_groups(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    todo = await _with_list(hass, PlainTodo)
    await _packs(hass, hass_ws_client, "Wasser", 5, pack_size=6)
    await _ws(hass, hass_ws_client, type="larder/stock_min", content="Wasser", min=6, fill=18)
    assert list(_open(todo)) == ["Wasser (3 Packungen)"]
    await _packs(hass, hass_ws_client, "Vollmilch", 1)
    await _ws(hass, hass_ws_client, type="larder/product_group", content="Vollmilch", group="Milch")
    res = await _ws(hass, hass_ws_client, type="larder/group_min", group="Milch", min=2, fill=5)
    assert next(g for g in res["result"]["groups"] if g["name"] == "Milch")["fill"] == 5
    assert "Milch (4×)" in _open(todo)
    res = await _ws(hass, hass_ws_client, type="larder/group_min", group="Milch", min=2, fill=0)
    assert "fill" not in next(g for g in res["result"]["groups"] if g["name"] == "Milch")


def test_order_fills_up() -> None:
    today = dt_util.now().date()
    items = prepare_order([{"name": "Milch", "count": 1, "min": 2, "fill": 6}, {"name": "Reis", "count": 1, "min": 2}], today, today, 7)
    assert {i["name"]: i["need"] for i in items} == {"Milch": 5, "Reis": 1}


# ----- the stock for all planned dishes -----


def _item(cc, content, **more):
    return {"cc": cc, "content": content, **more}


def test_packs_named() -> None:
    assert packs_named("2 Dosen Tomaten") == 2 and packs_named("1 can tuna") == 1 and packs_named("½ Becher Sahne") == 0.5
    assert packs_named("200 g Dosentomaten") is None and packs_named("Sahne") is None


def test_two_dishes_one_stock() -> None:
    cream = _item("A", "Sahne", count=1, amount=(200.0, "ml"))
    eggs = _item("B", "Eier", count=1, size={"amount": 6, "unit": "pcs"})
    tins = _item("C", "Tomaten", count=2, amount=(800.0, "g"))
    jar = _item("D", "Mehl")
    pool = PlannedStock([cream, eggs, tins, jar])
    one, two = {"id": "1", "title": "Lasagne", "date": "2027-01-02"}, {"id": "2", "title": "Suppe", "date": "2027-01-03"}
    for line, item in (("200 ml Sahne", cream), ("4 Eier", eggs), ("1 Dose Tomaten", tins), ("500 g Mehl", jar)):
        assert pool.take(line, [item], one) is None
    assert pool.take("200 ml Sahne", [cream], two) == {"need": 200.0, "left": 0.0, "unit": "ml", "for": [{"title": "Lasagne", "date": "2027-01-02"}]}
    left = pool.take("4 Eier", [eggs], two)
    assert left is not None and (left["left"], left["need"], left["unit"]) == (2, 4, "pcs")
    left = pool.take("2 Dosen Tomaten", [tins], two)
    assert left is not None and (left["left"], left["unit"]) == (1, "packs")
    assert pool.take("500 g Mehl", [jar], two) is None  # nobody knows how much is in it
    # a dish alone is judged as before
    assert PlannedStock([tins]).take("3 Dosen Tomaten", [tins], one) is None


def test_a_leftover_planned_as_it_is() -> None:
    pool = PlannedStock([_item("A", "Gulasch"), _item("B", "Pizza", count=2), _item("C", "Suppe", quantity="3")])
    dish, other = {"id": "1", "title": "Rest", "date": "x"}, {"id": "2", "title": "x", "date": "y"}
    pool.reserve(["A", "B", "C", "gone"], dish)
    gone = pool.take("Gulasch", [_item("A", "Gulasch")], other)
    assert gone == {"need": None, "left": 0.0, "unit": None, "for": [{"title": "Rest", "date": "x"}]}
    assert pool.take("1 Packung Pizza", [_item("B", "Pizza", count=2)], other) is None
    assert pool.take("Suppe", [_item("C", "Suppe", quantity="3")], other) is None


async def test_the_week_needs_it_twice(hass: HomeAssistant, hass_ws_client) -> None:
    todo = await _with_list(hass, PlainTodo)
    await _packs(hass, hass_ws_client, "Sahne", 1, "200 ml")
    book = await async_get_recipe_book(hass)
    rid = (await book.async_save(title="Nachtisch", ingredients=["150 ml Sahne"], steps=["Schlagen"]))["id"]
    check = lambda res: res["result"]["ingredients"][0]  # noqa: E731
    assert "planned" not in check(await _ws(hass, hass_ws_client, type="larder/cook_check", recipe_id=rid))
    lasagne = await _plan(hass, hass_ws_client, "Lasagne", 1, ["200 ml Sahne"])
    plans = (await _ws(hass, hass_ws_client, type="larder/plan_list"))["result"]["plans"]
    assert "taken" not in plans[0]
    assert (await _ws(hass, hass_ws_client, type="larder/plan_week_shopping"))["result"]["added"] == []
    soup = await _plan(hass, hass_ws_client, "Suppe", 2, ["100 ml Sahne"])
    plans = {p["title"]: p for p in (await _ws(hass, hass_ws_client, type="larder/plan_list"))["result"]["plans"]}
    assert "taken" not in plans["Lasagne"]
    assert plans["Suppe"]["taken"] == [{"line": "100 ml Sahne", "need": 100.0, "left": 0.0, "unit": "ml", "for": [{"title": "Lasagne", "date": lasagne["date"]}]}]
    assert (await _ws(hass, hass_ws_client, type="larder/plan_week_shopping"))["result"]["added"] == ["Sahne (100 ml)"]
    # what a recipe still needs, with the week in mind; the recipe itself in the plan does not count against it
    row = check(await _ws(hass, hass_ws_client, type="larder/cook_check", recipe_id=rid))
    assert row["matches"] and row["planned"]["left"] == 0 and [d["title"] for d in row["planned"]["for"]] == ["Lasagne"]  # nothing was left for the soup
    assert not any(k.startswith("_") for k in row)
    # later: what is wanted from the day after Lasagne on still knows that it takes the cream
    from custom_components.larder.plan import async_get_plan  # noqa: PLC0415

    plan = await async_get_plan(hass)
    assert await plan.async_week_needs(1, dt_util.now().date() + timedelta(days=2)) == [("Sahne", "100 ml")]
    # Lasagne is gone: enough for the soup again
    await _ws(hass, hass_ws_client, type="larder/plan_delete", plan_id=lasagne["id"])
    assert await plan.async_week_needs() == []
    assert (await _ws(hass, hass_ws_client, type="larder/plan_shopping", plan_id=soup["id"]))["success"]
    assert "Sahne" in " ".join(_open(todo))


# ----- ingredients to choose -----


@pytest.mark.parametrize(
    ("line", "options"),
    [
        ("100 g Schinken | Käse | Salami", ["100 g Schinken", "100 g Käse", "100 g Salami"]),
        ("1 Dose Thunfisch | 150 g Pilze", ["1 Dose Thunfisch", "150 g Pilze"]),
        ("100 g eine von: Schinken, Käse oder Salami", ["100 g Schinken", "100 g Käse", "100 g Salami"]),
        ("Zur Wahl: Schinken, Käse", ["Schinken", "Käse"]),
        ("one of: ham, cheese, salami", ["ham", "cheese", "salami"]),
        ("150 g au choix : jambon, fromage ou salami", ["150 g jambon", "150 g fromage", "150 g salami"]),
        ("één van: ham, kaas of salami", ["ham", "kaas", "salami"]),
        ("0,5 l Milch | Hafermilch", ["0,5 l Milch", "0,5 l Hafermilch"]),
    ],
)
def test_read_a_choice(line: str, options: list[str]) -> None:
    choice = parse_choice(line)
    assert choice is not None and [o["line"] for o in choice["options"]] == options


@pytest.mark.parametrize("line", ["100 g Schinken", "Salz, Pfeffer", "200 g | Mehl", "| Mehl |", "Für den Teig:", "Mehl | mehl", "Butter oder Margarine", ""])
def test_no_choice(line: str) -> None:
    assert parse_choice(line) is None


def test_only_what_belongs_to_the_dish() -> None:
    key = parse_choice("Schinken | Käse")["key"]
    assert clean_choices(["Schinken | Käse"], {key: "käse", "x": "y"}) == {key: "Käse"}
    assert clean_choices(["Schinken | Käse"], {key: "Lachs"}) == {}


def test_scaled_and_kept() -> None:
    recipe = {"id": "1", "title": "Pizza", "ingredients": ["100 g Schinken | Käse | 2 Tomaten"], "check_only": []}
    assert [line for line, _, _ in expand_recipe(recipe, [], 2)] == ["200 g Schinken | Käse | 4 Tomaten"]
    picked: dict = {}
    assert [line for line, _, _ in expand_recipe(recipe, [], 2, choose=lambda _c: 1, picked=picked)] == ["200 g Käse"]
    assert picked["200 g Käse"]["chosen"] == "Käse"


def test_one_of_them_is_enough() -> None:
    recipe = {"id": "1", "title": "Toast", "ingredients": ["Brot", "Schinken | Käse"]}
    items = [{"cc": c, "content": n, "device_id": c, "days_left": None} for c, n in (("A", "Brot"), ("B", "Käse"))]
    assert rank_recipes([recipe], items)[0]["missing"] == []


async def test_choose_when_planning_and_cooking(hass: HomeAssistant, hass_ws_client) -> None:
    await _with_list(hass, PlainTodo)
    await _packs(hass, hass_ws_client, "Käse", 1, "200 g")
    book = await async_get_recipe_book(hass)
    line = "100 g Schinken | Käse | Salami"
    rid = (await book.async_save(title="Pizza", ingredients=["300 g Mehl", line], steps=["Mit Käse belegen", "Backen"], servings=2))["id"]
    plain = (await book.async_save(title="Brot", ingredients=["500 g Mehl"], steps=["Backen"]))["id"]
    assert "choices" not in (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=plain))["result"]
    info = (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=rid, servings=4))["result"]
    (choice,) = info["choices"]
    assert info["lines"] == ["600 g Mehl", "200 g Käse"] and choice["chosen"] == "Käse" and choice["auto"]
    assert [(o["name"], o["there"]) for o in choice["options"]] == [("Schinken", False), ("Käse", True), ("Salami", False)]
    assert info["parts"][1]["choice"] == choice["key"] and info["parts"][1]["open"] == "200 g Schinken | Käse | Salami"
    mine = {choice["key"]: "Salami"}
    info = (await _ws(hass, hass_ws_client, type="larder/recipe_info", recipe_id=rid, choices=mine))["result"]
    assert info["lines"][1] == "100 g Salami" and not info["choices"][0]["auto"]
    rows = (await _ws(hass, hass_ws_client, type="larder/cook_check", recipe_id=rid, choices=mine))["result"]["ingredients"]
    assert rows[1]["line"] == "100 g Salami" and not rows[1]["matches"]
    session = (await _ws(hass, hass_ws_client, type="larder/cooking_start", recipe_id=rid, choices=mine))["result"]
    assert session["lines"][1] == "100 g Salami" and session["choices"] == mine
    # the plan keeps it, and the shopping list gets just that
    plan = await _plan(hass, hass_ws_client, "Pizza", 1, ["300 g Mehl", line], recipe_id=rid, choices={**mine, "foreign": "x"})
    assert plan["choices"] == mine and plan["missing"] == ["300 g Mehl", "100 g Salami"]
    res = (await _ws(hass, hass_ws_client, type="larder/plan_week_shopping"))["result"]
    assert sorted(res["added"]) == ["Mehl (300 g)", "Salami (100 g)"]
    # shared and printed as it is written; the recipe itself never changes
    from custom_components.larder.recipe_share import async_shared  # noqa: PLC0415

    assert (await async_shared(hass, book.get(rid), 4))["ingredients"][1] == "200 g Schinken | Käse | Salami"
    assert book.get(rid)["ingredients"][1] == line
