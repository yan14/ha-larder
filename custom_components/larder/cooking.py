"""Cooking with the stock (6.4, Block 37).

* **Cooked** on a recipe of the recipe book (#136): Larder finds the containers and packs in stock that its
  ingredient lines name, the earliest date first; after checking, cooking takes them (a portion or a pack, the
  last one empties the entry as eaten). The meal plan's *Cooked* uses the same.
* **Leftovers** (#137): the dashboard offers to fill an empty container with the dish right away.
* **What can I cook?** (#138): the recipes of the recipe book, ranked by how many of their ingredients are in
  stock and how much of that expires soon – without AI. Salt, pepper, water and oil count as always there.

Products are never merged: an ingredient line matches a content only if all words of the content are in it.
"""

from __future__ import annotations

import logging
import math
import re
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er

from .const import DATA_STOCK, DOMAIN, PACK_KINDS
from .devices import device_of, entry_of
from .entity import kind_of
from .expiry import collect_expiring
from .product_units import base_name, container_amount, line_amount, line_count, scale_line, servings_line
from .recipe_book import async_get_recipe_book, servings_of

_LOGGER = logging.getLogger(__name__)

STAPLES = {
    "salz", "pfeffer", "wasser", "öl", "oel", "olivenöl", "rapsöl", "salt", "pepper", "water", "oil", "olive oil",
    "sel", "poivre", "eau", "huile", "zout", "peper", "olie",
}
_AMOUNT = re.compile(r"^[\d\s.,/½¼¾⅓-]*(?:g|kg|ml|l|el|tl|stk|stück|prise|tbsp|tsp|cup|cups|dose|glas|pck|päckchen)?\.?\s+", re.IGNORECASE)


def _staple(line: str) -> bool:
    text = _AMOUNT.sub("", str(line).strip().casefold())
    text = re.sub(r"\(.*?\)|,.*$", "", text).strip()
    return text in STAPLES or text.rstrip(".") in STAPLES


