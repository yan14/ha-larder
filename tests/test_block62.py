"""Tests block 62 (6.16): journal of all bookings (#262), unused features hidden (#263), pieces per pack (#292)."""

from datetime import timedelta

from pytest_homeassistant_custom_component.common import async_fire_time_changed

from custom_components.larder.history import async_get_history
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, entity_registry as er
from homeassistant.util import dt as dt_util

from .test_ai_estimate import auto_enable_custom_integrations  # noqa: F401
from .test_recipes import _setup


async def _ws(hass, client, **msg):
    _ws.n = getattr(_ws, "n", 0) + 1
    await client.send_json({"id": _ws.n, **msg})
    return await client.receive_json()


def _pack(hass, content):
    return next(p for p in pack_entries(hass) if p["content"] == content)


async def test_journal_books_and_undoes(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    areas = ar.async_get(hass)
    cellar, kitchen = areas.async_create("Keller"), areas.async_create("Küche")
    client = await hass_ws_client(hass)
    res = await _ws(hass, client, type="larder/create_items", kind="pack", area_id=cellar.id, items=[{"content": "Ketchup", "quantity": 3, "unit": "pieces"}])
    assert res["success"], res
    await hass.async_block_till_done()
    device_id = res["result"]["items"][0]["device_id"]
    assert (await _ws(hass, client, type="larder/pack_take", device_id=device_id, outcome="thrown"))["success"]
    assert (await _ws(hass, client, type="larder/pack_move", device_id=device_id, count=1, area_id=kitchen.id))["success"]
    await hass.async_block_till_done()

    journal = (await _ws(hass, client, type="larder/journal"))["result"]
    records = [r for r in journal["records"] if r["content"] == "Ketchup"]
    assert [(r["kind"], r["n"]) for r in records] == [("moved", 1), ("thrown", 1), ("added", 3)]
    moved, thrown, added = records
    assert added["to"]["area"] == "Keller" and added["user"] == hass_admin_user.name
    assert moved["from"]["area"] == "Keller" and moved["to"]["area"] == "Küche"
    assert {u["name"] for u in journal["users"]} == {hass_admin_user.name}
    assert {a["name"] for a in journal["areas"]} >= {"Keller", "Küche"}
    assert [r["kind"] for r in (await _ws(hass, client, type="larder/journal", kind="moved"))["result"]["records"]] == ["moved"]
    assert {r["kind"] for r in (await _ws(hass, client, type="larder/journal", area_id=kitchen.id))["result"]["records"]} == {"moved"}

    # the older booking cannot be undone while a later one changed the entry
    assert not thrown["can_undo"] and moved["can_undo"]
    assert not (await _ws(hass, client, type="larder/journal_undo", record_id=thrown["id"]))["success"]
    undo = await _ws(hass, client, type="larder/journal_undo", record_id=moved["id"])
    assert undo["success"], undo
    await hass.async_block_till_done()
    assert sorted((p["count"], p["area_id"]) for p in pack_entries(hass) if p["content"] == "Ketchup") == [(2, cellar.id)]
    thrown = next(r for r in (await _ws(hass, client, type="larder/journal"))["result"]["records"] if r["id"] == thrown["id"])
    assert thrown["can_undo"]
    history = await async_get_history(hass)
    assert any(r["content"] == "Ketchup" and r["outcome"] == "thrown" for r in history.list())
    assert (await _ws(hass, client, type="larder/journal_undo", record_id=thrown["id"]))["success"]
    await hass.async_block_till_done()
    assert _pack(hass, "Ketchup")["count"] == 3
    assert not any(r["content"] == "Ketchup" for r in history.list())
    stock = await async_get_stock(hass)
    assert not [t for t in stock.takes if t["key"] == "ketchup"]
    # undone bookings stay in the journal, marked, and the undo itself is no booking
    records = [r for r in (await _ws(hass, client, type="larder/journal"))["result"]["records"] if r["content"] == "Ketchup"]
    assert [(r["kind"], bool(r.get("undone"))) for r in records] == [("moved", True), ("thrown", True), ("added", False)]


async def test_journal_undo_brings_back_the_last_pack(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass)
    res = await _ws(hass, client, type="larder/create_items", kind="pack", items=[{"content": "Senf", "quantity": 1, "unit": "pieces", "product": {"brand": "Develey"}}])
    device_id = res["result"]["items"][0]["device_id"]
    await hass.async_block_till_done()
    assert (await _ws(hass, client, type="larder/pack_take", device_id=device_id, outcome="eaten"))["success"]
    await hass.async_block_till_done()
    assert not [p for p in pack_entries(hass) if p["content"] == "Senf"]
    eaten = next(r for r in (await _ws(hass, client, type="larder/journal"))["result"]["records"] if r["content"] == "Senf")
    assert eaten["kind"] == "eaten" and eaten["n"] == 1 and eaten["can_undo"]
    assert (await _ws(hass, client, type="larder/journal_undo", record_id=eaten["id"]))["success"]
    await hass.async_block_till_done()
    back = _pack(hass, "Senf")
    assert back["count"] == 1 and back["brand"] == "Develey"


async def test_journal_watches_services_without_a_scope(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass)
    await _ws(hass, client, type="larder/create_items", kind="pack", items=[{"content": "Erbsen", "quantity": 4, "unit": "pieces"}])
    await hass.async_block_till_done()
    cc = _pack(hass, "Erbsen")["cc"]
    entity_id = er.async_get(hass).async_get_entity_id("number", "larder", f"{cc}_portions")
    await hass.services.async_call("number", "set_value", {"entity_id": entity_id, "value": 2}, blocking=True)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()
    records = [r for r in (await _ws(hass, client, type="larder/journal"))["result"]["records"] if r["content"] == "Erbsen"]
    assert [(r["kind"], r["n"]) for r in records] == [("taken", 2), ("added", 4)]


async def test_pieces_per_pack_when_adding(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass)
    res = await _ws(hass, client, type="larder/create_items", kind="pack", items=[{"content": "Kinderriegel", "quantity": 2, "pack_size": 5}])
    assert res["success"], res
    await hass.async_block_till_done()
    pack = _pack(hass, "Kinderriegel")
    assert pack["count"] == 10 and pack["pack_size"] == 5
    stock = await async_get_stock(hass)
    assert stock.recent[0]["product"]["pack_size"] == 5
    # the receipt: a new product with its pieces per pack
    res = await _ws(hass, client, type="larder/receipt_add", items=[{"content": "Wasser still", "quantity": 1, "unit": "pieces", "pack_size": 6}])
    assert res["success"], res
    await hass.async_block_till_done()
    assert _pack(hass, "Wasser still")["count"] == 6


async def test_features_switched_off(hass: HomeAssistant, hass_ws_client) -> None:
    from custom_components.larder.const import FEATURES
    from custom_components.larder.expiry import collect_expiring
    from custom_components.larder.plan import async_get_plan

    from .test_recipes import _options

    entry = await _setup(hass, "AAAA")
    client = await hass_ws_client(hass)
    soon = (dt_util.now().date() + timedelta(days=5)).isoformat()
    res = await _ws(hass, client, type="larder/create_items", kind="medicine", items=[{"content": "Ibuprofen", "best_before": soon}])
    assert res["success"], res
    await hass.async_block_till_done()
    assert [i["content"] for i in collect_expiring(hass, None, medicines=True)] == ["Ibuprofen"]
    settings = (await _ws(hass, client, type="larder/settings"))["result"]
    assert settings["features"] == {**dict.fromkeys(FEATURES, True), "pets": False, "label_print": False, "people": False}

    await _options(hass, entry, feature_medicines=False, feature_meal_plan=False, feature_prices=False)
    settings = (await _ws(hass, client, type="larder/settings"))["result"]
    assert settings["features"] == {**dict.fromkeys(FEATURES, True), "medicines": False, "meal_plan": False, "prices": False, "pets": False, "label_print": False, "people": False}
    # no reminders for what is switched off; the data stays
    assert collect_expiring(hass, None, medicines=True) == []
    assert _pack(hass, "Ibuprofen")
    assert (await async_get_plan(hass)).thaw_items() == []
