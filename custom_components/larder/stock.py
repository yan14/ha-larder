"""Stock: packs grouped by product, minimum stock and splitting/moving.

* **Product** = content of a pack (case and spaces do not matter). The same goods can be at
  several places (one pack entry per place); the stock is the sum of all entries.
* **Minimum stock** per product (stays remembered even when the last pack is gone). If the stock falls
  below it, the product (with brand and package size) goes on the shopping list of the settings.
* **Splitting/moving**: bring a part of the packs (or all) to another place; if the same goods
  with the same date are already there, the entries are merged.
"""

from __future__ import annotations

from datetime import date, timedelta
import logging
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar, device_registry as dr
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.util import dt as dt_util

from .barcodes import code_key, complete, learn_pack, product_of, suggestion_of
from .const import (
    CONF_CC,
    DATA_STOCK,
    DOMAIN,
    KIND_BAG,
    KIND_CONTAINER,
    KIND_HOUSEHOLD,
    KIND_PACK,
    NON_FOOD_KINDS,
    PACK_KINDS,
    SIGNAL_STOCK_CHANGED,
)
from .consumption import async_open_prices
from .days import local_day
from .devices import device_of, entry_of
from .entity import kind_of
from .entries import entity_id_of
from .errors import larder_error
from .estimate import async_get_estimator
from .keys import product_key
from .shopping import async_add_to_shopping_list, shopping_list_for
from .stock_data import Stock, async_get_stock
from .stock_view import pack_entries, pack_of, stock_overview

_LOGGER = logging.getLogger(__name__)

DATA_QUIET = "stock_quiet"  # packs whose count is being rearranged right now (does not count as consumption)
AGAIN_DAYS = 90  # "eaten often": within the last this many days
AGAIN_MIN = 3  # mindestens so oft
AGAIN_MAX = 3
EVENT_RUNNING_LOW = f"{DOMAIN}_running_low"
EVENT_AUTO_REORDER = f"{DOMAIN}_auto_reorder"


def shopping_text(product: dict[str, Any], with_details: bool, packs: int | None = None, language: str = "en", pieces: int | None = None) -> str:
    """Entry for the shopping list; household items with a pack size name the number of packs, `pieces` how many to buy."""
    parts = [str(product[k]).strip() for k in ("brand", "package") if str(product.get(k) or "").strip()] if with_details else []
    if packs and int(product.get("pack_size") or 1) > 1:
        de = language.lower().startswith("de")
        parts.append(f"{packs} {('Packung' if packs == 1 else 'Packungen') if de else ('pack' if packs == 1 else 'packs')}")
    elif pieces and pieces > 1:
        parts.append(f"{pieces}×")  # 7.59 (#513): a list outside of Larder says so too
    return f"{product['name']} ({', '.join(parts)})" if parts else product["name"]


def _shopping_entry(hass: HomeAssistant, product: dict[str, Any], minimum: int, count: int, with_details: bool) -> tuple[str, int]:
    """(text, number to buy): packs for household items with a pack size, otherwise the missing count.

    7.59 (#513): with a target ("fill up to") as many as reach it."""
    from .household import packs_needed  # noqa: PLC0415 - avoids an import cycle

    size = int(product.get("pack_size") or 1)
    fill = int(product.get("fill") or 0)
    minimum = max(minimum, fill)
    if size > 1:  # 6.11 (#255): also food, e.g. a crate of 6 bottles
        packs = packs_needed(minimum, count, size)
        return shopping_text(product, with_details, packs, hass.config.language or "en"), packs
    buy = max(1, minimum - count)
    return shopping_text(product, with_details, pieces=buy if fill else None), buy


_TRACKED_PRODUCT = ("brand", "package", "pack_size", "piece")


def running_low(hass: HomeAssistant, stock: Stock, include_snoozed: bool = False) -> list[dict[str, Any]]:
    """Products with a minimum stock that will soon fall below it according to the forecast (not below yet).

    "Soon" = lasts at most the lead time for the minimum stock. Only with enough takes (forecast).
    """
    lead = int(getattr(hass.data.get(DOMAIN, {}).get("estimator"), "stock_lead_days", 7) or 7)
    today = dt_util.now().date().isoformat()
    out = []
    wanted = {key for key, info in stock.minimums.items() if int(info.get("min") or 0)}
    for product in stock_overview(hass, stock.minimums, stock, wanted) if wanted else []:
        usage = product.get("usage")
        if not product["min"] or product["low"] or not product["count"] or not usage or usage.get("lasts_days") is None:
            continue
        if usage["lasts_days"] > lead:
            continue
        if not include_snoozed and stock.reorder_snoozed.get(product["key"], "") > today:
            continue
        out.append(
            {
                "key": product["key"],
                "name": product["name"],
                "count": product["count"],
                "min": product["min"],
                "lasts_days": usage["lasts_days"],
                "brand": product["brand"],
                "package": product["package"],
                "kind": product.get("kind") or KIND_PACK,
                "piece": product.get("piece"),
            }
        )
    out.sort(key=lambda p: p["lasts_days"])
    return out


