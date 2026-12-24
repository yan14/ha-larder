"""Tests Block 107 (7.21): check the photo of the shopping before it is put away."""

from http import HTTPStatus

from custom_components.larder.photo_check import async_get_photo_check, listed_as, maybe_names
from custom_components.larder.receipt_photo import URL as RECEIPT_URL
from custom_components.larder.shopping_photo import URL as PHOTO_URL, build_instructions, parse_box, parse_items
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant, SupportsResponse
from homeassistant.helpers import area_registry as ar

from .test_ai_estimate import _fake_ai
from .test_block66 import JPEG, _form
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


def test_boxes_and_maybe() -> None:
    assert parse_box("120, 80, 400, 900") == [120, 80, 400, 900] and parse_box([0, 0, 1000, 1000]) == [0, 0, 1000, 1000]
    for bad in (None, "", "1,2,3", "0,0,5,5", "900,0,100,500", "0,0,1200,500", "-5,0,100,100"):
        assert parse_box(bad) is None, bad
    items = parse_items({"found": True, "items": [
        {"name": "Milch", "box": "10,10,200,300"}, {"name": "milch", "box": "300,10,500,300"},
        {"name": "Dings", "sure": False, "maybe": ["Senf"], "box": "x"}, {"name": "Brot", "maybe": ["Senf"]},
    ]})
    assert items == [
        {"name": "Milch", "count": 2, "boxes": [[10, 10, 200, 300], [300, 10, 500, 300]]},
        {"name": "Dings", "count": 1, "check": True, "maybe": ["Senf"]}, {"name": "Brot", "count": 1},
    ]
    text = build_instructions("de", ["Senf"], ["Butter"])
    assert "- Butter" in text and "must be visible on the photo" in text and "box:" in text
    assert "shopping list" not in build_instructions("de", ["Senf"])


def test_names_and_list() -> None:
    known = ["Heinz Ketchup", "Curry Ketchup", "Senf", "Vollmilch"]
    assert maybe_names("Heinz Ketchap", known, ["Erfunden", "senf"]) == ["Senf", "Heinz Ketchup"]
    assert maybe_names("Hela Ketchup", known) == ["Heinz Ketchup", "Curry Ketchup"]
    assert maybe_names("Schraube", known) == []
    listed = [{"name": "Milch", "open": True}, {"name": "Rote Linsen", "open": False}, {"name": "Ei", "open": True}]
    assert listed_as("milch", listed) == "Milch" and listed_as("Vollmilch", listed) == "Milch"
    assert listed_as("Oatly", listed, "Milch") == "Milch"
    assert listed_as("Linsen", listed) is None and listed_as("Brei", listed) is None


