"""Block 113 (7.28): code review, larger points – same results with less work."""

from __future__ import annotations

from datetime import timedelta

from custom_components.larder.entries import entity_id_of, state_of, value_of
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries, pack_of, product_names, stock_overview
from custom_components.larder.text import LarderContent
from homeassistant.helpers import area_registry as ar, entity_platform
from homeassistant.util import dt as dt_util

from .test_block110 import _house, _of, _set, _undo
from .test_disposable import _ws
from .test_recipes import auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs


def _cards(hass) -> dict[str, LarderContent]:
    return {e._cc: e for p in entity_platform.async_get_platforms(hass, "larder") for e in p.entities.values() if isinstance(e, LarderContent)}


def _same(hass) -> None:
    """What every card shows is what it would work out now."""
    for entity in _cards(hass).values():
        shown = hass.states.get(entity.entity_id).attributes
        fresh = entity.extra_state_attributes
        assert {k: shown.get(k) for k in fresh} == fresh, entity.name


def _count(hass, monkeypatch) -> list[str]:
    asked: list[str] = []
    orig = LarderContent.extra_state_attributes.fget
    monkeypatch.setattr(LarderContent, "extra_state_attributes", property(lambda self: (asked.append(self._attr_native_value), orig(self))[1]))
    return asked


async def test_a_booking_works_out_only_its_product(hass, hass_ws_client, monkeypatch) -> None:
    ws = hass_ws_client
    area, best = await _house(hass, ws)
    await _packs(hass, ws, [{"content": f"Sorte {i}", "quantity": 2, "unit": "pieces"} for i in range(8)], area.id)
    # the same product at a second place: its card changes as well
    await _packs(hass, ws, [{"content": "Tomaten", "quantity": 2, "unit": "pieces"}], ar.async_get(hass).async_create("Flur").id)
    stock = await async_get_stock(hass)
    stock.log_take("Tomaten")  # the first signal of the day is for all
    await hass.async_block_till_done()
    asked = _count(hass, monkeypatch)
    stock.log_take("Tomaten", 2)
    assert sorted(asked) == ["Tomaten", "Tomaten"]
    asked.clear()
    stock.remember_price("Sorte 1", 2.5)
    stock.log_take("Tomaten")
    assert set(asked) == {"Tomaten", "Sorte 1"}  # what changed without a signal of its own comes with the next one
    asked.clear()
    stock.save_now()  # anything may have changed
    stock.announce()
    assert len(set(asked)) == 11  # and the empty container
    asked.clear()
    stock._announced_day -= timedelta(days=1)  # a new day: what counts days is worked out for all
    stock.log_take("Tomaten")
    assert len(set(asked)) == 11  # and the empty container


async def test_cards_stay_right_after_every_kind_of_booking(hass, hass_ws_client) -> None:
    ws = hass_ws_client
    area, best = await _house(hass, ws)
    await _packs(hass, ws, [{"content": n, "quantity": 5, "unit": "pieces", "product": {"package": "500 g"}} for n in ("Nudeln", "Reis", "Linsen")], area.id)
    stock = await async_get_stock(hass)
    stock.log_take("Mehl")
    await hass.async_block_till_done()

    async def check() -> None:
        await hass.async_block_till_done()
        await hass.data["larder"]["journal"].async_flush()
        await hass.async_block_till_done()
        stock.log_take("Mehl")  # any other product: brings what is still open
        _same(hass)

    res = await _set(hass, ws, "Tomaten", 2, outcome="eaten")
    await check()
    await _undo(hass, ws, res)
    await check()
    await _set(hass, ws, "Mehl", 600)
    await check()
    for change in (
        {"type": "larder/stock_min", "content": "Nudeln", "min": 6},
        {"type": "larder/take_step", "content": "Reis", "step": 2},
        {"type": "larder/product_size", "content": "Reis", "amount": 400, "unit": "g"},
        {"type": "larder/product_group", "content": "Linsen", "group": "Hülsenfrüchte"},
        {"type": "larder/product_section", "content": "Linsen", "section": "drugstore"},
        {"type": "larder/product_list", "content": "Linsen", "list": "todo.x"},
        {"type": "larder/replace_interval", "content": "Nudeln", "weeks": 3},
        {"type": "larder/replaced", "content": "Nudeln"},
        {"type": "larder/pack_take", "device_id": _of(hass, "Nudeln")[0]["device_id"], "amount": 2},
        {"type": "larder/pack_open", "device_id": _of(hass, "Reis")[0]["device_id"]},
    ):
        out = await _ws(hass, ws, **change)
        assert out["success"], (change, out)
        await check()
    for _ in range(4):
        stock.log_take("Reis")
    stock.remember_price("Reis", 1.99, store="Rewe")
    stock.unlog_take("Reis", 2, dt_util.now().date().isoformat())
    await check()