def stock_items(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Everything filled with food (containers, bags, packs), earliest date first, without a date last."""
    from .stock import pack_entries  # noqa: PLC0415 - avoids an import cycle

    items = [i for i in collect_expiring(hass, days=None, include_expired=True, include_undated=True, vouchers=False) if (i.get("content") or "").strip()]
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    packs = {p["cc"]: p for p in pack_entries(hass)}
    for item in items:
        device = device_of(hass, item["cc"])
        item["device_id"] = device.id if device else None
        entry = entry_of(hass, item["cc"])
        item["kind"] = kind_of(entry) if entry else None
        if stock is not None and (group := stock.group_of(item["content"])):
            item["group"] = group  # 6.11 (#254): a recipe asking for the group accepts every member
        # 6.11 (#255): how much is there (containers in g/ml, packs by their size per piece)
        if (pack := packs.get(item["cc"])) is not None:
            size = stock.size_of(item["content"], pack.get("package")) if stock is not None else None
            item["count"] = pack["count"]
            if size:
                item["size"] = {"amount": size["amount"], "unit": size["unit"]}
            if size and size["unit"] in ("g", "ml"):
                item["amount"] = (pack["count"] * size["amount"], size["unit"])
        elif amount := container_amount(item.get("quantity"), item.get("unit")):
            item["amount"] = amount
    return items


def match_ingredients(ingredients: list[str], items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Per ingredient line the entries in stock it names (earliest date first) and the one chosen first."""
    from .week_plan import uses_content  # noqa: PLC0415 - avoids an import cycle

    used: set[str] = set()
    out = []
    for line in ingredients:
        if servings_line(line):
            continue  # "Portionen: 4" is no ingredient
        staple = _staple(line)
        matches = [] if staple else [i for i in items if uses_content(line, i["content"])]
        if not staple and not matches:
            # 6.11 (#254): only when no product is named itself, the group counts ("Milch" → every milk)
            matches = [i for i in items if i.get("group") and uses_content(line, i["group"])]
        pick = next((m for m in matches if m["cc"] not in used), None)
        if pick is not None:
            used.add(pick["cc"])
        take = _take_for(line, pick) if pick is not None else 1
        row = {
            "line": line,
            "staple": staple,
            "matches": [_public(m) for m in matches[:6]],
            "pick": pick["device_id"] if pick else None,
            **({"take": take} if take > 1 else {}),  # 6.14 (#186): packs to take for this (scaled) amount
        }
        # 6.11 (#255): "500 g Mehl" with only 300 g there – only when every match has a known amount
        if matches and (need := line_amount(line)) and all(m.get("amount") and m["amount"][1] == need[1] for m in matches):
            have = round(sum(m["amount"][0] for m in matches), 1)
            if have < need[0]:
                row["short"] = {"need": need[0], "have": have, "unit": need[1]}
        out.append(row)
    return out


def _take_for(line: str, item: dict[str, Any]) -> int:
    """How many packs "Cooked" takes for this line (scaled amount ÷ size per piece), at least one."""
    size = item.get("size")
    if item.get("count") is None or not size:
        return 1
    need = line_amount(line)
    if need and size["unit"] == need[1] and size["amount"]:
        return max(1, min(int(item["count"]), math.ceil(need[0] / size["amount"] - 1e-9)))
    if (count := line_count(line)) and size["unit"] == "pcs" and size["amount"]:
        return max(1, min(int(item["count"]), math.ceil(count / size["amount"] - 1e-9)))
    return 1


def _public(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "device_id": item.get("device_id"),
        "content": item.get("content"),
        "name": item.get("name"),
        "kind": item.get("kind"),
        "area": item.get("area"),
        "best_before": item.get("best_before"),
        "days_left": item.get("days_left"),
        **({"frozen": True} if item.get("frozen") else {}),
    }


def rank_recipes(recipes: list[dict[str, Any]], items: list[dict[str, Any]], soon_days: int = 3) -> list[dict[str, Any]]:
    """#138: recipes by the share of their ingredients in stock, then by how much of it expires soon."""
    ranked = []
    for recipe in recipes:
        matched = match_ingredients(list(recipe.get("ingredients") or []), items)
        lines = [m for m in matched if not m["staple"]]
        if not lines:
            continue
        have = [m for m in lines if m["matches"]]
        soon = sum(1 for m in have if any(x["days_left"] is not None and x["days_left"] <= soon_days for x in m["matches"]))
        ranked.append(
            {
                "recipe_id": recipe["id"],
                "title": recipe["title"],
                "have": len(have),
                "total": len(lines),
                "soon": soon,
                "missing": [m["line"] for m in lines if not m["matches"]][:8],
                "short": [m["line"] for m in lines if m.get("short")][:8],  # 6.11 (#255): there, but too little
            }
        )
    ranked.sort(key=lambda r: (-(r["have"] / r["total"]), -r["soon"], -r["have"], r["title"].casefold()))
    return [r for r in ranked if r["have"]]


async def async_use_up(hass: HomeAssistant, ccs: list[str], amounts: dict[str, int] | None = None) -> dict[str, int]:
    """Cooked: a pack less (consumption), one portion of a container with several, else empty it as eaten.

    6.14 (#186): `amounts` – packs to take per entry for a scaled recipe (else one).
    """
    from .history import async_get_history  # noqa: PLC0415
    from .stock import async_take_one  # noqa: PLC0415

    registry = er.async_get(hass)
    history = await async_get_history(hass)
    emptied = taken = 0

    def state(domain: str, cc: str, key: str) -> str | None:
        entity_id = registry.async_get_entity_id(domain, DOMAIN, f"{cc}_{key}")
        st = hass.states.get(entity_id) if entity_id else None
        return st.state if st is not None and st.state not in ("unknown", "unavailable") else None

    for cc in ccs:
        if not (state("text", cc, "content") or "").strip():
            continue
        entry = entry_of(hass, cc)
        if entry is not None and kind_of(entry) in PACK_KINDS:
            try:
                result = await async_take_one(hass, cc, "eaten", max(1, int((amounts or {}).get(cc) or 1)))
            except HomeAssistantError:
                _LOGGER.debug("Taking from %s not possible", cc, exc_info=True)
                continue
            if not result.get("left"):
                emptied += 1
            else:
                taken += 1
            continue
        try:
            quantity = int(float(state("number", cc, "portions") or 0))
        except ValueError:
            quantity = 0
        unit = state("select", cc, "unit") or "portions"
        number_id = registry.async_get_entity_id("number", DOMAIN, f"{cc}_portions")
        if quantity > 1 and unit in ("portions", "pieces", "slices") and number_id:
            await hass.services.async_call("number", "set_value", {"entity_id": number_id, "value": quantity - 1}, blocking=True)
            taken += 1
            continue
        button = registry.async_get_entity_id("button", DOMAIN, f"{cc}_empty_container")
        if button:
            history.set_pending(cc, "eaten")
            try:
                await hass.services.async_call("button", "press", {"entity_id": button}, blocking=True)
                emptied += 1
            except HomeAssistantError:
                _LOGGER.debug("Emptying %s not possible", cc, exc_info=True)
            history.pop_pending(cc)
    return {"emptied": emptied, "taken": taken}


def recipe_cost(hass: HomeAssistant, lines: list[str], items: list[dict[str, Any]]) -> dict[str, Any]:
    """6.14 (#260): roughly what these ingredient lines cost, from the prices in the stock.

    Proportional when amount and size are known (200 g of a 500 g pack), by the piece for counts, else one pack.
    Lines without a known price count as `unpriced`; salt, pepper and the like are left out.
    """
    from .stock import product_key, stock_overview  # noqa: PLC0415 - avoids an import cycle

    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if stock is None:
        return {"total": None, "unpriced": 0}
    products = {p["key"]: p for p in stock_overview(hass, stock.minimums, stock)}
    total = 0.0
    priced = unpriced = 0
    for row in match_ingredients(lines, items):
        if row["staple"]:
            continue
        line = row["line"]
        product = products.get(product_key(row["matches"][0]["content"])) if row["matches"] else None
        if product is None:
            product = products.get(product_key(base_name(line)))
        price = ((product or {}).get("price") or {}).get("price")
        if price is None:
            remembered = stock.prices.get(product_key(base_name(line)))
            price = remembered.get("price") if remembered else None
        if not price:
            unpriced += 1
            continue
        size = (product or {}).get("size")
        pack = max(1, int((product or {}).get("pack_size") or 1))
        need = line_amount(line)
        count = line_count(line)
        if need and size and size["unit"] == need[1] and size["amount"]:
            cost = price * need[0] / (size["amount"] * pack)
        elif count and size and size["unit"] == "pcs" and size["amount"]:
            cost = price * count / (size["amount"] * pack)
        elif count and pack > 1:
            cost = price * count / pack
        else:
            cost = price
        total += cost
        priced += 1
    return {"total": round(total, 2) if priced else None, "unpriced": unpriced}


async def async_recipe_info(hass: HomeAssistant, recipe: dict[str, Any], servings: int | None = None) -> dict[str, Any]:
    """6.14 (#186/#260): the recipe for `servings` persons – scaled lines, stock check and cost."""
    base = servings_of(recipe)
    want = servings or base
    factor = (want / base) if base and want else 1.0
    comma = (hass.config.language or "en")[:2] in ("de", "fr", "nl")
    lines = [scale_line(line, factor, comma) for line in recipe.get("ingredients") or [] if not servings_line(line)]
    items = stock_items(hass)
    cost = recipe_cost(hass, lines, items)
    per = round(cost["total"] / want, 2) if cost["total"] is not None and want else None
    return {
        "servings": base,
        "for": want,
        "factor": round(factor, 3),
        "lines": lines,
        "ingredients": match_ingredients(lines, items),
        "cost": {**cost, "per_serving": per},
    }


def _ccs_of(hass: HomeAssistant, device_ids: list[str]) -> list[str]:
    from homeassistant.helpers import device_registry as dr  # noqa: PLC0415

    from .const import larder_id  # noqa: PLC0415

    registry = dr.async_get(hass)
    out = []
    for device_id in device_ids:
        device = registry.async_get(device_id)
        if device is not None and (cc := larder_id(device)) and cc not in out:
            out.append(cc)
    return out


# ---------- WebSocket ----------


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cook_check",
        vol.Required("recipe_id"): str,
        vol.Optional("servings"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=100))),
    }
)
@websocket_api.async_response
async def ws_cook_check(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    recipe = next((r for r in (await async_get_recipe_book(hass)).as_list() if r.get("id") == msg["recipe_id"]), None)
    if recipe is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    info = await async_recipe_info(hass, recipe, msg.get("servings"))
    connection.send_result(msg["id"], {"title": recipe["title"], **info})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_info",
        vol.Required("recipe_id"): str,
        vol.Optional("servings"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=100))),
    }
)
@websocket_api.async_response
async def ws_recipe_info(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.14 (#186/#260): scaled ingredient lines and the cost per serving of a recipe of the recipe book."""
    recipe = next((r for r in (await async_get_recipe_book(hass)).as_list() if r.get("id") == msg["recipe_id"]), None)
    if recipe is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    info = await async_recipe_info(hass, recipe, msg.get("servings"))
    connection.send_result(msg["id"], {k: info[k] for k in ("servings", "for", "factor", "lines", "cost")})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cook_done",
        vol.Required("device_ids"): vol.All([str], vol.Length(max=40)),
        vol.Optional("recipe_id"): str,
        # 6.14 (#186): packs to take per device for a scaled recipe
        vol.Optional("amounts", default=dict): {str: vol.All(vol.Coerce(int), vol.Range(min=1, max=99))},
    }
)
@websocket_api.async_response
async def ws_cook_done(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    amounts = {cc: n for device_id, n in msg["amounts"].items() if (ccs := _ccs_of(hass, [device_id])) for cc in ccs}
    result = await async_use_up(hass, _ccs_of(hass, msg["device_ids"]), amounts)
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/cook_ranking"})
@websocket_api.async_response
async def ws_cook_ranking(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .expiry import soon_days  # noqa: PLC0415

    recipes = (await async_get_recipe_book(hass)).as_list()
    connection.send_result(msg["id"], {"recipes": rank_recipes(recipes, stock_items(hass), soon_days(hass))})


def async_setup_cooking_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("cooking_ws"):
        return
    domain_data["cooking_ws"] = True
    for command in (ws_cook_check, ws_cook_done, ws_cook_ranking, ws_recipe_info):
        websocket_api.async_register_command(hass, command)
