"""Block 146 (7.61, #515): the shop of a product, already in the trolley, "2 butter", a place per row."""

from __future__ import annotations

from custom_components.larder.checkout import async_get_checkout
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .test_block29 import _list
from .test_block103 import PlainTodo, _open, _with_list
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401


async def _item(hass, client, summary, store=None):
    res = await _ws(hass, client, type="larder/shopping_mode", **({"store": store} if store else {}))
    return next(i for i in res["result"]["items"] if i["summary"] == summary)


async def _pack(hass, client, content, count=1, **more):
    res = await _ws(hass, client, type="larder/create_items", kind="pack", items=[{"content": content, "quantity": count, "unit": "pieces"}], **more)
    assert res["success"], res
    await hass.async_block_till_done()


async def test_always_at_this_shop(hass: HomeAssistant, hass_ws_client) -> None:
    await _with_list(hass, PlainTodo)
    await _ws(hass, hass_ws_client, type="larder/shopping_add", item="Senf")
    assert "always" not in await _item(hass, hass_ws_client, "Senf")
    res = await _ws(hass, hass_ws_client, type="larder/product_store", content="Senf", store="dm")
    assert res["result"] == {"content": "Senf", "store": "dm"}
    item = await _item(hass, hass_ws_client, "Senf", "Aldi")
    assert item["always"] == item["prefer"] == "dm" and item["here"] is False
    assert (await _ws(hass, hass_ws_client, type="larder/product_history", content="Senf"))["result"]["always_store"] == "dm"
    # somewhere else once: until it is ticked off, then as before
    await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Senf", action="store", store="dm", target="Rewe", once=True)
    item = await _item(hass, hass_ws_client, "Senf", "Rewe")
    assert (item["prefer"], item["always"], item["here"]) == ("Rewe", "dm", True)
    await _ws(hass, hass_ws_client, type="larder/shopping_check", list="todo.kueche", uid=item["uid"], summary="Senf")
    await _ws(hass, hass_ws_client, type="larder/shopping_add", item="Senf")
    assert (await _item(hass, hass_ws_client, "Senf"))["prefer"] == "dm"
    # "get it back" on the list does not forget what was chosen for the product
    await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Senf", action="clear")
    assert (await _item(hass, hass_ws_client, "Senf"))["always"] == "dm"
    await _ws(hass, hass_ws_client, type="larder/product_store", content="Senf", store=None)
    item = await _item(hass, hass_ws_client, "Senf")
    assert "prefer" not in item and "always" not in item
    assert "always_store" not in (await _ws(hass, hass_ws_client, type="larder/product_history", content="Senf"))["result"]


async def test_once_without_a_usual_shop_and_older_callers(hass: HomeAssistant, hass_ws_client) -> None:
    await _with_list(hass, PlainTodo)
    checkout = await async_get_checkout(hass)
    await _ws(hass, hass_ws_client, type="larder/shopping_add", item="Hefe")
    await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Hefe", action="store", target="dm", once=True)
    item = await _item(hass, hass_ws_client, "Hefe")
    assert item["prefer"] == "dm" and "always" not in item
    await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Hefe", action="store", target="Rewe", once=True)
    await _ws(hass, hass_ws_client, type="larder/shopping_check", list="todo.kueche", uid=item["uid"], summary="Hefe")
    assert checkout.prefer == {}
    # a caller that does not know `once`: as before, until it is changed
    await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Hefe", action="store", target="dm")
    checkout.bought("Hefe")
    assert checkout.prefer["hefe"] == {"name": "Hefe", "store": "dm"}
    await _ws(hass, hass_ws_client, type="larder/shopping_missed", summary="Hefe", action="clear")
    assert checkout.prefer == {}


async def test_already_in_the_trolley(hass: HomeAssistant, hass_ws_client) -> None:
    todo = await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    await _pack(hass, hass_ws_client, "Butter")
    count = lambda: sum(p["count"] for p in pack_entries(hass) if p["content"] == "Butter")  # noqa: E731
    # not on the list: into stock
    res = (await _ws(hass, hass_ws_client, type="larder/shopping_trolley", name="butter", packs=2))["result"]
    assert (res["status"], res["matched"], res["added"]) == ("added", False, 2) and count() == 3
    # on the list after all: ticked off there
    await _ws(hass, hass_ws_client, type="larder/shopping_add", item="Butter")
    res = (await _ws(hass, hass_ws_client, type="larder/shopping_trolley", name="Butter"))["result"]
    assert res["matched"] and res["list"] == "todo.einkaufen" and not todo.open() and count() == 4
    # unknown: reported, nothing is made up
    res = (await _ws(hass, hass_ws_client, type="larder/shopping_trolley", name="Drachenfrucht", packs=3))["result"]
    assert res == {"status": "unknown", "name": "Drachenfrucht", "count": 3}


async def test_two_butter(hass: HomeAssistant, hass_ws_client) -> None:
    todo = await _with_list(hass, PlainTodo)
    res = (await _ws(hass, hass_ws_client, type="larder/shopping_add", item="Butter", packs=2))["result"]
    assert (res["list"], res["created"], res["packs"]) == ("todo.kueche", True, 2)
    assert list(_open(todo)) == ["Butter (2×)"]
    assert (await _ws(hass, hass_ws_client, type="larder/shopping_add", item="Butter", packs=2))["result"]["created"] is False
    res = (await _ws(hass, hass_ws_client, type="larder/shopping_add", item="Butter", packs=4))["result"]
    assert res["updated"] and list(_open(todo)) == ["Butter (4×)"]
    res = (await _ws(hass, hass_ws_client, type="larder/shopping_add_many", items=["Milch", "Mehl"], packs=[3]))["result"]
    assert res == {"added": ["Milch", "Mehl"], "already": [], "failed": []}
    assert list(_open(todo)) == ["Butter (4×)", "Milch (3×)", "Mehl"]


async def test_without_a_list(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    assert (await _ws(hass, hass_ws_client, type="larder/shopping_add", item="Butter", packs=2))["error"]["code"] == "no_list"


async def test_a_place_for_each_row(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    areas = ar.async_get(hass)
    pantry, fridge = areas.async_create("Vorrat").id, areas.async_create("Kühlschrank").id
    items = [
        {"content": "Nudeln", "quantity": 1}, {"content": "Milch", "quantity": 1, "area_id": fridge, "compartment": "Tür"},
        {"content": "Butter", "quantity": 1, "area_id": fridge}, {"content": "Reis", "quantity": 1, "area_id": None},
    ]
    res = await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=items, area_id=pantry, compartment="Regal")
    assert res["success"], res
    await hass.async_block_till_done()
    places = {p["content"]: (p["area_id"], p["compartment"]) for p in pack_entries(hass)}
    assert places == {"Nudeln": (pantry, "Regal"), "Milch": (fridge, "Tür"), "Butter": (fridge, ""), "Reis": (pantry, "Regal")}
    # the next pack goes where the last one went
    plan = (await _ws(hass, hass_ws_client, type="larder/put_away_plan", items=[{"name": "Milch"}]))["result"]["items"][0]
    assert (plan["area_id"], plan["compartment"]) == (fridge, "Tür")
