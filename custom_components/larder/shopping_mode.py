"""Shopping mode and recurring purchases (4.10).

**Shopping mode:** the dashboard shows the open items of every list Larder uses, grouped by store section.
Ticking one off completes it on its to-do list and puts it into stock right away: a known product (in stock now,
put on the list by Larder or with a minimum stock) gets one more pack – or as many as Larder asked for – at its
usual place, like *Put away* (4.3). Anything else is reported as unknown; the dashboard collects it and opens the
add dialog at the end. "Bought – into stock?" does not offer it again.

**Recurring purchases:** products you buy regularly without counting them (a crate of water every Friday, milk
twice a week) go onto their list on the chosen weekdays or every n days, once a day at 8:00 – never twice while
still open on the list.
"""

from __future__ import annotations

from datetime import date
from itertools import zip_longest
import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

from .barcodes import expand_remembered
from .const import DOMAIN, KIND_PACK, PACK_KINDS
from .errors import larder_error, send_error
from .journal import journal_user
from .keys import product_key, store_key
from .request_ids import REQUEST_ID, idempotent
from .sections import merge_order, section_of, section_order
from .shopping import async_add_to_shopping_list, default_list, shopping_list_for
from .stock import _known_product, async_add_known, async_find_by_code
from .stock_data import async_get_stock
from .stock_view import pack_entries, pack_of

_LOGGER = logging.getLogger(__name__)

MAX_RECURRING = 50


def shopping_lists(hass: HomeAssistant, stock, leisure: bool = True) -> list[str]:
    """Every list Larder writes to: default lists, lists of products, lists of tracked items.

    7.13 (#425): the list for "Genuss / Hobby" only for those who may see it (`leisure`).
    """
    from .pets import pets_list  # noqa: PLC0415
    from .shopping import leisure_list  # noqa: PLC0415

    lists = [default_list(hass), default_list(hass, "household"), default_list(hass, "medicine")]
    if leisure:
        lists.append(leisure_list(hass))
    lists.append(pets_list(hass))  # 7.24 (#103)
    lists += list(stock.lists.values())
    lists += [info.get("list") for info in stock.tracked.values()]
    lists += [r.get("list") for r in stock.recurring.values()]
    # only real entity IDs (a broken value must not break the shopping mode), each once, in this order
    clean = [str(e).strip() for e in lists if isinstance(e, str) and str(e).strip().startswith("todo.")]
    hide = None if leisure else leisure_list(hass)
    return [entity for entity in dict.fromkeys(clean) if hass.states.get(entity) is not None and entity != hide]


def known_for(
    hass: HomeAssistant, stock, summary: str, tracked: dict[str, Any] | None = None, entries: list[dict[str, Any]] | None = None
) -> tuple[dict[str, Any] | None, int]:
    """What a list item is in Larder (content, kind, product data, usual place) and how many packs; or None."""
    if tracked is None:
        tracked = stock.tracked.get(summary.strip().casefold()) or {}
    content = tracked.get("content") or summary.split(" (", 1)[0].strip()
    key = product_key(content)
    packs = int(tracked.get("count") or 1)
    found = [p for p in (pack_entries(hass) if entries is None else entries) if product_key(p["content"]) == key]
    if found:
        return _known_product(found, ""), packs
    kind = tracked.get("kind") or ((stock.minimums.get(key) or {}).get("product") or {}).get("kind")
    if kind in PACK_KINDS or (key in stock.minimums and not kind):
        product = {**((stock.minimums.get(key) or {}).get("product") or {}), **(tracked.get("product") or {})}
        product.pop("kind", None)
        name = (stock.minimums.get(key) or {}).get("name") or content
        return {
            "content": name,
            "kind": kind or KIND_PACK,
            "product": {k: v for k, v in product.items() if v},
            "area_id": tracked.get("area_id"),
            "compartment": tracked.get("compartment") or "",
        }, packs
    return None, packs



def _picture(hass: HomeAssistant, content: str, fallback: str | None) -> str | None:
    """6.24 (#309): the own photo of the product, else the picture from Open Food Facts (None while switched off)."""
    from .pictures import DATA_PICTURES, pictures_on  # noqa: PLC0415

    if not pictures_on(hass):
        return None
    pictures = hass.data.get(DOMAIN, {}).get(DATA_PICTURES)
    own = pictures.url(product_key(content)) if pictures is not None else None
    return own or fallback

async def _open_items(hass: HomeAssistant, entity_id: str) -> list[dict[str, Any]]:
    """Open items of a to-do list, through the action todo.get_items (the public way, 5.3.4)."""
    try:
        response = await hass.services.async_call(
            "todo", "get_items", {"entity_id": entity_id, "status": "needs_action"}, blocking=True, return_response=True
        )
    except Exception as err:  # noqa: BLE001 - any list (Google Tasks, Bring!, Todoist …) may fail in its own way
        raise HomeAssistantError(f"{entity_id} cannot be read: {err}") from err
    return ((response or {}).get(entity_id) or {}).get("items") or []


