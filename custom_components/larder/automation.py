"""Actions for automations (6.21, #304).

Automations, scripts, NFC tags, buttons and Assist can book stock without the dashboard (like Grocy's consume / add /
consume_recipe / add_missing_products):

- `larder.take` – take out a product (opened first, then the earliest date) or a chosen entry
- `larder.add_stock` – put a product away (by name or barcode), optionally with best-before date and place
- `larder.cooked` – a recipe was cooked: its ingredients are taken out like with *Cooked* in the dashboard
- `larder.add_missing_to_shopping_list` – everything below its minimum stock onto the shopping list

Every booking lands in the journal marked as made by an automation (with the person, when one started it) and
can be undone there.
"""

from __future__ import annotations

from datetime import date
from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import config_validation as cv

from .barcodes import expand_remembered
from .const import DATA_STOCK, DOMAIN, KIND_HOUSEHOLD, KIND_PACK, PACK_KINDS
from .devices import cc_of_device
from .journal import after_events, journal_scope
from .keys import product_key

SERVICE_TAKE = "take"
SERVICE_ADD_STOCK = "add_stock"
SERVICE_COOKED = "cooked"
SERVICE_ADD_MISSING = "add_missing_to_shopping_list"
DATA_AUTOMATION = "automation_services"
VIA = "automation"


def _error(key: str, **placeholders: str) -> ServiceValidationError:
    return ServiceValidationError(translation_domain=DOMAIN, translation_key=key, translation_placeholders=placeholders or None)


def _find_pack(hass: HomeAssistant, product: str) -> dict[str, Any] | None:
    """The pack to take of a product: by its name, else by its group; opened ones first, then the earliest date."""
    from .stock_view import pack_entries  # noqa: PLC0415 - avoids an import cycle

    key = product_key(product)
    entries = pack_entries(hass)
    found = [p for p in entries if product_key(p["content"]) == key]
    if not found:
        stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        if stock is not None:
            found = [p for p in entries if product_key(stock.group_of(p["content"]) or "") == key]
    found.sort(key=lambda p: (not p["opened"], p["best_before"] or "9999", str(p["area"] or "￿").casefold()))
    return found[0] if found else None


async def async_take(
    hass: HomeAssistant,
    product: str | None,
    device_id: str | None,
    amount: int | None,
    outcome: str,
    user_id: str | None = None,
    grams: float | None = None,
    note: str | None = None,
    strict: bool = False,
    leisure_too: bool = True,
) -> dict[str, Any]:
    from .journal import async_get_journal, undo_id_of  # noqa: PLC0415
    from .leisure_log import api_info  # noqa: PLC0415
    from .notify_actions import undo_action  # noqa: PLC0415
    from .stock import async_take_one  # noqa: PLC0415
    from .stock_view import pack_entries, pack_of  # noqa: PLC0415

    if grams is not None:
        return await _async_take_grams(hass, product, device_id, grams, outcome, user_id, note, strict, leisure_too)
    if device_id:
        cc = cc_of_device(hass, device_id)
        source = pack_of(hass, cc) if cc else None
        if source is None:
            raise _error("not_in_stock", product=device_id)
    else:
        source = _find_pack(hass, product or "")
        if source is None:
            raise _error("not_in_stock", product=product or "")
    if strict and amount and amount > source["count"]:
        raise _error("not_enough", product=source["content"], have=str(source["count"]), need=str(amount))
    await after_events()
    with journal_scope(outcome, user_id, via=VIA, note=note) as scope:
        result = await async_take_one(hass, source["cc"], outcome, amount)
    # 7.16 (#429): booked right away, so the answer can name what `larder.undo` needs
    undo_id = undo_id_of(await (await async_get_journal(hass)).async_flush(scope["group"]))
    # 7.13 (#424): how much of the product is left in all places (for "Taken – 7 left")
    key = product_key(source["content"])
    total = sum(p["count"] for p in pack_entries(hass) if product_key(p["content"]) == key)
    piece = source.get("piece") if source.get("kind") == KIND_HOUSEHOLD else None
    return {
        "product": source["content"], "device_id": source["device_id"], "taken": result.get("taken", amount or 1), "left": result["left"],
        "total_left": total, **({"piece": piece} if piece else {}),
        "emptied": not result["left"], **({"undo_id": undo_id, "undo_action": undo_action(hass, undo_id)} if undo_id else {}), **({"note": note} if note else {}), **api_info(),
    }


