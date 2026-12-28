"""7.25 (Block 110): one row for the stocktake and the compartment view – what a tap there books.

* #453/#460 `larder/shelf_set`: an entry holds another number (or g / ml) now. Less: used, thrown away or never there;
  only the first two are consumption. More: found (#454), on request with a best-before date and price of its own.
* #470 `larder/shelf_take`: an amount in g / ml out of a pack or container.
* #455 `larder/shelf_add`: a known product that is missing here, with brand, size, barcode and price.
* #456 `larder/shelf_move`: several entries (or a part of them) to another place, one booking.
* `larder/shelf_undo`: takes such a booking back – whoever booked it, or an administrator.

Everyone in the household may do this, as before; only containers are moved by administrators.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from datetime import date
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError, Unauthorized
from homeassistant.helpers import area_registry as ar

from .const import DOMAIN, KIND_BAG, KIND_CONTAINER, PACK_KINDS
from .devices import cc_of_device, device_of
from .entity import kind_of
from .errors import send_error
from .journal import after_events, async_get_journal, journal_scope, journal_user, undo_id_of
from .keys import product_key
from .request_ids import REQUEST_ID, idempotent
from .stock import DATA_QUIET, _async_relocate, async_move_packs, async_take_one, entry_of
from .stock_view import pack_entries, pack_of
from .weight_service import Target, _empty_container, async_take_amount

NEVER = "never"
OUTCOMES = ("eaten", "thrown", NEVER)
PER_ENTRY = ("opened", "left", "start_amount")  # of this one pack, not of the product
MAX_MOVE = 100
DATA_WS = "shelf_ws"


def _invalid() -> HomeAssistantError:
    return HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")


async def _quietly(hass: HomeAssistant, cc: str, change: Awaitable[Any]) -> None:
    """A correction is not consumption."""
    quiet: set[str] = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_QUIET, set())
    quiet.add(cc)
    try:
        await change
    finally:
        quiet.discard(cc)


async def _never_there(hass: HomeAssistant, target: Target) -> None:
    """The whole entry was a mistake: gone without history, consumption or a value thrown away."""
    from .disposable import async_dispose  # noqa: PLC0415 - avoids an import cycle

    if target.kind == KIND_CONTAINER:
        for entity in target.entry.runtime_data.resettable.values():
            await entity.async_reset()
    else:
        await async_dispose(hass, target.entry.entry_id, remember=False)


async def async_set(
    hass: HomeAssistant, cc: str, amount: float, outcome: str = "eaten", left: bool = False,
    best_before: date | None = None, price: float | None = None,
) -> dict[str, Any]:
    """The entry holds `amount` now: pieces, or g / ml when it is counted so; `left`: what is left of an opened pack."""
    from .put_away_review import async_remove_packs  # noqa: PLC0415 - avoids an import cycle

    target = Target(hass, cc)
    pack = pack_of(hass, cc) if target.kind in PACK_KINDS else None
    device = device_of(hass, cc)
    result = {"device_id": device.id if device else None}
    ents = target.entry.runtime_data.resettable
    if left:
        have = target.weights().get("left_grams")
        if have is None:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="weights_need_net")
    elif target.amount is not None:
        have = target.amount[0]
    else:
        have = pack["count"] if pack else max(1, int(ents["portions"].native_value or 0))
        amount = int(round(amount))
    amount = max(0, round(amount, 1))
    diff = round(amount - have, 1)
    if not diff:
        return result
    if diff > 0:
        await after_events()
        with journal_scope("added"):
            return {**result, **await _found_more(hass, target, pack, amount, diff, left, best_before, price)}
    if outcome != NEVER:
        await after_events()
        with journal_scope(outcome):
            if left or target.amount is not None:
                await async_take_amount(hass, cc, -diff, outcome)
            elif pack:
                await async_take_one(hass, cc, outcome, int(-diff))
            elif amount <= 0:
                await _empty_container(hass, cc, outcome)
            else:
                await ents["portions"].async_set_native_value(float(amount))
        return result
    if pack and not left and target.amount is None:
        await async_remove_packs(hass, pack["device_id"], int(-diff))
        return result
    await after_events()
    with journal_scope("removed"):
        if amount <= 0:
            await _never_there(hass, target)
        elif left:
            await target.content.async_set_product({"left": amount}, replace=False)
        else:
            await _quietly(hass, cc, ents["portions"].async_set_native_value(float(amount)))
    return result


async def _found_more(
    hass: HomeAssistant, target: Target, pack: dict[str, Any] | None, amount: float, diff: float, left: bool, best_before: date | None, price: float | None
) -> dict[str, Any]:
    """#454: put away, but not bought today: neither "Recently put away" nor the learned shelf life hear of it."""
    from .disposable import async_create_items  # noqa: PLC0415 - avoids an import cycle

    if left:
        net = target.weights().get("net_grams")
        if net and amount > float(net) + 1:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="weights_left_too_big")
        await target.content.async_set_product({"left": amount}, replace=False)
        return {}
    other_date = best_before is not None and best_before.isoformat() != (pack or {}).get("best_before")
    if pack is None or target.amount is not None or not (pack["opened"] or other_date or price):
        await target.entry.runtime_data.resettable["portions"].async_set_native_value(float(amount))
        return {}
    # another date or price, or the one there is open: an entry of its own
    product = {k: v for k, v in target.product.items() if k not in PER_ENTRY}
    if price:
        product.update({"price": round(price, 2), "price_source": "own"})
    item: dict[str, Any] = {"content": pack["content"], "quantity": int(diff), "unit": "pieces", "product": product}
    if best_before or (pack["best_before"] and not pack["opened"]):
        item["best_before"] = best_before or date.fromisoformat(pack["best_before"])
    created = await async_create_items(hass, pack["kind"], [item], pack["area_id"], pack["compartment"])
    return {"new_device_id": created[0]["device_id"]}