async def async_shopping_view(hass: HomeAssistant, store: str | None = None, leisure: bool = True) -> dict[str, Any]:
    """Open items of the shopping lists by store section.

    5.9 (#140): with `store` ("I am at Rewe") every item says whether it is bought there (`here`: True, False, or None
    when no store is known for it), and the store's own order of sections applies if it has one.
    """
    from .checkout import async_get_checkout, expected_total  # noqa: PLC0415
    from .season import async_get_season  # noqa: PLC0415

    stock = await async_get_stock(hass)
    checkout = await async_get_checkout(hass)
    today = dt_util.now().date()
    checkout.tidy(today)
    season = await async_get_season(hass)  # 7.4 (#354)
    from .plan import async_get_plan  # noqa: PLC0415
    from .plan_shopping import dishes_for  # noqa: PLC0415
    from .store_order import suggest_order  # noqa: PLC0415

    plan = await async_get_plan(hass)
    order = section_order(hass)
    skey = store_key(store)
    if skey and (own := (stock.stores.get(skey) or {}).get("order")):
        order = merge_order(own, order)  # 6.9: new sections behind their neighbour
    items: list[dict[str, Any]] = []
    # 5.3.2: which lists were read and how (the page says why it is empty instead of showing nothing)
    lists: list[dict[str, Any]] = []
    packs = pack_entries(hass)  # once for all items (5.3.3: much faster with many entries)
    from .offers import async_get_offers, best_offer, current_offers  # noqa: PLC0415
    from .price_trends import rate_offer  # noqa: PLC0415

    offers = current_offers(hass)  # 7.11 (#379): offers of the chosen sensors
    offer_store = await async_get_offers(hass) if offers else None
    from .shopping import is_leisure_product  # noqa: PLC0415

    for entity_id in shopping_lists(hass, stock, leisure):
        state = hass.states.get(entity_id)
        list_name = state.attributes.get("friendly_name", entity_id) if state else entity_id
        info: dict[str, Any] = {"entity_id": entity_id, "name": list_name, "open": 0}
        lists.append(info)
        try:
            open_items = await _open_items(hass, entity_id)
        except Exception as err:  # noqa: BLE001
            _LOGGER.warning("Einkaufsliste %s nicht lesbar: %s", entity_id, err)
            info["error"] = str(err) or type(err).__name__
            continue
        for item in open_items:
            summary = str(item.get("summary") or "").strip()
            if not summary or not item.get("uid"):
                continue
            info["open"] += 1
            try:
                known, _packs = known_for(hass, stock, summary, entries=packs)
                section = section_of(hass, known["content"] if known else summary, known["kind"] if known else None)
            except Exception:  # noqa: BLE001 - one odd item must not hide the whole list
                _LOGGER.debug("Eintrag %s nicht zuordenbar", summary, exc_info=True)
                known, section = None, "other"
            content = known["content"] if known else _base_name(summary)
            hobby = is_leisure_product(hass, content)
            if hobby and product_key(content) not in stock.sections:
                section = "other"  # 7.60.1: tobacco is neither meat nor sweets, whatever its name sounds like
            if not leisure and hobby:
                info["open"] -= 1  # 7.13 (#425): "Genuss / Hobby" only for those who may see it
                continue
            stores = [r["store"] for r in stock.prices_by_store(content)]
            entry = {
                "list": entity_id,
                "list_name": list_name,
                "uid": item["uid"],
                "summary": summary,
                "section": section,
                "known": bool(known),
                "image": _picture(hass, content, (known.get("product") or {}).get("image")) if known else None,  # 6.24 (#309)
                "stores": stores,  # where it was bought, cheapest first
                # 6.10 (#244): amount and note from the item's description; (#245) price of one pack
                "description": str(item.get("description") or ""),
                "price": stock.item_price(content, skey or None),
            }
            if dishes := dishes_for(plan, entity_id, item):
                entry["for"] = dishes  # 7.18 (#417)
            # 7.3 (#360): get it at another shop / not got today / often missing here
            prefer = (checkout.prefer.get(product_key(content)) or {}).get("store")
            if prefer:
                entry["prefer"] = stock.store_name(prefer)
            if always := checkout.always_store(content):
                entry["always"] = stock.store_name(always)  # 7.61 (#515)
            if checkout.kept_today(content, today):
                entry["kept"] = True
            if season.match(content, today.month):
                entry["seasonal"] = True
            if offer_store is not None and (offer := best_offer(content, offers, offer_store.dismissed_for(product_key(content)))):
                entry["offer"] = rate_offer(hass, stock, content, offer, today)  # 7.11 (#379), rated since 7.41 (#495)
            if skey:
                if prefer:
                    entry["here"] = prefer == skey
                else:
                    entry["here"] = (skey in (stock.store_prices.get(product_key(content)) or {})) if stores else None
                if not prefer and (missing := checkout.missing_count(content, skey, today)) >= 2:
                    other = next((s for s in stores if store_key(s) != skey), None)
                    entry["often_missing"] = {"count": missing, "try": other}
            items.append(entry)
    rank = {s: n for n, s in enumerate(order)}
    items.sort(key=lambda i: rank.get(i["section"], len(order)))
    chosen = default_list(hass)
    from .stock_ws import stores_overview  # noqa: PLC0415

    # 7.3 (#361): what the list costs here, remembered for the day (a receipt read later is compared with it)
    shown = [i for i in items if i.get("here") is not False and not i.get("kept")] if skey else items
    total, missing_prices = expected_total(shown)
    learned = suggest_order((stock.stores.get(skey) or {}).get("trips") or [], order) if skey else None
    if skey:
        checkout.remember_expected(stock.store_name(skey), total, missing_prices, today)

    return {
        "order": order,
        "items": items,
        "lists": lists,
        "store": stock.store_name(skey) if skey else None,
        "stores": stores_overview(stock),
        "configured": bool(chosen),
        **({"order_suggestion": learned} if learned else {}),  # 7.18 (#418)
        "missing_prices": missing_prices,  # 7.3 (#361): named, not only counted
        "offers": len(offers),  # 7.11 (#379)
        # chosen in the settings but not there (renamed, integration not loaded)
        "missing": chosen if chosen and hass.states.get(str(chosen)) is None else None,
    }


