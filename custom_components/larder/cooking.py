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

from .const import DATA_STOCK, DOMAIN, PACK_KINDS
from .conversions import need_amount
from .devices import device_of, entry_of
from .entity import kind_of
from .entries import entity_id_of
from .expiry import collect_expiring
from .ingredient_choice import CHOICES, Choose, choices_public, chooser, in_stock, parse_choice
from .journal import journal_user
from .keys import product_key
from .kitchen import celsius_in, substitute_ideas, substitutes_for, to_metric
from .product_units import (
    base_name,
    container_amount,
    line_amount,
    line_count,
    parse_nutrients,
    scale_line,
    section_line,
    servings_line,
)
from .recipe_book import async_get_recipe_book, servings_of
from .recipe_versions import rules_for
from .request_ids import REQUEST_ID, idempotent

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
    from .stock_view import pack_entries  # noqa: PLC0415 - avoids an import cycle

    items = [i for i in collect_expiring(hass, days=None, include_expired=True, include_undated=True, vouchers=False) if (i.get("content") or "").strip()]
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    packs = {p["cc"]: p for p in pack_entries(hass)}
    for item in items:
        device = device_of(hass, item["cc"])
        item["device_id"] = device.id if device else None
        entry = entry_of(hass, item["cc"])
        item["kind"] = kind_of(entry) if entry else None
        if stock is not None and (group := stock.group_of(item["content"])):
            item["group"] = group
        if stock is not None and (own := stock.conversions.get(product_key(item["content"]))):
            item["conversions"] = own  # 7.15 (#405): own spoon / piece weights  # 6.11 (#254): a recipe asking for the group accepts every member
        # 6.15 (#261): nutrition of the product (Open Food Facts), per 100 g
        content_id = entity_id_of(hass, "text", item["cc"], "content")
        attrs = (hass.states.get(content_id).attributes if content_id and hass.states.get(content_id) else {}) or {}
        if attrs.get("kcal_100g") is not None:
            item["nutrition"] = {"kcal": float(attrs["kcal_100g"]), **parse_nutrients(attrs.get("nutrients"))}
        # 6.11 (#255): how much is there (containers in g/ml, packs by their size per piece)
        if (pack := packs.get(item["cc"])) is not None:
            size = stock.size_of(item["content"], pack.get("package")) if stock is not None else None
            item["count"] = pack["count"]
            if size:
                item["size"] = {"amount": size["amount"], "unit": size["unit"]}
            # 7.15 (#404): an opened pack counts with what is left of it, a pack in g / ml with its amount
            from .weights import entry_amount  # noqa: PLC0415

            if held := entry_amount(pack, stock):
                item["amount"] = held
                item["by_amount"] = True  # cooking can take the amount (#405)
            elif size and size["unit"] in ("g", "ml"):
                item["amount"] = (pack["count"] * size["amount"], size["unit"])
        elif amount := container_amount(item.get("quantity"), item.get("unit")):
            item["amount"] = amount
            item["by_amount"] = True  # a container in g / ml: cooking takes the amount (#405)
    return items