async def async_check_running_low(hass: HomeAssistant, content: str | None = None) -> list[dict[str, Any]]:
    """Report products newly "running low" (event `larder_running_low`, once per product) and, if set,
    put them on the shopping list right away. Products that last again are reset."""
    from .holiday import is_away  # noqa: PLC0415 - 7.64 (#518): on holiday it waits

    if is_away(hass):
        return []
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if stock is None:
        return []
    estimator = await async_get_estimator(hass)
    low = running_low(hass, stock, include_snoozed=True)
    keys = {p["key"] for p in low}
    new = [p for p in low if p["key"] not in stock.reorder_notified and (content is None or p["key"] == product_key(content))]
    notified = [k for k in stock.reorder_notified if k in keys] + [p["key"] for p in new]
    if notified != stock.reorder_notified:
        stock.reorder_notified = notified
        stock._save()  # noqa: SLF001
    de = (hass.config.language or "en").lower().startswith("de")
    for product in new:
        days = product["lasts_days"]
        message = (
            f"{product['name']}: noch {product['count']}, reicht ca. {days} {'Tag' if days == 1 else 'Tage'}."
            if de
            else f"{product['name']}: {product['count']} left, lasts about {days} {'day' if days == 1 else 'days'}."
        )
        hass.bus.async_fire(
            EVENT_RUNNING_LOW,
            {
                **{k: product[k] for k in ("name", "count", "min", "lasts_days", "brand", "package")},
                "title": "🛒 Bald leer" if de else "🛒 Running low",
                "message": message,
            },
        )
        if getattr(estimator, "reorder_shopping", False) and shopping_list_for(hass, product["name"], product.get("kind")):
            await async_shop_product(hass, product["name"])
    return new


async def async_shop_product(hass: HomeAssistant, content: str) -> tuple[bool, str]:
    """Put a product of the stock (with brand and package) on the shopping list and remember it for "bought"."""
    estimator = await async_get_estimator(hass)
    stock = await async_get_stock(hass)
    key = product_key(content)
    product = next((p for p in stock_overview(hass, stock.minimums, keys={key}) if p["key"] == key), None) or {"name": content}
    product = {**(stock.minimums.get(key, {}).get("product") or {}), **{k: v for k, v in product.items() if v}}
    todo = shopping_list_for(hass, product["name"], product.get("kind"))
    if not todo:
        raise larder_error("no_shopping_list")
    text, buy = _shopping_entry(
        hass, product, int(product.get("min") or 1), int(product.get("count") or 0), getattr(estimator, "shopping_details", True)
    )
    added = await async_add_to_shopping_list(hass, todo, text)
    if added:
        places = product.get("places") or []
        stock.track(text, {
            "content": product["name"],
            "product": {k: product[k] for k in _TRACKED_PRODUCT if product.get(k) and product[k] != 1},
            "kind": product.get("kind") or KIND_PACK,
            "area_id": places[0].get("area_id") if places else None,
            "compartment": places[0].get("compartment", "") if places else "",
            "count": buy,
            "source": "minimum",
        }, todo)
    return added, text


async def async_check_auto_reorder(hass: HomeAssistant) -> list[str]:
    """Buy again by consumption (5.2, #128): products switched on that run out within the lead time (forecast)
    go onto their shopping list before the minimum stock is reached – once until they were bought."""
    from .holiday import is_away  # noqa: PLC0415 - 7.64 (#518): on holiday it waits

    if is_away(hass):
        return []
    stock = await async_get_stock(hass)
    lead = int(getattr(hass.data.get(DOMAIN, {}).get("estimator"), "stock_lead_days", 7) or 7)
    today = dt_util.now().date()
    on_list = {product_key(info.get("content")) for info in stock.tracked.values()}
    added: list[str] = []
    for product in stock_overview(hass, stock.minimums, stock):
        info = stock.auto_reorder.get(product["key"])
        usage = product.get("usage")
        if info is None or not usage or usage.get("lasts_days") is None or usage["lasts_days"] > lead:
            continue
        if product["key"] in on_list or product["low"]:
            continue  # already on the list, or the minimum stock takes care of it
        last = info.get("last")
        if last and (today - date.fromisoformat(last)).days < lead:
            continue
        try:
            ok, text = await async_shop_product(hass, product["name"])
        except HomeAssistantError:
            continue
        info["last"] = today.isoformat()
        if ok:
            added.append(text)
            hass.bus.async_fire(EVENT_AUTO_REORDER, {"name": product["name"], "item": text, "lasts_days": usage["lasts_days"]})
    if added:
        stock.save_now()
    return added


