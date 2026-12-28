"""What your own prices say (7.41, #495): then and now, smaller packages, a good price, the usual basket.

Everything comes from the price log (`price_log`, 7.36): one entry per change of a price, with the store and the size of
the pack. Averages of others (Open Prices) are never in there. The rules:

* **Unit price first.** Two prices are compared per kg, litre or piece when the size of both packs is known. When neither
  is known, or only one (prices from before 7.36 have none), they are compared per pack, and the answer says so.
* **Then and now:** the newest price with the one a year before (at most half a year older than that), else with the oldest
  one known; at least four weeks apart, the same store when there is one. The day of both is always named.
* **Good price?** against the last two years; with fewer than three prices or purchases there is no verdict.
* What is missing is named and never made up.
"""

from __future__ import annotations

from collections.abc import Iterable
from datetime import date, timedelta
import re
from statistics import median
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .const import DATA_STOCK, DOMAIN, KIND_HOUSEHOLD, KIND_PACK
from .days import local_day
from .journal import journal_user
from .keys import product_key, store_key
from .product_units import parse_size

YEAR = 365
MIN_SPAN = 28  # days between two prices worth comparing
RECENT = 180  # the newest price of a big change is at most this old
ENOUGH = 3
RATE_DAYS = 2 * YEAR
MOVED = 5  # percent
MOVERS = 5
SHRUNK_FROM = 0.65  # less than this of the old size is another size, not a smaller package
BASKET_MAX = 40
BASKET_BACK = (12, 9, 6, 3)  # months
_PER = {"g": ("kg", 1000), "ml": ("l", 1000), "pcs": ("piece", 1)}
_RANGE = re.compile(r"\d\s*[-–/]\s*\d")
Size = tuple[float, str]


def _date(value: Any) -> date | None:
    try:
        return date.fromisoformat(str(value))
    except ValueError:
        return None


def offer_size(title: str) -> Size | None:
    """The size in the title of an offer ("je 250-g-Packung"); "200-250 g" is none."""
    return None if _RANGE.search(title) else parse_size(re.sub(r"(?<=\d)[-–](?=[a-zA-Z])", " ", title))


def unit_of(price: float, size: Size | None) -> tuple[float, str] | None:
    """(price per kg, litre or piece, "kg" | "l" | "piece")"""
    if not size or not size[0]:
        return None
    per, factor = _PER[size[1]]
    return price / size[0] * factor, per