async def async_shopping_check(
    hass: HomeAssistant, entity_id: str, uid: str, summary: str, packs: int | None = None, store: str | None = None
) -> dict[str, Any]:
    """Tick an item off and put it into stock (known products) – or report it as unknown.

    `packs`: the amount of the item (6.10, #244: "2×" in its note), else what Larder asked for.
    """
    stock = await async_get_stock(hass)
    known, asked = known_for(hass, stock, summary)
    packs = packs or asked
    # taken care of here: "bought – into stock?" must not offer it again
    stock.tracked.pop(summary.strip().casefold(), None)
    await hass.services.async_call(
        "todo", "update_item", {"entity_id": entity_id, "item": uid, "status": "completed"}, blocking=True
    )
    from .checkout import async_get_checkout  # noqa: PLC0415
    from .store_order import note_tick  # noqa: PLC0415

    (await async_get_checkout(hass)).bought(known["content"] if known else _base_name(summary))  # 7.61 (#515)
    if (skey := store_key(store)) and skey in stock.stores:  # 7.18 (#418): the way through the store
        note_tick(stock.stores[skey], section_of(hass, known["content"] if known else summary, known["kind"] if known else None))
        stock.save_now()
    if known is None:
        return {"status": "unknown", "name": _base_name(summary)}
    result = await async_add_known(hass, known, packs)
    return result


async def _item_status(hass: HomeAssistant, entity_id: str, uid: str) -> str:
    """"open", "already" (ticked off) or "gone" (not on the list any more) – asked before a late tick (7.32, #484)."""
    try:
        response = await hass.services.async_call(
            "todo", "get_items", {"entity_id": entity_id, "status": ["needs_action", "completed"]}, blocking=True, return_response=True
        )
    except Exception as err:  # noqa: BLE001 - any list may fail in its own way
        raise HomeAssistantError(f"{entity_id} cannot be read: {err}") from err
    item = next((i for i in ((response or {}).get(entity_id) or {}).get("items") or [] if i.get("uid") == uid), None)
    if item is None:
        return "gone"
    return "already" if item.get("status") == "completed" else "open"


async def async_bought_add(hass: HomeAssistant, item_id: str) -> dict[str, Any]:
    """"Bought – into stock?" (5.0, #120): a known product goes straight to its usual place, like the shopping mode.

    Unknown ones are reported (with the kind Larder knew), the dashboard opens the dialog for them.
    """
    from .const import KIND_HOUSEHOLD, KIND_MEDICINE  # noqa: PLC0415

    stock = await async_get_stock(hass)
    item = next((b for b in stock.bought if b.get("id") == item_id), None)
    if item is None:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    summary = str(item.get("summary") or item.get("content") or "")
    known, packs = known_for(hass, stock, summary, item)
    in_stock = known is not None and any(product_key(p["content"]) == product_key(known["content"]) for p in pack_entries(hass))
    # no usual place known (not in stock, no place remembered): the dialog asks for it
    if known is None or not (in_stock or known.get("area_id")):
        kind = item.get("kind")
        return {
            "status": "unknown",
            "name": item.get("content") or _base_name(summary),
            "kind": kind if kind in (KIND_HOUSEHOLD, KIND_MEDICINE) else "pack",
            "count": packs,
            "product": item.get("product") or {},
            "area_id": item.get("area_id"),
            "compartment": item.get("compartment") or "",
        }
    result = await async_add_known(hass, known, packs)
    stock.dismiss(item_id)
    return result


async def async_shopping_undo(
    hass: HomeAssistant, entity_id: str, uid: str, device_id: str | None, added: int
) -> dict[str, Any]:
    """6.7 (#200): undo a tick – the item is open on the list again and the packs put into stock go away."""
    from .put_away_review import async_remove_packs  # noqa: PLC0415 - avoids an import cycle

    await hass.services.async_call(
        "todo", "update_item", {"entity_id": entity_id, "item": uid, "status": "needs_action"}, blocking=True
    )
    if not device_id:
        return {"removed": 0}
    return {"removed": (await async_remove_packs(hass, device_id, int(added or 1)))["removed"]}


TODO_SET_DESCRIPTION = 64  # TodoListEntityFeature.SET_DESCRIPTION_ON_ITEM
SUGGEST_MAX = 12


def description_text(amount: str, note: str) -> str:
    """ "2×" and "laktosefrei" → "2× · laktosefrei" (either may be empty)."""
    return " · ".join(p for p in (" ".join(amount.split()), " ".join(note.split())) if p)


