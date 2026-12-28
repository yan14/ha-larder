"""Block 126 (7.41, #495): prices then and now, smaller packages, good price, the usual basket."""

from datetime import date, timedelta

import pytest

from custom_components.larder import price_trends
from custom_components.larder.const import DOMAIN
from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.leisure_log import async_get_leisure_log
from custom_components.larder.price_trends import (
    async_price_overview,
    basket,
    compare,
    offer_size,
    overview,
    points_of,
    rate,
    rate_offer,
    shrunk,
    usual_products,
)
from custom_components.larder.stock_data import async_get_stock
from homeassistant.util import dt as dt_util

from .test_block94 import _leisure
from .test_block101 import MINT
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

TODAY = date(2026, 12, 27)


def _row(ago: int, price: float, store: str | None = None, package: str | None = None, pieces: int | None = None, today: date = TODAY) -> dict:
    row = {"day": (today - timedelta(days=ago)).isoformat(), "price": price, "store": store, "package": package, "pieces": pieces}
    return {k: v for k, v in row.items() if v is not None}


def _points(*rows: tuple, own: dict | None = None) -> list[dict]:
    return points_of([_row(*r) for r in rows], own)


def test_sizes() -> None:
    assert offer_size("Butter je 250-g-Packung") == (250, "g")
    assert offer_size("Butter 200-250 g") is None and offer_size("Butter") is None
    two = _points((10, 3.0, None, "6 x 0,5 l"), (5, 2.0, None, "500 g", 2))
    assert two[0]["unit"] == (1.0, "l") and two[1]["size"] == (1000, "g")
    # the size entered by hand counts when the package says something else, and never hides a smaller package
    assert _points((10, 1.0, None, "1 kg"), own={"amount": 250, "unit": "g"})[0]["size"] == (250, "g")
    both = _points((90, 2.0, None, "500 g"), (5, 2.0, None, "450 g"), own={"amount": 450, "unit": "g"})
    assert [p["size"][0] for p in both] == [500, 450]


def test_then_and_now() -> None:
    a = compare(_points((400, 2.0, "Rewe", "200 g"), (200, 9.0, "Rewe", "200 g"), (5, 2.2, "Rewe", "250 g")), TODAY)
    assert (a["percent"], a["year"], a["basis"], a["then"]["price"]) == (-12, True, "kg", 2.0)  # per kg, not per pack
    # no price from a year ago: the oldest one, with its day
    b = compare(_points((100, 1.0), (50, 1.5), (0, 1.2)), TODAY)
    assert (b["percent"], b["year"], b["basis"], b["then"]["day"]) == (20, False, "pack", _row(100, 1)["day"])
    # the same store first; else it is said
    assert compare(_points((200, 1.0, "Aldi"), (100, 2.0, "Rewe"), (0, 2.2, "Rewe")), TODAY)["percent"] == 10
    assert compare(_points((200, 1.0, "Aldi"), (0, 2.0, "Rewe")), TODAY)["store_differs"]
    # a price from before 7.36 has no size
    assert compare(_points((100, 1.0), (0, 1.1, None, "500 g")), TODAY)["size_unknown"]


@pytest.mark.parametrize("rows", [[], [(5, 1.0)], [(20, 1.0), (0, 2.0)], [(900, 1.0), (500, 2.0)], [(100, 1.0, None, "1 kg"), (0, 1.0, None, "1 l")]])
def test_too_little_says_nothing(rows) -> None:
    assert compare(_points(*rows), TODAY) is None