def points_of(rows: Iterable[dict[str, Any]], own: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    """The prices of a product, oldest first, each with `date` and – when known – `size` and `unit`.

    `own`: the size entered by hand. It counts for every price when the text on the package says something else.
    """
    points = [{**r, "date": day, "price": float(r["price"])} for r in rows if (day := _date(r.get("day"))) and r.get("price")]  # 7.46: a price of 0 (a gift) is none to compare with
    points.sort(key=lambda p: p["date"])
    read = [parse_size(p.get("package")) for p in points]
    mine = (float(own["amount"]), own["unit"]) if own and own.get("amount") and own.get("unit") in _PER else None
    trust = mine is None or next((s for s in reversed(read) if s), None) == mine
    for point, size in zip(points, read, strict=True):
        found = size if trust else mine
        if found and found[0] > 0:
            point["size"] = (found[0] * max(1, int(point.get("pieces") or 1)), found[1])
            point["unit"] = unit_of(point["price"], point["size"])
    return points


def _same_store(a: dict[str, Any], b: dict[str, Any]) -> bool:
    one, two = store_key(a.get("store")), store_key(b.get("store"))
    return not one or not two or one == two


def _pair(old: dict[str, Any], new: dict[str, Any]) -> tuple[float, float, str, bool] | None:
    """(then, now, basis, was a size unknown?) – None when kg and litres meet."""
    one, two = old.get("unit"), new.get("unit")
    if one and two:
        return (one[0], two[0], one[1], False) if one[1] == two[1] else None
    return old["price"], new["price"], "pack", bool(one or two)


def _shown(point: dict[str, Any]) -> dict[str, Any]:
    out = {k: point[k] for k in ("day", "price", "store", "package", "pieces") if point.get(k)}
    if unit := point.get("unit"):
        out.update({"unit_price": round(unit[0], 2), "per": unit[1]})
    return out


def compare(points: list[dict[str, Any]], today: date) -> dict[str, Any] | None:
    """The newest price with the one a year ago, else with the oldest one known."""
    if len(points) < 2 or (today - (new := points[-1])["date"]).days > YEAR:
        return None
    target = today - timedelta(days=YEAR)
    before = [p for p in points if (new["date"] - p["date"]).days >= MIN_SPAN]
    before = [p for p in before if _same_store(p, new)] or before
    old = next((p for p in reversed(before) if target - timedelta(days=RECENT) <= p["date"] <= target), None)
    year = old is not None
    old = old or next((p for p in before if p["date"] > target), before[-1] if before else None)
    if old is None or (found := _pair(old, new)) is None:
        return None
    then, now, basis, unsure = found
    return {
        "percent": round((now / then - 1) * 100),
        "year": year,
        "basis": basis,
        "then": _shown(old),
        "now": _shown(new),
        **({"size_unknown": True} if unsure else {}),
        **({"store_differs": True} if not _same_store(old, new) else {}),
    }


def shrunk(points: list[dict[str, Any]], today: date) -> dict[str, Any] | None:
    """Less in it for a similar price (or more): the last change of the size, within a year, in the same store."""
    if not points or not (new := points[-1]).get("size"):
        return None
    first = new
    for old in reversed(points[:-1]):
        if not old.get("size") or old["size"][1] != new["size"][1]:
            continue
        if old["size"][0] == new["size"][0]:
            first = old
            continue
        share = new["size"][0] / old["size"][0]
        if not SHRUNK_FROM <= share < 0.995 or first["price"] < 0.95 * old["price"] or not _same_store(old, first):
            return None
        if (today - first["date"]).days > YEAR:
            return None
        if (percent := round((first["unit"][0] / old["unit"][0] - 1) * 100)) < 1:
            return None
        return {
            "then": {**_shown(old), "amount": old["size"][0], "unit": old["size"][1]},
            "now": {**_shown(first), "amount": new["size"][0], "unit": new["size"][1]},
            "less": round((1 - share) * 100),
            "percent": percent,
        }
    return None


def rate(price: float, size: Size | None, points: list[dict[str, Any]], today: date, bought: int = 0) -> dict[str, Any]:
    """{"level": best | good | usual | high | unknown, …}; `bought`: on how many days it was bought with a price."""
    recent = [p for p in points if (today - p["date"]).days <= RATE_DAYS]
    if not recent:
        return {"level": "unknown", "reason": "none"}
    asked = unit_of(price, size)
    sized = [p for p in recent if asked and p.get("unit") and p["unit"][1] == asked[1]]
    known = next((p["size"] for p in reversed(recent) if p.get("size")), None)
    if sized and (len(sized) >= ENOUGH or len(sized) == len(recent)):
        rows, basis = [(p["unit"][0], p) for p in sized], asked[1]
        value = asked[0]
    elif size == known:  # the same pack as always, or no size known at all
        rows, basis, value = [(p["price"], p) for p in recent], "pack", price
    else:
        return {"level": "unknown", "reason": "size", "last": _shown(recent[-1])}
    low, lowest = min(rows, key=lambda r: r[0])
    usual = median(r[0] for r in rows)
    out: dict[str, Any] = {
        "basis": basis, "value": round(value, 2), "usual": round(usual, 2), "low": round(low, 2), "lowest": _shown(lowest),
        "last": _shown(recent[-1]), "count": len(rows), "percent": round((value / usual - 1) * 100),
    }
    if max(len(rows), bought) < ENOUGH:
        return {**out, "level": "unknown", "reason": "few"}
    if value <= low * 1.005 and value < usual * 0.97:
        level = "best"
    elif value <= usual * 0.95:
        level = "good"
    else:
        level = "usual" if value <= usual * 1.05 else "high"
    return {**out, "level": level}


# ----- the usual basket -----


def usual_products(buys: list[dict[str, Any]], today: date) -> tuple[dict[str, dict[str, Any]], int]:
    """What was bought on at least three days of the last year: {key: {name, packs per month}}, and over how many days."""
    found: dict[str, dict[str, Any]] = {}
    first = today
    for buy in buys:
        if (day := local_day(buy.get("ts"))) is None or not 0 <= (today - day).days <= YEAR:
            continue
        first = min(first, day)
        row = found.setdefault(product_key(buy["product"]), {"name": buy["product"], "packs": 0.0, "days": set(), "priced": set()})
        packs = float(buy.get("packs") or 1)
        row["packs"] += packs
        if packs > 0:
            row["days"].add(day)
            if buy.get("price") and not buy.get("est"):
                row["priced"].add(day)
    span = max(MIN_SPAN, (today - first).days)
    return (
        {
            k: {"name": r["name"], "per_month": r["packs"] / span * 30.4, "days": len(r["days"]), "priced": len(r["priced"])}
            for k, r in found.items() if r["packs"] > 0
        },
        span,
    )


def _cost(point: dict[str, Any], like: dict[str, Any]) -> float:
    """What the pack of today (`like`) costs at another price: the same amount, not the same number of packs."""
    if (pair := _pair(point, like)) and pair[2] != "pack" and like.get("unit"):
        return like["price"] * pair[0] / pair[1]
    return point["price"]


def _in_force(points: list[dict[str, Any]], day: date) -> dict[str, Any] | None:
    return next((p for p in reversed(points) if timedelta(0) <= day - p["date"] <= timedelta(days=YEAR)), None)


def basket(products: dict[str, dict[str, Any]], prices: dict[str, list[dict[str, Any]]], today: date) -> dict[str, Any] | None:
    """What a usual month costs today, what it cost earlier, and store by store – only with the prices there are."""
    usual = {k: p for k, p in products.items() if p["days"] >= ENOUGH}
    now = {k: points for k in usual if (points := prices.get(k)) and _in_force(points, today)}
    if len(now) < ENOUGH:
        return None
    month = {k: usual[k]["per_month"] * points[-1]["price"] for k, points in now.items()}
    keys = sorted(now, key=lambda k: -month[k])[:BASKET_MAX]
    out: dict[str, Any] = {
        "count": len(usual),
        "priced": len(keys),
        "total": round(sum(month[k] for k in keys), 2),
        "missing": sorted((usual[k]["name"] for k in usual if k not in now), key=str.casefold),
    }
    for months in BASKET_BACK:
        day = today - timedelta(days=round(months * YEAR / 12))
        then = {k: p for k in keys if (p := _in_force(now[k], day))}
        if len(then) < ENOUGH or len(then) * 2 < len(keys):
            continue
        was = sum(usual[k]["per_month"] * _cost(p, now[k][-1]) for k, p in then.items())
        same = sum(month[k] for k in then)
        out["earlier"] = {
            "months": months, "day": day.isoformat(), "count": len(then), "then": round(was, 2), "now": round(same, 2),
            "percent": round((same / was - 1) * 100),
            "size_unknown": sum(1 for k, p in then.items() if (pair := _pair(p, now[k][-1])) is None or pair[3]),
        }
        break
    out["stores"] = _stores(keys, usual, now, today)
    return out


def _stores(keys: list[str], usual: dict[str, dict[str, Any]], now: dict[str, list[dict[str, Any]]], today: date) -> list[dict[str, Any]]:
    """Each store against the average of the others, for the products with a price in both."""
    at: dict[str, dict[str, dict[str, Any]]] = {}  # store → product → its newest price there
    names: dict[str, str] = {}
    for key in keys:
        for point in now[key]:
            if (skey := store_key(point.get("store"))) and (today - point["date"]).days <= YEAR:
                at.setdefault(skey, {})[key] = point
                names[skey] = point["store"]
    out = []
    for skey, here in at.items():
        both = {k: [at[s][k] for s in at if s != skey and k in at[s]] for k in here}
        both = {k: others for k, others in both.items() if others}
        row: dict[str, Any] = {"store": names[skey], "known": len(here), "of": len(keys)}
        if len(both) >= ENOUGH:
            row["compared"] = len(both)
            row["here"] = round(sum(usual[k]["per_month"] * _cost(here[k], now[k][-1]) for k in both), 2)
            row["elsewhere"] = round(sum(usual[k]["per_month"] * sum(_cost(p, now[k][-1]) for p in o) / len(o) for k, o in both.items()), 2)
            row["percent"] = round((row["here"] / row["elsewhere"] - 1) * 100)
        out.append(row)
    return sorted(out, key=lambda r: (r.get("percent") is None, r.get("percent") or 0, -r["known"], r["store"].casefold()))


def overview(names: dict[str, str], prices: dict[str, list[dict[str, Any]]], products: dict[str, dict[str, Any]], today: date) -> dict[str, Any]:
    """The biggest changes, smaller packages and the basket. `names`: the products that may be shown."""
    moved, less = [], []
    for key, name in names.items():
        points = prices.get(key) or []
        if (change := compare(points, today)) and not change.get("store_differs") and abs(change["percent"]) >= MOVED:
            if (today - points[-1]["date"]).days <= RECENT:
                moved.append({"name": name, **change})
        if small := shrunk(points, today):
            less.append({"name": name, **small})
    up = sorted((m for m in moved if m["percent"] > 0), key=lambda m: (-m["percent"], m["name"].casefold()))
    down = sorted((m for m in moved if m["percent"] < 0), key=lambda m: (m["percent"], m["name"].casefold()))
    return {
        "known": sum(1 for k in names if prices.get(k)),
        "up": up[:MOVERS],
        "down": down[:MOVERS],
        "smaller": sorted(less, key=lambda s: (-s["percent"], s["name"].casefold())),
        "basket": basket({k: p for k, p in products.items() if k in names}, prices, today),
    }


# ----- in Home Assistant -----


def product_points(stock: Any, content: str) -> list[dict[str, Any]]:
    key = product_key(content)
    return points_of(stock.price_log.prices.get(key) or [], stock.sizes.get(key))


def _bought_days(hass: HomeAssistant, key: str, today: date) -> int:
    log = hass.data.get(DOMAIN, {}).get("leisure_log")
    mine = [b for b in getattr(log, "buys", []) if product_key(b["product"]) == key]
    return (usual_products(mine, today)[0].get(key) or {}).get("priced", 0)


def product_trend(hass: HomeAssistant, stock: Any, content: str, today: date) -> dict[str, Any] | None:
    """For the product view; None while prices are switched off or nothing is known."""
    from .estimate import feature_on  # noqa: PLC0415

    if not feature_on(hass, "prices") or not (points := product_points(stock, content)):
        return None
    newest = {p["unit"][1] for p in points if p.get("unit")}
    return {
        "points": [_shown(p) for p in points],
        # the curve: per kg, litre or piece when every price has it, else per pack
        "basis": newest.pop() if len(newest) == 1 and all(p.get("unit") for p in points) else "pack",
        "compare": compare(points, today),
        "smaller": shrunk(points, today),
    }


def rate_offer(hass: HomeAssistant, stock: Any, content: str, offer: dict[str, Any], today: date) -> dict[str, Any]:
    """The offer with `rating` – a new dictionary, the same offer can belong to several products."""
    from .estimate import feature_on  # noqa: PLC0415

    if not offer.get("price") or not feature_on(hass, "prices"):
        return offer
    found = rate(float(offer["price"]), offer_size(offer["title"]), product_points(stock, content), today, _bought_days(hass, product_key(content), today))
    return offer if found["level"] == "unknown" else {**offer, "rating": found}


async def async_price_overview(hass: HomeAssistant, today: date | None = None) -> dict[str, Any] | None:
    from .estimate import async_get_estimator, feature_on  # noqa: PLC0415
    from .household import leisure_area_ids  # noqa: PLC0415
    from .leisure_log import async_get_leisure_log  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415
    from .stock_view import pack_entries  # noqa: PLC0415

    await async_get_estimator(hass)
    if not feature_on(hass, "prices"):
        return None
    stock = await async_get_stock(hass)
    log = await async_get_leisure_log(hass)
    today = today or dt_util.now().date()
    products, days = usual_products(log.buys, today)
    # food and household only: "Genuss / Hobby", medicine and vouchers are left out, as in the spending
    names = {k: p["name"] for k, p in products.items()}
    leisure = leisure_area_ids(hass)
    hidden = set(stock.leisure_keys or [])
    for pack in pack_entries(hass):
        key = product_key(pack["content"])
        if pack["area_id"] in leisure or pack["kind"] not in (KIND_PACK, KIND_HOUSEHOLD):
            hidden.add(key)
        else:
            names.setdefault(key, pack["content"])
    names = {k: n for k, n in names.items() if k not in hidden}
    prices = {k: points_of(rows, stock.sizes.get(k)) for k in names if (rows := stock.price_log.prices.get(k))}
    return {**overview(names, prices, products, today), "days": days}


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/price_overview"})
@websocket_api.async_response
@journal_user
async def ws_price_overview(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_price_overview(hass) or {"off": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/price_check",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("price"): vol.All(vol.Coerce(float), vol.Range(min=0.01, max=10000)),
        vol.Optional("package"): vol.All(str, vol.Length(max=40)),
    }
)
@callback
def ws_price_check(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Is this a good price? Without a price: only the usual size, to fill the field in."""
    from .estimate import feature_on  # noqa: PLC0415

    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if stock is None or not feature_on(hass, "prices"):
        connection.send_result(msg["id"], {"off": True})
        return
    today = dt_util.now().date()
    points = product_points(stock, msg["content"])
    usual = next((p["size"] for p in reversed(points) if p.get("size")), None)
    result: dict[str, Any] = {"known": len(points), "size": {"amount": usual[0], "unit": usual[1]} if usual else None}
    if price := msg.get("price"):
        text = (msg.get("package") or "").strip()
        size = parse_size(text) if text else usual
        if text and size is None:
            result.update({"level": "unknown", "reason": "unread"})
        else:
            result.update(rate(price, size, points, today, _bought_days(hass, product_key(msg["content"]), today)))
    connection.send_result(msg["id"], result)


@callback
def async_setup_price_trends(hass: HomeAssistant) -> None:
    websocket_api.async_register_command(hass, ws_price_overview)
    websocket_api.async_register_command(hass, ws_price_check)
