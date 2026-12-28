"""Finishing the shopping (6.1, Block 46).

* **Recently put away** (#167): everything put away, bought in the shopping mode, read from a receipt or added
  with ＋ in the last days, one row per pack entry – price, best-before date and place can be filled in for
  all of them at once instead of opening every product.
* **Best-before suggestion** (#168): from earlier purchases of exactly this product (how many days it still
  kept when it was put away), else – only for fresh food – from the shelf-life table. Products are never
  merged; only the same product's history counts.
* **Price later** (#170): the price of a product, set from the product view, goes onto all its packs.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar
from homeassistant.util import dt as dt_util

from . import shelf_life
from .const import DOMAIN, KIND_HOUSEHOLD, KIND_PACK
from .devices import cc_of_device, entry_of
from .errors import larder_error, send_error
from .estimate import storage_context
from .journal import journal_user
from .keys import product_key
from .request_ids import REQUEST_ID, idempotent
from .stock import async_move_packs
from .stock_data import Stock, async_get_stock
from .stock_view import pack_entries, pack_of

RECENT_DAYS = 7
CHILLED_MAX = 120  # days: a longer "last purchase" for something in the fridge was another product of that name
# the table only suggests a date for fresh food; for cans, pasta & co. the printed date is far longer
TABLE_CATEGORIES = ("produce", "dairy", "bread", "raw_meat", "fish", "deli")


def suggest_best_before(
    hass: HomeAssistant, stock: Stock, content: str, kind: str, device_id: str | None, start: date | None = None
) -> dict[str, Any] | None:
    """{"best_before", "days", "source": "history" | "table"} or None."""
    if kind == KIND_HOUSEHOLD or not content:
        return None
    if read := _read_date(stock, device_id):
        # 7.19.2: read on the photo of the shopping – still to be compared with the pack
        return {"best_before": read, "days": (date.fromisoformat(read) - dt_util.now().date()).days, "source": "photo"}
    start = start or (stock.put_away_day(device_id) if device_id else None) or dt_util.now().date()
    days = stock.typical_buy_days(content)
    if days and days > CHILLED_MAX and _is_chilled(hass, device_id):
        days = None  # e.g. "Milchreis": two years for the dry rice in the pantry, now a cup in the fridge
    if days:
        return {"best_before": (start + timedelta(days=days)).isoformat(), "days": days, "source": "history"}
    if kind != KIND_PACK:
        return None
    pack = pack_of(hass, cc_of_device(hass, device_id))
    if pack is None:
        return None
    cc = pack["cc"]
    # 6.3: the row chosen for the product (by you or from Open Food Facts) before the name
    row, _ = stock.table_row(content, {"table": pack.get("table")})
    entry = shelf_life.entry_by_id(row) or shelf_life.find_entry(content)
    if entry is None or (entry.id in shelf_life.SEALED and entry.id not in ("juice", "plant_drink")) or not (entry.perishable or entry.cat in TABLE_CATEGORIES):
        return None
    context = storage_context(hass, cc)
    if entry.id in shelf_life.SEALED and not _is_chilled(hass, device_id):
        return None  # months without cooling: the printed date counts, nothing is invented
    try:
        result = shelf_life.lookup(
            content,
            area_name=context.area_name,
            temperature_c=context.temperature_c,
            label_texts=context.label_texts,
            vacuum=False,
            language=hass.config.language or "en",
            storage_hint=context.storage_hint,
            entry_id=entry.id,
            closed=not pack.get("opened"),  # 7.33 (#485)
        )
    except (shelf_life.TableNoMatch, shelf_life.TableUnknownStorage, shelf_life.TableUnsuitable):
        return None
    return {"best_before": (start + timedelta(days=result.days)).isoformat(), "days": result.days, "source": "table"}


def _read_date(stock: Stock, device_id: str | None) -> str | None:
    found = [r["read"] for r in stock.put_away_log if device_id and r.get("device_id") == device_id and r.get("read")]
    return min(found) if found else None


def _is_chilled(hass: HomeAssistant, device_id: str | None) -> bool:
    pack = pack_of(hass, cc_of_device(hass, device_id)) if device_id else None
    if pack is None:
        return False
    context = storage_context(hass, pack["cc"])
    storage = shelf_life.classify_storage(context.area_name, context.temperature_c, context.label_texts, context.storage_hint)
    return storage is not None and storage.key in (shelf_life.FRIDGE, shelf_life.ZERO)


def recent_put_away(hass: HomeAssistant, stock: Stock, days: int = RECENT_DAYS) -> list[dict[str, Any]]:
    """One row per pack entry put away in the last `days` days, newest first; entries already gone are left out."""
    from .household import leisure_area_ids  # noqa: PLC0415 - avoids an import cycle

    packs = {p["device_id"]: p for p in pack_entries(hass) if p["device_id"]}
    leisure = leisure_area_ids(hass)  # 7.12.1 (#423): "Genuss / Hobby" needs no best-before date
    since = (dt_util.now().date() - timedelta(days=max(0, days))).isoformat()
    rows: dict[str, dict[str, Any]] = {}
    for record in reversed(stock.put_away_log):
        if str(record.get("day")) < since:
            continue
        pack = packs.get(record["device_id"])
        if pack is None:
            continue
        if (row := rows.get(pack["device_id"])) is not None:
            row["added"] = min(row["added"] + int(record.get("added") or 1), pack["count"])
            continue
        row = {
            "device_id": pack["device_id"],
            "content": pack["content"],
            "kind": pack["kind"],
            "day": record.get("day"),
            "added": min(int(record.get("added") or 1), pack["count"]),
            "count": pack["count"],
            "area_id": pack["area_id"],
            "area": pack["area"],
            "compartment": pack["compartment"],
            "best_before": pack["best_before"] if pack["best_before"] not in (None, "", "unknown", "unavailable") else None,
            "price": pack["price"],
            "ean": pack.get("ean"),  # 6.19 (#276): prices to Open Prices need the barcode
            "store": pack.get("store"),
            "opened": bool(pack["opened"]),
        }
        if pack["area_id"] in leisure:
            row["leisure"] = True
        elif row["best_before"] is None and pack["kind"] != KIND_HOUSEHOLD:
            try:
                start = date.fromisoformat(str(record.get("day")))
            except ValueError:
                start = None
            if suggestion := suggest_best_before(hass, stock, pack["content"], pack["kind"], pack["device_id"], start):
                row["suggest"] = suggestion
        rows[pack["device_id"]] = row
    return list(rows.values())


async def async_put_away_save(hass: HomeAssistant, rows: list[dict[str, Any]]) -> dict[str, Any]:
    """Price, best-before date and place of several rows of the list at once."""
    from .shopping_mode import async_shopping_details  # noqa: PLC0415 - avoids an import cycle

    saved = 0
    for row in rows:
        packs = {p["device_id"]: p for p in pack_entries(hass) if p["device_id"]}
        pack = packs.get(row["device_id"])
        if pack is None:
            continue
        added = max(1, min(int(row.get("added") or 1), pack["count"]))
        price = row.get("price")
        best = row.get("best_before")
        if isinstance(best, str):
            best = date.fromisoformat(best) if best else None
        device_id = pack["device_id"]
        if price or best:
            result = await async_shopping_details(hass, device_id, added, price, best, row.get("store"), learn=not row.get("guessed"))
            device_id = result["device_id"]
        if "area_id" in row or "compartment" in row:
            area_id = row.get("area_id", pack["area_id"]) or None
            compartment = " ".join(str(row.get("compartment", pack["compartment"]) or "").split())[:60]
            if area_id and ar.async_get(hass).async_get_area(area_id) is None:
                raise larder_error("area_gone")
            if (area_id, compartment) != ((pack["area_id"] or None), pack["compartment"]):
                moved = pack_of(hass, cc_of_device(hass, device_id))
                if moved is not None:
                    # a date of its own split the new packs off: they move as a whole; else only what was put away
                    count = moved["count"] if device_id != pack["device_id"] else min(added, moved["count"])
                    await async_move_packs(hass, moved["cc"], count, area_id, compartment)
        # 6.18 (#297): renamed and the kind changed last (changing the kind reloads the entry)
        if row.get("content") or row.get("kind"):
            current = pack_of(hass, cc_of_device(hass, device_id))
            if current is not None:
                content = " ".join(str(row.get("content") or "").split())
                if content and content != current["content"]:
                    entry = entry_of(hass, current["cc"])
                    if entry is not None:
                        await entry.runtime_data.resettable["content"].async_set_value(content)
                if row.get("kind") and row["kind"] != current["kind"]:
                    from .household import async_convert_kind  # noqa: PLC0415 - avoids an import cycle

                    await async_convert_kind(hass, device_id, row["kind"])
        saved += 1
    return {"saved": saved}


async def async_remove_packs(hass: HomeAssistant, device_id: str, count: int | None = None) -> dict[str, Any]:
    """7.19.1: packs that were put away by mistake (read wrongly on a photo, scanned twice) go again without a trace.

    Not a take: no consumption, no history, nothing thrown away, and the spending forgets them. `count` pieces, all of
    the entry without it. The journal says *deleted*, so it can be undone.
    """
    from .disposable import async_dispose  # noqa: PLC0415 - avoids an import cycle
    from .journal import after_events, journal_scope  # noqa: PLC0415
    from .stock import DATA_QUIET  # noqa: PLC0415

    pack = pack_of(hass, cc_of_device(hass, device_id))
    entry = entry_of(hass, pack["cc"]) if pack else None
    if entry is None:
        return {"removed": 0, "left": 0}
    removed = max(1, min(int(count or pack["count"]), pack["count"]))
    left = pack["count"] - removed
    stock = await async_get_stock(hass)
    await after_events()
    with journal_scope("removed"):
        if left <= 0:
            await async_dispose(hass, entry.entry_id, pack["content"], remember=False)
        else:
            quiet: set[str] = hass.data[DOMAIN].setdefault(DATA_QUIET, set())
            quiet.add(pack["cc"])
            try:
                await entry.runtime_data.resettable["portions"].async_set_native_value(float(left))
            finally:
                quiet.discard(pack["cc"])
    stock.unlog_put_away(device_id, removed)
    key = product_key(pack["content"])
    if not any(product_key(p["content"]) == key for p in pack_entries(hass)):
        # not among "recently used" either, when nothing of it is there
        stock.recent = [r for r in stock.recent if product_key(r.get("content")) != key]
        stock.save_now()
    return {"removed": removed, "left": left, "content": pack["content"]}


async def _async_reopen(hass: HomeAssistant, stock: Stock, summaries: list[str]) -> int:
    """The shopping list items a wrongly recognised product had ticked off are open again."""
    from .shopping_mode import shopping_lists  # noqa: PLC0415 - avoids an import cycle

    wanted = {s.strip() for s in summaries if s.strip()}
    opened = 0
    for entity_id in shopping_lists(hass, stock):
        if not wanted:
            break
        try:
            res = await hass.services.async_call(
                "todo", "get_items", {"entity_id": entity_id, "status": "completed"}, blocking=True, return_response=True
            )
            for item in reversed(((res or {}).get(entity_id) or {}).get("items") or []):
                if (summary := str(item.get("summary") or "").strip()) in wanted:
                    await hass.services.async_call(
                        "todo", "update_item", {"entity_id": entity_id, "item": item.get("uid") or summary, "status": "needs_action"}, blocking=True
                    )
                    wanted.discard(summary)
                    opened += 1
        except HomeAssistantError:
            continue
    return opened


async def async_put_away_remove(hass: HomeAssistant, device_id: str, count: int | None, ticked: list[str]) -> dict[str, Any]:
    result = await async_remove_packs(hass, device_id, count)
    if result["removed"] and ticked:
        result["reopened"] = await _async_reopen(hass, await async_get_stock(hass), ticked)
    return result


async def async_put_away_rename(hass: HomeAssistant, device_id: str, content: str, count: int) -> dict[str, Any]:
    """7.19.1: the right name for what was just put away – only these packs, older ones of the entry keep theirs."""
    from .disposable import async_create_items  # noqa: PLC0415 - avoids an import cycle

    content = " ".join(content.split())
    pack = pack_of(hass, cc_of_device(hass, device_id))
    if pack is None or not content:
        raise larder_error("entry_gone")
    if content == pack["content"]:
        return {"device_id": device_id}
    if count >= pack["count"]:
        await async_put_away_save(hass, [{"device_id": device_id, "content": content}])
        return {"device_id": device_id}
    removed = (await async_remove_packs(hass, device_id, count))["removed"]
    # brand, barcode and nutrition belong to the other product
    item = {"content": content, "quantity": removed, "unit": "pieces", "product": {}}
    created = await async_create_items(hass, pack["kind"], [item], pack["area_id"], pack["compartment"])
    new_id = created[0]["device_id"]
    (await async_get_stock(hass)).log_put_away(new_id, content, pack["kind"], removed)
    return {"device_id": new_id}


async def async_set_product_price(hass: HomeAssistant, content: str, price: float | None, store: str | None) -> int:
    """#170: price of one pack of a product, on all its packs (own price); without packs it is remembered."""
    key = product_key(content)
    if not key:
        raise larder_error("entry_unfit")
    store = " ".join(str(store or "").split())[:60] or None
    changed = 0
    for pack in pack_entries(hass):
        if product_key(pack["content"]) != key:
            continue
        entry = entry_of(hass, pack["cc"])
        if entry is None:
            continue
        data = {"price": round(price, 2), "price_source": "own", "store": store} if price else {"price": None, "price_source": None}
        await entry.runtime_data.resettable["content"].async_set_product(data, replace=False)
        changed += 1
    stock = await async_get_stock(hass)
    if price and not changed:
        stock.remember_price(content, price, "own", store)
    if not price:
        stock.prices.pop(key, None)
        stock.save_now()
    return changed