def _known_amounts(hass: HomeAssistant, leisure: bool) -> list[dict[str, Any]]:
    """7.23 (#438): packs and containers with a known amount in g / ml, opened ones first, then the earliest date.

    Either those in "Genuss / Hobby" or all others – an amount is never collected from both.
    """
    from .devices import device_of  # noqa: PLC0415
    from .expiry import collect_expiring  # noqa: PLC0415
    from .household import leisure_area_ids  # noqa: PLC0415
    from .stock_view import pack_entries  # noqa: PLC0415
    from .weight_service import _amount  # noqa: PLC0415 - exact, `quantity` is rounded
    from .weights import entry_amount  # noqa: PLC0415

    areas = leisure_area_ids(hass)
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    found = [
        {**{k: p.get(k) for k in ("cc", "device_id", "content", "kind", "opened", "best_before", "area_id")}, "amount": amount}
        for p in pack_entries(hass)
        if (p["area_id"] in areas) == leisure and (amount := entry_amount(p, stock))
    ]
    for item in collect_expiring(hass, days=None, include_expired=True, include_undated=True, leisure=True, vouchers=False):
        if item["kind"] in PACK_KINDS or not item.get("content") or not (amount := _amount(hass, item["cc"])) or amount[0] <= 0:
            continue
        device = device_of(hass, item["cc"])
        if device is None or (device.area_id in areas) != leisure:
            continue
        best = str(item.get("best_before") or "")
        found.append(
            {"cc": item["cc"], "device_id": device.id, "content": item["content"], "kind": item["kind"], "opened": False, "best_before": best[:10] or None, "area_id": device.area_id, "amount": amount}
        )
    return sorted(found, key=lambda p: (not p["opened"], str(p["best_before"] or "9999")))