def groups_overview(stock: Stock, products: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """#254: every group with its total, members and own minimum stock, alphabetically."""
    rows: dict[str, dict[str, Any]] = {}

    def row(name: str) -> dict[str, Any]:
        key = product_key(name)
        info = stock.group_minimums.get(key) or {}
        return rows.setdefault(key, {"key": key, "name": name, "count": 0, "members": [], "min": int(info.get("min") or 0), **({"fill": info["fill"]} if info.get("fill") else {})})

    for name in stock.groups.values():
        row(name)
    for product in products:
        if group := product.get("group"):
            target = row(group)
            target["count"] += product["count"]
            target["members"].append({"name": product["name"], "count": product["count"]})
    for target in rows.values():
        target["members"].sort(key=lambda m: m["name"].casefold())
        target["low"] = target["min"] > 0 and target["count"] < target["min"]
    return sorted(rows.values(), key=lambda r: r["name"].casefold())


async def async_check_group(hass: HomeAssistant, content: str | None, exclude: set[str] | None = None) -> bool:
    """#254: the group of a product below its own minimum: the group name onto the shopping list.

    Not when a member (or the group) is on the list already; True if added.
    """
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    group = stock.group_of(content) if stock is not None else None
    key = product_key(group)
    if not group or key not in stock.group_minimums:
        return False
    minimum = int(stock.group_minimums[key]["min"])
    count = sum(item["count"] for item in pack_entries(hass, exclude) if product_key(stock.group_of(item["content"])) == key)
    if count >= minimum:
        return False
    if any(product_key(stock.group_of(info.get("content"))) == key for info in stock.tracked.values()):
        return False
    todo = shopping_list_for(hass, group, KIND_PACK)
    if not todo:
        return False
    fill = int(stock.group_minimums[key].get("fill") or 0)  # 7.59 (#513)
    buy = max(1, max(minimum, fill) - count)
    text = shopping_text({"name": group}, False, pieces=buy if fill else None)
    added = await async_add_to_shopping_list(hass, todo, text)
    if added:
        stock.track(text, {"content": group, "product": {}, "kind": KIND_PACK, "count": buy, "source": "group_minimum"}, todo)
    return added


async def async_check_stock(hass: HomeAssistant, content: str | None, exclude: set[str] | None = None) -> bool:
    """Stock of a product below the minimum: onto the shopping list (not twice). True if added.

    6.11 (#254): also checks the own minimum of the product's group.
    """
    own = await _async_check_own_minimum(hass, content, exclude)
    group = await async_check_group(hass, content, exclude)
    return own or group


async def _async_check_own_minimum(hass: HomeAssistant, content: str | None, exclude: set[str] | None = None) -> bool:
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    key = product_key(content)
    if stock is None or not key or key not in stock.minimums:
        return False
    estimator = await async_get_estimator(hass)
    count, product = 0, {"name": stock.minimums[key].get("name") or content, "brand": None, "package": None}
    seen = False
    for item in pack_entries(hass, exclude):
        if product_key(item["content"]) == key:
            seen = True
            count += item["count"]
            product["brand"] = product["brand"] or item["brand"]
            product["package"] = product["package"] or item["package"]
            product["kind"] = item["kind"]
            product["pack_size"] = item["pack_size"]
            product["piece"] = item["piece"]
    if not seen:
        # nothing left: last known brand, package, kind and pack size
        product.update({k: v for k, v in (stock.minimums[key].get("product") or {}).items() if v})
    if count >= stock.minimums[key]["min"]:
        return False
    todo = shopping_list_for(hass, product["name"], product.get("kind"))
    if not todo:
        return False
    product["fill"] = stock.minimums[key].get("fill")
    text, buy = _shopping_entry(hass, product, stock.minimums[key]["min"], count, getattr(estimator, "shopping_details", True))
    added = await async_add_to_shopping_list(hass, todo, text)
    if added:
        place = next((p for p in stock_overview(hass, stock.minimums, keys={key}) if p["key"] == key), {}).get("places") or []
        stock.track(
            text,
            {
                "content": product["name"],
                "product": {k: product[k] for k in _TRACKED_PRODUCT if product.get(k) and product[k] != 1},
                "kind": product.get("kind") or KIND_PACK,
                "area_id": place[0].get("area_id") if place else None,
                "compartment": place[0].get("compartment", "") if place else "",
                "count": buy,
                "source": "minimum",
            },
            todo,
        )
    return added


# ---------- Splitting / moving ----------


async def _async_relocate(hass: HomeAssistant, cc: str, area_id: str | None, compartment: str) -> None:
    """Put an entry into another area and another compartment."""
    registry = dr.async_get(hass)
    device = device_of(hass, cc)
    if device is not None:
        registry.async_update_device(device.id, area_id=area_id or None)
    comp_id = entity_id_of(hass, "text", cc, "compartment")
    if comp_id:
        await hass.services.async_call("text", "set_value", {"entity_id": comp_id, "value": (compartment or "").strip()}, blocking=True)


async def async_open_pack(hass: HomeAssistant, cc: str, area_id: str | None = None, compartment: str | None = None) -> dict[str, Any]:
    """6.16 (#262): one booking in the journal; see `_async_open_pack`."""
    from .journal import after_events, journal_scope  # noqa: PLC0415 - avoids an import cycle

    await after_events()
    with journal_scope("opened"):
        return await _async_open_pack(hass, cc, area_id, compartment)


async def _async_open_pack(hass: HomeAssistant, cc: str, area_id: str | None = None, compartment: str | None = None) -> dict[str, Any]:
    """Open a pack: split one off if there are several, mark as opened, date for opened goods.

    With `area_id` the opened pack goes there (e.g. ketchup into the fridge). The date is estimated for the
    new place (table/AI), else "shelf life after opening" of the settings applies; at most the
    printed date.
    """
    from .disposable import async_create_items  # noqa: PLC0415 - avoids an import cycle
    from .pet_food import async_opened_days, opened_until  # noqa: PLC0415

    entries = {e.data.get(CONF_CC): e for e in hass.config_entries.async_loaded_entries(DOMAIN)}
    entry = entries.get(cc)
    source = pack_of(hass, cc)
    kind = kind_of(entry) if entry is not None else None
    if kind not in PACK_KINDS or source is None or source["opened"]:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="open_invalid")
    target_area = source["area_id"] if area_id is None else (area_id or None)
    target_comp = source["compartment"] if compartment is None else compartment.strip()
    today = dt_util.now().date().isoformat()
    ents = entry.runtime_data.resettable
    product = {**ents["content"].product, "opened": today}
    if source["count"] > 1:
        item: dict[str, Any] = {"content": source["content"], "quantity": 1, "unit": "pieces", "product": product}
        if source["best_before"]:
            item["best_before"] = date.fromisoformat(source["best_before"])
        created = await async_create_items(hass, kind, [item], target_area, target_comp)
        quiet = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_QUIET, set())
        quiet.add(cc)  # opening is not consumption (yet)
        await ents["portions"].async_set_native_value(float(source["count"] - 1))
        quiet.discard(cc)
        opened_cc = created[0]["cc"]
    else:
        await ents["content"].async_set_product(product)
        if (target_area, target_comp) != (source["area_id"], source["compartment"]):
            await _async_relocate(hass, cc, target_area, target_comp)
        opened_cc = cc
    target = entries.get(opened_cc) or next(e for e in hass.config_entries.async_loaded_entries(DOMAIN) if e.data.get(CONF_CC) == opened_cc)
    best_entity = target.runtime_data.resettable["best_before"]
    printed: date | None = best_entity.native_value
    best: date | None = None
    if kind in NON_FOOD_KINDS:
        # cosmetics and medicines: the period after opening of the product (PAO, months), else the printed date
        months = float(product.get("pao") or 0)
        if months > 0:
            best = dt_util.now().date() + timedelta(days=round(months * 30.44))
            if printed is not None and printed < best:
                best = printed
            await best_entity.async_set_value(best)
        elif kind == KIND_HOUSEHOLD and (days := await async_opened_days(hass, source["content"], (str(source.get("ean") or ""),))):
            best = opened_until(days, printed)  # 7.42 (#496): wet and dry pet food
            await best_entity.async_set_value(best)
        else:
            best = printed
        device = device_of(hass, opened_cc)
        return {"device_id": device.id if device else None, "best_before": best.isoformat() if best else None, "split": opened_cc != cc}
    from .date import in_leisure  # noqa: PLC0415 - avoids an import cycle

    if in_leisure(hass, opened_cc):  # 7.25 (#471): no date is made up in Genuss / Hobby areas
        device = device_of(hass, opened_cc)
        return {"device_id": device.id if device else None, "best_before": printed.isoformat() if printed else None, "split": opened_cc != cc}
    # 5.5: shelf life after opening of the product (table from USDA FoodKeeper → AI → setting)
    days, _info = await best_entity.async_opened_days()
    best = dt_util.now().date() + timedelta(days=days)
    if printed is not None and printed < best:
        best = printed
    await best_entity.async_set_value(best)
    device = device_of(hass, opened_cc)
    return {"device_id": device.id if device else None, "best_before": best.isoformat() if best else None, "split": opened_cc != cc}