def match_ingredients(
    ingredients: list[str], items: list[dict[str, Any]], check_only: list[bool] | None = None, lang: str = "en", stand_ins: bool = True,
    own: list[dict[str, Any]] | None = None, recipe_id: str | None = None,
) -> list[dict[str, Any]]:
    """Per ingredient line the entries in stock it names (earliest date first) and the one chosen first.

    6.15 (#258): a line marked *only check* (`check_only[i]`) counts for the stock check, but nothing is picked.
    `stand_ins` (7.36): look for substitutes of what is missing. `own` (7.51, #505): the household's own ones, `recipe_id`
    for those of one recipe.
    """
    from .week_plan import contents_of, same_state  # noqa: PLC0415 - avoids an import cycle

    named = contents_of(tuple(i["content"] or "" for i in items))
    groups = contents_of(tuple(i.get("group") or "" for i in items)) if any(i.get("group") for i in items) else None

    used: set[str] = set()
    out = []
    for index, line in enumerate(ingredients):
        if servings_line(line) or section_line(line):
            continue  # "Portionen: 4" and "Für den Teig:" are no ingredients
        only_check = bool(check_only and index < len(check_only) and check_only[index])
        staple = _staple(line)
        matches = [] if staple else [items[n] for n in named.named_in(line)]
        if not staple and not matches and groups is not None:
            # 6.11 (#254): only when no product is named itself, the group counts ("Milch" → every milk)
            matches = [items[n] for n in groups.named_in(line)]
        matches = [m for m in matches if same_state(line, m.get("content"))]  # 7.62 (#516)
        pick = None if only_check else next((m for m in matches if m["cc"] not in used), None)
        if pick is not None:
            used.add(pick["cc"])
        take = _take_for(line, pick) if pick is not None else 1
        row = {
            "_items": matches[:6],
            "_all": matches,  # 7.59 (#513): for what the planned dishes need of them
            "line": line,
            "staple": staple,
            "matches": [_public(m) for m in matches[:6]],
            "pick": pick["device_id"] if pick else None,
            **({"take": take} if take > 1 else {}),  # 6.14 (#186): packs to take for this (scaled) amount
            **({"check_only": True} if only_check else {}),
        }
        # 6.11 (#255): "500 g Mehl" with only 300 g there – only when every match has a known amount
        if stand_ins and not staple and not matches and not only_check:
            # 7.1 (#357): missing – what in stock can stand in, what expires first first (chosen in the dialog)
            subs = substitutes_for(base_name(line), items, used, lang, rules_for(base_name(line), own, recipe_id) if own else None)
            if subs:
                row["substitutes"] = [{**_public(s["item"]), **({"note": s["note"]} if s["note"] else {}), **({"own": True} if s.get("own") else {})} for s in subs]
                row["_subs"] = [s["item"] for s in subs]
            if ideas := substitute_ideas(base_name(line), lang):
                row["ideas"] = ideas  # 7.62 (#516): from the table, also when it is not in stock
        if own and not staple and (rules := rules_for(base_name(line), own, recipe_id)):
            row["own_substitutes"] = [{"use": r["use"], **({"note": r["note"]} if r.get("note") else {})} for r in rules]
        # 7.15 (#405): the amount this line uses from the chosen pack or container, and what stays
        if pick is not None and pick.get("by_amount") and pick.get("amount"):
            if (use := need_amount(line, pick["content"], pick.get("conversions"))) and use["unit"] == pick["amount"][1]:
                have = float(pick["amount"][0])
                row["use"] = {
                    "amount": round(min(use["amount"], have), 1),
                    "unit": use["unit"],
                    "left": round(max(0.0, have - use["amount"]), 1),
                    **({"approx": True} if use["approx"] else {}),
                }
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


def line_key(line: str) -> str:
    """The ingredient of a line, for marks that survive editing amounts ("200 g Salz" → "salz")."""
    return " ".join(base_name(line).casefold().split())


def expand_recipe(
    recipe: dict[str, Any], book: list[dict[str, Any]], factor: float = 1.0, comma: bool = True, _depth: int = 0, _seen: tuple[str, ...] = (),
    originals: dict[str, str] | None = None,
    sections: dict[int, list[str]] | None = None,
    choose: Choose | None = None,
    picked: dict[str, dict[str, Any]] | None = None,
) -> list[tuple[str, bool, str | None]]:
    """6.15 (#258/#259): the ingredient lines of a recipe as (line, only check, from recipe).

    A line naming another recipe of the book (*Pizzateig*, *2 Pizzateig*) becomes that recipe's ingredients,
    times the count on the line (one batch by default) and the portions factor; up to three levels, no loops.
    7.59 (#513): of an ingredient to choose the one `choose` says (`picked`: line → its choice); without `choose` all stay.
    """
    by_title = {" ".join(str(r.get("title") or "").casefold().split()): r for r in book}
    checks = set(recipe.get("check_only") or [])
    out: list[tuple[str, bool, str | None]] = []
    for line in recipe.get("ingredients") or []:
        if servings_line(line):
            continue
        if (heading := section_line(line)) is not None:
            # 7.7 (#393): a heading – no ingredient; where it stands is kept for the display
            if sections is not None and _depth == 0:
                sections.setdefault(len(out), []).append(heading)
            continue
        choice = parse_choice(line)
        text = " | ".join(scale_line(to_metric(o["text"], comma)[0], factor, comma) for o in choice["options"]) if choice else ""
        if choice and choose is None:
            out.append((text, line_key(line) in checks, None))
            continue
        if choice and choose is not None:
            line = choice["options"][choose(choice)]["line"]  # noqa: PLW2901
        metric, original = to_metric(line, comma)  # 7.1 (#358): cups, oz, lb → g / ml
        scaled = scale_line(metric, factor, comma)
        if choice and picked is not None:
            picked[scaled] = {**choice, "chosen": base_name(line), "open": text}
        if original and originals is not None:
            originals[scaled] = scale_line(original, factor, comma)
        sub = by_title.get(line_key(scaled))
        if sub is not None and sub.get("id") != recipe.get("id") and sub.get("id") not in _seen and _depth < 3:
            times = line_count(scaled) or 1
            for sub_line, sub_check, _ in expand_recipe(sub, book, times, comma, _depth + 1, (*_seen, str(recipe.get("id"))), originals, choose=choose, picked=picked):
                out.append((sub_line, sub_check, sub["title"]))
            continue
        out.append((scaled, line_key(scaled) in checks, None))
    return out


