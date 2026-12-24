"""The barcode list for the dashboard and for other integrations (7.31, #477 / #487)."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.helpers import config_validation as cv

from .barcodes import code_key, differing_names, learn_pack, valid_check_digit
from .const import DOMAIN
from .journal import journal_user
from .leisure_log import api_info, async_require_admin
from .stock_data import async_get_stock
from .stock_view import pack_entries

SERVICE_GET_BARCODES = "get_barcodes"
MAX_FILE = 3_000_000
_FILE = vol.All(str, vol.Length(min=1, max=MAX_FILE))
_CODE = vol.All(str, vol.Length(min=8, max=20))


def _in_stock(hass: HomeAssistant) -> dict[str, int]:
    counts: dict[str, int] = {}
    for pack in pack_entries(hass):
        if pack.get("ean"):
            key = code_key(pack["ean"])
            counts[key] = counts.get(key, 0) + max(1, round(pack["count"] / pack["pack_size"]))
    return counts


async def async_overview(hass: HomeAssistant, search: str = "", limit: int = 60) -> dict[str, Any]:
    stock = await async_get_stock(hass)
    codes, counts, double = stock.barcodes, _in_stock(hass), differing_names(hass)
    rows = codes.rows()
    words = search.casefold().split()
    if words:
        rows = [r for r in rows if all(w in f"{r['ean']} {r.get('brand') or ''} {r['name']}".casefold() for w in words)]
    open_codes = {k for k in [*counts, *(code_key(c) for c in stock.ean_names)] if len(k) >= 8 and k not in codes.own}
    return {
        "total": len({**codes.imported, **codes.own}), "own": len(codes.own), "imported": len(codes.imported), "found": len(rows),
        "items": [{**r, "in_stock": counts.get(code_key(r["ean"]), 0)} for r in rows[:limit]],
        "take_over": 0 if codes.taken_over else len(open_codes),
        "double": [{"ean": code, "names": names} for code, names in double.items()],
    }


async def async_take_over(hass: HomeAssistant) -> int:
    """Once: the barcodes of the packs in stock and the names remembered before 7.31."""
    stock = await async_get_stock(hass)
    codes = stock.barcodes
    before = len(codes.own)
    double = differing_names(hass)
    for code, name in stock.ean_names.items():
        if code_key(code) not in codes.own:
            codes.learn(code, name, {})
    for pack in pack_entries(hass):
        if not pack.get("ean") or code_key(pack["ean"]) not in double:  # two products with one barcode: reported, not guessed
            learn_pack(hass, pack["cc"])
    codes.taken_over = True
    codes.save()
    return len(codes.own) - before


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/barcodes",
        vol.Optional("search", default=""): vol.All(str, vol.Length(max=120)),
        vol.Optional("limit", default=60): vol.All(int, vol.Range(min=1, max=500)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_barcodes(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_overview(hass, msg["search"], msg["limit"]))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/barcodes_take_over"})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_take_over(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"added": await async_take_over(hass)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/barcode_set",
        vol.Required("ean"): _CODE,
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("brand"): vol.Any(None, vol.All(str, vol.Length(max=120))),
        vol.Optional("pack_grams"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=100000))),
        vol.Optional("tare"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=100000))),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_barcode_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Enter or correct a barcode. Packs in stock keep their names."""
    codes = (await async_get_stock(hass)).barcodes
    digits = "".join(ch for ch in msg["ean"] if ch.isdigit())
    if (codes.get(digits) is None and not valid_check_digit(digits)) or not msg["name"].strip():
        connection.send_error(msg["id"], "invalid_code", "not a barcode")
        return
    codes.set_entry(digits, msg["name"], msg.get("brand"), msg.get("pack_grams"), msg.get("tare"))
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/barcode_remove", vol.Required("ean"): _CODE})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_barcode_remove(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    stock = await async_get_stock(hass)
    removed = stock.barcodes.remove(msg["ean"])
    key = code_key(msg["ean"])
    stock.ean_names = {k: v for k, v in stock.ean_names.items() if code_key(k) != key}
    stock.save_now()
    connection.send_result(msg["id"], {"removed": removed})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/barcodes_preview", vol.Required("text"): _FILE})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_preview(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    codes = (await async_get_stock(hass)).barcodes
    try:
        found = codes.preview(msg["text"])
    except ValueError:
        connection.send_error(msg["id"], "invalid_file", "no barcode list")
        return
    found.pop("rows")
    # a wrong file can hold thousands of contradictions: the dialog shows the first ones and says how many there are
    connection.send_result(msg["id"], {
        **found, "conflicts": found["conflicts"][:200], "conflict_count": len(found["conflicts"]),
        "problems": found["problems"][:50], "problem_count": len(found["problems"]),
    })


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/barcodes_import",
        vol.Required("text"): _FILE,
        vol.Optional("replace", default=[]): vol.All([_CODE], vol.Length(max=500)),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_import(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    codes = (await async_get_stock(hass)).barcodes
    try:
        result = codes.take_file(msg["text"], set(msg["replace"]))
    except ValueError:
        connection.send_error(msg["id"], "invalid_file", "no barcode list")
        return
    connection.send_result(msg["id"], result)


def service_rows(hass: HomeAssistant, codes: Any, ean: str | None = None) -> list[dict[str, Any]]:
    counts = _in_stock(hass)
    wanted = code_key(ean) if ean else None
    return [
        {
            "ean": r["ean"], "brand": r.get("brand"), "name": r["name"], "pack_grams": r.get("pack_grams"),
            "aromas": [a.strip() for a in str((r.get("extra") or {}).get("aromas") or "").split(",") if a.strip()],
            "in_stock": counts.get(code_key(r["ean"]), 0) > 0, "packs": counts.get(code_key(r["ean"]), 0), "list": r["list"],
        }
        for r in codes.rows()
        if wanted is None or code_key(r["ean"]) == wanted
    ]


def async_setup_barcodes(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_GET_BARCODES):
        return
    for command in (ws_barcodes, ws_take_over, ws_barcode_set, ws_barcode_remove, ws_preview, ws_import):
        websocket_api.async_register_command(hass, command)

    async def handle(call: ServiceCall) -> dict[str, Any]:
        await async_require_admin(hass, call)
        rows = service_rows(hass, (await async_get_stock(hass)).barcodes, call.data.get("ean"))
        return {"count": len(rows), "barcodes": rows, **api_info()}

    hass.services.async_register(
        DOMAIN, SERVICE_GET_BARCODES, handle, schema=vol.Schema({vol.Optional("ean"): cv.string}), supports_response=SupportsResponse.ONLY,
    )