async def async_move_packs(
    hass: HomeAssistant, cc: str, count: int, area_id: str | None, compartment: str
) -> dict[str, Any]:
    """6.16 (#262): one booking in the journal; see `_async_move_packs`."""
    from .journal import after_events, journal_scope  # noqa: PLC0415 - avoids an import cycle

    await after_events()
    with journal_scope("moved"):
        return await _async_move_packs(hass, cc, count, area_id, compartment)


async def _async_move_packs(
    hass: HomeAssistant, cc: str, count: int, area_id: str | None, compartment: str
) -> dict[str, Any]:
    """Bring `count` packs of an entry to another place (area and compartment)."""
    from .disposable import async_create_items, async_dispose  # noqa: PLC0415 - avoids an import cycle

    entries = {e.data.get(CONF_CC): e for e in hass.config_entries.async_loaded_entries(DOMAIN)}
    entry = entries.get(cc)
    if entry is None or kind_of(entry) not in (*PACK_KINDS, KIND_BAG, KIND_CONTAINER):
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    if area_id and ar.async_get(hass).async_get_area(area_id) is None:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    if kind_of(entry) in (KIND_BAG, KIND_CONTAINER):  # 7.55 (#509): containers too
        # they always move as a whole (stocktake: "elsewhere"), nothing is merged
        await _async_relocate(hass, cc, area_id, compartment)
        device = device_of(hass, cc)
        return {"moved": 1, "merged": False, "device_id": device.id if device else None}
    source = pack_of(hass, cc)
    if source is None:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    compartment = (compartment or "").strip()
    count = max(1, min(int(count), source["count"]))
    quiet: set[str] = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_QUIET, set())
    if (source["area_id"] or None) == (area_id or None) and source["compartment"] == compartment:
        return {"moved": 0, "merged": False, "device_id": source["device_id"]}
    ents = entry.runtime_data.resettable
    # target: the same goods with the same date already there? Then merge.
    target = next(
        (
            p
            for p in pack_entries(hass, {cc})
            if product_key(p["content"]) == product_key(source["content"])
            and p["best_before"] == source["best_before"]
            and (p["area_id"] or None) == (area_id or None)
            and p["compartment"] == compartment
            # 7.23.2: an amount (counted in g / ml, or the rest of an opened pack) would be lost in "2 pieces"
            and not any(x.get("measured") or x.get("left") for x in (p, source))
        ),
        None,
    )
    all_of_them = count >= source["count"]
    if target is not None:
        target_entry = entries[target["cc"]]
        await target_entry.runtime_data.resettable["portions"].async_set_native_value(float(target["count"] + count))
        await target_entry.runtime_data.resettable["unit"].async_select_option("pieces")
        if all_of_them:
            await async_dispose(hass, entry.entry_id, remember=False)
        else:
            quiet.add(cc)  # rearranging is not consumption
            await ents["portions"].async_set_native_value(float(source["count"] - count))
            quiet.discard(cc)
        return {"moved": count, "merged": True, "device_id": target["device_id"]}
    if all_of_them:
        await _async_relocate(hass, cc, area_id, compartment)
        return {"moved": count, "merged": False, "device_id": source["device_id"]}
    item: dict[str, Any] = {
        "content": source["content"],
        "quantity": count,
        "unit": "pieces",
        "product": ents["content"].product,
    }
    if source["best_before"]:
        item["best_before"] = date.fromisoformat(source["best_before"])
    created = await async_create_items(hass, kind_of(entry), [item], area_id, compartment)
    quiet.add(cc)
    await ents["portions"].async_set_native_value(float(source["count"] - count))
    quiet.discard(cc)
    return {"moved": count, "merged": False, "device_id": created[0]["device_id"]}