def test_smaller_package() -> None:
    s = shrunk(_points((300, 2.0, "Rewe", "500 g"), (60, 2.0, "Rewe", "450 g"), (5, 2.1, "Rewe", "450 g")), TODAY)
    assert (s["less"], s["percent"], s["now"]["day"], s["then"]["amount"]) == (10, 11, _row(60, 1)["day"], 500)
    for rows in (
        [(60, 4.0, "Rewe", "1 kg"), (5, 2.2, "Rewe", "500 g")],  # another size
        [(60, 2.0, "Rewe", "500 g"), (5, 1.8, "Rewe", "450 g")],  # cheaper, too
        [(60, 2.0, "Rewe", "500 g"), (5, 2.0, "Aldi", "450 g")],  # another store, probably another brand
        [(60, 2.0, "Rewe", "450 g"), (5, 2.0, "Rewe", "500 g")],  # more in it
        [(900, 2.0, "Rewe", "500 g"), (500, 2.0, "Rewe", "450 g")],  # long ago
        [(60, 2.0, "Rewe"), (5, 2.0, "Rewe", "450 g")],
    ):
        assert shrunk(_points(*rows), TODAY) is None, rows


def test_good_price() -> None:
    points = _points((300, 2.0, "Rewe", "500 g"), (200, 1.8, "Aldi", "500 g"), (100, 2.2, "Rewe", "500 g"), (5, 1.0, "Rewe", "250 g"))
    level = lambda price, grams: rate(price, (grams, "g"), points, TODAY)["level"]  # noqa: E731
    assert [level(p, 500) for p in (1.7, 1.85, 2.0, 2.3)] == ["best", "good", "usual", "high"]
    assert level(0.99, 200) == "high"  # small pack, dear per kg
    found = rate(1.85, (500, "g"), points, TODAY)
    assert (found["usual"], found["low"], found["lowest"]["store"], found["basis"]) == (4.0, 3.6, "Aldi", "kg")
    # nothing is guessed
    assert rate(1, None, [], TODAY)["reason"] == "none"
    assert rate(1, None, points, TODAY)["reason"] == "size"
    assert rate(1, (500, "ml"), points, TODAY)["reason"] == "size"
    few = _points((300, 2.0), (5, 2.2))
    assert rate(1, None, few, TODAY)["reason"] == "few"
    assert rate(2.1, None, few, TODAY, bought=3)["level"] == "usual"  # bought often, the price rarely changed
    assert rate(1, (500, "g"), _points((900, 1.0, None, "500 g")), TODAY)["reason"] == "none"


def _buys(name: str, *ago: int, packs: float = 1, price: float | None = 1.0) -> list[dict]:
    noon = dt_util.now().replace(hour=12)
    return [{"product": name, "ts": (noon - timedelta(days=n)).isoformat(), "packs": packs, **({"price": price} if price else {})} for n in ago]


def test_basket() -> None:
    today = dt_util.now().date()
    buys = [b for n in ("A", "B", "C", "D") for b in _buys(n, 300, 200, 100, 10)] + _buys("Einmal", 5) + _buys("Zurück", 9, 8, 7) + _buys("Zurück", 6, packs=-3)
    products, days = usual_products(buys, today)
    assert days == 300 and "zurück" not in products and products["einmal"]["days"] == 1
    old = {"a": (2.0, "500 g"), "b": (1.0, None), "c": (1.0, None)}
    prices = {k: points_of([_row(400, p, "Rewe", s, today=today), _row(10, p * 1.5, "Aldi", s and "250 g", today=today)]) for k, (p, s) in old.items()}
    found = basket(products, prices, today)
    assert (found["count"], found["priced"], found["missing"]) == (4, 3, ["D"])
    each = 4 / 300 * 30.4
    assert found["total"] == pytest.approx(6 * each, abs=0.01)
    # A: 250 g cost 3.00 today and 1.00 back then
    assert found["earlier"]["months"] == 12 and found["earlier"]["then"] == pytest.approx(3 * each, abs=0.01) and found["earlier"]["percent"] == 100
    assert [(s["store"], s["known"], s.get("compared")) for s in found["stores"]] == [("Aldi", 3, None)]  # Rewe: more than a year ago
    assert basket(products, {"a": prices["a"]}, today) is None


