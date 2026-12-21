"""Action `larder.get_stock` (7.9, #421): the "Genuss / Hobby" stock for add-ons (e.g. a shisha mix maker).

One line per product (and brand) with total packs and grams (ml for liquids) and the amount per area (name, packs,
grams, compartments, device ids). Grams: packs × size per piece (#255, own or read from the package), containers their
g/ml amount; `None` when no size is known. Only "Genuss / Hobby" areas, only administrators – a call without a user
(automation, another integration) is allowed, as usual in Home Assistant. Read only.
"""

from __future__ import annotations

from datetime import date
from difflib import SequenceMatcher
from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers import area_registry as ar, config_validation as cv, entity_registry as er

from .const import DOMAIN, PACK_KINDS

SERVICE_GET_STOCK = "get_stock"


def _matches(term: str, text: str) -> bool:
    """Fuzzy like the search: part of the name, or a word close to it ("Minz" → "Mint", "Al Fakher")."""
    term, text = term.casefold().strip(), text.casefold()
    if not term or term in text:
        return True
    words = text.replace("-", " ").split()
    return any(SequenceMatcher(None, term, w).ratio() >= 0.8 or w.startswith(term[: max(4, len(term) - 2)]) for w in words)


def _add(totals: dict[str, Any], packs: int, amount: float | None, unit: str | None) -> None:
    """Packs always; grams / ml of what has a known size."""
    totals["packs"] += packs
    for key, want in (("grams", "g"), ("ml", "ml")):
        if unit == want and amount is not None:
            totals[key] = round((totals[key] or 0) + amount, 1)


def _is_date(text: str) -> bool:
    try:
        date.fromisoformat(text)
    except ValueError:
        return False
    return True


def _price(item: dict[str, Any], stock: Any) -> dict[str, Any] | None:
    """7.15.1: price per pack with its source (receipt, own, openprices) and the shop – own before remembered."""
    from .consumption import price_of  # noqa: PLC0415
    from .stock import product_key  # noqa: PLC0415

    remembered = stock.prices.get(product_key(item.get("content"))) if stock is not None else None
    found = price_of({"price": item.get("price"), "price_source": item.get("price_source")}, remembered)
    if found is None:
        return None
    own = item.get("price") not in (None, "")
    history = (stock.price_history.get(product_key(item.get("content"))) if stock is not None else None) or []
    store = item.get("store") if own else next((h.get("store") for h in reversed(history) if h.get("price") == found["price"]), None)
    return {"price": found["price"], "price_source": found["source"], **({"store": store} if store else {})}