def shopping_suggestions(hass: HomeAssistant, stock) -> dict[str, Any]:
    """Bought most often (put away in the last 60 days), then struck off or put away lately; not on a list now."""
    from collections import Counter  # noqa: PLC0415
    from datetime import timedelta  # noqa: PLC0415

    since = (dt_util.now().date() - timedelta(days=60)).isoformat()
    names: dict[str, str] = {}
    count: Counter[str] = Counter()
    for record in stock.put_away_log:
        name = str(record.get("content") or "").strip()
        if not name:
            continue
        key = product_key(name)
        names.setdefault(key, name)
        if str(record.get("day") or "") >= since:
            count[key] += 1
    recent = [*(product_key(n) for n in stock.struck), *(product_key(r.get("content")) for r in reversed(stock.put_away_log))]
    for name in stock.struck:
        names.setdefault(product_key(name), name)
    order = [k for k, _n in count.most_common()] + [k for k in recent if k not in count]
    tracked = {product_key(_base_name(str(info.get("summary") or k))) for k, info in stock.tracked.items()}
    chips = [names[k] for k in dict.fromkeys(order) if k in names and k not in tracked][:SUGGEST_MAX]
    known = {product_key(p["content"]): p["content"] for p in pack_entries(hass)}
    for key, info in stock.minimums.items():
        known.setdefault(key, info.get("name") or key)
    for record in stock.recent:
        known.setdefault(product_key(record.get("content")), record.get("content"))
    known.update({k: v for k, v in names.items() if k not in known})
    return {"chips": chips, "known": sorted({v for v in known.values() if v}, key=str.casefold)[:500]}


def _base_name(summary: str) -> str:
    return summary.split(" (", 1)[0].strip()


async def async_shopping_scan(hass: HomeAssistant, code: str, store: str | None = None) -> dict[str, Any]:
    """Barcode scanned in the store (4.11): tick off the matching list item and put it into stock.

    Matching by the product's own name (barcode in stock, remembered barcode → name, Open Food Facts name).
    No list item: a known product goes into stock anyway; an unknown one is reported with its name.
    """
    stock = await async_get_stock(hass)
    found = await async_find_by_code(hass, code)
    known = found.get("known")
    names = {product_key(n) for n in (found.get("name"), known and known.get("content")) if n}
    if (ticked := await _async_tick(hass, stock, names, store)) is not None:
        return ticked
    if known:
        return {**(await async_add_known(hass, known)), "matched": False, "price": stock.item_price(known["content"], store_key(store) or None)}
    return {"status": "unknown", "name": found.get("name"), "code": found.get("code"), "product": found.get("product"),
            "product_type": found.get("product_type")}


async def async_shopping_trolley(hass: HomeAssistant, name: str, packs: int | None = None, store: str | None = None) -> dict[str, Any]:
    """7.61 (#515): "already in the trolley", by name – like a scan: ticks it off the list, else into stock, else unknown."""
    stock = await async_get_stock(hass)
    if (ticked := await _async_tick(hass, stock, {product_key(name)}, store, packs)) is not None:
        return ticked
    known, _packs = known_for(hass, stock, name)
    if known is None:
        return {"status": "unknown", "name": name, "count": packs or 1}
    return {**(await async_add_known(hass, known, packs or 1)), "matched": False, "price": stock.item_price(known["content"], store_key(store) or None)}


async def _async_tick(hass: HomeAssistant, stock, names: set[str], store: str | None, packs: int | None = None) -> dict[str, Any] | None:
    """Tick off the first open item with one of these names; None when there is none."""
    for entity_id in shopping_lists(hass, stock):
        try:
            open_items = await _open_items(hass, entity_id)
        except HomeAssistantError:
            continue
        for item in open_items:
            summary = str(item.get("summary") or "").strip()
            tracked = stock.tracked.get(summary.casefold()) or {}
            keys = {product_key(_base_name(summary)), product_key(tracked.get("content"))}
            if item.get("uid") and names & keys:
                result = await async_shopping_check(hass, entity_id, item["uid"], summary, packs=packs, store=store)
                return {**result, "matched": True, "uid": item["uid"], "summary": summary, "list": entity_id}
    return None


async def async_shopping_details(
    hass: HomeAssistant, device_id: str, added: int, price: float | None, best_before: date | None, store: str | None = None, learn: bool = True
) -> dict[str, Any]:
    """Price and best-before date of what was just put into stock (4.11).

    The price goes onto the entry and into the price history. With a date, the new packs get an entry of their
    own if they were added to an entry with more packs (other packs keep their date).
    """
    from homeassistant.helpers import device_registry as dr  # noqa: PLC0415

    from .const import CONF_CC, larder_id  # noqa: PLC0415
    from .disposable import async_create_items  # noqa: PLC0415

    device = dr.async_get(hass).async_get(device_id)
    cc = larder_id(device) if device else None
    entry = next((e for e in hass.config_entries.async_loaded_entries(DOMAIN) if cc and e.data.get(CONF_CC) == cc), None)
    if entry is None:
        raise larder_error("entry_gone")
    ents = entry.runtime_data.resettable
    if price:
        # 5.9 (#139/#141): the store goes with the price
        await ents["content"].async_set_product(
            {"price": round(price, 2), "price_source": "own", "store": " ".join(str(store or "").split())[:60] or None},
            replace=False,
        )
    if best_before is None:
        return {"device_id": device_id}
    stock = await async_get_stock(hass)
    # 6.1 (#168): learn how long exactly this product keeps when bought (only food with a date)
    put_day = stock.put_away_day(device_id) or dt_util.now().date()
    if learn and "best_before" in ents:  # 7.19.2: an accepted estimate must not confirm itself
        stock.learn_buy_days(ents["content"].native_value or "", (best_before - put_day).days)
    source = pack_of(hass, cc)
    if source is None or source["count"] <= added:
        await ents["best_before"].async_set_value(best_before)
        return {"device_id": device_id}
    # split: the new packs with their date as an entry of their own
    await ents["portions"].async_set_native_value(float(source["count"] - added))
    item = {
        "content": source["content"], "quantity": added, "unit": "pieces", "best_before": best_before,
        "product": {k: v for k, v in ents["content"].product.items() if k != "opened"},
    }
    created = await async_create_items(hass, source["kind"], [item], source["area_id"], source["compartment"])
    stock.relink_put_away(device_id, created[0]["device_id"], added)
    return {"device_id": created[0]["device_id"]}


