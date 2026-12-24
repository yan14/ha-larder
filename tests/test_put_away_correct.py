"""7.19.1: correcting the put away lists – delete, one less, the right name, undo."""

from custom_components.larder.history import async_get_history
from custom_components.larder.journal import async_get_journal
from custom_components.larder.leisure_log import async_get_leisure_log
from custom_components.larder.spending import async_spending
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant

from .test_block29 import _list
from .test_block94 import _packs
from .test_block101 import _settle
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401


async def _recent(hass, client):
    return {r["content"]: r for r in (await _ws(hass, client, type="larder/put_away_recent"))["result"]["rows"]}


async def test_delete_leaves_no_trace_and_can_be_undone(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    events = []
    hass.bus.async_listen("larder_put_away", lambda e: events.append(e.data["product"]))
    await _packs(hass, hass_ws_client, [{"content": "Milch", "quantity": 1, "unit": "pieces", "product": {"price": 1.5}}], None)
    await _settle(hass)
    stock, log = await async_get_stock(hass), await async_get_leisure_log(hass)
    for _ in range(3):
        res = (await _ws(hass, hass_ws_client, type="larder/put_away", content="Milch"))["result"]
    await _settle(hass)
    assert res["count"] == 4 and (await async_spending(hass))["month"]["total"] == 6
    hass_admin_user.groups = []  # everyone in the household
    # one less, then all that was put away just now: the old pack stays
    gone = (await _ws(hass, hass_ws_client, type="larder/put_away_remove", device_id=res["device_id"], count=1))["result"]
    assert gone["removed"] == 1 and gone["left"] == 3
    await _settle(hass)
    await _ws(hass, hass_ws_client, type="larder/put_away_remove", device_id=res["device_id"], count=2)
    await _settle(hass)
    assert [p["count"] for p in pack_entries(hass)] == [1] and (await async_spending(hass))["month"]["total"] == 1.5
    assert stock.takes == [] and log.entries == [] and (await async_get_history(hass)).records == []
    journal = await async_get_journal(hass)
    assert [r["kind"] for r in journal.records][-2:] == ["removed", "removed"]
    # all of it, and undo as the person who did it
    await _ws(hass, hass_ws_client, type="larder/put_away_remove", device_id=res["device_id"])
    assert pack_entries(hass) == [] and "Milch" not in await _recent(hass, hass_ws_client)
    assert not any(r["content"] == "Milch" for r in stock.recent)
    assert (await _ws(hass, hass_ws_client, type="larder/undo_recent"))["success"]
    await _settle(hass)
    assert [(p["content"], p["count"]) for p in pack_entries(hass)] == [("Milch", 1)]
    assert "Milch" in await _recent(hass, hass_ws_client) and (await async_spending(hass))["month"]["total"] == 1.5
    assert (await _ws(hass, hass_ws_client, type="larder/put_away_remove", device_id="nope"))["result"]["removed"] == 0


async def test_wrongly_ticked_item_is_open_again(hass: HomeAssistant, hass_ws_client) -> None:
    entry = await _setup(hass, "AAAA")
    todo = await _list(hass)
    await _options(hass, entry or hass.config_entries.async_entries("larder")[0], todo_entity="todo.einkaufen")
    await _packs(hass, hass_ws_client, [{"content": "Senf", "quantity": 1, "unit": "pieces", "product": {}}], None)
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": "Senf"}, blocking=True)
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", content="Senf"))["result"]
    assert res["ticked"] == ["Senf"]
    gone = (await _ws(hass, hass_ws_client, type="larder/put_away_remove", device_id=res["device_id"], count=1, ticked=res["ticked"]))["result"]
    assert gone["reopened"] == 1
    items = await hass.services.async_call("todo", "get_items", {"entity_id": "todo.einkaufen", "status": "needs_action"}, blocking=True, return_response=True)
    assert "Senf" in [i["summary"] for i in items["todo.einkaufen"]["items"]]
    assert todo is None or todo is not False


async def test_rename_only_what_was_put_away(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [{"content": "Quark", "quantity": 2, "unit": "pieces", "product": {"brand": "Milram", "ean": "4006381333931"}}], None)
    await _settle(hass)
    res = (await _ws(hass, hass_ws_client, type="larder/put_away", content="Quark"))["result"]
    new = (await _ws(hass, hass_ws_client, type="larder/put_away_rename", device_id=res["device_id"], content=" Skyr  natur ", count=1))["result"]
    packs = {p["content"]: p for p in pack_entries(hass)}
    assert packs["Quark"]["count"] == 2 and packs["Skyr natur"]["count"] == 1 and packs["Skyr natur"]["device_id"] == new["device_id"]
    assert not packs["Skyr natur"]["brand"] and not packs["Skyr natur"].get("ean")
    await _settle(hass)
    assert "Skyr natur" in await _recent(hass, hass_ws_client) and (await async_get_stock(hass)).takes == []
    # the whole entry: just the name
    same = (await _ws(hass, hass_ws_client, type="larder/put_away_rename", device_id=new["device_id"], content="Skyr", count=1))["result"]
    assert same["device_id"] == new["device_id"] and "Skyr" in {p["content"] for p in pack_entries(hass)}
    assert (await _ws(hass, hass_ws_client, type="larder/put_away_rename", device_id="nope", content="x", count=1))["error"]["code"] == "rename_failed"