# ---------- Again …? ----------


def build_cook_again(
    records: list[dict[str, Any]], present: set[str], snoozed: dict[str, str], today: date | None = None
) -> list[dict[str, Any]]:
    """Eaten often (at least AGAIN_MIN× in AGAIN_DAYS days) but currently in no container and no pack."""
    from .shelf_life import split_items  # noqa: PLC0415

    today = today or dt_util.now().date()
    since = today - timedelta(days=AGAIN_DAYS)
    counts: dict[str, dict[str, Any]] = {}
    for record in records:
        if record.get("outcome") != "eaten" or record.get("kind") in NON_FOOD_KINDS:
            continue
        day = local_day(record.get("emptied"))
        if day is None or day <= since:
            continue
        for part in split_items(record.get("content") or ""):
            key = product_key(part)
            info = counts.setdefault(key, {"content": part, "count": 0, "last": day})
            info["count"] += 1
            info["last"] = max(info["last"], day)
    out = [
        {"key": k, "content": v["content"], "count": v["count"], "last": v["last"].isoformat()}
        for k, v in counts.items()
        if v["count"] >= AGAIN_MIN and k not in present and snoozed.get(k, "") <= today.isoformat()
    ]
    out.sort(key=lambda s: (-s["count"], s["last"]))
    return out[:AGAIN_MAX]


def present_products(hass: HomeAssistant) -> set[str]:
    from .expiry import collect_expiring  # noqa: PLC0415
    from .shelf_life import split_items  # noqa: PLC0415

    keys: set[str] = set()
    for item in collect_expiring(hass, days=None, include_expired=True, include_undated=True, leisure=True):
        for part in split_items(item.get("content") or ""):
            keys.add(product_key(part))
    return keys


