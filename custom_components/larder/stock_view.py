"""What is in stock (7.28: split off from stock.py): the packs and the overview of the products, read only."""

from __future__ import annotations

import math
from typing import TYPE_CHECKING, Any

from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .const import CONF_CC, DOMAIN, KIND_HOUSEHOLD, KIND_PACK, NON_FOOD_KINDS, PACK_KINDS
from .consumption import price_of, suggested_minimum
from .devices import device_of, entry_of
from .entity import kind_of
from .entries import state_of
from .estimate import storage_context
from .keys import product_key
from .product_units import unit_price
from .weights import held_amount, is_open

if TYPE_CHECKING:
    from .stock_data import Stock

STORAGE_PLACES = ("fridge", "freezer", "pantry")


_ROW_STATES = (("text", "content"), ("number", "portions"), ("select", "unit"), ("date", "best_before"), ("text", "compartment"), ("datetime", "filled_at"))


def _pack_row(hass: HomeAssistant, entry: Any, cc: str) -> dict[str, Any] | None:
    """One pack with content, count and place; None when it holds nothing.

    7.37.1: many requests ask for all packs one after the other. States, devices and areas are never changed in place,
    Home Assistant puts a new object there – as long as all of them are the same objects, the row is the same, too.
    """
    states = tuple(state_of(hass, domain, cc, key) for domain, key in _ROW_STATES)
    device = device_of(hass, cc, entry)
    area = ar.async_get(hass).async_get_area(device.area_id) if device and device.area_id else None
    if area is None:  # the place may come from an entity
        return _read_pack(hass, entry, cc, states, device)
    made_of = (entry, entry.data, device, area, *states)  # an entry is changed in place, its data is replaced
    rows = hass.data.setdefault(DOMAIN, {}).setdefault("pack_rows", {})
    known = rows.get(cc)
    if known is None or not all(a is b for a, b in zip(known[0], made_of, strict=True)):
        known = rows[cc] = (made_of, _read_pack(hass, entry, cc, states, device))
    return None if known[1] is None else dict(known[1])


def _read_pack(hass: HomeAssistant, entry: Any, cc: str, states: tuple[Any, ...], device: Any) -> dict[str, Any] | None:
    content_state, count_state, unit_state, best_state, comp_state, filled_state = states
    content = (content_state.state if content_state else "").strip()
    if not content:
        return None
    try:
        count = int(float(count_state.state)) if count_state else 0
    except ValueError:
        count = 0
    # quantity in grams/millilitres or not given: counts as one pack
    if count <= 0 or (unit_state and unit_state.state not in ("pieces", "portions")):
        count = 1
    attrs = dict(content_state.attributes) if content_state else {}
    return {
        "cc": cc,
        "device_id": device.id if device else None,
        "content": content,
        "count": count,
        "area_id": device.area_id if device else None,
        "area": storage_context(hass, cc).area_name,
        "compartment": (comp_state.state if comp_state else "").strip(),
        "best_before": best_state.state if best_state else None,
        "brand": attrs.get("brand"),
        "package": attrs.get("package"),
        "ean": attrs.get("ean"),
        "opened": is_open(attrs),  # 7.24.2: True = open, the day is not known
        "price": attrs.get("price"),
        "price_source": attrs.get("price_source"),
        "store": attrs.get("store"),
        "table": attrs.get("table"),
        "kind": kind_of(entry),
        "pack_size": max(1, int(attrs.get("pack_size") or 1)),
        "piece": attrs.get("piece"),
        # 7.9.1: a pack with its amount in g / ml ("250 g" instead of pieces)
        **(
            {"measured": {"amount": held[0], "unit": held[1]}}
            if unit_state and count_state and (held := held_amount(unit_state.state, count_state.state)) and held[0] > 0
            else {}
        ),
        # 7.15 (#428, #404, #406): weights entered by hand, what is left of the opened pack, a linked scale
        **{k: attrs[k] for k in ("tare", "gross", "net", "weights_entered", "left", "start_amount") if attrs.get(k) not in (None, "")},
        "battery": attrs.get("battery"),  # 6.22 (#307)
        "image": attrs.get("image"),  # 6.24 (#309): front picture from Open Food Facts
        "use_by": attrs.get("use_by"),  # 6.25 (#250): set by hand (True/False) or None
        "filled_at": filled_state.state if filled_state and filled_state.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN) else None,
    }


def pack_entries(hass: HomeAssistant, exclude: set[str] | None = None) -> list[dict[str, Any]]:
    """All packs with content, count and place (leave out emptied, just removed ones via `exclude`)."""
    out: list[dict[str, Any]] = []
    for entry in hass.config_entries.async_entries(DOMAIN):
        cc = entry.data.get(CONF_CC)
        if not cc or kind_of(entry) not in PACK_KINDS or (exclude and cc in exclude):
            continue
        if (row := _pack_row(hass, entry, cc)) is not None:
            out.append(row)
    return out