async def test_values_of_an_entry(hass, hass_ws_client) -> None:
    ws = hass_ws_client
    _area, best = await _house(hass, ws)
    cc = _of(hass, "Tomaten")[0]["cc"]
    assert value_of(hass, "date", cc, "best_before") == best
    assert state_of(hass, "text", cc, "content").attributes["brand"] == "Mutti"
    assert value_of(hass, "date", _of(hass, "Mehl")[0]["cc"], "best_before") is None  # unknown
    assert entity_id_of(hass, "text", "gone", "content") is None and value_of(hass, "text", "gone", "content") is None
    assert len(pack_entries(hass)) == 2


async def test_one_pack_and_some_products_like_all(hass, hass_ws_client) -> None:
    area, _best = await _house(hass, hass_ws_client)
    await _packs(hass, hass_ws_client, [{"content": n, "quantity": q, "unit": "pieces"} for n, q in (("Nudeln", 3), ("nudeln", 1), ("Äpfel", 2))], area.id)
    stock = await async_get_stock(hass)
    await stock.async_set_minimum("Nudeln", 5)
    await stock.async_set_minimum("Zucker", 1)
    for pack in pack_entries(hass):
        assert pack_of(hass, pack["cc"]) == pack
    assert pack_of(hass, "AAAA") is None and pack_of(hass, None) is None and pack_of(hass, "gone") is None
    everything = stock_overview(hass, stock.minimums, stock)
    assert product_names(stock, pack_entries(hass)) == [p["name"] for p in everything]
    for keys in ({"nudeln"}, {"zucker", "mehl"}, {"gone"}, set()):
        assert stock_overview(hass, stock.minimums, stock, keys) == [p for p in everything if p["key"] in keys]


def test_amounts_of_a_pack_in_one_place() -> None:
    from types import SimpleNamespace

    from custom_components.larder.weights import full_weights, held_amount, is_open, summary

    assert held_amount("grams", "120") == (120.0, "g") and held_amount("milliliters", 5) == (5.0, "ml")
    assert held_amount("pieces", "3") is None and held_amount(None, 1) is None and held_amount("grams", "unknown") is None
    assert is_open({"opened": "2026-12-01"}) == "2026-12-01" and is_open({"opened_rest": True}) is True and not is_open({})
    assert is_open({}, {"opened_rest": True}) is True and not is_open({"opened_rest": True}, {})
    stock = SimpleNamespace(tares={}, container_tares={}, size_of=lambda content, package=None: {"amount": 200, "unit": "g", "source": "package"} if package else None)
    for attrs, full in (
        ({"tare": 20, "gross": 220, "weights_entered": "tare,gross"}, 200),  # calculated from the weights
        ({"net": 250, "weights_entered": "net"}, 250),  # entered
        ({"package": "200 g", "start_amount": 180}, 200),  # the package before what it held at first
        ({"start_amount": 180}, 180),
        ({}, None),
    ):
        got = full_weights(attrs, stock=stock, content="Basil", kind="pack")["values"].get("net")
        assert got == full
        shown = summary(attrs, stock=stock, content="Basil", kind="pack", cc="x", amount=(90.0, "g"))
        assert shown.get("full_net_grams") == full and shown["left_grams"] == 90 and shown["net_grams"] == 90
        assert shown.get("opened_rest") == (True if full else None)
        assert "opened_rest" not in summary(attrs, stock=stock, content="Basil", kind="pack", cc="x", amount=(float(full or 90), "g"))


async def test_full_rest_and_opened_through_every_way(hass, hass_ws_client) -> None:
    """#472: put away, take, set, move and undo – the size of the full pack never changes."""
    ws = hass_ws_client
    await _house(hass, ws)
    other = ar.async_get(hass).async_create("Flur")

    def card() -> tuple:
        pack = _of(hass, "Mehl")[0]
        a = state_of(hass, "text", pack["cc"], "content").attributes
        return pack["measured"]["amount"], a["full_net_grams"], a["fill_level"], bool(pack["opened"])

    async def do(**msg) -> dict:
        out = await _ws(hass, ws, **msg)
        assert out["success"], out
        await hass.async_block_till_done()
        return out

    assert card() == (1000, 1000, 100, False)
    taken = await do(type="larder/shelf_take", device_id=_of(hass, "Mehl")[0]["device_id"], amount=250)
    assert card() == (750, 1000, 75, True)
    await _undo(hass, ws, taken)
    assert card() == (1000, 1000, 100, False)
    await do(type="larder/shelf_take", device_id=_of(hass, "Mehl")[0]["device_id"], amount=100)
    await _set(hass, ws, "Mehl", 500, outcome="eaten")
    assert card() == (500, 1000, 50, True)
    await do(type="larder/shelf_move", items=[{"device_id": _of(hass, "Mehl")[0]["device_id"]}], area_id=other.id)
    assert _of(hass, "Mehl")[0]["area_id"] == other.id and card() == (500, 1000, 50, True)