def leisure_stock(hass: HomeAssistant, stock: Any, product: str | None = None, area_id: str | None = None) -> list[dict[str, Any]]:
    from .expiry import collect_expiring  # noqa: PLC0415
    from .household import leisure_area_ids  # noqa: PLC0415
    from .stock import pack_entries, product_key  # noqa: PLC0415
    from .weights import entry_amount, summary  # noqa: PLC0415

    areas = leisure_area_ids(hass)
    if area_id:
        areas &= {area_id}
    if not areas:
        return []
    registry = ar.async_get(hass)
    entities = er.async_get(hass)
    lines: dict[str, dict[str, Any]] = {}

    def container(
        cc: str, device_id: str | None, compartment: str | None, best_before: Any, opened: Any, packs: int, amount: float | None, unit: str | None,
        weights: dict[str, Any] | None = None, price: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """7.13 (#426): one container with its best-before date entity – for mark_opened / mark_thawed.

        7.15 (#428): with its weights (tare / gross / net in grams, what is left, fill level) for set_weight.
        """
        best = str(best_before) if best_before and str(best_before) not in ("unknown", "unavailable", "None") else None
        return {
            "device_id": device_id,
            "date_entity_id": entities.async_get_entity_id("date", DOMAIN, f"{cc}_best_before"),
            "compartment": compartment or None,
            "best_before": best[:10] if best else None,
            "opened": bool(opened),
            # 7.15.1: the day it was opened and the price per pack (own, else the remembered one)
            "opened_on": str(opened)[:10] if opened and _is_date(str(opened)[:10]) else None,
            **(price or {}),
            "packs": packs,
            **({"grams": amount} if unit == "g" and amount is not None else {}),
            **({"ml": amount} if unit == "ml" and amount is not None else {}),
            **(weights or {}),
        }

    def line(content: str, brand: str | None) -> dict[str, Any]:
        key = f"{product_key(content)}|{(brand or '').casefold()}"
        return lines.setdefault(key, {"product": content, "brand": brand or None, "packs": 0, "grams": None, "ml": None, "areas": {}})

    def place(entry: dict[str, Any], aid: str) -> dict[str, Any]:
        area = registry.async_get_area(aid)
        return entry["areas"].setdefault(
            aid,
            {"area_id": aid, "name": area.name if area else aid, "packs": 0, "grams": None, "ml": None, "compartments": [], "device_ids": [], "containers": []},
        )

    # packs: count × size per piece
    for item in pack_entries(hass):
        if item["area_id"] not in areas or (product and not _matches(product, item["content"])):
            continue
        # 7.15 (#404): an opened pack counts with what is left of it
        known = entry_amount(item, stock)
        amount, unit = known if known else (None, None)
        weights = summary(item, stock=stock, content=item["content"], kind=item["kind"], cc=item["cc"], amount=(item["measured"]["amount"], item["measured"]["unit"]) if item.get("measured") else None)
        entry = line(item["content"], item.get("brand"))
        where = place(entry, item["area_id"])
        _add(entry, item["count"], amount, unit)
        _add(where, item["count"], amount, unit)
        if item.get("compartment") and item["compartment"] not in where["compartments"]:
            where["compartments"].append(item["compartment"])
        if item.get("device_id"):
            where["device_ids"].append(item["device_id"])
        where["containers"].append(
            container(item["cc"], item.get("device_id"), item.get("compartment"), item.get("best_before"), item.get("opened"), item["count"], amount, unit, weights, _price(item, stock))
        )
        if (line_price := _price(item, stock)) and "price" not in entry:
            entry["price"] = line_price["price"]
            entry["price_source"] = line_price["price_source"]
    # containers and bags: their amount in g/ml
    from .devices import device_of  # noqa: PLC0415

    for item in collect_expiring(hass, days=None, include_expired=True, include_undated=True, leisure=True):
        if item["kind"] in PACK_KINDS or not item.get("content"):
            continue
        device = device_of(hass, item["cc"])
        aid = device.area_id if device else None
        if aid not in areas or (product and not _matches(product, item["content"])):
            continue
        unit = {"grams": "g", "milliliters": "ml"}.get(item.get("unit") or "")
        amount = float(item["quantity"]) if unit and item.get("quantity") else None
        entry = line(item["content"], None)
        where = place(entry, aid)
        _add(entry, 1, amount, unit)
        _add(where, 1, amount, unit)
        if device:
            where["device_ids"].append(device.id)
        weights = summary({}, stock=stock, content=item["content"], kind=item["kind"], cc=item["cc"], amount=(amount, unit) if amount is not None and unit else None)
        where["containers"].append(
            container(item["cc"], device.id if device else None, item.get("compartment"), item.get("best_before"), item.get("opened"), 1, amount, unit, weights, _price(item, stock))
        )
    out = []
    for entry in sorted(lines.values(), key=lambda e: (e["product"].casefold(), e["brand"] or "")):
        places = sorted(entry.pop("areas").values(), key=lambda a: a["name"].casefold())
        out.append({**entry, "areas": places})
    return out


def async_setup_get_stock(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_GET_STOCK):
        return

    async def handle(call: ServiceCall) -> dict[str, Any]:
        if call.context.user_id:
            user = await hass.auth.async_get_user(call.context.user_id)
            if user is None or not user.is_admin:
                raise Unauthorized(context=call.context, permission="admin")
        from .stock import async_get_stock  # noqa: PLC0415

        products = leisure_stock(hass, await async_get_stock(hass), call.data.get("product"), call.data.get("area_id"))
        return {"count": len(products), "products": products}

    hass.services.async_register(
        DOMAIN,
        SERVICE_GET_STOCK,
        handle,
        schema=vol.Schema({vol.Optional("product"): cv.string, vol.Optional("area_id"): cv.string}),
        supports_response=SupportsResponse.ONLY,
    )
