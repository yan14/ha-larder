"""Where should it go? Compartment suggestion when filling, freezing or putting away (6.2, #160).

Order (6.13, #273):
1. the product's **group** first: where most products of its group are (beats the product itself),
2. where exactly this product already is (the place with most of it),
3. else where it was last time (recently added, then the history of emptied entries),
4. else from the shelf-life table: its storage kind (butter → fridge, flour → pantry, frozen food → freezer) in the
   area of that kind, with the compartment used most there for that category; household items (toilet paper, 7.19.2)
   go where most household items are, else to an area for them – never into the fridge or freezer,
5. only then – in the chosen area – the compartment with the least in it (Larder knows no sizes, so "most room"
   means the fewest entries).

Opened packs do not count for the majority: an opened jar in the fridge says nothing about where a closed one goes.

Products are never merged: only the same product (case and spaces do not matter) counts.
"""

from __future__ import annotations

from collections import Counter
import re
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from . import shelf_life
from .area_storage import area_kind
from .barcodes import suggestion_of
from .const import CONF_CC, DOMAIN
from .devices import device_of
from .entries import entity_id_of
from .history import async_get_history
from .journal import journal_user
from .keys import product_key
from .places import norm_compartment
from .stock_data import async_get_stock
from .weights import is_open


def filled_places(hass: HomeAssistant, exclude_cc: str | None = None) -> list[tuple[str, str | None, str, bool, int]]:
    """(content, area ID, compartment, opened, count) of every filled entry (count: packs of a pack, else 1)."""
    from .stock_view import pack_entries  # noqa: PLC0415 - avoids an import cycle

    counts = {p["cc"]: p["count"] for p in pack_entries(hass)}
    out: list[tuple[str, str | None, str, bool, int]] = []
    for entry in hass.config_entries.async_entries(DOMAIN):
        cc = entry.data.get(CONF_CC)
        if not cc or cc == exclude_cc:
            continue
        content_id = entity_id_of(hass, "text", cc, "content")
        content = hass.states.get(content_id) if content_id else None
        if content is None or content.state in (STATE_UNKNOWN, STATE_UNAVAILABLE) or not content.state.strip():
            continue
        device = device_of(hass, cc)
        comp_id = entity_id_of(hass, "text", cc, "compartment")
        comp = hass.states.get(comp_id) if comp_id else None
        compartment = norm_compartment(comp.state if comp is not None and comp.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE) else "")
        out.append((content.state.strip(), device.area_id if device else None, compartment, bool(is_open(content.attributes)), counts.get(cc, 1)))
    return out


_FROZEN = re.compile(r"(?<![a-zäöü])(tk|tiefkühl|tiefgekühlt|gefroren|frozen|surgelé|eiscreme|eiskrem|speiseeis|ice ?cream|crème glacée|roomijs)", re.IGNORECASE)


def table_storage(content: str) -> tuple[str, str | None] | None:
    """(storage kind, table category) a closed product of this name belongs to, from the shelf-life table."""
    entry = shelf_life.find_entry(content)
    if _FROZEN.search(content or ""):
        return shelf_life.FREEZER, entry.cat if entry else None
    if entry is None:
        return None
    pantry = entry.days.get(shelf_life.PANTRY)
    return (shelf_life.FRIDGE if pantry is None or pantry < 7 else shelf_life.PANTRY), entry.cat


def _majority(places: list[tuple[str | None, str, int]]) -> tuple[str | None, str] | None:
    """The (area, compartment) holding the most (weighted by the number of packs)."""
    counts: Counter[tuple[str | None, str]] = Counter()
    for area, compartment, n in places:
        counts[(area, compartment)] += n
    return counts.most_common(1)[0][0] if counts else None


