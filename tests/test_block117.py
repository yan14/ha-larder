"""Block 117 (7.32, #484): ticks made up for after a lost connection."""

from __future__ import annotations

from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant

from .test_block29 import _list
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


async def _start(hass: HomeAssistant, hass_ws_client):
    todo = await _list(hass)
    entry = await _setup(hass, "AAAA")
    await _options(hass, entry, todo_entity="todo.einkaufen")
    await _packs(hass, hass_ws_client, [{"content": "Senf", "quantity": 1}])
    await _ws(hass, hass_ws_client, type="larder/shopping_add", item="Senf")
    items = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]["items"]
    item = next(i for i in items if i["summary"].startswith("Senf"))
    return todo, {"list": item["list"], "uid": item["uid"], "summary": item["summary"]}


def _count(hass: HomeAssistant) -> int:
    return sum(p["count"] for p in pack_entries(hass) if p["content"] == "Senf")


async def test_late_ticks_are_never_booked_twice(hass: HomeAssistant, hass_ws_client) -> None:
    todo, tick = await _start(hass, hass_ws_client)
    res = await _ws(hass, hass_ws_client, type="larder/shopping_check", **tick, late=True, request_id="a")
    assert res["result"]["status"] == "added" and _count(hass) == 2
    # the answer got lost and Home Assistant was restarted meanwhile (its list of request ids is empty)
    hass.data["larder"].pop("requests", None)
    res = await _ws(hass, hass_ws_client, type="larder/shopping_check", **tick, late=True, request_id="a")
    assert res["result"] == {"status": "already", "name": "Senf"} and _count(hass) == 2
    # somebody else's tick is the same; an item struck off meanwhile is named
    res = await _ws(hass, hass_ws_client, type="larder/shopping_check", **{**tick, "uid": "nope"}, late=True, request_id="b")
    assert res["result"] == {"status": "gone", "name": "Senf"} and _count(hass) == 2
    # a list that is not there: an error, not a silent loss
    res = await _ws(hass, hass_ws_client, type="larder/shopping_check", **{**tick, "list": "todo.weg"}, late=True, request_id="c")
    assert not res["success"]


async def test_a_tick_taken_back_is_undone_once_if_it_arrived(hass: HomeAssistant, hass_ws_client) -> None:
    todo, tick = await _start(hass, hass_ws_client)
    # never arrived: asking books nothing
    res = await _ws(hass, hass_ws_client, type="larder/shopping_check", **tick, probe=True, request_id="x")
    assert res["result"]["status"] == "open" and _count(hass) == 1
    # arrived without an answer: the same id tells what was booked, and undoing it twice takes one pack only
    await _ws(hass, hass_ws_client, type="larder/shopping_check", **tick, late=True, request_id="y")
    assert _count(hass) == 2
    booked = (await _ws(hass, hass_ws_client, type="larder/shopping_check", **tick, probe=True, request_id="y"))["result"]
    assert booked["status"] == "added"
    for _ in range(2):
        res = await _ws(hass, hass_ws_client, type="larder/shopping_undo", list=tick["list"], uid=tick["uid"], device_id=booked["device_id"], added=1, request_id="y-u")
        assert res["success"]
    assert _count(hass) == 1 and any(s.startswith("Senf") for s in todo.open())


async def test_a_normal_tick_is_unchanged(hass: HomeAssistant, hass_ws_client) -> None:
    _todo, tick = await _start(hass, hass_ws_client)
    res = await _ws(hass, hass_ws_client, type="larder/shopping_check", **tick)
    assert res["result"]["status"] == "added" and _count(hass) == 2