async def async_cook_again(hass: HomeAssistant) -> list[dict[str, Any]]:
    from .history import async_get_history  # noqa: PLC0415

    stock = await async_get_stock(hass)
    history = await async_get_history(hass)
    return build_cook_again(history.records, present_products(hass), stock.snoozed)


async def _async_fill_open_prices(hass: HomeAssistant, stock: Stock, products: list[dict[str, Any]]) -> None:
    changed = False
    for product in products:
        try:
            result = await async_open_prices(hass, product["ean"])
        except Exception:  # noqa: BLE001 - background: a missing estimate must not disturb anything
            _LOGGER.debug("Open Prices für %s fehlgeschlagen", product["ean"], exc_info=True)
            continue
        if result:
            stock.remember_price(product["name"], result["price"], "openprices")
            if product["key"] in stock.prices:
                stock.prices[product["key"]]["count"] = result["count"]
            changed = True
    if changed:
        async_dispatcher_send(hass, SIGNAL_STOCK_CHANGED)


# ---------- Strichcode ----------


async def async_find_by_code(hass: HomeAssistant, code: str, content: str | None = None) -> dict[str, Any]:
    """Packs for a barcode (by the EAN, else by the product name), earliest date first.

    5.0 (search, #118): with `content` the packs of that product, without a barcode.
    """
    from .gs1 import parse_gs1  # noqa: PLC0415
    from .product import async_lookup  # noqa: PLC0415 - avoids an import cycle

    # 6.18 (#301): a GS1 2D code carries the GTIN (and the date) – the product is found by its EAN
    digits = gs1["gtin"] if (gs1 := parse_gs1(code)) else "".join(ch for ch in code if ch.isdigit())
    packs = pack_entries(hass)
    found = [p for p in packs if digits and p.get("ean") and code_key(p["ean"]) == code_key(digits)]
    if content:
        found = [p for p in packs if product_key(p["content"]) == product_key(content)]
        digits = ""
    lookup: dict[str, Any] = {}
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    # 7.31 (Block 116): the own list, then the imported one, then the product databases
    listed = (stock.barcodes.get(digits) if digits else stock.barcodes.for_product(None, content)) if stock is not None else None
    own = (listed["name"] if listed else stock.ean_names.get(digits)) if stock is not None and digits else None
    if not found and own:
        # created with this barcode before (possibly renamed): by the own name
        found = [p for p in packs if product_key(p["content"]) == product_key(own)]
    if not found and digits and listed and complete(listed):
        lookup = {
            "found": True, "name": listed["name"], "product": product_of(listed, digits),
            "product_type": "product" if listed.get("kind") == KIND_HOUSEHOLD else "food",
        }
    elif not found and digits:
        lookup = await async_lookup(hass, digits)
        if lookup.get("found"):
            key = product_key(lookup["name"])
            found = [p for p in packs if product_key(p["content"]) == key]
    # opened ones first, then the earliest date
    found.sort(key=lambda p: (not p["opened"], p["best_before"] or "9999", str(p["area"] or "￿").casefold(), p["compartment"].casefold()))
    name = found[0]["content"] if found else own or lookup.get("name") or content
    product = None if found else (lookup.get("product") if lookup.get("found") else None)
    return {
        "code": digits,
        "name": name,
        "entries": [
            {k: p[k] for k in ("device_id", "area", "area_id", "compartment", "count", "best_before", "opened", "kind")}
            for p in found
        ],
        # unknown in the stock: data for "add as a pack"
        "product": product,
        # found: what "＋ New pack" is prefilled with (product data, kind and where it already is)
        "known": _known_product(found, digits, listed) if found else None,
        # 7.31 (#483): from the barcode list – size, weights, how it is counted, kind and place
        **({"remembered": suggestion_of(hass, listed)} if listed and not found else {}),
        # food, beauty, product or petfood: anything but food is offered as a household item
        "product_type": lookup.get("product_type") if lookup.get("found") else None,
        "error": lookup.get("error"),
    }


def _known_product(found: list[dict[str, Any]], code: str, listed: dict[str, Any] | None = None) -> dict[str, Any]:
    first = found[0]
    # 7.31 (#483): the same product in another size – size, package and barcode are those of the scanned pack
    other_size = bool(listed and code and not any(p.get("ean") and code_key(p["ean"]) == code_key(code) for p in found))

    def value(key: str) -> Any:
        return next((p[key] for p in found if p.get(key)), None)

    product = {k: v for k in ("brand", "package", "piece", "price", "image") if (v := value(k))}
    if (size := max(p.get("pack_size", 1) for p in found)) > 1:
        product["pack_size"] = size
    if other_size:
        product = {k: v for k, v in product.items() if k not in ("package", "price", "pack_size")} | product_of(listed, None)
    ean = (code if other_size else None) or next((p["ean"] for p in found if p.get("ean")), None) or (code if len(code) >= 8 else None)
    if ean:
        product["ean"] = ean
    # the place where most of it already is
    place = max(found, key=lambda p: p["count"])
    return {
        "content": first["content"],
        "kind": first["kind"],
        "product": product,
        "area_id": place.get("area_id"),
        "compartment": place.get("compartment", ""),
    }