def _area_of_kind(hass: HomeAssistant, kind: str, places: list[tuple[str, str | None, str, bool, int]]) -> str | None:
    """The area of this storage kind (a 0 °C compartment also takes fridge food); with several the fullest."""
    areas = ar.async_get(hass).async_list_areas()
    wanted = (kind, shelf_life.ZERO) if kind == shelf_life.FRIDGE else (kind,)
    for want in wanted:
        found = [a.id for a in areas if area_kind(hass, a) == want]
        if found:
            counts = Counter(a for _, a, _, _, _ in places if a in found)
            return max(found, key=lambda a: counts.get(a, 0))
    return None


_COLD = (shelf_life.FREEZER, shelf_life.FRIDGE, shelf_life.ZERO)


def _household_place(
    hass: HomeAssistant, area_id: str | None, places: list[tuple[str, str | None, str, bool, int]]
) -> dict[str, Any] | None:
    """7.19.2: toilet paper & co.: where most household items are, else the area for them; never a cold one."""
    from .household import SCOPE_HOUSEHOLD, area_scope, household_area_name, looks_household  # noqa: PLC0415 - import cycle

    areas = [a for a in ar.async_get(hass).async_list_areas() if area_id in (None, a.id) and area_kind(hass, a) not in _COLD]
    ids = {a.id for a in areas}
    if best := _majority([(a, c, 1) for t, a, c, _, _ in places if a in ids and looks_household(t)]):
        return {"area_id": best[0], "compartment": best[1], "reason": "household"}
    found = next((a for a in areas if area_scope(hass, a) == SCOPE_HOUSEHOLD), None) or next((a for a in areas if household_area_name(a.name)), None)
    return {"area_id": found.id, "compartment": "", "reason": "household"} if found else None


async def _suggest_over_remembered(hass: HomeAssistant, content: str, remembered: str, exclude: str | None) -> tuple[dict[str, Any] | None, bool]:
    """7.19.2: (suggestion, clear the area) when the area is only the one used last time, not chosen for this product.

    What is known about the product beats it. Fridge food may well be bought frozen, so a remembered freezer stays.
    """
    kind = _area_kind_id(hass, remembered)
    own = await async_suggest_place(hass, content, None, exclude)
    if own and not (own.get("storage") == shelf_life.FRIDGE and kind == shelf_life.FREEZER):
        return own, False
    if own is None and kind in _COLD:
        from .household import looks_household  # noqa: PLC0415 - avoids an import cycle

        table = table_storage(content)
        if looks_household(content) or (table and table[0] == shelf_life.PANTRY):
            return None, True
    return await async_suggest_place(hass, content, remembered, exclude), False


async def async_suggest_place(
    hass: HomeAssistant, content: str, area_id: str | None = None, exclude_cc: str | None = None
) -> dict[str, Any] | None:
    """{"area_id", "compartment", "reason": "same" | "before" | "free" | …} or None."""
    from .household import looks_household  # noqa: PLC0415 - avoids an import cycle

    key = product_key(content)
    places = filled_places(hass, exclude_cc)
    allowed = [p for p in places if p[1] and (area_id is None or p[1] == area_id)]
    if key:
        stock = await async_get_stock(hass)
        # 1. the group first (closed packs only)
        if group := stock.group_of(content):
            gkey = product_key(group)
            best = _majority([(a, c, n) for t, a, c, o, n in allowed if not o and product_key(stock.group_of(t)) == gkey])
            if best:
                return {"area_id": best[0], "compartment": best[1], "reason": "group", "group": group}
        # 2. where the same product is now (closed packs; opened ones only if there is nothing else)
        same = [p for p in allowed if product_key(p[0]) == key]
        best = _majority([(a, c, n) for _, a, c, o, n in same if not o]) or _majority([(a, c, n) for _, a, c, _, n in same])
        if best:
            return {"area_id": best[0], "compartment": best[1], "reason": "same"}
        # 3. where it was last time: recently added, then emptied entries
        for recent in stock.recent:
            if product_key(recent.get("content")) == key and recent.get("area_id") and area_id in (None, recent["area_id"]):
                return {"area_id": recent["area_id"], "compartment": norm_compartment(recent.get("compartment")), "reason": "before"}
        areas = ar.async_get(hass)
        by_name = {a.name.casefold(): a.id for a in areas.async_list_areas()}
        for record in reversed((await async_get_history(hass)).records):
            if product_key(record.get("content")) != key:
                continue
            found = by_name.get(str(record.get("area") or "").casefold())
            if found and area_id in (None, found):
                return {"area_id": found, "compartment": norm_compartment(record.get("compartment")), "reason": "before"}
        # 4. from the shelf-life table: storage kind → area of that kind, compartment used most for that category
        if (table := table_storage(content)) is not None:
            kind, category = table
            target = area_id or _area_of_kind(hass, kind, places)
            if target and (area_id is None or _area_kind_id(hass, target) in (kind, shelf_life.ZERO if kind == shelf_life.FRIDGE else kind)):
                in_area = [(t, c) for t, a, c, _, _ in places if a == target and c]
                same_cat = Counter(c for t, c in in_area if category and (e := shelf_life.find_entry(t)) is not None and e.cat == category)
                compartment = (same_cat or Counter(c for _, c in in_area)).most_common(1)
                return {"area_id": target, "compartment": compartment[0][0] if compartment else "", "reason": "table", "storage": kind}
        if looks_household(content):
            return _household_place(hass, area_id, allowed)
    # 5. in the chosen area: the compartment with the least in it
    if area_id:
        counts = Counter(c for _, a, c, _, _ in places if a == area_id and c)
        if counts:
            fewest = min(counts.items(), key=lambda kv: (kv[1], kv[0].casefold()))[0]
            return {"area_id": area_id, "compartment": fewest, "reason": "free"}
    return None