def own_stand_ins(rows: list[dict[str, Any]]) -> dict[str, str]:
    """7.51 (#505): missing line → what the household takes instead and has in stock."""
    return {row["line"]: str(sub["content"]) for row in rows if not row["matches"] for sub in (row.get("substitutes") or [])[:1] if sub.get("own")}


def rank_recipes(
    recipes: list[dict[str, Any]], items: list[dict[str, Any]], soon_days: int = 3, own: list[dict[str, Any]] | None = None
) -> list[dict[str, Any]]:
    """#138: recipes by the share of their ingredients in stock, then by how much of it expires soon."""
    ranked = []

    def choose(choice: dict[str, Any]) -> int:  # 7.59 (#513): one of them is enough
        return next((n for n, o in enumerate(choice["options"]) if in_stock(o, items)), 0)

    for recipe in recipes:
        expanded = expand_recipe(recipe, recipes, choose=choose)
        matched = match_ingredients([line for line, _, _ in expanded], items, [check for _, check, _ in expanded], own=own, recipe_id=recipe["id"])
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
                **({"stand_ins": swaps} if (swaps := own_stand_ins([m for m in lines if not m["matches"]])) else {}),  # 7.51 (#505)
                "short": [m["line"] for m in lines if m.get("short")][:8],  # 6.11 (#255): there, but too little
                "there": [base_name(m["line"]) for m in have][:12],  # 7.62 (#516): what is there, by name
                # … and what is there only past its date (the best quality of frozen food does not count)
                "expired": [base_name(m["line"]) for m in have if all((x["days_left"] if x["days_left"] is not None else 0) < 0 and not x.get("frozen") for x in m["matches"])][:8],
            }
        )
    # 7.8 (#398): with the same share in stock the liked ones first, badly rated (1–2 ⭐) last
    from .plan_rules import BAD_STARS, liking  # noqa: PLC0415

    by_id = {r["id"]: r for r in recipes}
    for entry in ranked:
        recipe = by_id[entry["recipe_id"]]
        entry["liking"] = liking(recipe)
        if recipe.get("favorite"):
            entry["favorite"] = True
        if recipe.get("rating"):
            entry["rating"] = recipe["rating"]
    ranked.sort(
        key=lambda r: (
            0 < int(r.get("rating") or 0) <= BAD_STARS,
            -(r["have"] / r["total"]), -r["soon"], -r["liking"], -r["have"], r["title"].casefold(),
        )
    )
    return [r for r in ranked if r["have"]]


async def async_use_up(
    hass: HomeAssistant, ccs: list[str], amounts: dict[str, int] | None = None, grams: dict[str, float] | None = None, dish: str | None = None
) -> dict[str, Any]:
    """6.16 (#262): one booking in the journal; see `_async_use_up`. 7.22 (#435): `dish` is its note."""
    from .journal import after_events, journal_scope  # noqa: PLC0415 - avoids an import cycle

    await after_events()
    with journal_scope("cooked", note=(dish or "").strip()[:120] or None) as scope:
        result: dict[str, Any] = await _async_use_up(hass, ccs, amounts, grams)
        # 7.19 (#433): what it really cost, from the bookings just made
        from .estimate import feature_on  # noqa: PLC0415
        from .journal import async_get_journal, undo_id_of  # noqa: PLC0415
        from .notify_actions import undo_action  # noqa: PLC0415
        from .spending import dish_cost  # noqa: PLC0415

        booked = await (await async_get_journal(hass)).async_flush(scope["group"])
        if undo_id := undo_id_of(booked):  # 7.23 (#440)
            result.update({"undo_id": undo_id, "undo_action": undo_action(hass, undo_id)})
        if feature_on(hass, "prices"):
            cost = dish_cost(hass, booked)
            if cost["total"]:
                result["cost"] = cost
        return result