async def async_take_one(hass: HomeAssistant, cc: str, outcome: str, amount: int | None = None) -> dict[str, Any]:
    """6.16 (#262): one booking in the journal; see `_async_take_one`."""
    from .journal import after_events, journal_scope  # noqa: PLC0415 - avoids an import cycle

    await after_events()
    with journal_scope(outcome):
        return await _async_take_one(hass, cc, outcome, amount)


async def _async_take_one(hass: HomeAssistant, cc: str, outcome: str, amount: int | None = None) -> dict[str, Any]:
    """Take one pack (or one piece of a household item): used up ("eaten") or thrown away ("thrown").

    6.11 (#257): without `amount` the product's amount per tap (else one).

    Both count as consumption (the stock goes down either way). Thrown away also gets a history entry for this
    one pack, so statistics and the value thrown away include it; the last one empties the entry as usual.
    """
    from .history import async_get_history, build_record  # noqa: PLC0415 - avoids an import cycle

    entry = entry_of(hass, cc)
    source = pack_of(hass, cc)
    if entry is None or source is None:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    history = await async_get_history(hass)
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    step = amount or (stock.step_of(source["content"]) if stock is not None else None) or 1
    step = max(1, int(round(step)))
    if source["count"] <= step:
        learn_pack(hass, cc)  # 7.31 (#483): the last one – its barcode keeps size, weights and place
        button = entity_id_of(hass, "button", cc, "empty_container")
        history.set_pending(cc, outcome)
        try:
            await hass.services.async_call("button", "press", {"entity_id": button}, blocking=True)
        finally:
            history.pop_pending(cc)
        return {"left": 0}
    if outcome == "thrown":
        product = {k: source[k] for k in ("brand", "package", "ean", "price") if source.get(k)}
        history.add(
            build_record(
                cc=cc,
                name=entry.title,
                content=source["content"],
                quantity=step,
                unit="pieces",
                area=source["area"],
                filled_at=None,
                best_before=source["best_before"],
                outcome="thrown",
                compartment=source["compartment"],
                product=product,
                kind=source["kind"],
            )
        )
    await entry.runtime_data.resettable["portions"].async_set_native_value(float(source["count"] - step))
    return {"left": source["count"] - step, **({"taken": step} if step != 1 else {})}


async def async_put_away(
    hass: HomeAssistant, code: str, content: str | None = None, packs: int = 1, best_before: str | None = None, read: str | None = None
) -> dict[str, Any]:
    """Put one bought product away by its barcode (#96).

    Known product: one pack more at its usual place (where most of it is). It joins an entry there without a
    best-before date, else a new entry is made (price and date can be added right away, 5.0). The matching
    shopping list item is ticked off. Household items
    get a whole pack (pieces per pack). Bought items of the product on the start page are taken care of.
    Unknown: nothing is made, the dashboard collects it (with the name from the product databases).
    """

    from .gs1 import parse_gs1  # noqa: PLC0415

    # 6.18 (#301): a GS1 2D code (DataMatrix, Digital Link) brings the best-before date along
    gs1 = parse_gs1(code) if code and not content else None
    if best_before and not (gs1 and gs1.get("best_before")):
        # 7.12 (#422): the printed date read on the photo of the shopping
        gs1 = {**(gs1 or {"gtin": code}), "best_before": best_before}
    found = await async_find_by_code(hass, code, content)
    known = found.get("known")
    if not known:
        unknown = {"status": "unknown", **{k: found.get(k) for k in ("code", "name", "product", "product_type")}}
        if found.get("remembered"):
            unknown["remembered"] = found["remembered"]  # 7.31 (#483)
        if gs1:
            if gs1.get("gtin"):
                unknown["code"] = gs1["gtin"]
            if gs1.get("best_before"):
                unknown["best_before"] = gs1["best_before"]
        if read:
            unknown["best_before_read"] = read
        return unknown
    from .shopping_mode import async_shopping_details, async_tick_off  # noqa: PLC0415 - avoids an import cycle

    result = await async_add_known(hass, known, packs, read=read)
    if gs1 and gs1.get("best_before") and known["kind"] != KIND_HOUSEHOLD:
        details = await async_shopping_details(hass, result["device_id"], result.get("added") or 1, None, date.fromisoformat(gs1["best_before"]))
        result.update({"device_id": details.get("device_id", result["device_id"]), "best_before": gs1["best_before"], "date_scanned": True})
        result.pop("suggest", None)
    # 5.0 (#120): like the shopping mode and the receipt, the shopping list item is ticked off
    result["ticked"] = await async_tick_off(hass, [known["content"]])
    return result


