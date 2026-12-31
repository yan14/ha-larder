"""Action `larder.get_stock` (7.9, #421): the "Genuss / Hobby" stock for add-ons (e.g. a shisha mix maker).

One line per product (and brand) with total packs and grams (ml for liquids) and the amount per area (name, packs,
grams, compartments, device ids). Grams: packs × size per piece (#255, own or read from the package), containers their
g/ml amount; `None` when no size is known. Only "Genuss / Hobby" areas unless `scope` (7.23, #437: food, household, all)
asks for others; those answers name the `scope` of each product and the `kind` of each entry. Only administrators – a
call without a user (automation, another integration) is allowed, as usual in Home Assistant. Read only.
"""

from __future__ import annotations

from datetime import date
from difflib import SequenceMatcher
from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.helpers import area_registry as ar, config_validation as cv, entity_registry as er

from .const import DOMAIN, PACK_KINDS
from .entries import entity_id_of, state_of
from .keys import product_key
from .leisure_log import SCOPE_ALL, SCOPE_LEISURE, SCOPES, api_info, async_require_admin, in_scope, scope_of

SERVICE_GET_STOCK = "get_stock"
# 7.16 (#429): per product, as the stock view knows it
PRODUCT_INFO = (
    "ean", "package", "image", "min", "fill", "min_amount", "low", "usage", "unit_price", "store_prices", "price_history", "group", "list", "step",
    "pack_size", "piece",
)


def _filled_at(hass: HomeAssistant, entities: er.EntityRegistry, cc: str) -> str | None:
    entity_id = entity_id_of(hass, "datetime", cc, "filled_at")
    state = hass.states.get(entity_id) if entity_id else None
    return state.state if state is not None and state.state not in ("unknown", "unavailable") else None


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
    remembered = stock.prices.get(product_key(item.get("content"))) if stock is not None else None
    found = price_of({"price": item.get("price"), "price_source": item.get("price_source")}, remembered)
    if found is None:
        return None
    own = item.get("price") not in (None, "")
    history = (stock.price_history.get(product_key(item.get("content"))) if stock is not None else None) or []
    store = item.get("store") if own else next((h.get("store") for h in reversed(history) if h.get("price") == found["price"]), None)
    return {"price": found["price"], "price_source": found["source"], **({"store": store} if store else {})}


