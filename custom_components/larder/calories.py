"""7.24 (#43): the energy of the food that was eaten and thrown away – from the log, where the values are known.

Each booking gets its kcal when it is made: g / ml × kcal per 100 g, or portions × kcal per portion. Older bookings are
calculated with today's values of the product. What is not known is not guessed: the answer says for how many bookings
the values were there. Food only (no household, pharmacy, "Genuss / Hobby"), and what only moved into a container or a
mix counts when it is eaten. The feature "calories" switches it off.
"""

from __future__ import annotations

from datetime import date
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .const import DATA_STOCK, DOMAIN, NON_FOOD_KINDS

EATEN = ("eaten", "cooked", "taken")


def _num(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if number >= 0 else None


def kcal_of(product: dict[str, Any], used: list[Any] | None, portions: float | None = None) -> int | None:
    """kcal of `used` ([amount, "g" | "ml"]) or of portions; None when it is not known."""
    if used and (per_100 := _num(product.get("kcal_100g"))) is not None:
        return round(float(used[0]) * per_100 / 100)
    if portions and (each := _num(product.get("kcal_portion"))) is not None:
        return round(portions * each)
    return None


def booking_kcal(record: dict[str, Any]) -> int | None:
    """kcal of a booking of the journal (all its entries, or None)."""
    from .journal import _count, _used  # noqa: PLC0415 - avoids an import cycle

    total = None
    for part in record.get("parts") or []:
        before, after = part.get("before") or {}, part.get("after") or {}
        if not before.get("content"):
            continue
        used = _used([part])
        portions = _count(before) - _count(after) if before.get("unit") == "portions" else None
        # values entered since the last booking are only in the newer picture
        product = {**((after.get("product") or {}) if after.get("content") == before["content"] else {}), **(before.get("product") or {})}
        value = kcal_of(product, list(used) if used else None, portions)
        if value is None:
            return None
        total = (total or 0) + value
    return total


def _known_products(hass: HomeAssistant) -> dict[str, dict[str, Any]]:
    """product_key → today's nutrition values (in stock, recently used, watched)."""
    from .cooking import stock_items  # noqa: PLC0415 - avoids an import cycle
    from .stock import product_key  # noqa: PLC0415 - avoids an import cycle

    out: dict[str, dict[str, Any]] = {}
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    for info in [*(getattr(stock, "recent", None) or []), *(getattr(stock, "minimums", None) or {}).values()]:
        if isinstance(info, dict) and (product := info.get("product")) and product.get("kcal_100g") is not None:
            out[product_key(info.get("content") or info.get("name"))] = product
    for item in stock_items(hass):
        if nutrition := item.get("nutrition"):
            out[product_key(item["content"])] = {"kcal_100g": nutrition["kcal"]}
    return out


async def async_calories(hass: HomeAssistant, since: date | None = None, until: date | None = None) -> dict[str, Any] | None:
    """Eaten and thrown away in kcal, and on how many bookings and products in stock that rests."""
    from .cooking import stock_items  # noqa: PLC0415 - avoids an import cycle
    from .household import leisure_area_ids  # noqa: PLC0415
    from .leisure_log import async_get_leisure_log  # noqa: PLC0415
    from .stock import product_key  # noqa: PLC0415

    entries = (await async_get_leisure_log(hass)).entries
    leisure = leisure_area_ids(hass)
    products: dict[str, dict[str, Any]] | None = None
    sums = {"eaten": 0, "thrown": 0}
    known = {"eaten": 0, "thrown": 0}
    total = {"eaten": 0, "thrown": 0}
    first, last = since.isoformat() if since else "", until.isoformat() if until else "9999"
    for entry in entries:
        side = "thrown" if entry.get("outcome") == "thrown" else "eaten" if entry.get("outcome") in EATEN else None
        day = dt_util.as_local(ts).date().isoformat() if (ts := dt_util.parse_datetime(entry["ts"])) else ""
        if side is None or not first <= day <= last or entry.get("kind") in NON_FOOD_KINDS or entry.get("area_id") in leisure:
            continue
        total[side] += 1
        kcal = entry.get("kcal")
        if kcal is None:
            used = entry.get("used") or ([entry["grams"], "g"] if entry.get("grams") else [entry["ml"], "ml"] if entry.get("ml") else None)
            if used:
                if products is None:
                    products = _known_products(hass)
                kcal = kcal_of(products.get(product_key(entry["product"])) or {}, used)
        if kcal is not None:
            sums[side] += kcal
            known[side] += 1
    items = [i for i in stock_items(hass) if i.get("kind") not in NON_FOOD_KINDS]
    if not sum(total.values()) and not items:
        return None
    return {
        **sums,
        "known": sum(known.values()),
        "total": sum(total.values()),
        "stock_known": sum(1 for i in items if i.get("nutrition")),
        "stock_total": len(items),
        # the log is younger than the statistics
        "since": min((e["ts"][:10] for e in entries), default=None),
    }