def pack_of(hass: HomeAssistant, cc: str | None) -> dict[str, Any] | None:
    """7.28 (#479): the row of `pack_entries` for one entry, without working out all the others."""
    entry = entry_of(hass, cc)
    return _pack_row(hass, entry, cc) if entry is not None and cc and kind_of(entry) in PACK_KINDS else None


def product_names(stock: Stock, packs: list[dict[str, Any]]) -> list[str]:
    """7.28 (#479): only the names of `stock_overview`, for what needs no more."""
    names: dict[str, str] = {}
    for item in packs:
        names.setdefault(product_key(item["content"]), item["content"])
    for known in (stock.minimums, stock.auto_reorder):
        for key, info in known.items():
            names.setdefault(key, info.get("name") or key)
    return sorted(names.values(), key=str.casefold)


def stock_overview(
    hass: HomeAssistant, minimums: dict[str, dict[str, Any]], stock: Stock | None = None, keys: set[str] | None = None
) -> list[dict[str, Any]]:
    """Products with stock (sum of all places), minimum stock and places, alphabetically.

    With `stock` also consumption ("lasts another …"), suggested minimum stock, price and value.
    `keys`: only these products (7.28, #479).
    """
    products: dict[str, dict[str, Any]] = {}
    value_parts: dict[str, list[tuple[float, dict[str, Any] | None]]] = {}
    for item in pack_entries(hass):
        key = product_key(item["content"])
        if keys is not None and key not in keys:
            continue
        product = products.setdefault(
            key, {"key": key, "name": item["content"], "count": 0, "places": [], "brand": None, "package": None}
        )
        product["count"] += item["count"]
        # 7.15 (#404): what each pack holds (an opened one: what is left) – None when one is not known
        if stock is not None:
            from .weights import entry_amount  # noqa: PLC0415

            held = entry_amount(item, stock)
            amounts = product.setdefault("_amounts", [])
            amounts.append(held)
            if item.get("left") is not None and item.get("opened"):
                product["_left"] = True
        if measured := item.get("measured"):  # 7.9.1: packs with their own g / ml
            sums = product.setdefault("measured", {})
            sums[measured["unit"]] = round(sums.get(measured["unit"], 0) + measured["amount"], 1)
        if item["kind"] in NON_FOOD_KINDS:
            product["kind"] = item["kind"]
        if item["pack_size"] > 1:
            product["pack_size"] = item["pack_size"]
        product["piece"] = product.get("piece") or item["piece"]
        # the price is per pack: household items count pieces, so the value uses packs
        value_parts.setdefault(key, []).append(
            (
                item["count"] / item["pack_size"],
                {"price": item["price"], "price_source": item.get("price_source")} if item["price"] else None,
            )
        )
        product["ean"] = product.get("ean") or item.get("ean")
        product["brand"] = product["brand"] or item["brand"]
        product["package"] = product["package"] or item["package"]
        product["image"] = product.get("image") or item.get("image")
        if product.get("use_by") is None and isinstance(item.get("use_by"), bool):
            product["use_by"] = item["use_by"]  # 6.25 (#250)
        product["places"].append(
            {
                "device_id": item["device_id"],
                "area_id": item["area_id"],
                "area": item["area"],
                "compartment": item["compartment"],
                "count": item["count"],
                "best_before": item["best_before"],
                "opened": item["opened"],
                **({"left": item["left"]} if item.get("opened") and item.get("left") is not None else {}),  # 7.15 (#404)
            }
        )
    for key, info in minimums.items():
        products.setdefault(key, {"key": key, "name": info.get("name") or key, "count": 0, "places": [], "brand": None, "package": None})
    for key, info in (stock.auto_reorder if stock is not None else {}).items():
        products.setdefault(key, {"key": key, "name": info.get("name") or key, "count": 0, "places": [], "brand": None, "package": None})
    if keys is not None:
        products = {k: v for k, v in products.items() if k in keys}
    rows = []
    # 5.4: the takes grouped by product once (instead of going through all takes for every product)
    takes_by_key: dict[str, list[dict[str, Any]]] = {}
    lead = int(getattr(hass.data.get(DOMAIN, {}).get("estimator"), "stock_lead_days", 7) or 7)
    if stock is not None:
        for take in stock.takes:
            takes_by_key.setdefault(take.get("key"), []).append(take)
    for product in products.values():
        known = (minimums.get(product["key"]) or {}).get("product") or {}
        product.setdefault("kind", known.get("kind") or KIND_PACK)
        product.setdefault("pack_size", max(1, int(known.get("pack_size") or 1)))
        product["piece"] = product.get("piece") or known.get("piece")
        product["packs"] = round(product["count"] / product["pack_size"], 1)
        product["min"] = int((minimums.get(product["key"]) or {}).get("min") or 0)
        if fill := (minimums.get(product["key"]) or {}).get("fill"):
            product["fill"] = fill  # 7.59 (#513): "fill up to"
        if stock is not None:
            product["auto"] = product["key"] in stock.auto_reorder
            if (after := stock.opened_after.get(product["key"])) is not None:
                product["opened_after"] = int(after["days"])
            if len(by_store := stock.prices_by_store(product["name"])) >= 1:
                product["store_prices"] = by_store  # 5.9 (#139): cheapest first
            if own := stock.storage_days.get(product["key"]):
                product["storage_days"] = {k: own[k] for k in STORAGE_PLACES if own.get(k)}
        if stock is not None and stock.lists.get(product["key"]):
            product["list"] = stock.lists[product["key"]]  # own shopping list of the product
        product["low"] = product["min"] > 0 and product["count"] < product["min"]
        # oldest first: earliest date on top, without a date last
        product["places"].sort(key=lambda p: (not p["opened"], p["best_before"] or "9999", str(p["area"] or "￿").casefold(), p["compartment"].casefold()))
        product["opened"] = sum(p["count"] for p in product["places"] if p["opened"])
        product["earliest"] = next((p["best_before"] for p in product["places"] if p["best_before"]), None)
        if stock is not None and len(history := stock.price_history.get(product["key"]) or []) > 1:
            product["price_history"] = history[-5:]  # 4.11: e.g. 1.99 → 2.49
        if stock is not None:
            remembered = stock.prices.get(product["key"])
            own = next((p for _, p in value_parts.get(product["key"], []) if p), None)
            product["price"] = price_of(own or {}, remembered)
            if product["price"] and product["price"]["source"] == "openprices" and remembered:
                product["price"]["count"] = remembered.get("count")
            total: float | None = 0.0 if product["count"] else None
            for count, pack_price in value_parts.get(product["key"], []):
                price = price_of(pack_price or {}, remembered)
                if price is None:
                    total = None
                    break
                total += count * price["price"]
            product["value"] = round(total, 2) if total is not None else None
            # 6.11 (Block 60): group, size per piece, total amount, unit price, amount per tap
            if group := stock.group_of(product["name"]):
                product["group"] = group
            measured = product.pop("measured", None)
            if measured and len(measured) == 1 and not stock.size_of(product["name"], product.get("package")):
                # 7.9.1: only packs with their own amount – that is the total
                unit, amount = next(iter(measured.items()))
                product["amount"] = amount
                product["size"] = {"amount": round(amount / max(1, product["count"]), 1), "unit": unit, "source": "packs"}
            if size := stock.size_of(product["name"], product.get("package")):
                product["size"] = size
                product["amount"] = round(product["count"] * size["amount"], 1)
                if product.get("price") and (per := unit_price(product["price"]["price"], size, product["pack_size"])):
                    product["unit_price"] = per
                for row in product.get("store_prices") or []:
                    if per := unit_price(row.get("price"), size, product["pack_size"]):
                        row["unit_price"] = per
            if step := stock.step_of(product["name"]):
                product["step"] = step
            # 7.15 (#404): the total with what is left of opened packs; the minimum by amount
            amounts = product.pop("_amounts", None) or []
            if amounts and all(amounts) and len({a[1] for a in amounts}) == 1:
                product["amount"] = round(sum(a[0] for a in amounts), 1)
                if product.pop("_left", False):
                    product["amount_left"] = True  # an opened pack counts with what is left (≈)
            product.pop("_left", None)
            size = product.get("size")
            product["usage"] = usage = stock.usage_of(
                product["key"], takes_by_key.get(product["key"], []), product["count"],
                product.get("amount") if product["count"] else 0, size if size and size.get("source") != "packs" else None,
            )
            product["suggested_min"] = suggested_minimum(usage["per_week"] if usage else None, lead)
            if usage and usage.get("amount_per_week"):  # 7.19 (#432): also as a minimum by amount
                product["suggested_min_amount"] = math.ceil(usage["amount_per_week"] / 7 * lead / 10) * 10
            if limit := stock.min_amounts.get(product["key"]):
                product["min_amount"] = limit["amount"]
                if product.get("amount") is not None or not product["count"]:
                    product["low"] = product["low"] or float(product.get("amount") or 0) < float(limit["amount"])
            if conversions := stock.conversions.get(product["key"]):
                product["conversions"] = conversions
        product.pop("_amounts", None)
        product.pop("_left", None)
        rows.append(product)
    rows.sort(key=lambda p: p["name"].casefold())
    from .pictures import apply_pictures  # noqa: PLC0415 - 6.24 (#309)
    from .shelf_life import is_use_by  # noqa: PLC0415

    for product in rows:  # 6.25 (#250): use-by date by the shelf-life table (the product view can change it)
        if product.get("kind", KIND_PACK) not in (KIND_HOUSEHOLD, "medicine", "voucher"):
            product["use_by_table"] = is_use_by(product["name"], hass.config.language or "de")

    return apply_pictures(hass, rows)