async def _async_use_up(
    hass: HomeAssistant, ccs: list[str], amounts: dict[str, int] | None = None, grams: dict[str, float] | None = None
) -> dict[str, int]:
    """Cooked: a pack less (consumption), one portion of a container with several, else empty it as eaten.

    6.14 (#186): `amounts` – packs to take per entry for a scaled recipe (else one).
    7.15 (#405): `grams` – the amount in g / ml to take per entry (opened pack first, then the next one is opened).
    """
    from .history import async_get_history  # noqa: PLC0415
    from .stock import async_take_one  # noqa: PLC0415
    from .weight_service import async_take_amount  # noqa: PLC0415

    history = await async_get_history(hass)
    emptied = taken = 0

    def state(domain: str, cc: str, key: str) -> str | None:
        entity_id = entity_id_of(hass, domain, cc, key)
        st = hass.states.get(entity_id) if entity_id else None
        return st.state if st is not None and st.state not in ("unknown", "unavailable") else None

    for cc in ccs:
        if not (state("text", cc, "content") or "").strip():
            continue
        if (grams or {}).get(cc):
            try:
                result = await async_take_amount(hass, cc, float(grams[cc]), "eaten")
            except HomeAssistantError:
                _LOGGER.debug("Taking %s g from %s not possible", grams[cc], cc, exc_info=True)
            else:
                if result.get("left"):
                    taken += 1
                else:
                    emptied += 1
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
        number_id = entity_id_of(hass, "number", cc, "portions")
        if quantity > 1 and unit in ("portions", "pieces", "slices") and number_id:
            await hass.services.async_call("number", "set_value", {"entity_id": number_id, "value": quantity - 1}, blocking=True)
            taken += 1
            continue
        button = entity_id_of(hass, "button", cc, "empty_container")
        if button:
            history.set_pending(cc, "eaten")
            try:
                await hass.services.async_call("button", "press", {"entity_id": button}, blocking=True)
                emptied += 1
            except HomeAssistantError:
                _LOGGER.debug("Emptying %s not possible", cc, exc_info=True)
            history.pop_pending(cc)
    return {"emptied": emptied, "taken": taken}


def recipe_cost(
    hass: HomeAssistant, lines: list[str], items: list[dict[str, Any]], products: dict[str, dict[str, Any]] | None = None
) -> dict[str, Any]:
    """6.14 (#260): roughly what these ingredient lines cost, from the prices in the stock.

    Proportional when amount and size are known (200 g of a 500 g pack), by the piece for counts, else one pack.
    Lines without a known price count as `unpriced`; salt, pepper and the like are left out.
    `products` (7.33, #490): the product overview by key, when the caller asks for several dishes.
    """
    from .stock_view import stock_overview  # noqa: PLC0415 - avoids an import cycle

    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if stock is None:
        return {"total": None, "unpriced": 0}
    if products is None:
        products = {p["key"]: p for p in stock_overview(hass, stock.minimums, stock)}
    total = 0.0
    priced = unpriced = 0
    for row in match_ingredients(lines, items, stand_ins=False):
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


async def async_recipe_lines(hass: HomeAssistant, recipe: dict[str, Any], servings: int | None = None, choose: Choose | None = None) -> list[str]:
    """7.33 (#490): only the lines for `servings` – the week plan needs neither stock check nor cost of `async_recipe_info`."""
    base = servings_of(recipe)
    want = servings or base
    factor = (want / base) if base and want else 1.0
    comma = (hass.config.language or "en")[:2] in ("de", "fr", "nl")
    return [line for line, _, _ in expand_recipe(recipe, (await async_get_recipe_book(hass)).as_list(), factor, comma, choose=choose or chooser(hass))]