def _find_amount(hass: HomeAssistant, product: str | None, device_id: str | None, leisure_too: bool) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Where an amount in g / ml starts, and everything it may come from.

    A product in "Genuss / Hobby" comes from there, as before 7.23 – else from the other areas.
    """
    from .household import leisure_area_ids  # noqa: PLC0415
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    key = product_key(product or "")
    refused = False
    for leisure in (True, False):
        pool = _known_amounts(hass, leisure)
        if leisure:
            # as before: from the packs – a container only when there is no pack
            packs = [p for p in pool if p["kind"] in PACK_KINDS]
        if device_id:
            cc = cc_of_device(hass, device_id)
            source = next((p for p in pool if p["cc"] == cc), None)
        else:
            own = [p for p in pool if product_key(p["content"]) == key]
            if not own and stock is not None:
                own = [p for p in pool if product_key(stock.group_of(p["content"]) or "") == key]
            if leisure:
                own = [p for p in own if p in packs] or own
            source = own[0] if own else None
        if source is None:
            continue
        if leisure and not leisure_too:
            refused = True
            continue
        same = [p for p in pool if product_key(p["content"]) == product_key(source["content"])]
        if leisure and source["kind"] in PACK_KINDS:
            same = [p for p in same if p["kind"] in PACK_KINDS]
        return source, same
    if refused:
        raise Unauthorized(permission="admin")
    # it is there, but nobody knows how much is in it
    if device_id:
        from .stock_view import pack_of  # noqa: PLC0415

        cc = cc_of_device(hass, device_id)
        there = pack_of(hass, cc) if cc else None
    else:
        there = _find_pack(hass, product or "")
    if there is not None:
        if not leisure_too and there["area_id"] in leisure_area_ids(hass):
            raise Unauthorized(permission="admin")
        raise _error("weights_need_net")
    raise _error("not_in_stock", product=device_id or product or "")


async def _async_take_grams(
    hass: HomeAssistant, product: str | None, device_id: str | None, grams: float, outcome: str, user_id: str | None,
    note: str | None = None, strict: bool = False, leisure_too: bool = True,
) -> dict[str, Any]:
    """7.15 (#420): take an exact amount (e.g. what a shisha mix used); 7.23 (#438): in every area, from containers too."""
    from .household import leisure_area_ids  # noqa: PLC0415
    from .journal import async_get_journal, undo_id_of  # noqa: PLC0415
    from .leisure_log import api_info  # noqa: PLC0415
    from .notify_actions import undo_action  # noqa: PLC0415
    from .weight_service import async_take_amount, product_amount  # noqa: PLC0415

    source, pool = _find_amount(hass, product, device_id, leisure_too)
    taken, remaining, result = 0.0, round(float(grams), 1), {}

    leisure = source["area_id"] in leisure_area_ids(hass)
    packs_only = all(p["kind"] in PACK_KINDS for p in pool)

    def rest_of() -> list[dict[str, Any]]:
        return [
            p for p in _known_amounts(hass, leisure)
            if product_key(p["content"]) == product_key(source["content"]) and (not leisure or not packs_only or p["kind"] in PACK_KINDS)
        ]

    if strict and (have := round(sum(p["amount"][0] for p in pool), 1)) < remaining - 0.05:
        # 7.16 (#429): nothing is booked; without `strict` what is there is taken and `short` tells what was missing
        unit = source["amount"][1]
        raise _error("not_enough", product=source["content"], have=f"{have:g} {unit}", need=f"{remaining:g} {unit}")
    current: dict[str, Any] | None = source
    used: list[dict[str, Any]] = []
    await after_events()
    with journal_scope(outcome, user_id, via=VIA, note=note) as scope:
        while current is not None and remaining > 0:
            result = await async_take_amount(hass, current["cc"], remaining, outcome)
            taken += result["taken"]
            used.append({"device_id": current["device_id"], "grams": result["taken"], "left": result["left"], "emptied": bool(result.get("emptied"))})
            remaining = round(result.get("short") or 0, 1)
            # an entry used up: the rest from the next one of the product (opened ones first)
            rest = rest_of() if remaining > 0 else []
            current = rest[0] if rest else None
    undo_id = undo_id_of(await (await async_get_journal(hass)).async_flush(scope["group"]))
    if leisure and packs_only:
        total = (product_amount(hass, source["content"]) or {}).get("amount")
    else:
        total = round(sum(p["amount"][0] for p in rest_of()), 1)
    return {
        "product": source["content"],
        "device_id": source["device_id"],
        "grams": round(taken, 1),
        "left": result.get("left"),
        "unit": result.get("unit", "g"),
        **({"short": remaining} if remaining > 0 else {}),
        **({"total_left": total} if total is not None else {}),
        "emptied": any(u["emptied"] for u in used),
        "containers": used,  # 7.16 (#429): from which packs
        **({"undo_id": undo_id, "undo_action": undo_action(hass, undo_id)} if undo_id else {}),
        **({"note": note} if note else {}),
        **api_info(),
    }


async def async_add_stock(
    hass: HomeAssistant,
    product: str | None,
    code: str | None,
    packs: int,
    best_before: date | None,
    area_id: str | None,
    compartment: str | None,
    user_id: str | None = None,
    via: str = VIA,
) -> dict[str, Any]:
    from .disposable import async_create_items  # noqa: PLC0415
    from .shopping_mode import async_shopping_details, async_tick_off  # noqa: PLC0415
    from .stock import async_add_known, async_find_by_code  # noqa: PLC0415

    found = await async_find_by_code(hass, code or "", None if code else product)
    known = found.get("known")
    await after_events()
    with journal_scope("added", user_id, via=via):
        if known is not None:
            if area_id:
                known = {**known, "area_id": area_id, "compartment": compartment or ""}
            result = await async_add_known(hass, known, packs, fixed_place=bool(area_id))
            name, kind, device_id, added = result["content"], result["kind"], result["device_id"], result.get("added") or packs
        else:
            name = (found.get("name") or product or "").strip()
            if not name:
                raise _error("unknown_product", product=code or "")
            remembered = found.get("remembered") or {}
            kind = remembered.get("kind") or (KIND_HOUSEHOLD if found.get("product_type") in ("product", "beauty", "petfood") else KIND_PACK)
            item = {"content": name, "quantity": packs, "unit": "pieces", "product": dict(found.get("product") or {})}
            if found.get("code"):
                item["product"]["ean"] = found["code"]
            if remembered and not area_id:
                # 7.31 (#483): bought again – at the place of its barcode
                area_id, compartment = remembered.get("area_id"), remembered.get("compartment")
            items = expand_remembered(hass, [{**item, "remembered": True}])
            created = await async_create_items(hass, kind, items, area_id, compartment or "")
            device_id, added = created[0]["device_id"], packs
        if best_before is not None and kind != KIND_HOUSEHOLD:
            details = await async_shopping_details(hass, device_id, added, None, best_before)
            device_id = details.get("device_id", device_id)
    ticked = await async_tick_off(hass, [name])
    return {"product": name, "device_id": device_id, "added": added, "new": known is None, "ticked": ticked}


async def async_cooked(hass: HomeAssistant, recipe_name: str, servings: int | None, user_id: str | None = None) -> dict[str, Any]:
    from .cooking import _ccs_of, async_recipe_info, async_use_up  # noqa: PLC0415
    from .recipe_book import async_get_recipe_book  # noqa: PLC0415

    recipes = (await async_get_recipe_book(hass)).as_list()
    wanted = " ".join(recipe_name.split()).casefold()
    recipe = next((r for r in recipes if r.get("id") == recipe_name), None) or next(
        (r for r in recipes if str(r.get("title") or "").casefold() == wanted), None
    ) or next((r for r in recipes if wanted and wanted in str(r.get("title") or "").casefold()), None)
    if recipe is None:
        raise _error("recipe_not_found", recipe=recipe_name)
    info = await async_recipe_info(hass, recipe, servings)
    device_ids: list[str] = []
    amounts: dict[str, int] = {}
    grams: dict[str, float] = {}
    missing: list[str] = []
    for row in info["ingredients"]:
        if row.get("check_only") or row.get("staple"):
            continue
        if not row.get("pick"):
            missing.append(row["line"])
            continue
        device_ids.append(row["pick"])
        if row.get("use"):
            grams[row["pick"]] = grams.get(row["pick"], 0) + row["use"]["amount"]  # 7.15 (#405): the amount
        elif row.get("take", 1) > 1:
            amounts[row["pick"]] = row["take"]
    ccs = _ccs_of(hass, list(dict.fromkeys(device_ids)))
    by_cc = {cc: n for device_id, n in amounts.items() for cc in _ccs_of(hass, [device_id])}
    grams_cc = {cc: g for device_id, g in grams.items() for cc in _ccs_of(hass, [device_id])}
    await after_events()
    with journal_scope("cooked", user_id, via=VIA):
        result = await async_use_up(hass, ccs, by_cc, grams_cc, recipe["title"]) if ccs else {"emptied": 0, "taken": 0}
        from .recipe_book import async_note_cooked  # noqa: PLC0415

        await async_note_cooked(hass, recipe["id"], info.get("for") or servings, user_id, recipe["title"], result)  # 7.8 (#394)
    return {"recipe": recipe["title"], "servings": info.get("servings"), **result, "missing": missing}


async def async_add_missing(hass: HomeAssistant, kind: str) -> dict[str, Any]:
    """Everything below its minimum stock onto its shopping list (what is already on it stays as it is)."""
    from .stock import async_shop_product  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415
    from .stock_view import stock_overview  # noqa: PLC0415

    stock = await async_get_stock(hass)
    on_list = {product_key(info.get("content")) for info in stock.tracked.values()}
    added: list[str] = []
    already: list[str] = []
    for item in stock_overview(hass, stock.minimums, stock):
        if not item.get("low"):
            continue
        household = item.get("kind") == KIND_HOUSEHOLD
        if (kind == "food" and household) or (kind == "household" and not household):
            continue
        if item["key"] in on_list:
            already.append(item["name"])
            continue
        try:
            ok, text = await async_shop_product(hass, item["name"])
        except Exception:  # noqa: BLE001 - no list for this product: the others still go on theirs
            continue
        (added if ok else already).append(text if ok else item["name"])
    return {"added": added, "already": already}


def async_setup_automation_services(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_AUTOMATION):
        return
    domain_data[DATA_AUTOMATION] = True

    async def take(call: ServiceCall) -> dict[str, Any]:
        if not call.data.get("product") and not call.data.get("device_id"):
            raise _error("product_or_entry")
        # 7.15 (#420): grams out of "Genuss / Hobby" only for administrators – automations and other integrations
        # (no user) may as usual; 7.23 (#438): everyone in the other areas
        user = await hass.auth.async_get_user(call.context.user_id) if call.context.user_id else None
        admin = not call.context.user_id or bool(user and user.is_admin)
        user_id = call.context.user_id
        if wanted := call.data.get("user_id"):
            # 7.23 (#440): an automation books for the person who scanned the tag
            if not admin:
                raise Unauthorized(context=call.context)
            if await hass.auth.async_get_user(wanted) is not None:
                user_id = wanted
        return await async_take(
            hass,
            call.data.get("product"),
            call.data.get("device_id"),
            call.data.get("amount"),
            call.data["outcome"],
            user_id,
            call.data.get("grams"),
            call.data.get("note"),
            call.data["strict"],
            admin,
        )

    async def add_stock(call: ServiceCall) -> dict[str, Any]:
        if not call.data.get("product") and not call.data.get("code"):
            raise _error("product_or_code")
        return await async_add_stock(
            hass,
            call.data.get("product"),
            call.data.get("code"),
            call.data["packs"],
            call.data.get("best_before"),
            call.data.get("area_id"),
            call.data.get("compartment"),
            call.context.user_id,
        )

    async def cooked(call: ServiceCall) -> dict[str, Any]:
        return await async_cooked(hass, call.data["recipe"], call.data.get("servings"), call.context.user_id)

    async def add_missing(call: ServiceCall) -> dict[str, Any]:
        return await async_add_missing(hass, call.data["kind"])

    text = vol.All(cv.string, vol.Length(min=1, max=255))
    hass.services.async_register(
        DOMAIN,
        SERVICE_TAKE,
        take,
        schema=vol.Schema(
            {
                vol.Optional("product"): text,
                vol.Optional("device_id"): cv.string,
                vol.Optional("amount"): vol.All(vol.Coerce(int), vol.Range(min=1, max=999)),
                vol.Optional("grams"): vol.All(vol.Coerce(float), vol.Range(min=0.1, max=100000)),
                vol.Optional("outcome", default="eaten"): vol.In(("eaten", "thrown")),
                vol.Optional("note"): vol.All(cv.string, vol.Length(min=1, max=200)),  # 7.16 (#429)
                vol.Optional("strict", default=False): cv.boolean,
                vol.Optional("user_id"): vol.Any(None, vol.All(str, vol.Length(max=64))),  # 7.23 (#440)
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_ADD_STOCK,
        add_stock,
        schema=vol.Schema(
            {
                vol.Optional("product"): text,
                vol.Optional("code"): vol.All(cv.string, vol.Length(min=1, max=300)),
                vol.Optional("packs", default=1): vol.All(vol.Coerce(int), vol.Range(min=1, max=50)),
                vol.Optional("best_before"): cv.date,
                vol.Optional("area_id"): cv.string,
                vol.Optional("compartment"): vol.All(cv.string, vol.Length(max=60)),
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_COOKED,
        cooked,
        schema=vol.Schema(
            {vol.Required("recipe"): text, vol.Optional("servings"): vol.All(vol.Coerce(int), vol.Range(min=1, max=100))}
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
    hass.services.async_register(
        DOMAIN,
        SERVICE_ADD_MISSING,
        add_missing,
        schema=vol.Schema({vol.Optional("kind", default="all"): vol.In(("all", "food", "household"))}),
        supports_response=SupportsResponse.OPTIONAL,
    )
