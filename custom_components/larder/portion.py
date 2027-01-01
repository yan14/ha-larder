"""7.39.1: move a part – some g / ml out of a pack or container into a container (`larder.transfer`).

20 g of tobacco into the tin for the trip, 300 g of flour into the jar in the kitchen. Nothing is used up: the household
has as much as before, only at two places. So it is one booking of the kind "transfer" with both sides, no consumption, no
history and no entry in the log of `larder.get_history`; `larder.undo` takes it back like any other booking.

The target is empty or holds the same product in the same unit – anything else is refused before something is changed.
What is known about the product goes along; price and package are those of the part (as with a mix), and of two
best-before dates the earlier one counts.
"""

from __future__ import annotations

import asyncio
from datetime import date, timedelta
import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError, Unauthorized
from homeassistant.helpers import area_registry as ar, config_validation as cv
from homeassistant.util import dt as dt_util

from .const import CONF_CC, DATA_STOCK, DOMAIN, KIND_CONTAINER, KIND_MEDICINE, KIND_VOUCHER, PACK_KINDS
from .devices import cc_of_device, device_of, entry_of
from .entity import kind_of
from .entries import state_of
from .errors import send_error
from .journal import after_events, async_get_journal, journal_scope, journal_user, undo_id_of
from .keys import product_key
from .request_ids import REQUEST_ID, idempotent

_LOGGER = logging.getLogger(__name__)
SERVICE_TRANSFER = "transfer"
DATA_LOCK = "portion_lock"
DATA_MOVING = "portion_moving"  # sources being moved: emptying them is neither consumption nor "used up"
UNITS = {"g": "grams", "ml": "milliliters"}
# of the pack itself, not of what is in it
OF_THE_PACK = (
    "opened", "left", "start_amount", "tare", "gross", "net", "weights_entered", "pack_size", "piece", "package", "price", "price_source", "store",
    "value", "value_initial",
)
AMOUNT = vol.All(vol.Coerce(float), vol.Range(min=0.1, max=100000))


def _error(key: str, **placeholders: str) -> ServiceValidationError:
    return ServiceValidationError(translation_domain=DOMAIN, translation_key=key, translation_placeholders=placeholders or None)


def _source(hass: HomeAssistant, cc: str | None) -> dict[str, Any]:
    """The entry something is taken from, with what is in it."""
    from .stock_view import pack_entries  # noqa: PLC0415 - avoids an import cycle
    from .weight_service import _amount  # noqa: PLC0415
    from .weights import entry_amount  # noqa: PLC0415

    entry = entry_of(hass, cc)
    if entry is None or getattr(entry, "runtime_data", None) is None or (kind := kind_of(entry)) in (KIND_MEDICINE, KIND_VOUCHER):
        raise _error("portion_source")
    ents = entry.runtime_data.resettable
    content = (ents["content"].native_value or "").strip()
    if not content:
        raise _error("portion_source")
    if kind in PACK_KINDS:
        pack = next((p for p in pack_entries(hass) if p["cc"] == cc), None)
        amount = entry_amount(pack, hass.data.get(DOMAIN, {}).get(DATA_STOCK)) if pack else None
    else:
        amount = _amount(hass, cc)
    if not amount or amount[0] <= 0:
        raise _error("weights_need_net")
    return {"cc": cc, "kind": kind, "content": content, "ents": ents, "have": round(float(amount[0]), 1), "unit": amount[1], "counted": _amount(hass, cc) is not None}


def _held(hass: HomeAssistant, cc: str | None, source: dict[str, Any]) -> float | None:
    """What the target holds of the product: 0 when empty, None when nothing of it may go in."""
    entry = entry_of(hass, cc)
    if entry is None or getattr(entry, "runtime_data", None) is None or kind_of(entry) != KIND_CONTAINER or cc == source["cc"]:
        return None
    ents = entry.runtime_data.resettable
    content = (ents["content"].native_value or "").strip()
    if not content:
        return 0.0
    if product_key(content) != product_key(source["content"]) or ents["unit"].current_option != UNITS[source["unit"]]:
        return None
    return round(float(ents["portions"].native_value or 0), 1)


def _area(hass: HomeAssistant, cc: str) -> str | None:
    device = device_of(hass, cc)
    return device.area_id if device else None


def _price(hass: HomeAssistant, source: dict[str, Any], amount: float) -> float | None:
    """What this part cost, when the price of the source is known."""
    from .mixes import _gram_price  # noqa: PLC0415 - avoids an import cycle

    per = _gram_price(hass, source, source["ents"]["content"].product)
    return per * amount if per else None