async def async_recipe_info(
    hass: HomeAssistant, recipe: dict[str, Any], servings: int | None = None, scale: float | None = None,
    choices: dict[str, str] | None = None, keep_choices: bool = False,
) -> dict[str, Any]:
    """6.14 (#186/#260): the recipe for `servings` persons – scaled lines, stock check and cost.

    7.51 (#505): `scale` – times the whole recipe instead, for another baking tin.
    7.59 (#513): `choices` – what was chosen of the ingredients to choose; `keep_choices`: leave them open (print, share)."""
    base = servings_of(recipe)
    want = max(1, round(base * scale)) if base and scale else servings or base
    factor = scale or ((want / base) if base and want else 1.0)
    comma = (hass.config.language or "en")[:2] in ("de", "fr", "nl")
    originals: dict[str, str] = {}
    sections: dict[int, list[str]] = {}
    book = await async_get_recipe_book(hass)
    items = stock_items(hass)
    picked: dict[str, dict[str, Any]] = {}
    expanded = expand_recipe(
        recipe, book.as_list(), factor, comma, originals=originals, sections=sections, choose=None if keep_choices else chooser(hass, choices, items), picked=picked
    )
    lines = [line for line, _, _ in expanded]
    checks = [check for _, check, _ in expanded]
    cost = recipe_cost(hass, lines, items)
    per = round(cost["total"] / want, 2) if cost["total"] is not None and want else None
    ingredients = match_ingredients(lines, items, checks, (hass.config.language or "en")[:2], own=book.substitutes, recipe_id=recipe.get("id"))
    for row, (_, _, source) in zip(ingredients, expanded, strict=False):
        if source:
            row["from"] = source  # 6.15 (#259): a line of a recipe in the recipe
        if row["line"] in picked:
            row["choice"] = picked[row["line"]]["key"]
    return {
        "servings": base,
        "for": want,
        "factor": round(factor, 3),
        "lines": lines,
        "there": [row["line"] for row in ingredients if row["matches"]],  # 7.62 (#516): what is in stock
        **({"choices": choices_public(picked, choices, items)} if picked else {}),  # 7.59 (#513)
        "parts": _with_sections(
            [
                {
                    "line": line,
                    **({"check_only": True} if check else {}),
                    **({"choice": picked[line]["key"], "open": picked[line]["open"]} if line in picked else {}),
                    **({"from": source} if source else {}),
                    **({"original": originals[line]} if line in originals else {}),  # 7.1 (#358): before converting
                }
                for line, check, source in expanded
            ],
            sections,
        ),
        # 7.1 (#351/#358): the steps for the cooking mode, °F as °C
        "steps": [celsius_in(step) for step in recipe.get("steps") or []],
        "ingredients": ingredients,
        "cost": {**cost, "per_serving": per},
        "nutrition": recipe_nutrition(ingredients, want or 1),
    }


def _with_sections(parts: list[dict[str, Any]], sections: dict[int, list[str]]) -> list[dict[str, Any]]:
    """7.7 (#393): the headings back in their place, as parts with `section`."""
    out: list[dict[str, Any]] = []
    for index in range(len(parts) + 1):
        out.extend({"line": heading, "section": True} for heading in sections.get(index, []))
        if index < len(parts):
            out.append(parts[index])
    return out


def recipe_nutrition(rows: list[dict[str, Any]], servings: int) -> dict[str, Any] | None:
    """6.15 (#261): energy, protein, fat and carbohydrates per serving from the nutrition of the matched products.

    Needs the amount in grams (or millilitres ≈ grams): from the line, or the count times the size per piece.
    Lines that cannot be counted make it *incomplete*; salt, pepper and the like are left out.
    """
    total = {"kcal": 0.0, "protein": 0.0, "fat": 0.0, "carbs": 0.0}
    counted = missing = 0
    for row in rows:
        if row["staple"]:
            continue
        item = next((m for m in row.get("_items") or [] if m.get("nutrition")), None)
        grams = None
        if item is not None:
            if (need := line_amount(row["line"])) is not None:
                grams = need[0]
            elif (count := line_count(row["line"])) and (size := item.get("size")) and size["unit"] in ("g", "ml"):
                grams = count * size["amount"]
        if item is None or grams is None:
            missing += 1
            continue
        for key in total:
            if (value := item["nutrition"].get(key)) is not None:
                total[key] += value * grams / 100
        counted += 1
    if not counted:
        return None
    return {**{k: round(v / servings, 1 if k != "kcal" else 0) for k, v in total.items()}, "complete": missing == 0, "missing": missing}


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