# ---------- Recurring purchases ----------


def recurring_due(entry: dict[str, Any], today: date) -> bool:
    """Is a recurring purchase due today (weekdays 0 = Monday … 6 = Sunday, or every n days)?"""
    last = entry.get("last")
    if last == today.isoformat():
        return False
    weekdays = entry.get("weekdays") or []
    if weekdays:
        return today.weekday() in weekdays
    every = int(entry.get("every_days") or 0)
    if every <= 0:
        return False
    if not last:
        return True
    try:
        return (today - date.fromisoformat(last)).days >= every
    except ValueError:
        return True


async def async_check_recurring(hass: HomeAssistant, today: date | None = None) -> list[str]:
    """Put due recurring purchases onto their lists. Returns what was added."""
    from .holiday import is_away  # noqa: PLC0415 - 7.64 (#518): on holiday it waits

    if is_away(hass):
        return []
    stock = await async_get_stock(hass)
    today = today or dt_util.now().date()
    added: list[str] = []
    changed = False
    for entry in stock.recurring.values():
        if not recurring_due(entry, today):
            continue
        entry["last"] = today.isoformat()
        changed = True
        todo = entry.get("list") or shopping_list_for(hass, entry["name"])
        if todo and hass.states.get(todo) is not None and await async_add_to_shopping_list(hass, todo, entry["name"]):
            added.append(entry["name"])
    if changed:
        stock.save_now()
    return added


def recurring_list(stock) -> list[dict[str, Any]]:
    return sorted(({"key": k, **v} for k, v in stock.recurring.items()), key=lambda e: e["name"].casefold())


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/shopping_mode", vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60)))}
)
@websocket_api.async_response
@journal_user
async def ws_shopping_mode(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        from .household import leisure_allowed  # noqa: PLC0415

        result = await async_shopping_view(hass, msg.get("store"), leisure_allowed(hass, connection.user))
    except Exception as err:  # noqa: BLE001 - say why instead of an empty page
        _LOGGER.exception("Einkaufsmodus konnte nicht geladen werden")
        send_error(connection, msg["id"], "shopping_failed", err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_check", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("list"): vol.All(str, vol.Match(r"^todo\.")),
        vol.Required("uid"): str,
        vol.Required("summary"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("packs"): vol.All(vol.Coerce(int), vol.Range(min=1, max=50)),
        vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60))),  # 7.18 (#418)
        # 7.32 (#484): made up for after a lost connection – what somebody ticked off meanwhile is not booked again
        vol.Optional("late", default=False): bool,
        # … and with "probe" nothing is booked at all: did the tick arrive? (it was taken back meanwhile)
        vol.Optional("probe", default=False): bool,
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_shopping_check(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        if msg["late"] or msg["probe"]:
            status = await _item_status(hass, msg["list"], msg["uid"])
            if status != "open" or msg["probe"]:
                connection.send_result(msg["id"], {"status": status, "name": _base_name(msg["summary"])})
                return
        result = await async_shopping_check(hass, msg["list"], msg["uid"], msg["summary"], msg.get("packs"), msg.get("store"))
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "check_failed", err)
        return
    connection.send_result(msg["id"], result)


_PACKS = vol.All(vol.Coerce(int), vol.Range(min=1, max=50))