def _area_kind_id(hass: HomeAssistant, area_id: str) -> str | None:
    area = ar.async_get(hass).async_get_area(area_id)
    return area_kind(hass, area) if area else None


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/place_suggest",
        vol.Optional("content", default=""): vol.All(str, vol.Length(max=120)),
        vol.Optional("area_id"): vol.Any(None, str),
        # 7.19.2: the area was not chosen for this product, it is only the one used last time
        vol.Optional("remembered", default=False): bool,
        vol.Optional("device_id"): str,
        vol.Optional("brand"): vol.Any(None, vol.All(str, vol.Length(max=120))),  # 7.29 (#474)
        vol.Optional("food"): vol.Any(None, bool),
    }
)
@websocket_api.async_response
@journal_user
async def ws_place_suggest(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    exclude = None
    if msg.get("device_id"):
        from homeassistant.helpers import device_registry as dr  # noqa: PLC0415

        from .const import larder_id  # noqa: PLC0415

        device = dr.async_get(hass).async_get(msg["device_id"])
        exclude = larder_id(device) if device else None
    from .household import looks_household  # noqa: PLC0415 - avoids an import cycle
    from .leisure_match import leisure_place  # noqa: PLC0415 - avoids an import cycle

    leisure = leisure_place(hass, connection.user, msg["content"], msg.get("brand"), msg.get("food"))
    clear = False
    if msg["remembered"] and msg.get("area_id"):
        suggestion, clear = await _suggest_over_remembered(hass, msg["content"], msg["area_id"], exclude)
    else:
        suggestion = await async_suggest_place(hass, msg["content"], msg.get("area_id") or None, exclude)
    connection.send_result(
        msg["id"],
        {"suggestion": suggestion, **({"clear_area": True} if clear else {}), **({"household": True} if looks_household(msg["content"]) else {}),
         **({"leisure": leisure} if leisure else {})},
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/put_away_plan",
        vol.Required("items"): vol.All(
            [
                {
                    vol.Required("name"): vol.All(str, vol.Length(min=1, max=120)),
                    vol.Optional("kind"): vol.Any(None, str),
                    vol.Optional("product_type"): vol.Any(None, str),
                    vol.Optional("brand"): vol.Any(None, vol.All(str, vol.Length(max=120))),  # 7.29 (#474)
                    vol.Optional("ean"): vol.Any(None, vol.All(str, vol.Length(max=20))),  # 7.31 (#483)
                }
            ],
            vol.Length(max=60),
        ),
    }
)
@websocket_api.async_response
@journal_user
async def ws_put_away_plan(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.13 (#272/#283): for new products after scanning – kind and place per product.

    Household item when the scan said so, when it comes from Open Beauty/Products Facts, or when the name is
    clearly one (deodorant, mouthwash); else a food pack. The place: group, product, last time, table (see above).
    """
    from .household import looks_household  # noqa: PLC0415 - avoids an import cycle
    from .leisure_match import leisure_place  # noqa: PLC0415 - avoids an import cycle
    from .stock_view import stock_overview  # noqa: PLC0415 - avoids an import cycle

    areas = ar.async_get(hass)
    stock = await async_get_stock(hass)
    # 7.47.1: only what is there – a product with nothing but a minimum stock is not in any entry it could join
    known = {product_key(p["name"]): p for p in stock_overview(hass, stock.minimums, stock) if p["places"]}
    out = []
    for item in msg["items"]:
        name = " ".join(item["name"].split())
        if (have := known.get(product_key(name))) is not None:
            # 6.13 (#280): a product of the stock – goes where it belongs (group first), keeps its kind
            suggestion = await async_suggest_place(hass, name) or {}
            area = areas.async_get_area(suggestion["area_id"]) if suggestion.get("area_id") else None
            out.append(
                {
                    "name": have["name"],
                    "known": True,
                    "kind": have.get("kind") if have.get("kind") in ("pack", "household", "medicine") else "pack",
                    "area_id": suggestion.get("area_id"),
                    "area": area.name if area else None,
                    "compartment": suggestion.get("compartment") or "",
                    **{k: suggestion[k] for k in ("reason", "group", "storage") if suggestion.get(k)},
                }
            )
            continue
        listed = stock.barcodes.for_product(item.get("ean"), name)
        remembered = suggestion_of(hass, listed, connection.user, check_user=True) if listed else {}
        if remembered:
            # 7.31 (#483): bought again – the group comes first, else kind and place of the barcode
            suggestion = await async_suggest_place(hass, name) or {}
            if remembered.get("area_id") and suggestion.get("reason") != "group":
                suggestion = {**{k: remembered[k] for k in ("area_id", "compartment")}, "reason": "before"}
            if suggestion.get("area_id") and remembered.get("kind") in ("pack", "household", "medicine"):
                area = areas.async_get_area(suggestion["area_id"])
                out.append(
                    {
                        "name": name, "kind": remembered["kind"], "area_id": suggestion["area_id"], "area": area.name if area else None,
                        "compartment": suggestion.get("compartment") or "", "remembered": remembered,
                        **{k: suggestion[k] for k in ("reason", "group", "storage") if suggestion.get(k)},
                    }
                )
                continue
        food = None if item.get("product_type") is None else item["product_type"] == "food"
        if item.get("kind") != "medicine" and (place := leisure_place(hass, connection.user, name, item.get("brand"), food)):
            out.append({"name": name, "kind": "pack", **place, "reason": "leisure", **({"remembered": remembered} if remembered else {})})  # 7.29 (#474)
            continue
        household = item.get("kind") == "household" or (item.get("product_type") or "food") not in ("food", "") or looks_household(name)
        suggestion = await async_suggest_place(hass, name) or {}
        area = areas.async_get_area(suggestion["area_id"]) if suggestion.get("area_id") else None
        out.append(
            {
                "name": name,
                "kind": "household" if household else "pack",
                "area_id": suggestion.get("area_id"),
                "area": area.name if area else None,
                "compartment": suggestion.get("compartment") or "",
                **({"remembered": remembered} if remembered else {}),
                **{k: suggestion[k] for k in ("reason", "group", "storage") if suggestion.get(k)},
            }
        )
    connection.send_result(msg["id"], {"items": out})


def async_setup_place_suggest_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("place_suggest_ws"):
        return
    domain_data["place_suggest_ws"] = True
    websocket_api.async_register_command(hass, ws_place_suggest)
    websocket_api.async_register_command(hass, ws_put_away_plan)