async def async_add(
    hass: HomeAssistant, content: str, packs: int, area_id: str | None, compartment: str, best_before: date | None = None, price: float | None = None
) -> dict[str, Any]:
    """#455: `packs` packs of a product Larder knows, right into this compartment."""
    from .shopping_mode import async_shopping_details  # noqa: PLC0415 - avoids an import cycle
    from .stock import _known_product, async_add_known  # noqa: PLC0415

    key = product_key(content)
    found = [p for p in pack_entries(hass) if product_key(p["content"]) == key]
    if not found:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="not_in_stock", translation_placeholders={"product": content})
    known = {**_known_product(found, ""), "area_id": area_id, "compartment": compartment}
    result = await async_add_known(hass, known, packs, fixed_place=True)
    if best_before or price:
        details = await async_shopping_details(hass, result["device_id"], result["added"], price, best_before)
        result["device_id"] = details.get("device_id") or result["device_id"]
        result.pop("suggest", None)
    return result


async def async_move(hass: HomeAssistant, items: list[dict[str, Any]], area_id: str | None, compartment: str, admin: bool) -> dict[str, Any]:
    """#456: all of it or nothing is checked first, then everything moves as one booking."""
    todo = []
    for item in items:
        cc = cc_of_device(hass, item["device_id"])
        entry = entry_of(hass, cc) if cc else None
        if entry is None or kind_of(entry) not in (*PACK_KINDS, KIND_BAG, KIND_CONTAINER):
            raise _invalid()
        if kind_of(entry) == KIND_CONTAINER and not admin:
            raise Unauthorized
        todo.append((cc, kind_of(entry), item.get("count")))
    if area_id and ar.async_get(hass).async_get_area(area_id) is None:
        raise _invalid()
    moved = []
    await after_events()
    with journal_scope("moved"):
        for cc, kind, count in todo:
            if kind == KIND_CONTAINER:
                await _async_relocate(hass, cc, area_id, compartment)
                device = device_of(hass, cc)
                moved.append(device.id if device else None)
            else:
                moved.append((await async_move_packs(hass, cc, count or 9999, area_id, compartment))["device_id"])
    return {"moved": len(moved), "device_ids": moved}


async def _async_booked(hass: HomeAssistant, group: str) -> dict[str, str]:
    undo_id = undo_id_of(await (await async_get_journal(hass)).async_flush(group))
    return {"undo_id": undo_id} if undo_id else {}


# ---------- WebSocket ----------

_DATE = vol.All(str, date.fromisoformat)
_PRICE = vol.All(vol.Coerce(float), vol.Range(min=0, max=100000))
_TAKE = vol.All(str, vol.Length(min=1, max=64))
_COMPARTMENT = vol.All(str, vol.Strip, vol.Length(max=60))