def test_stores_and_changes() -> None:
    products = {k: {"name": k.upper(), "per_month": 1.0, "days": 5, "priced": 5} for k in "abc"}
    prices = {k: _points((60, 2.0, "Rewe"), (50, 1.0, "Aldi"), (5, 2.2, "Rewe")) for k in "abc"}
    out = overview({k: k.upper() for k in "abc"}, prices, products, TODAY)
    assert [(s["store"], s["here"], s["elsewhere"], s["percent"]) for s in out["basket"]["stores"]] == [("Aldi", 3.0, 6.6, -55), ("Rewe", 6.6, 3.0, 120)]
    assert [(m["name"], m["percent"]) for m in out["up"]] == [("A", 10), ("B", 10), ("C", 10)] and not out["down"] and out["known"] == 3


async def test_in_home_assistant(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    stock = await async_get_stock(hass)
    today = dt_util.now().date()
    for ago, price in ((300, 2.0), (200, 1.8), (100, 2.2), (0, 2.2)):
        stock.price_log.add("senf", (today - timedelta(days=ago)).isoformat(), price, "Rewe", "250 ml")
    trend = (await _ws(hass, hass_ws_client, type="larder/product_history", content="Senf"))["result"]["trend"]
    assert len(trend["points"]) == 3 and trend["basis"] == "l" and trend["compare"]["percent"] == 10
    ask = lambda **kw: _ws(hass, hass_ws_client, type="larder/price_check", content="senf", **kw)  # noqa: E731
    assert (await ask())["result"] == {"known": 3, "size": {"amount": 250, "unit": "ml"}}
    assert (await ask(price=1.5))["result"]["level"] == "best"  # the usual size
    assert (await ask(price=1.5, package="200 ml"))["result"]["level"] == "good"
    assert (await ask(price=1.5, package="groß"))["result"]["reason"] == "unread"
    offer = {"title": "Senf 250 ml", "shop": "Lidl", "price": 1.49}
    assert rate_offer(hass, stock, "Senf", offer, today)["rating"]["level"] == "best" and "rating" not in offer
    assert rate_offer(hass, stock, "Senf", {**offer, "title": "Senf"}, today).get("rating") is None

    (await async_get_estimator(hass)).feature_prices = False
    assert (await ask(price=1.5))["result"] == {"off": True}
    assert (await _ws(hass, hass_ws_client, type="larder/price_overview"))["result"] == {"off": True}
    assert "trend" not in (await _ws(hass, hass_ws_client, type="larder/product_history", content="Senf"))["result"]
    assert "rating" not in rate_offer(hass, stock, "Senf", offer, today)


async def test_leisure_is_not_in_the_overview(hass, hass_ws_client) -> None:
    await _leisure(hass, hass_ws_client)
    stock = await async_get_stock(hass)
    today = dt_util.now().date()
    log = await async_get_leisure_log(hass)
    log.buys = _buys("Senf", 100, 50, 0)
    for name in ("senf", MINT.casefold()):
        for ago, price in ((100, 1.0), (0, 2.0)):
            stock.price_log.add(name, (today - timedelta(days=ago)).isoformat(), price)
    found = await async_price_overview(hass)
    assert [m["name"] for m in found["up"]] == ["Senf"] and found["known"] == 1 and found["basket"] is None
    assert MINT not in str(found) and DOMAIN in hass.data


def test_a_gift_or_an_empty_size_is_no_price() -> None:
    """7.46 (#499): one such row must not take the whole overview away."""
    today = date(2026, 12, 1)
    rows = [{"day": "2025-11-20", "price": 0}, {"day": "2025-11-25", "price": 1.0, "package": "0 g"}, {"day": "2026-11-25", "price": 1.5, "package": "200 g"}]
    points = price_trends.points_of(rows)
    assert [p["price"] for p in points] == [1.0, 1.5] and "size" not in points[0]
    price_trends.overview({"a": "A"}, {"a": points}, {}, today)
    assert price_trends.points_of([{"day": "2026-11-25", "price": 1.5}], {"amount": 0, "unit": "g"})[0].get("size") is None