async def async_transfer_amount(
    hass: HomeAssistant, source_cc: str | None, target_cc: str | None, amount: float, user_id: str | None = None, note: str | None = None,
    leisure_too: bool = True, via: str | None = None,
) -> dict[str, Any]:
    """Move `amount` g / ml. All of it or nothing."""
    lock: asyncio.Lock = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_LOCK, asyncio.Lock())
    async with lock:
        return await _async_transfer_amount(hass, source_cc, target_cc, round(float(amount), 1), user_id, note, leisure_too, via)


async def _async_transfer_amount(
    hass: HomeAssistant, source_cc: str | None, target_cc: str | None, amount: float, user_id: str | None, note: str | None, leisure_too: bool,
    via: str | None,
) -> dict[str, Any]:
    from .history import async_get_history  # noqa: PLC0415 - avoids an import cycle
    from .household import leisure_area_ids  # noqa: PLC0415
    from .notify_actions import undo_action  # noqa: PLC0415
    from .stock import DATA_QUIET  # noqa: PLC0415
    from .weight_service import async_take_amount  # noqa: PLC0415

    if not leisure_too and {_area(hass, cc) for cc in (source_cc, target_cc) if cc} & leisure_area_ids(hass):
        raise Unauthorized(permission="admin")
    source = _source(hass, source_cc)
    unit = source["unit"]
    if (rest := _held(hass, target_cc, source)) is None:
        raise _error("portion_target", product=source["content"])
    if amount > source["have"] + 0.05:
        raise _error("not_enough", product=source["content"], have=f"{source['have']:g} {unit}", need=f"{amount:g} {unit}")
    amount = min(amount, source["have"])
    into = entry_of(hass, target_cc).runtime_data.resettable
    known = dict(source["ents"]["content"].product)
    printed: date | None = source["ents"]["best_before"].native_value
    cost = _price(hass, source, amount)
    device_ids = {cc: device.id if (device := device_of(hass, cc)) else None for cc in (source_cc, target_cc)}

    domain_data = hass.data[DOMAIN]
    quiet, moving = domain_data.setdefault(DATA_QUIET, set()), domain_data.setdefault(DATA_MOVING, set())
    journal, before = await async_get_journal(hass), dt_util.now()
    await after_events()
    with journal_scope("transfer", user_id, via=via, note=note) as scope:
        # one booking with both sides, whatever the entries look like afterwards
        scope["portion"] = {"grams" if unit == "g" else "ml": amount, "from": source_cc, "to": target_cc}
        quiet.add(source_cc)
        moving.add(source_cc)
        try:
            taken = await async_take_amount(hass, source_cc, amount, "transfer")
            await _async_fill(hass, into, source, known, printed, rest, amount, cost)
        except Exception:
            # half of it would be wrong: what was taken goes back
            for record in await journal.async_flush(scope["group"]):
                await journal.async_undo(record["id"])
            raise
        finally:
            quiet.discard(source_cc)
            if source["kind"] not in PACK_KINDS:
                moving.discard(source_cc)  # a used-up pack goes a moment later; its code never comes back
    booked = await journal.async_flush(scope["group"])
    (await async_get_history(hass)).remove_since({source_cc}, before - timedelta(seconds=1))
    undo_id = undo_id_of(booked)
    left = round(source["have"] - amount, 1)
    return {
        "product": source["content"],
        "amount": amount,
        "unit": unit,
        "source": {"device_id": device_ids[source_cc], "left": left, "emptied": bool(taken.get("emptied")) and left <= 0},
        "target": {"device_id": device_ids[target_cc], "amount": round(rest + amount, 1), "new": not rest},
        **({"undo_id": undo_id, "undo_action": undo_action(hass, undo_id)} if undo_id else {}),
        **({"note": note} if note else {}),
    }


async def _async_fill(
    hass: HomeAssistant, into: dict[str, Any], source: dict[str, Any], known: dict[str, Any], printed: date | None, rest: float, amount: float, cost: float | None,
) -> None:
    from .mixes import _size  # noqa: PLC0415 - avoids an import cycle

    total, unit = round(rest + amount, 1), source["unit"]
    if rest:
        # the amount first: with it the booking begins, and undo knows the product and the date as they were
        await into["portions"].async_set_native_value(float(total))
        product, old_date = dict(into["content"].product), into["best_before"].native_value
        # the price of the rest: what it cost by the size it was bought or filled with
        size = _size(product.get("package"))
        old = product["price"] * rest / size if product.get("price") and size else None
        cost = cost + old if cost is not None and old is not None else None
        if printed is not None and (old_date is None or printed < old_date):
            await into["best_before"].async_set_value(printed)
    else:
        product = {k: v for k, v in known.items() if k not in OF_THE_PACK}
        await into["content"].async_set_value(source["content"])
        await into["filled_at"].async_set_value(dt_util.now())
        if printed is not None:
            await into["best_before"].async_set_value(printed)
        if into["unit"].current_option != UNITS[unit]:
            await into["unit"].async_select_option(UNITS[unit])
        await into["portions"].async_set_native_value(float(total))
    for key in ("package", "price", "price_source"):
        product.pop(key, None)
    await into["content"].async_set_product({**product, "package": f"{total:g} {unit}", **({"price": round(cost, 2), "price_source": "own"} if cost else {})})