SCALE = vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0.1, max=10)))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cook_check",
        vol.Required("recipe_id"): str,
        vol.Optional("servings"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=100))),
        vol.Optional("scale"): SCALE,  # 7.51 (#505)
        vol.Optional("choices"): CHOICES,  # 7.59 (#513)
    }
)
@websocket_api.async_response
@journal_user
async def ws_cook_check(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    recipe = next((r for r in (await async_get_recipe_book(hass)).as_list() if r.get("id") == msg["recipe_id"]), None)
    if recipe is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    info = await async_recipe_info(hass, recipe, msg.get("servings"), msg.get("scale"), msg.get("choices"))
    from .plan import WEEK_DAYS  # noqa: PLC0415 - avoids an import cycle
    from .planned_stock import async_mark_planned  # noqa: PLC0415

    await async_mark_planned(hass, recipe, info["ingredients"], stock_items(hass), WEEK_DAYS)  # 7.59 (#513)
    info["ingredients"] = [{k: v for k, v in row.items() if not k.startswith("_")} for row in info["ingredients"]]
    connection.send_result(msg["id"], {"title": recipe["title"], **info})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recipe_info",
        vol.Required("recipe_id"): str,
        vol.Optional("servings"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=100))),
        vol.Optional("scale"): SCALE,  # 7.51 (#505)
        vol.Optional("choices"): CHOICES,  # 7.59 (#513)
    }
)
@websocket_api.async_response
@journal_user
async def ws_recipe_info(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.14 (#186/#260): scaled ingredient lines and the cost per serving of a recipe of the recipe book."""
    recipe = next((r for r in (await async_get_recipe_book(hass)).as_list() if r.get("id") == msg["recipe_id"]), None)
    if recipe is None:
        connection.send_error(msg["id"], "not_found", "recipe not found")
        return
    info = await async_recipe_info(hass, recipe, msg.get("servings"), msg.get("scale"), msg.get("choices"))
    connection.send_result(msg["id"], {k: info[k] for k in ("servings", "for", "factor", "lines", "parts", "cost", "nutrition", "steps", "there")} | ({"choices": info["choices"]} if info.get("choices") else {}))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cook_done", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("device_ids"): vol.All([str], vol.Length(max=40)),
        vol.Optional("recipe_id"): str,
        # 6.14 (#186): packs to take per device for a scaled recipe
        vol.Optional("amounts", default=dict): {str: vol.All(vol.Coerce(int), vol.Range(min=1, max=99))},
        # 7.15 (#405): the amount in g / ml to take per device (from `use` of cook_check)
        vol.Optional("grams", default=dict): {str: vol.All(vol.Coerce(float), vol.Range(min=0.1, max=100000))},
        vol.Optional("servings"): vol.All(vol.Coerce(int), vol.Range(min=1, max=100)),
        vol.Optional("title"): vol.All(str, vol.Length(max=255)),  # 7.17 (#414): a dish that is not in the book
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_cook_done(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    amounts = {cc: n for device_id, n in msg["amounts"].items() if (ccs := _ccs_of(hass, [device_id])) for cc in ccs}
    grams = {cc: g for device_id, g in msg["grams"].items() if (ccs := _ccs_of(hass, [device_id])) for cc in ccs}
    ccs = _ccs_of(hass, msg["device_ids"])
    from .recipe_book import async_get_recipe_book, async_note_cooked  # noqa: PLC0415

    recipe = (await async_get_recipe_book(hass)).get(msg.get("recipe_id"))
    dish = (recipe or {}).get("title") or msg.get("title")
    result = await async_use_up(hass, ccs, amounts, grams, dish) if ccs else {"emptied": 0, "taken": 0}

    await async_note_cooked(hass, msg.get("recipe_id"), msg.get("servings"), title=msg.get("title"), result=result)  # 7.8 (#394): also with nothing taken
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/cook_ranking"})
@websocket_api.async_response
@journal_user
async def ws_cook_ranking(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .expiry import soon_days  # noqa: PLC0415

    book = await async_get_recipe_book(hass)
    recipes = book.as_list()
    lacking = {r["id"] for r in recipes if book.missing_equipment(r)}  # 7.8 (#395): left out
    ranked = [r for r in rank_recipes(recipes, stock_items(hass), soon_days(hass), book.substitutes) if r["recipe_id"] not in lacking]
    connection.send_result(msg["id"], {"recipes": ranked})


def async_setup_cooking_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("cooking_ws"):
        return
    domain_data["cooking_ws"] = True
    for command in (ws_cook_check, ws_cook_done, ws_cook_ranking, ws_recipe_info):
        websocket_api.async_register_command(hass, command)