def _answer(run: Callable[[HomeAssistant, websocket_api.ActiveConnection, dict[str, Any]], Awaitable[dict[str, Any]]]) -> Any:
    """One booking by this person, answered with the `undo_id`."""

    async def handler(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
        await after_events()
        with journal_scope(user_id=connection.user.id if connection.user else None) as scope:
            try:
                result = await run(hass, connection, msg)
            except Unauthorized:
                raise
            except HomeAssistantError as err:
                send_error(connection, msg["id"], "shelf_failed", err)
                return
        booked = await _async_booked(hass, scope["group"])
        if booked and msg.get("stocktake"):  # 7.26 (#463): for the summary and the undo of the whole stocktake
            from .stocktakes import async_get_stocktakes  # noqa: PLC0415 - avoids an import cycle

            (await async_get_stocktakes(hass)).book(msg["stocktake"], booked["undo_id"])
        connection.send_result(msg["id"], {**result, **booked})

    return handler


def _entry_cc(hass: HomeAssistant, device_id: str) -> str:
    if not (cc := cc_of_device(hass, device_id)):
        raise _invalid()
    return cc


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shelf_set", vol.Optional("request_id"): REQUEST_ID, vol.Optional("stocktake"): _TAKE,
        vol.Required("device_id"): str,
        vol.Required("amount"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
        vol.Optional("left", default=False): bool,
        vol.Optional("outcome", default="eaten"): vol.In(OUTCOMES),
        vol.Optional("best_before"): _DATE,
        vol.Optional("price"): _PRICE,
    }
)
@idempotent
@websocket_api.async_response
async def ws_shelf_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    await _answer(
        lambda h, _c, m: async_set(h, _entry_cc(h, m["device_id"]), m["amount"], m["outcome"], m["left"], m.get("best_before"), m.get("price"))
    )(hass, connection, msg)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shelf_take", vol.Optional("request_id"): REQUEST_ID, vol.Optional("stocktake"): _TAKE,
        vol.Required("device_id"): str,
        vol.Required("amount"): vol.All(vol.Coerce(float), vol.Range(min=0.1, max=100000)),
        vol.Optional("outcome", default="eaten"): vol.In(("eaten", "thrown")),
    }
)
@idempotent
@websocket_api.async_response
async def ws_shelf_take(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    async def run(h: HomeAssistant, _c: Any, m: dict[str, Any]) -> dict[str, Any]:
        await after_events()
        with journal_scope(m["outcome"]):
            return await async_take_amount(h, _entry_cc(h, m["device_id"]), m["amount"], m["outcome"])

    await _answer(run)(hass, connection, msg)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shelf_add", vol.Optional("request_id"): REQUEST_ID, vol.Optional("stocktake"): _TAKE,
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("packs", default=1): vol.All(vol.Coerce(int), vol.Range(min=1, max=99)),
        vol.Optional("area_id"): vol.Any(str, None),
        vol.Optional("compartment", default=""): _COMPARTMENT,
        vol.Optional("best_before"): _DATE,
        vol.Optional("price"): _PRICE,
    }
)
@idempotent
@websocket_api.async_response
async def ws_shelf_add(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    await _answer(
        lambda h, _c, m: async_add(h, m["content"], m["packs"], m.get("area_id") or None, m["compartment"], m.get("best_before"), m.get("price"))
    )(hass, connection, msg)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shelf_move", vol.Optional("request_id"): REQUEST_ID, vol.Optional("stocktake"): _TAKE,
        vol.Required("items"): vol.All(
            [{vol.Required("device_id"): str, vol.Optional("count"): vol.All(vol.Coerce(int), vol.Range(min=1, max=9999))}],
            vol.Length(min=1, max=MAX_MOVE),
        ),
        vol.Optional("area_id"): vol.Any(str, None),
        vol.Optional("compartment", default=""): _COMPARTMENT,
    }
)
@idempotent
@websocket_api.async_response
async def ws_shelf_move(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    await _answer(
        lambda h, c, m: async_move(h, m["items"], m.get("area_id") or None, m["compartment"], bool(c.user and c.user.is_admin))
    )(hass, connection, msg)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/shelf_undo", vol.Optional("request_id"): REQUEST_ID, vol.Required("undo_id"): vol.All(str, vol.Length(min=1, max=64))}
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_shelf_undo(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    journal = await async_get_journal(hass)
    user = connection.user
    if any(r.get("user_id") != (user.id if user else None) for r in journal.booking(msg["undo_id"])) and not (user and user.is_admin):
        raise Unauthorized
    try:
        records = await journal.async_undo_booking(msg["undo_id"])
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "undo_failed", err)
        return
    connection.send_result(msg["id"], {"undone": len(records)})


@callback
def async_setup_shelf(hass: HomeAssistant) -> None:
    if hass.data.setdefault(DOMAIN, {}).get(DATA_WS):
        return
    hass.data[DOMAIN][DATA_WS] = True
    for command in (ws_shelf_set, ws_shelf_take, ws_shelf_add, ws_shelf_move, ws_shelf_undo):
        websocket_api.async_register_command(hass, command)
