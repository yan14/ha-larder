"""7.18 (Block 103): notes (#416), what an item on the list is for (#417), the order of a store learned (#418)."""

from datetime import timedelta

from custom_components.larder.plan import async_get_plan
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.store_order import note_tick, suggest_order
from homeassistant.components import todo as ha_todo
from homeassistant.components.todo import TodoItemStatus
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_block29 import _list
from .test_block102 import NoteTodo, PlainTodo
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401


async def _with_list(hass, cls):
    entry = await _setup(hass, "AAAA")
    await _list(hass)
    todo = cls("todo.kueche")
    await hass.data[ha_todo.DATA_COMPONENT].async_add_entities([todo])
    await _options(hass, entry or hass.config_entries.async_entries("larder")[0], todo_entity="todo.kueche")
    return todo


def _open(todo) -> dict[str, str]:
    return {i.summary: i.description or "" for i in todo._attr_todo_items if i.status == TodoItemStatus.NEEDS_ACTION}


async def _plan(hass, client, title, days, ingredients):
    day = (dt_util.now().date() + timedelta(days=days)).isoformat()
    return (await _ws(hass, client, type="larder/plan_add", date=day, title=title, ingredients=ingredients))["result"]["plan"]["id"], day


async def test_notes(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    book = await async_get_recipe_book(hass)
    rid = (await book.async_save(title="Chili", ingredients=["Bohnen"], steps=["Kochen"]))["id"]
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_note", recipe_id=rid, note="x", cooked=True))["error"]["code"] == "not_found"
    await book.async_note_cooked(rid, "Yan", 2)
    hass_admin_user.groups = []  # everybody in the household
    res = await _ws(hass, hass_ws_client, type="larder/recipe_note", recipe_id=rid, note="  Mit Reis \nnicht Nudeln ")
    assert res["result"] == {"note": "Mit Reis\nnicht Nudeln"}
    res = await _ws(hass, hass_ws_client, type="larder/recipe_note", recipe_id=rid, note="weniger Salz", cooked=True)
    at = res["result"]["at"]
    # editing the recipe keeps both
    await book.async_save(title="Chili sin Carne", ingredients=["Bohnen"], steps=["Kochen"], recipe_id=rid)
    recipe = book.get(rid)
    assert recipe["note"].startswith("Mit Reis") and recipe["cooked"][0]["note"] == "weniger Salz"
    session = (await _ws(hass, hass_ws_client, type="larder/cooking_start", recipe_id=rid))["result"]
    assert session["note"] == recipe["note"] and session["last_note"] == {"at": at, "by": "Yan", "note": "weniger Salz"}
    await _ws(hass, hass_ws_client, type="larder/recipe_note", recipe_id=rid, note="")
    await _ws(hass, hass_ws_client, type="larder/recipe_note", recipe_id=rid, note="", cooked=True, at=at)
    assert "note" not in book.get(rid) and "note" not in book.get(rid)["cooked"][0]


async def test_for_which_dish(hass: HomeAssistant, hass_ws_client) -> None:
    todo = await _with_list(hass, NoteTodo)
    lasagne, wed = await _plan(hass, hass_ws_client, "Lasagne", 1, ["200 ml Sahne", "500 g Hackfleisch"])
    soup, fri = await _plan(hass, hass_ws_client, "Suppe", 3, ["100 ml Sahne", "3 Möhren"])
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.kueche", "item": "Hackfleisch"}, blocking=True)
    res = (await _ws(hass, hass_ws_client, type="larder/plan_week_shopping"))["result"]
    assert sorted(res["added"]) == ["Möhren (3×)", "Sahne (300 ml)"] and res["already"] == ["Hackfleisch"]
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]
    dishes = {i["summary"]: i.get("for") for i in view["items"]}
    assert dishes["Sahne"] == [{"title": "Lasagne", "date": wed}, {"title": "Suppe", "date": fri}]
    assert dishes["Hackfleisch"] == [{"title": "Lasagne", "date": wed}]  # was on the list before – named, never touched
    # moved: the day shows right away
    await _ws(hass, hass_ws_client, type="larder/plan_move", plan_id=lasagne, days=4)
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]
    assert [d["title"] for d in next(i for i in view["items"] if i["summary"] == "Sahne")["for"]] == ["Suppe", "Lasagne"]
    res = await hass.services.async_call("larder", "get_shopping_list", {}, blocking=True, return_response=True)
    assert next(i for i in res["items"] if i["summary"] == "Möhren")["for"] == [{"title": "Suppe", "date": fri}]
    # one more dish, pressed again: the amount goes up, nothing twice
    pancake, _day = await _plan(hass, hass_ws_client, "Pfannkuchen", 2, ["50 ml Sahne"])
    res = (await _ws(hass, hass_ws_client, type="larder/plan_week_shopping"))["result"]
    assert res["added"] == [] and res["updated"] == ["Sahne"] and _open(todo)["Sahne"] == "350 ml"
    # deleted: less of it; what only this dish needed goes, what was there before stays
    res = (await _ws(hass, hass_ws_client, type="larder/plan_delete", plan_id=lasagne))["result"]
    assert res["shopping"] == {"removed": [], "updated": ["Sahne"]} and _open(todo) == {"Sahne": "150 ml", "Hackfleisch": "", "Möhren": "3×"}
    res = (await _ws(hass, hass_ws_client, type="larder/plan_delete", plan_id=soup))["result"]
    assert res["shopping"] == {"removed": ["Möhren"], "updated": ["Sahne"]}
    # edited by hand: stays
    next(i for i in todo._attr_todo_items if i.summary == "Sahne").description = "2× · laktosefrei"
    res = (await _ws(hass, hass_ws_client, type="larder/plan_delete", plan_id=pancake))["result"]
    assert res["shopping"] == {"removed": [], "updated": []} and _open(todo)["Sahne"] == "2× · laktosefrei"
    assert (await async_get_plan(hass)).shop_links == []