async def _async_add_packs(hass: HomeAssistant, item: str, packs: int) -> dict[str, Any] | None:
    """Several packs of it onto its list (#485); None without a list."""
    from .shop_service import async_add_product  # noqa: PLC0415 - avoids an import cycle

    try:
        return await async_add_product(hass, item, packs=packs)
    except HomeAssistantError:
        _LOGGER.debug("%s could not be put onto a list", item, exc_info=True)
        return None


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_trolley", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=120)),
        vol.Optional("packs"): _PACKS,
        vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60))),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_shopping_trolley(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        result = await async_shopping_trolley(hass, " ".join(msg["name"].split()), msg.get("packs"), msg.get("store"))
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "trolley_failed", err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_add", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("item"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("list"): vol.All(str, vol.Match(r"^todo\.")),  # 6.9.3: back onto the list it was struck from
        vol.Optional("packs"): _PACKS,  # 7.61 (#515): "2 butter" – the number apart from the name
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_shopping_add(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.7 (#200): put something onto the list right on the Shopping page (its own list, else the default)."""
    await async_get_stock(hass)
    item = " ".join(msg["item"].split())
    if msg.get("packs", 1) > 1:
        if (res := await _async_add_packs(hass, item, msg["packs"])) is None:
            connection.send_error(msg["id"], "no_list", "No shopping list set up")
        else:
            connection.send_result(msg["id"], {"list": res["list"], "created": res["added"], "updated": res["updated"], "packs": res["packs"]})
        return
    entity_id = msg.get("list") if msg.get("list") and hass.states.get(msg["list"]) else shopping_list_for(hass, item)
    if not entity_id:
        connection.send_error(msg["id"], "no_list", "No shopping list set up")
        return
    created = await async_add_to_shopping_list(hass, entity_id, item)
    connection.send_result(msg["id"], {"list": entity_id, "created": created})


@websocket_api.require_admin
@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/shopping_list_set", vol.Required("entity_id"): vol.All(str, vol.Match(r"^todo\."))}
)
@websocket_api.async_response
@journal_user
async def ws_shopping_list_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.8 (#213): choose the shopping list right in the first steps (same setting as in Configure)."""
    from homeassistant.helpers.dispatcher import async_dispatcher_send  # noqa: PLC0415

    from .const import CONF_TODO_ENTITY, SIGNAL_SETTINGS_CHANGED  # noqa: PLC0415
    from .estimate import async_get_estimator  # noqa: PLC0415

    if hass.states.get(msg["entity_id"]) is None:
        connection.send_error(msg["id"], "not_found", "Unknown to-do list")
        return
    await (await async_get_estimator(hass)).async_update_settings({CONF_TODO_ENTITY: msg["entity_id"]})
    async_dispatcher_send(hass, SIGNAL_SETTINGS_CHANGED)
    connection.send_result(msg["id"], {"entity_id": msg["entity_id"]})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_note",
        vol.Required("list"): vol.All(str, vol.Match(r"^todo\.")),
        vol.Required("uid"): str,
        vol.Required("summary"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("amount", default=""): vol.All(str, vol.Length(max=30)),
        vol.Optional("note", default=""): vol.All(str, vol.Length(max=200)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_shopping_note(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.10 (#244): amount and note of a list item, in its description (Home Assistant's todo.update_item).

    Lists that cannot keep a description get it in brackets behind the name: "Milch (2× · laktosefrei)";
    Larder reads the product name without the brackets, so nothing is merged with a similar product.
    """
    text = description_text(msg["amount"], msg["note"])
    state = hass.states.get(msg["list"])
    features = int((state.attributes.get("supported_features") if state else 0) or 0)
    data: dict[str, Any] = {"entity_id": msg["list"], "item": msg["uid"]}
    if features & TODO_SET_DESCRIPTION:
        data["description"] = text
    else:
        base = _base_name(msg["summary"])
        data["rename"] = f"{base} ({text})" if text else base
    try:
        await hass.services.async_call("todo", "update_item", data, blocking=True)
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "note_failed", err)
        return
    connection.send_result(msg["id"], {"description": text, "summary": data.get("rename", msg["summary"])})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/shopping_suggest"})
@websocket_api.async_response
@journal_user
async def ws_shopping_suggest(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.10 (#243): chips to tap (bought often, struck off or put away lately) and names for typing."""
    stock = await async_get_stock(hass)
    connection.send_result(msg["id"], shopping_suggestions(hass, stock))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_add_many", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("items"): vol.All([vol.All(str, vol.Length(min=1, max=255))], vol.Length(min=1, max=50)),
        vol.Optional("packs"): vol.All([_PACKS], vol.Length(max=50)),  # 7.61 (#515): per item, in the same order
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_shopping_add_many(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.10 (#246): several lines pasted at once – each onto its list, nothing twice."""
    await async_get_stock(hass)
    added, already, failed = [], [], []
    for raw, packs in zip_longest(msg["items"], (msg.get("packs") or [])[: len(msg["items"])], fillvalue=1):
        item = " ".join(str(raw).split())
        if not item:
            continue
        if packs > 1:
            res = await _async_add_packs(hass, item, packs)
            (failed if res is None else added if res["added"] or res["updated"] else already).append(item)
            continue
        entity_id = shopping_list_for(hass, item)
        if not entity_id:
            failed.append(item)
        elif await async_add_to_shopping_list(hass, entity_id, item):
            added.append(item)
        else:
            already.append(item)
    connection.send_result(msg["id"], {"added": added, "already": already, "failed": failed})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_remove",
        vol.Required("list"): vol.All(str, vol.Match(r"^todo\.")),
        vol.Required("uid"): str,
        vol.Optional("summary", default=""): vol.All(str, vol.Length(max=255)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_shopping_remove(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.9.3 (#242): strike an item off – not bought, nothing goes into stock (Home Assistant's todo.remove_item)."""
    stock = await async_get_stock(hass)
    try:
        await hass.services.async_call(
            "todo", "remove_item", {"entity_id": msg["list"], "item": msg["uid"]}, blocking=True
        )
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "remove_failed", err)
        return
    content = _base_name(msg["summary"]) if msg["summary"] else ""
    minimum = bool(content and stock.minimum(content))
    if content:
        stock.remember_struck(content)
    connection.send_result(msg["id"], {"removed": True, "minimum": minimum})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_undo", vol.Optional("request_id"): REQUEST_ID,  # 7.32 (#484)
        vol.Required("list"): vol.All(str, vol.Match(r"^todo\.")),
        vol.Required("uid"): str,
        vol.Optional("device_id"): vol.Any(None, str),
        vol.Optional("added", default=1): vol.All(vol.Coerce(int), vol.Range(min=1, max=999)),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_shopping_undo(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        result = await async_shopping_undo(hass, msg["list"], msg["uid"], msg.get("device_id"), msg["added"])
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "undo_failed", err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/shopping_scan", vol.Required("code"): vol.All(str, vol.Length(min=1, max=300)), vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60)))}
)
@websocket_api.async_response
@journal_user
async def ws_shopping_scan(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        result = await async_shopping_scan(hass, msg["code"], msg.get("store"))
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "scan_failed", err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_details",
        vol.Required("device_id"): str,
        vol.Optional("added", default=1): vol.All(vol.Coerce(int), vol.Range(min=1, max=999)),
        vol.Optional("price"): vol.All(vol.Coerce(float), vol.Range(min=0, max=10000)),
        vol.Optional("best_before"): vol.Date(),
        vol.Optional("guessed", default=False): bool,  # 7.19.2
        vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_shopping_details(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    best = msg.get("best_before")
    if isinstance(best, str):
        best = date.fromisoformat(best)
    try:
        result = await async_shopping_details(hass, msg["device_id"], msg["added"], msg.get("price"), best, msg.get("store"), learn=not msg["guessed"])
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "details_failed", err)
        return
    connection.send_result(msg["id"], result)


async def async_receipt_add(
    hass: HomeAssistant, items: list[dict[str, Any]], area_id: str | None, compartment: str | None, store: str | None = None
) -> dict[str, Any]:
    """Rows read from a receipt (4.11.1): known products go to their usual place and join a pack there (like the
    shopping mode), with price and date; only unknown ones are created at the place chosen in the dialog.

    6.13 (#280): every row may bring its own place (`area_id`, `compartment`) and `kind`; a known product with a
    place of its own (`moved`) is created there instead of joining its usual place.
    """
    from .const import KIND_HOUSEHOLD, KIND_MEDICINE, KIND_PACK  # noqa: PLC0415
    from .disposable import async_create_items  # noqa: PLC0415

    packs = pack_entries(hass)
    added: list[dict[str, Any]] = []
    new_rows: dict[tuple[str, str | None, str], list[dict[str, Any]]] = {}
    own = ("household", "kind", "area_id", "compartment", "moved")
    for item in items:
        key = product_key(item["content"])
        found = [p for p in packs if product_key(p["content"]) == key and p["kind"] in (KIND_PACK, KIND_HOUSEHOLD, KIND_MEDICINE)]
        if not found or item.get("moved"):
            # 5.0 (#121): household goods from the receipt become household items, the rest food packs
            new = {k: v for k, v in item.items() if k not in own}
            if store and (new.get("product") or {}).get("price"):
                new["product"] = {**new["product"], "store": store}  # 5.9 (#141): the price belongs to this store
            kind = item.get("kind") if item.get("kind") in (KIND_PACK, KIND_HOUSEHOLD, KIND_MEDICINE) else (KIND_HOUSEHOLD if item.get("household") else KIND_PACK)
            place = (kind, item["area_id"] if "area_id" in item else area_id, item["compartment"] if "compartment" in item else (compartment or ""))
            new_rows.setdefault(place, []).append(new)
            continue
        count = max(1, int(item.get("quantity") or 1))
        result = await async_add_known(hass, _known_product(found, ""), count)
        price = (item.get("product") or {}).get("price")
        best = item.get("best_before")
        if isinstance(best, str):
            best = date.fromisoformat(best)
        if price or best:
            details = await async_shopping_details(hass, result["device_id"], result.get("added") or count, price, best, store)
            result["device_id"] = details["device_id"]
        added.append(result)
        packs = pack_entries(hass)
    created: list[dict[str, Any]] = []
    stock = await async_get_stock(hass)
    for (kind, place_area, place_compartment), rows in new_rows.items():
        rows = expand_remembered(hass, rows)  # 7.31 (#483)
        made_rows = await async_create_items(hass, kind, rows, place_area, place_compartment or None)
        created += made_rows
        for made, item in zip(made_rows, rows, strict=False):
            stock.log_put_away(made["device_id"], item["content"], kind, int(item.get("quantity") or 1))
    ticked = await async_tick_off(hass, [item["content"] for item in items])
    return {"added": added, "created": created, "ticked": ticked}


async def async_tick_off(hass: HomeAssistant, contents: list[str]) -> list[str]:
    """Complete the open list items of these products (4.12: receipt), like scanning in the shopping mode.

    One item per product; "bought – into stock?" does not offer them again. Returns the ticked summaries.
    """
    stock = await async_get_stock(hass)
    wanted = {product_key(c) for c in contents if c}
    ticked: list[str] = []
    for entity_id in shopping_lists(hass, stock):
        if not wanted:
            break
        try:
            open_items = await _open_items(hass, entity_id)
        except HomeAssistantError:
            continue
        for item in open_items:
            summary = str(item.get("summary") or "").strip()
            tracked = stock.tracked.get(summary.casefold()) or {}
            keys = {product_key(_base_name(summary)), product_key(tracked.get("content"))} & wanted
            if not item.get("uid") or not keys:
                continue
            stock.tracked.pop(summary.casefold(), None)
            try:
                await hass.services.async_call(
                    "todo", "update_item", {"entity_id": entity_id, "item": item["uid"], "status": "completed"}, blocking=True
                )
            except HomeAssistantError:
                continue
            wanted -= keys
            ticked.append(summary)
    if ticked:
        stock.save_now()
    return ticked


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/receipt_add", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("items"): vol.All([dict], vol.Length(min=1, max=30)),
        vol.Optional("area_id"): vol.Any(str, None),
        vol.Optional("compartment"): vol.All(str, vol.Length(max=60)),
        vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60))),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_receipt_add(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .disposable import _ITEM  # noqa: PLC0415

    try:
        # 5.0 (#121): "household" (from the receipt) decides the kind of an unknown product
        own = ("household", "kind", "area_id", "compartment", "moved")
        items = [
            {
                **_ITEM({k: v for k, v in item.items() if k not in own}),
                **({"household": True} if item.get("household") is True else {}),
                # 6.13 (#280): a place and kind of its own per row
                **({"kind": str(item["kind"])} if item.get("kind") else {}),
                **({"area_id": item["area_id"] or None} if "area_id" in item else {}),
                **({"compartment": str(item["compartment"] or "")[:60]} if "compartment" in item else {}),
                **({"moved": True} if item.get("moved") is True else {}),
            }
            for item in msg["items"]
        ]
        result = await async_receipt_add(hass, items, msg.get("area_id"), msg.get("compartment"), msg.get("store"))
    except (vol.Invalid, HomeAssistantError) as err:
        send_error(connection, msg["id"], "receipt_failed", err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/shopping_lists"})
@websocket_api.async_response
@journal_user
async def ws_shopping_lists(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The shopping lists Larder uses (5.0: badge with the open items on "Shopping" in the bar)."""
    stock = await async_get_stock(hass)
    connection.send_result(msg["id"], {"lists": shopping_lists(hass, stock)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/bought_add", vol.Optional("request_id"): REQUEST_ID, vol.Required("item_id"): str})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_bought_add(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        result = await async_bought_add(hass, msg["item_id"])
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "bought_add_failed", err)
        return
    stock = await async_get_stock(hass)
    connection.send_result(msg["id"], {**result, "items": list(reversed(stock.bought))})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/recurring"})
@websocket_api.async_response
@journal_user
async def ws_recurring(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"items": recurring_list(await async_get_stock(hass))})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/recurring_set",
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=120)),
        vol.Optional("weekdays"): [vol.All(vol.Coerce(int), vol.Range(min=0, max=6))],
        vol.Optional("every_days"): vol.All(vol.Coerce(int), vol.Range(min=1, max=365)),
        vol.Optional("list"): vol.Any(None, vol.All(str, vol.Match(r"^todo\."))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_recurring_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Add or change a recurring purchase (weekdays or every n days)."""
    stock = await async_get_stock(hass)
    name = " ".join(msg["name"].split())
    weekdays = sorted(set(msg.get("weekdays") or []))
    every = msg.get("every_days")
    if not weekdays and not every:
        connection.send_error(msg["id"], "invalid", "weekdays or every_days needed")
        return
    key = product_key(name)
    if key not in stock.recurring and len(stock.recurring) >= MAX_RECURRING:
        connection.send_error(msg["id"], "too_many", "too many recurring purchases")
        return
    previous = stock.recurring.get(key) or {}
    # weekdays: due on the next chosen day (today too); every n days: counted from today
    last = previous.get("last") or (None if weekdays else dt_util.now().date().isoformat())
    entry: dict[str, Any] = {"name": name, **({"last": last} if last else {})}
    if weekdays:
        entry["weekdays"] = weekdays
    else:
        entry["every_days"] = every
    if msg.get("list"):
        entry["list"] = msg["list"]
    stock.recurring[key] = entry
    stock.save_now()
    connection.send_result(msg["id"], {"items": recurring_list(stock)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/recurring_delete", vol.Required("key"): str})
@websocket_api.async_response
@journal_user
async def ws_recurring_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    stock = await async_get_stock(hass)
    if stock.recurring.pop(msg["key"], None) is not None:
        stock.save_now()
    connection.send_result(msg["id"], {"items": recurring_list(stock)})


def async_setup_shopping_mode_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("shopping_mode_ws"):
        return
    domain_data["shopping_mode_ws"] = True
    from .store_order import ws_store_order_answer  # noqa: PLC0415

    for command in (ws_store_order_answer, ws_shopping_mode, ws_shopping_trolley, ws_shopping_add, ws_shopping_list_set, ws_shopping_check, ws_shopping_remove, ws_shopping_undo, ws_shopping_note, ws_shopping_suggest, ws_shopping_add_many, ws_shopping_scan, ws_shopping_details, ws_receipt_add, ws_bought_add, ws_shopping_lists, ws_recurring, ws_recurring_set, ws_recurring_delete):
        websocket_api.async_register_command(hass, command)