async def test_memory(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    ask = lambda **msg: _ws(hass, hass_ws_client, **msg)  # noqa: E731
    await ask(type="larder/photo_learn", corrections=[{"read": "Yoghurt Natur", "meant": "Skyr"}, {"read": "HAFERDR. 1L", "meant": "Hafermilch", "source": "receipt"}], dropped=["Tüte"])
    check = await async_get_photo_check(hass)
    assert check.meant("photo", " yoghurt  natur ") == "Skyr" and check.meant("receipt", "Yoghurt Natur") is None
    assert not check.often_dropped("Tüte")
    await ask(type="larder/photo_learn", dropped=["tüte"])
    assert check.often_dropped("Tüte")
    data = (await ask(type="larder/photo_check"))["result"]
    assert [c["read"] for c in data["corrections"]] == ["HAFERDR. 1L", "Yoghurt Natur"] and data["dropped"] == [{"read": "tüte", "n": 2}] and data["direct"] is False
    # it was a product after all; corrected back to what was read; forgotten
    await ask(type="larder/photo_learn", kept=["Tüte"], corrections=[{"read": "Yoghurt Natur", "meant": "Yoghurt Natur"}])
    assert not check.often_dropped("Tüte") and check.meant("photo", "Yoghurt Natur") is None
    data = (await ask(type="larder/photo_forget", read="HAFERDR. 1L", source="receipt"))["result"]
    assert data["corrections"] == []
    assert (await ask(type="larder/photo_direct", on=True))["result"]["direct"] is True
    hass_admin_user.groups = []
    assert (await ask(type="larder/photo_direct", on=False))["error"]["code"] == "unauthorized"


async def test_photo_answer(hass: HomeAssistant, hass_client, hass_ws_client, hass_admin_user, tmp_path) -> None:
    hass.config.media_dirs = {"local": str(tmp_path)}
    await _setup(hass, "AAAA")
    from custom_components.larder.household import async_set_area_scope

    pantry, bar = ar.async_get(hass).async_create("Vorratsschrank"), ar.async_get(hass).async_create("Hausbar")
    async_set_area_scope(hass, bar.id, "leisure")
    await _packs(hass, hass_ws_client, [{"content": "Heinz Ketchup", "quantity": 1, "unit": "pieces"}], pantry.id)
    await _packs(hass, hass_ws_client, [{"content": "Geheimer Rum", "quantity": 1, "unit": "pieces"}], bar.id)

    async def items(call):
        return {"todo.einkauf": {"items": [{"uid": "1", "summary": "Milch (2)", "status": "needs_action"}, {"uid": "2", "summary": "Geheimer Rum", "status": "needs_action"}]}}

    hass.services.async_register("todo", "get_items", items, supports_response=SupportsResponse.ONLY)
    hass.states.async_set("todo.einkauf", "2")
    stock = await async_get_stock(hass)
    stock.lists["milch"] = "todo.einkauf"
    stock.bought.append({"id": "b", "summary": "Senf", "content": "Senf"})
    check = await async_get_photo_check(hass)
    check.learn([{"read": "Yoghurt", "meant": "Skyr"}], ["Tasche"])
    check.learn((), ["Tasche"])
    calls = _fake_ai(hass, {"found": True, "items": [
        {"name": "Vollmilch", "count": 2, "box": "0,0,300,900"}, {"name": "Yoghurt", "sure": False}, {"name": "Tasche"},
        {"name": "Ketchap Heinz", "sure": False, "maybe": ["Heinz Ketchup", "Unbekannt"]}, {"name": "Senf"},
    ]})
    before = len(pack_entries(hass))
    client = await hass_client()
    resp = await client.post(PHOTO_URL, data=_form(("e.jpg", "image/jpeg", JPEG)))
    assert resp.status == HTTPStatus.OK
    data = await resp.json()
    assert data["direct"] is False and len(pack_entries(hass)) == before
    assert data["items"] == [
        {"name": "Vollmilch", "count": 2, "boxes": [[0, 0, 300, 900]], "listed": "Milch"},
        {"name": "Skyr", "count": 1, "read": "Yoghurt", "corrected": True},
        {"name": "Tasche", "count": 1, "check": True, "dropped": True},
        {"name": "Ketchap Heinz", "count": 1, "check": True, "maybe": ["Heinz Ketchup"]},
        {"name": "Senf", "count": 1, "listed": "Senf"},
    ]
    assert {"name": "Milch", "open": True} in data["expected"] and {"name": "Senf", "open": False} in data["expected"]
    assert "Geheimer Rum" in calls[0]["instructions"]  # an administrator sees it
    # receipt: the printed line decides
    check.learn([{"read": "HAFERDR. 1L", "meant": "Hafermilch", "source": "receipt"}])
    _fake_ai(hass, {"found": True, "items": [{"name": "Haferdrink", "line": "HAFERDR. 1L", "price": 1.19}, {"name": "Yoghurt"}]})
    got = (await (await client.post(RECEIPT_URL, data=_form(("b.jpg", "image/jpeg", JPEG)))).json())["items"]
    assert got == [{"name": "Hafermilch", "count": 1, "line": "HAFERDR. 1L", "price": 1.19, "read": "Haferdrink", "corrected": True}, {"name": "Yoghurt", "count": 1}]
    # without access to Genuss / Hobby neither the AI nor the answer names it – photo and receipt
    from custom_components.larder.estimate import async_get_estimator

    (await async_get_estimator(hass)).ai_everyone = True
    hass_admin_user.groups = []
    for url in (PHOTO_URL, RECEIPT_URL):
        calls = _fake_ai(hass, {"found": True, "items": [{"name": "Brot"}]})
        data = await (await client.post(url, data=_form(("e.jpg", "image/jpeg", JPEG)))).json()
        assert "Rum" not in calls[0]["instructions"] and "Rum" not in str(data), url


async def test_date_and_packs_from_the_checked_row(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    area = ar.async_get(hass).async_create("Kühlschrank")
    await _packs(hass, hass_ws_client, [{"content": "Milch", "quantity": 1, "unit": "pieces"}], area.id)
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", content="Milch", packs=3, best_before="2030-01-05"))["result"]
    assert res["best_before"] == "2030-01-05"
    assert sorted((p["best_before"] or "", p["count"]) for p in pack_entries(hass)) == [("", 1), ("2030-01-05", 3)]
    new = (await _ws(hass, hass_ws_client, type="larder/put_away", content="Kefir", packs=2, best_before="2030-01-05"))["result"]
    assert new["status"] == "unknown" and new["best_before"] == "2030-01-05"