async def test_bought_and_cooked_items_stay(hass: HomeAssistant, hass_ws_client) -> None:
    todo = await _with_list(hass, PlainTodo)
    pizza, _d = await _plan(hass, hass_ws_client, "Pizza", 1, ["400 g Mehl", "Hefe"])
    await _ws(hass, hass_ws_client, type="larder/plan_week_shopping")
    assert set(_open(todo)) == {"Mehl (400 g)", "Hefe"}
    todo._attr_todo_items[0].status = TodoItemStatus.COMPLETED
    # the same name by hand afterwards is not "for pizza"
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.kueche", "item": "Mehl (400 g)"}, blocking=True)
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]
    assert {i["summary"]: bool(i.get("for")) for i in view["items"]} == {"Mehl (400 g)": False, "Hefe": True}
    plan = await async_get_plan(hass)
    await plan.async_cooked(pizza)
    res = (await _ws(hass, hass_ws_client, type="larder/plan_delete", plan_id=pizza))["result"]
    assert res["shopping"]["removed"] == [] and set(_open(todo)) == {"Mehl (400 g)", "Hefe"}
    # one dish alone, lines as the recipe writes them
    toast, _d = await _plan(hass, hass_ws_client, "Toast", 2, ["4 Scheiben Toast"])
    assert (await _ws(hass, hass_ws_client, type="larder/plan_shopping", plan_id=toast))["result"]["added"] == 1
    assert "4 Scheiben Toast" in _open(todo)
    res = (await _ws(hass, hass_ws_client, type="larder/plan_delete", plan_id=toast))["result"]
    assert res["shopping"]["removed"] == ["4 Scheiben Toast"] and "4 Scheiben Toast" not in _open(todo)


ORDER = ["produce", "bread", "dairy", "meat", "frozen", "drinks", "other"]


def _trips(*walks):
    return [{"last": "2026-12-01T10:00:00+01:00", "ticks": w} for w in walks]


def test_order_from_trips() -> None:
    walk = ["bread", "bread", "produce", "frozen", "dairy"]
    assert suggest_order(_trips(walk, walk), ORDER) is None  # too few
    assert suggest_order(_trips(*[["produce", "bread", "dairy"]] * 5), ORDER) is None  # fits already
    found = suggest_order(_trips(walk, walk, walk), ORDER)
    assert found["sections"] == ["bread", "produce", "frozen", "dairy"] and found["trips"] == 3
    assert found["order"] == ["bread", "produce", "frozen", "meat", "dairy", "drinks", "other"]  # unseen ones keep their place
    assert suggest_order(_trips(walk, walk, walk), found["order"]) is None
    # one forgotten item fetched at the end does not move its section; no clear picture, no suggestion
    late = ["produce", "produce", "produce", "bread", "dairy", "produce"]
    assert suggest_order(_trips(late, late, late), ORDER) is None
    assert suggest_order(_trips(["produce", "bread"], ["bread", "produce"], ["bread", "produce"], ["produce", "bread"], ["bread", "produce"]), ORDER) is None


def test_trips_are_told_apart() -> None:
    store: dict = {"name": "Rewe"}
    now = dt_util.now()
    for hours in (0, 1, 2, 30, 31, 80):
        note_tick(store, "dairy", now + timedelta(hours=hours))
    assert [len(t["ticks"]) for t in store["trips"]] == [3, 2, 1]
    for day in range(20):
        note_tick(store, "dairy", now + timedelta(days=10 + day))
    assert len(store["trips"]) == 8


async def test_store_order_learned(hass: HomeAssistant, hass_ws_client) -> None:
    todo = await _with_list(hass, NoteTodo)
    stock = await async_get_stock(hass)
    stock.learn_store("Rewe")

    async def trip():
        for name in ("Tiefkühlpizza", "Milch", "Äpfel"):
            await hass.services.async_call("todo", "add_item", {"entity_id": "todo.kueche", "item": name}, blocking=True)
            uid = todo._attr_todo_items[-1].uid
            res = await _ws(hass, hass_ws_client, type="larder/shopping_check", list="todo.kueche", uid=uid, summary=name, store="Rewe")
            assert res["success"]
        stock.stores["rewe"]["trips"][-1]["last"] = (dt_util.now() - timedelta(days=1)).isoformat()

    async def view():
        return (await _ws(hass, hass_ws_client, type="larder/shopping_mode", store="Rewe"))["result"]

    await trip()
    await trip()
    assert "order_suggestion" not in await view()
    await trip()
    found = (await view())["order_suggestion"]
    assert found["trips"] == 3 and len(found["sections"]) == 3
    # no: forgotten; yes: the store's own order
    await _ws(hass, hass_ws_client, type="larder/store_order_answer", store="Rewe", accept=False)
    assert "order_suggestion" not in await view()
    for _ in range(3):
        await trip()
    await _ws(hass, hass_ws_client, type="larder/store_order_answer", store="Rewe", accept=True)
    after = await view()
    assert "order_suggestion" not in after and [s for s in after["order"] if s in found["sections"]] == found["sections"]
    # set by hand: learning starts anew
    await _ws(hass, hass_ws_client, type="larder/store_save", name="Rewe", order=None)
    assert "trips" not in stock.stores["rewe"]