# ---------- WebSocket ----------


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/put_away_recent", vol.Optional("days", default=RECENT_DAYS): vol.All(int, vol.Range(min=0, max=30))}
)
@websocket_api.async_response
@journal_user
async def ws_put_away_recent(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    stock = await async_get_stock(hass)
    connection.send_result(msg["id"], {"rows": recent_put_away(hass, stock, msg["days"])})


_ROW = vol.Schema(
    {
        vol.Required("device_id"): str,
        vol.Optional("added"): vol.All(int, vol.Range(min=1, max=999)),
        vol.Optional("price"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=10000))),
        vol.Optional("best_before"): vol.Any(None, "", vol.Date()),
        vol.Optional("guessed"): bool,  # 7.19.2: the date is an accepted suggestion – nothing to learn from
        vol.Optional("store"): vol.Any(None, str),
        vol.Optional("area_id"): vol.Any(None, str),
        vol.Optional("compartment"): vol.Any(None, str),
        # 6.18 (#297): new products right after scanning – the name and what it is (pack, household, medicine)
        vol.Optional("content"): vol.All(str, vol.Length(min=1, max=120)),
        vol.Optional("kind"): vol.In(("pack", "household", "medicine")),
    }
)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/put_away_save", vol.Optional("request_id"): REQUEST_ID, vol.Required("rows"): vol.All([_ROW], vol.Length(max=200))}
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_put_away_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        result = await async_put_away_save(hass, msg["rows"])
    except (HomeAssistantError, ValueError) as err:
        send_error(connection, msg["id"], "save_failed", err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/put_away_remove", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("device_id"): str,
        vol.Optional("count"): vol.All(int, vol.Range(min=1, max=999)),  # else all of the entry
        vol.Optional("ticked", default=list): vol.All([vol.All(str, vol.Length(max=255))], vol.Length(max=20)),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_put_away_remove(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.19.1: delete a row of the put away lists (everyone in the household, like putting away)."""
    try:
        result = await async_put_away_remove(hass, msg["device_id"], msg.get("count"), msg["ticked"])
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "remove_failed", err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/put_away_rename", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("device_id"): str,
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=120)),
        vol.Required("count"): vol.All(int, vol.Range(min=1, max=999)),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_put_away_rename(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        result = await async_put_away_rename(hass, msg["device_id"], msg["content"], msg["count"])
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "rename_failed", err)
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/price_set",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=120)),
        vol.Optional("price"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=10000))),
        vol.Optional("store"): vol.Any(None, str),
    }
)
@websocket_api.async_response
@journal_user
async def ws_price_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        changed = await async_set_product_price(hass, msg["content"], msg.get("price") or None, msg.get("store"))
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "price_failed", err)
        return
    connection.send_result(msg["id"], {"packs": changed})


def async_setup_put_away_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("put_away_ws"):
        return
    domain_data["put_away_ws"] = True
    for command in (ws_put_away_recent, ws_put_away_save, ws_put_away_remove, ws_put_away_rename, ws_price_set):
        websocket_api.async_register_command(hass, command)