@callback
def targets(hass: HomeAssistant, source: dict[str, Any], hidden: set[str]) -> list[dict[str, Any]]:
    """Where it may go: containers with the same product first, then the empty ones."""
    from .lending import is_lent  # noqa: PLC0415 - avoids an import cycle

    areas, out = ar.async_get(hass), []
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        cc = entry.data.get(CONF_CC)
        if not cc or is_lent(hass, cc) or (held := _held(hass, cc, source)) is None or (device := device_of(hass, cc, entry)) is None or device.area_id in hidden:
            continue
        area = areas.async_get_area(device.area_id) if device.area_id else None
        state = state_of(hass, "text", cc, "compartment")
        compartment = state.state if state is not None and state.state not in ("unknown", "unavailable") else None
        out.append({"device_id": device.id, "name": device.name_by_user or device.name or entry.title, "area": area.name if area else None, "compartment": compartment or None, "held": held})
    return sorted(out, key=lambda t: (not t["held"], str(t["name"]).casefold()))


def _allowed(hass: HomeAssistant, connection: websocket_api.ActiveConnection) -> bool:
    from .household import leisure_allowed  # noqa: PLC0415

    return leisure_allowed(hass, connection.user)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/transfer_info", vol.Required("device_id"): str})
@websocket_api.async_response
@journal_user
async def ws_transfer_info(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """For the dialog: how much is there, and where it may go."""
    from .household import leisure_area_ids  # noqa: PLC0415

    hidden = set() if _allowed(hass, connection) else leisure_area_ids(hass)
    try:
        cc = cc_of_device(hass, msg["device_id"])
        if cc and _area(hass, cc) in hidden:
            raise _error("portion_source")
        source = _source(hass, cc)
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "no_amount", err)
        return
    connection.send_result(msg["id"], {"product": source["content"], "amount": source["have"], "unit": source["unit"], "counted": source["counted"], "targets": targets(hass, source, hidden)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/transfer_amount", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("device_id"): str, vol.Required("target"): str, vol.Required("amount"): AMOUNT,
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_transfer_amount(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        result = await async_transfer_amount(
            hass, cc_of_device(hass, msg["device_id"]), cc_of_device(hass, msg["target"]), msg["amount"], connection.user.id if connection.user else None,
            leisure_too=_allowed(hass, connection),
        )
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "transfer_failed", err)
        return
    connection.send_result(msg["id"], result)


@callback
def async_setup_portion(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_TRANSFER):
        return
    websocket_api.async_register_command(hass, ws_transfer_info)
    websocket_api.async_register_command(hass, ws_transfer_amount)

    async def transfer(call: ServiceCall) -> dict[str, Any]:
        from .automation import VIA  # noqa: PLC0415 - avoids an import cycle
        from .leisure_log import api_info  # noqa: PLC0415

        # as with larder.take: "Genuss / Hobby" only for administrators; automations and other integrations (no user) may
        user = await hass.auth.async_get_user(call.context.user_id) if call.context.user_id else None
        admin = not call.context.user_id or bool(user and user.is_admin)
        user_id = call.context.user_id
        if wanted := call.data.get("user_id"):
            if not admin:
                raise Unauthorized(context=call.context)
            if await hass.auth.async_get_user(wanted) is not None:
                user_id = wanted
        result = await async_transfer_amount(
            hass, cc_of_device(hass, call.data["source"]), cc_of_device(hass, call.data["target"]), call.data["amount"], user_id, call.data.get("note"), admin, VIA,
        )
        return {**result, **api_info()}

    hass.services.async_register(
        DOMAIN, SERVICE_TRANSFER, transfer,
        schema=vol.Schema(
            {
                vol.Required("source"): cv.string,
                vol.Required("target"): cv.string,
                vol.Required("amount"): AMOUNT,
                vol.Optional("note"): vol.All(cv.string, vol.Length(min=1, max=200)),
                vol.Optional("user_id"): vol.Any(None, vol.All(str, vol.Length(max=64))),
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