def _measured_size(hass: HomeAssistant, key: str, kind: str, ean: Any = None) -> tuple[int, str] | None:
    """7.23.2: the size of a full pack of a product counted in g / ml, when one in stock knows it (7.31: or the barcode)."""
    from .weights import full_weights  # noqa: PLC0415 - avoids an import cycle

    stock = hass.data.get(DOMAIN, {}).get("stock")
    listed = stock.barcodes.get(ean) if stock is not None and ean else None
    if listed and listed.get("net") and listed.get("counted") in ("g", "ml"):
        return max(1, round(listed["net"])), "grams" if listed["counted"] == "g" else "milliliters"
    for pack in pack_entries(hass):
        if product_key(pack["content"]) != key or pack["kind"] != kind or not (measured := pack.get("measured")):
            continue
        if full := full_weights(pack, stock=stock, content=pack["content"], kind=kind, cc=pack["cc"])["values"].get("net"):
            return max(1, round(full)), "grams" if measured["unit"] == "g" else "milliliters"
    return None


def _other_size(hass: HomeAssistant, one: Any, two: Any) -> bool:
    """7.31 (#483): two barcodes whose packs differ in size (200 g and 1 kg) do not share an entry."""
    stock = hass.data.get(DOMAIN, {}).get("stock")
    if stock is None or not one or not two or code_key(one) == code_key(two):
        return False
    sizes = [stock.barcodes.net_of(e) for e in (one, two)]
    return None not in sizes and sizes[0] != sizes[1]


async def async_add_known(hass: HomeAssistant, known: dict[str, Any], packs: int = 1, fixed_place: bool = False, read: str | None = None) -> dict[str, Any]:
    """`packs` packs of a known product more, at its usual place (put away, shopping mode).

    6.21 (#304): `fixed_place` keeps the area and compartment of `known` (an action that names the place).
    """
    from .disposable import async_create_items  # noqa: PLC0415 - avoids an import cycle
    from .place_suggest import async_suggest_place  # noqa: PLC0415 - avoids an import cycle

    key = product_key(known["content"])
    area_id, compartment = known.get("area_id"), known.get("compartment") or ""
    # 6.13 (#273): the group first, then where most closed packs of it are (an opened jar elsewhere does not count)
    suggestion = None if fixed_place else await async_suggest_place(hass, known["content"])
    if suggestion and suggestion.get("reason") in ("group", "same") and suggestion.get("area_id"):
        area_id, compartment = suggestion["area_id"], suggestion.get("compartment") or ""
    packs = max(1, int(packs or 1))
    size = int(known["product"].get("pack_size") or 1) * packs  # 6.11 (#255): pieces per pack for every kind
    target = next(
        (
            p for p in pack_entries(hass)
            if product_key(p["content"]) == key and p["kind"] == known["kind"] and not p["best_before"] and not p["opened"] and not p.get("measured")
            and (p["area_id"] or None) == (area_id or None) and p["compartment"] == compartment
            and not _other_size(hass, p.get("ean"), known["product"].get("ean"))
        ),
        None,
    )
    if target is not None:
        entry = entry_of(hass, target["cc"])
        count = target["count"] + size
        await entry.runtime_data.resettable["portions"].async_set_native_value(float(count))
        device_id = target["device_id"]
    else:
        product = {k: v for k, v in known["product"].items() if k not in ("left", "start_amount", "opened")}
        item = {"content": known["content"], "quantity": size, "unit": "pieces", "product": product}
        items = [item]
        if full := _measured_size(hass, key, known["kind"], known["product"].get("ean")):
            # 7.23.2: the product is counted in g / ml – every new pack is one of its own with its full size
            items = [{**item, "quantity": full[0], "unit": full[1], "product": dict(product)} for _ in range(packs)]
            size = packs
        created = await async_create_items(hass, known["kind"], items, area_id, compartment)
        count, device_id = size, created[0]["device_id"]
    stock = await async_get_stock(hass)
    stock.dismiss_product(known["content"])
    stock.remember_recent(known["content"], known["kind"], known.get("product"), area_id, compartment)
    stock.log_put_away(device_id, known["content"], known["kind"], size, read)
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    from .put_away_review import suggest_best_before  # noqa: PLC0415 - avoids an import cycle

    suggestion = suggest_best_before(hass, stock, known["content"], known["kind"], device_id)
    return {
        **({"suggest": suggestion} if suggestion else {}),
        "status": "added",
        "content": known["content"],
        "kind": known["kind"],
        "device_id": device_id,
        "area": area.name if area else None,
        "compartment": compartment,
        "count": count,
        "added": size,
        "new_entry": target is None,
    }