def leisure_stock(
    hass: HomeAssistant, stock: Any, product: str | None = None, area_id: str | None = None, scope: str = SCOPE_LEISURE
) -> list[dict[str, Any]]:
    from .expiry import collect_expiring  # noqa: PLC0415
    from .household import leisure_area_ids  # noqa: PLC0415
    from .stock_view import pack_entries, stock_overview  # noqa: PLC0415
    from .weights import entry_amount, summary  # noqa: PLC0415

    leisure = leisure_area_ids(hass)
    only_leisure = scope == SCOPE_LEISURE
    if only_leisure and not (leisure & {area_id} if area_id else leisure):
        return []

    def wanted(kind: str | None, aid: str | None) -> str | None:
        """The scope of an entry, when it is asked for."""
        own = scope_of(kind, aid, leisure)
        return own if in_scope(own, scope) and (not area_id or aid == area_id) else None

    registry = ar.async_get(hass)
    entities = er.async_get(hass)
    lines: dict[str, dict[str, Any]] = {}

    products = {p["key"]: p for p in stock_overview(hass, stock.minimums, stock)} if stock is not None else {}

    def pack_size(content: str | None, package: str | None, weights: dict[str, Any] | None = None, item: dict[str, Any] | None = None) -> dict[str, Any]:
        """7.16 (#429): the size of one full pack as a number – entered or calculated by weight, else of the package."""
        size = stock.size_of(content, package) if stock is not None and content else None
        amount, unit = (size["amount"], size["unit"]) if size and size["unit"] in ("g", "ml") else (None, "g")
        # 7.23.1: never what is in it now – a pack counted in g / ml knows its full size or what it held at first
        # 7.23.2: without either (packs from before 7.23.1) it says nothing rather than something wrong.
        weights = weights or {}
        if measured := (item or {}).get("measured"):
            unit = measured["unit"]
            amount = weights.get("full_net_grams")
        else:
            amount = weights.get("net_grams") or amount
        return {f"pack_{'grams' if unit == 'g' else 'ml'}": amount} if amount else {}

    def container(
        cc: str, device_id: str | None, compartment: str | None, best_before: Any, opened: Any, packs: int, amount: float | None, unit: str | None,
        weights: dict[str, Any] | None = None, price: dict[str, Any] | None = None, item: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        """7.13 (#426): one container with its best-before date entity – for mark_opened / mark_thawed.

        7.15 (#428): with its weights (tare / gross / net in grams, what is left, fill level) for set_weight.
        """
        item = item or {}
        date_id = entity_id_of(hass, "date", cc, "best_before")
        date_state = hass.states.get(date_id) if date_id else None
        best = str(best_before) if best_before and str(best_before) not in ("unknown", "unavailable", "None") else None
        return {
            "device_id": device_id,
            "date_entity_id": date_id,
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
            # 7.16 (#429): what an add-on needs to match and to calculate
            "brand": item.get("brand"),
            "ean": item.get("ean"),
            "package": item.get("package"),
            **({} if item.get("container") else pack_size(item.get("content"), item.get("package"), weights, item)),
            "filled_at": item.get("filled_at"),
            "use_by": bool(date_state is not None and date_state.attributes.get("use_by")),  # use-by date, not best before
            "image": (products.get(product_key(item.get("content"))) or {}).get("image"),
            **({} if only_leisure else {"kind": item.get("kind")}),
        }

    def line(content: str, brand: str | None, own: str) -> dict[str, Any]:
        key = f"{own}|{product_key(content)}|{(brand or '').casefold()}"
        return lines.setdefault(
            key, {"product": content, "brand": brand or None, **({} if only_leisure else {"scope": own}), "packs": 0, "grams": None, "ml": None, "areas": {}}
        )

    def place(entry: dict[str, Any], aid: str | None) -> dict[str, Any]:
        area = registry.async_get_area(aid) if aid else None
        return entry["areas"].setdefault(
            aid,
            {"area_id": aid, "name": area.name if area else aid, "packs": 0, "grams": None, "ml": None, "compartments": [], "device_ids": [], "containers": []},
        )

    # packs: count × size per piece
    for item in pack_entries(hass):
        own = wanted(item["kind"], item["area_id"])
        if own is None or (product and not _matches(product, item["content"])):
            continue
        # 7.15 (#404): an opened pack counts with what is left of it
        known = entry_amount(item, stock)
        amount, unit = known if known else (None, None)
        weights = summary(item, stock=stock, content=item["content"], kind=item["kind"], cc=item["cc"], amount=(item["measured"]["amount"], item["measured"]["unit"]) if item.get("measured") else None)
        entry = line(item["content"], item.get("brand"), own)
        where = place(entry, item["area_id"])
        _add(entry, item["count"], amount, unit)
        _add(where, item["count"], amount, unit)
        if item.get("compartment") and item["compartment"] not in where["compartments"]:
            where["compartments"].append(item["compartment"])
        if item.get("device_id"):
            where["device_ids"].append(item["device_id"])
        where["containers"].append(
            container(item["cc"], item.get("device_id"), item.get("compartment"), item.get("best_before"), item.get("opened"), item["count"], amount, unit, weights, _price(item, stock), item)
        )
        if (line_price := _price(item, stock)) and "price" not in entry:
            entry["price"] = line_price["price"]
            entry["price_source"] = line_price["price_source"]
    # containers and bags: their amount in g/ml
    from .devices import device_of  # noqa: PLC0415
    from .weight_service import _amount  # noqa: PLC0415 - avoids an import cycle

    for item in collect_expiring(hass, days=None, include_expired=True, include_undated=True, leisure=True):
        if item["kind"] in PACK_KINDS or not item.get("content"):
            continue
        device = device_of(hass, item["cc"])
        aid = device.area_id if device else None
        own = wanted(item["kind"], aid)
        if own is None or (product and not _matches(product, item["content"])):
            continue
        unit = {"grams": "g", "milliliters": "ml"}.get(item.get("unit") or "")
        amount = float(item["quantity"]) if unit and item.get("quantity") else None
        if amount is not None and (exact := _amount(hass, item["cc"])):
            amount = exact[0]  # 7.39.1: `quantity` is rounded, 12.5 g are 12.5 g
        entry = line(item["content"], None, own)
        where = place(entry, aid)
        _add(entry, 1, amount, unit)
        _add(where, 1, amount, unit)
        if device:
            where["device_ids"].append(device.id)
        if not item.get("compartment") and (state := state_of(hass, "text", item["cc"], "compartment")) is not None and state.state not in ("", "unknown", "unavailable"):
            item = {**item, "compartment": state.state}  # 7.39.1: containers have one, too
        if item.get("compartment") and item["compartment"] not in where["compartments"]:
            where["compartments"].append(item["compartment"])
        weights = summary({}, stock=stock, content=item["content"], kind=item["kind"], cc=item["cc"], amount=(amount, unit) if amount is not None and unit else None)
        where["containers"].append(
            container(item["cc"], device.id if device else None, item.get("compartment"), item.get("best_before"), item.get("opened"), 1, amount, unit, weights, _price(item, stock), {**item, "container": True, "filled_at": _filled_at(hass, entities, item["cc"])})
        )
    out = []
    for entry in sorted(lines.values(), key=lambda e: (e["product"].casefold(), e["brand"] or "")):
        places = sorted(entry.pop("areas").values(), key=lambda a: (a["name"] or "").casefold())
        info = products.get(product_key(entry["product"])) or {}
        extra = {k: info[k] for k in PRODUCT_INFO if info.get(k) is not None and k not in entry}
        sizes = [{k: c[k] for k in ("pack_grams", "pack_ml") if c.get(k)} for a in places for c in a["containers"]]
        extra.update(next((x for x in sizes if x), None) or pack_size(entry["product"], info.get("package")))
        out.append({**entry, **extra, "areas": places})
    return out


def empty_containers(hass: HomeAssistant, area_id: str | None, scope: str) -> list[dict[str, Any]]:
    """7.40 (#498): the containers `larder.transfer` can fill, in the areas of the scope. An area for food and household
    belongs to both; a container without an area only to "all"."""
    from .const import CONF_CC, KIND_CONTAINER  # noqa: PLC0415
    from .devices import device_of  # noqa: PLC0415
    from .entity import kind_of  # noqa: PLC0415 - avoids an import cycle
    from .household import area_scope, leisure_area_ids  # noqa: PLC0415

    leisure, registry, out = leisure_area_ids(hass), ar.async_get(hass), []
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        cc = entry.data.get(CONF_CC)
        if not cc or kind_of(entry) != KIND_CONTAINER or (device := device_of(hass, cc, entry)) is None or (area_id and device.area_id != area_id):
            continue
        content = entry.runtime_data.resettable.get("content")
        if content is None or (content.native_value or "").strip():
            continue
        area = registry.async_get_area(device.area_id) if device.area_id else None
        if scope != SCOPE_ALL:
            if area is None:
                continue
            own = SCOPE_LEISURE if area.id in leisure else area_scope(hass, area)
            # not assigned (None) or for both: food and household alike
            if own != scope and not (scope in ("food", "household") and own in (None, "both")):
                continue
        state = state_of(hass, "text", cc, "compartment")
        out.append(
            {
                "device_id": device.id, "name": device.name_by_user or device.name or entry.title, "area_id": area.id if area else None, "area": area.name if area else None,
                "compartment": state.state if state is not None and state.state not in ("", "unknown", "unavailable") else None,
            }
        )
    return sorted(out, key=lambda c: ((c["area"] or "").casefold(), c["name"].casefold()))


def async_setup_get_stock(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_GET_STOCK):
        return

    async def handle(call: ServiceCall) -> dict[str, Any]:
        await async_require_admin(hass, call)
        from .stock_data import async_get_stock  # noqa: PLC0415

        scope = call.data["scope"]
        products = leisure_stock(hass, await async_get_stock(hass), call.data.get("product"), call.data.get("area_id"), scope)
        return {
            "count": len(products), "products": products, **({"scope": scope} if scope != SCOPE_LEISURE else {}),
            **({"empty": empty_containers(hass, call.data.get("area_id"), scope)} if call.data["empty"] else {}),  # 7.40 (#498)
            **api_info(),
        }

    hass.services.async_register(
        DOMAIN,
        SERVICE_GET_STOCK,
        handle,
        schema=vol.Schema({vol.Optional("product"): cv.string, vol.Optional("area_id"): cv.string, vol.Optional("scope", default=SCOPE_LEISURE): vol.In(SCOPES), vol.Optional("empty", default=False): cv.boolean}),
        supports_response=SupportsResponse.ONLY,
    )
