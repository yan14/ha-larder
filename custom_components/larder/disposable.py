"""Bags and packs: entries that disappear after emptying.

* **Bag** (e.g. vacuum bag): like a container with its own QR code and NFC tag, but for
  single use. After emptying, the entry is removed with its device and NFC tag; it stays
  in the history.
* **Pack** (stock without a container, e.g. cans): no code, only content, quantity and best-before date.

Codes and tags of emptied bags are remembered, so an accidental scan of an old
label or sticker does not report "unknown container" but says when the bag was emptied.
"""

from __future__ import annotations

from datetime import date
import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.config_entries import SOURCE_IMPORT
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .barcodes import expand_remembered, learn_pack
from .const import (
    CONF_AREA,
    CONF_CC,
    CONF_INITIAL,
    CONF_KIND,
    DISPOSABLE_KINDS,
    DOMAIN,
    KIND_BAG,
    KIND_HOUSEHOLD,
    KIND_MEDICINE,
    KIND_PACK,
    KIND_VOUCHER,
    PACK_KINDS,
    UNITS,
)
from .devices import cc_of_device, device_of
from .entity import kind_of
from .entries import entity_id_of
from .errors import larder_error, send_error
from .estimate import async_get_estimator
from .journal import journal_user
from .nfc import async_get_nfc
from .request_ids import REQUEST_ID, idempotent
from .singleton import async_singleton
from .storage_guard import load_guarded

_LOGGER = logging.getLogger(__name__)

DATA_RETIRED = "retired"
DATA_WS = "disposable_ws_registered"
STORAGE_KEY = f"{DOMAIN}.retired"
STORAGE_VERSION = 1
MAX_RETIRED = 1000
MAX_ITEMS = 30  # this many bags/packs at once

_NAMES = {KIND_BAG: ("Beutel", "Bag"), KIND_PACK: ("Packung", "Pack"), KIND_HOUSEHOLD: ("Artikel", "Item"), KIND_MEDICINE: ("Medikament", "Medicine"), KIND_VOUCHER: ("Gutschein", "Voucher")}


class Retired:
    """Codes and NFC tags of emptied bags (cc → name, content, emptied when)."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.codes: dict[str, dict[str, Any]] = {}
        self.tags: dict[str, str] = {}

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "retired")  # 6.34 (#334)

    def _load_data(self, data: dict[str, Any]) -> None:
        """Read the stored data (also old or broken data, see storage_guard)."""
        self.codes = dict(data.get("codes") or {})
        self.tags = dict(data.get("tags") or {})

    def _save(self) -> None:
        self._store.async_delay_save(lambda: {"codes": self.codes, "tags": self.tags}, 1)

    def add(self, cc: str, info: dict[str, Any], tag_id: str | None) -> None:
        self.codes[cc] = info
        if tag_id:
            self.tags[tag_id] = cc
        while len(self.codes) > MAX_RETIRED:
            old = next(iter(self.codes))
            del self.codes[old]
            self.tags = {t: c for t, c in self.tags.items() if c != old}
        self._save()

    def by_code(self, cc: str | None) -> dict[str, Any] | None:
        return self.codes.get((cc or "").upper())

    def by_tag(self, tag_id: str | None) -> dict[str, Any] | None:
        cc = self.tags.get(tag_id or "")
        return self.codes.get(cc) if cc else None

    def forget_tag(self, tag_id: str) -> None:
        """The sticker is used for something new: no longer counts as an old bag."""
        if self.tags.pop(tag_id, None) is not None:
            self._save()


async def async_get_retired(hass: HomeAssistant) -> Retired:
    async def create() -> Retired:
        retired = Retired(hass)
        await retired.async_load()
        return retired

    return await async_singleton(hass, DATA_RETIRED, create)


def retired_text(info: dict[str, Any], language: str) -> str:
    """"Bag 3 (venison goulash) was emptied on 12 Nov 2026." for notification and dashboard."""
    de = language.lower().startswith("de")
    name = info.get("name") or ("Beutel" if de else "Bag")
    if info.get("content"):
        name = f"{name} ({info['content']})"
    try:
        day = date.fromisoformat(str(info.get("emptied", ""))[:10])
        when = day.strftime("%d.%m.%Y") if de else day.isoformat()
    except ValueError:
        when = ""
    if de:
        return f"{name} wurde {'am ' + when + ' ' if when else ''}geleert. Das Etikett oder der Sticker ist nicht mehr gültig."
    return f"{name} was emptied{' on ' + when if when else ''}. This label or sticker is no longer valid."


async def async_dispose(hass: HomeAssistant, entry_id: str, content: str = "", remember: bool = True) -> None:
    """Remove an emptied bag or empty pack (device, entities, NFC link).

    Home Assistant's tag list (Settings → Tags) belongs to the tag integration and is left alone: dropping the
    link in Larder's own storage is enough for Larder to stop reacting to the sticker.
    """
    entry = hass.config_entries.async_get_entry(entry_id)
    if entry is None or kind_of(entry) not in DISPOSABLE_KINDS:
        return
    cc = entry.data[CONF_CC]
    tag_id = (await async_get_nfc(hass)).tag_of(cc)
    if remember and kind_of(entry) == KIND_BAG:
        device = device_of(hass, cc)
        name = (device.name_by_user or device.name) if device else entry.title
        (await async_get_retired(hass)).add(
            cc,
            {"name": name, "content": content, "emptied": dt_util.now().isoformat(timespec="seconds"), "kind": KIND_BAG},
            tag_id,
        )
    pack = kind_of(entry) in PACK_KINDS
    if pack and content and remember is not False:
        stock = hass.data.get(DOMAIN, {}).get("stock")
        if stock is not None and cc not in hass.data[DOMAIN].get("portion_moving", ()):
            stock.log_take(content)  # last pack taken
    await hass.config_entries.async_remove(entry_id)  # async_remove_entry removes the NFC link and the calendar event
    if pack and content:
        from .stock import async_check_stock  # noqa: PLC0415 - avoids an import cycle

        await async_check_stock(hass, content, {cc})


def next_names(hass: HomeAssistant, kind: str, count: int) -> list[str]:
    """Consecutive names ("Beutel 4", "Beutel 5") that do not exist yet."""
    label = _NAMES[kind][0 if (hass.config.language or "en").lower().startswith("de") else 1]
    used = set()
    for entry in hass.config_entries.async_entries(DOMAIN):
        prefix, _, number = entry.title.rpartition(" ")
        if prefix == label and number.isdigit():
            used.add(int(number))
    names: list[str] = []
    n = 1
    while len(names) < count:
        if n not in used:
            names.append(f"{label} {n}")
        n += 1
    return names


def _place_of(item: dict[str, Any], area_id: str | None, compartment: str | None) -> tuple[str | None, str | None]:
    """7.61 (#515): an item with an area of its own goes there, the others to the place for all."""
    return (item["area_id"], item.get("compartment") or "") if item.get("area_id") else (area_id, item.get("compartment") or compartment)


async def async_create_items(
    hass: HomeAssistant,
    kind: str,
    items: list[dict[str, Any]],
    area_id: str | None = None,
    compartment: str | None = None,
) -> list[dict[str, Any]]:
    """Create bags or packs and fill them right away. Returns device_id, cc, name per entry."""
    if kind not in DISPOSABLE_KINDS:
        raise larder_error("entry_unfit")
    estimator = await async_get_estimator(hass)
    names = next_names(hass, kind, len(items))
    dr.async_get(hass)
    created: list[dict[str, Any]] = []
    for item, default_name in zip(items, names, strict=True):
        name = (item.get("name") or "").strip() or default_name
        data: dict[str, Any] = {CONF_KIND: kind, "name": name}
        item_area, item_compartment = _place_of(item, area_id, compartment)
        if item_area:
            data[CONF_AREA] = item_area
        if kind == KIND_BAG:
            data[CONF_INITIAL] = {"vacuum": bool(item.get("vacuum", True))}
        result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_IMPORT}, data=data)
        entry = result.get("result")
        if entry is None:
            raise larder_error("create_failed")
        ents = entry.runtime_data.resettable
        await ents["content"].async_set_value(str(item["content"]).strip())
        size = int(item.get("pack_size") or 1) if kind in PACK_KINDS else 1
        if size > 1:
            # 6.16 (#292): packs × pieces per pack; Larder counts pieces, the shopping list packs
            item = {**item, "quantity": max(1, int(item.get("quantity") or 1)) * size, "unit": "pieces",
                    "product": {**(item.get("product") or {}), "pack_size": size}}
        if item.get("product"):
            await ents["content"].async_set_product(dict(item["product"]))
        if (piece := item.get("piece_size")) and kind in PACK_KINDS:
            from .stock_data import async_get_stock  # noqa: PLC0415

            (await async_get_stock(hass)).set_size(str(item["content"]), piece["amount"], piece["unit"])
        if "filled_at" in ents:
            await ents["filled_at"].async_set_value(dt_util.now())
        quantity = int(item.get("quantity") or 0)
        if quantity > 0:
            await ents["portions"].async_set_native_value(float(quantity))
            if item.get("unit") in UNITS:
                await ents["unit"].async_select_option(item["unit"])
                if kind in PACK_KINDS and item["unit"] in ("grams", "milliliters") and not item.get("restored") and not ents["content"].product.get("opened"):
                    # 7.23.2: a new pack counted in g / ml – what it holds now is the size of the full pack
                    await ents["content"].async_set_product({"start_amount": float(quantity)}, replace=False)
        best_before = item.get("best_before")
        if best_before:
            await ents["best_before"].async_set_value(best_before)
        elif kind == KIND_BAG and estimator.enabled:
            try:
                await ents["best_before"].async_estimate_best_before()
            except HomeAssistantError:
                _LOGGER.debug("MHD für %s nicht geschätzt", name, exc_info=True)
        if item_compartment and item_compartment.strip():
            comp_id = entity_id_of(hass, "text", entry.data[CONF_CC], "compartment")
            if comp_id:
                await hass.services.async_call(
                    "text", "set_value", {"entity_id": comp_id, "value": item_compartment.strip()}, blocking=True
                )
        if kind in PACK_KINDS:
            learn_pack(hass, entry.data[CONF_CC])  # 7.31 (#477, #483)
        device = device_of(hass, entry.data[CONF_CC])
        created.append({"device_id": device.id if device else None, "cc": entry.data[CONF_CC], "name": name})
    if kind in PACK_KINDS:
        from .stock_data import async_get_stock  # noqa: PLC0415 - avoids an import cycle

        stock = await async_get_stock(hass)
        for item in reversed(items):  # the first one ends up first
            product = {**(item.get("product") or {}), **({"pack_size": int(item["pack_size"])} if int(item.get("pack_size") or 1) > 1 else {})}
            stock.remember_recent(str(item["content"]), kind, product or None, *_place_of(item, area_id, compartment))
    return created


async def async_transfer(hass: HomeAssistant, pack_cc: str, target_cc: str) -> dict[str, Any]:
    """6.16 (#262): one booking in the journal; see `_async_transfer`."""
    from .journal import after_events, journal_scope  # noqa: PLC0415 - avoids an import cycle

    await after_events()
    with journal_scope("transfer"):
        return await _async_transfer(hass, pack_cc, target_cc)


async def _async_transfer(hass: HomeAssistant, pack_cc: str, target_cc: str) -> dict[str, Any]:
    """Open a pack and transfer it into an empty container (content, product data; date estimated anew)."""
    entries = {e.data.get(CONF_CC): e for e in hass.config_entries.async_loaded_entries(DOMAIN)}
    pack, target = entries.get(pack_cc), entries.get(target_cc)
    if pack is None or target is None or kind_of(pack) != KIND_PACK or kind_of(target) == KIND_PACK:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="transfer_invalid")
    source, dest = pack.runtime_data.resettable, target.runtime_data.resettable
    content = (source["content"].native_value or "").strip()
    if not content or (dest["content"].native_value or "").strip():
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="transfer_invalid")
    await dest["content"].async_set_value(content)
    await dest["content"].async_set_product({k: v for k, v in source["content"].product.items() if k != "opened"})
    await dest["filled_at"].async_set_value(dt_util.now())
    printed: date | None = source["best_before"].native_value
    best: date | None = None
    if (await async_get_estimator(hass)).enabled:
        try:
            await dest["best_before"].async_estimate_best_before(overwrite=True)
            best = dest["best_before"].native_value
        except HomeAssistantError:
            _LOGGER.debug("MHD nach dem Umfüllen nicht geschätzt", exc_info=True)
    # once opened it keeps at most as long as printed
    if printed is not None and (best is None or printed < best):
        await dest["best_before"].async_set_value(printed)
        best = printed
    left = int(source["portions"].native_value or 0) - 1
    if left >= 1:
        await source["portions"].async_set_native_value(float(left))
    else:
        if (stock := hass.data.get(DOMAIN, {}).get("stock")) is not None:
            stock.log_take(content)  # transferred: counts as consumption
        await async_dispose(hass, pack.entry_id, content, remember=False)
    return {"left": max(left, 0), "best_before": best.isoformat() if best else None}


# ---------- WebSocket ----------

_ITEM = vol.Schema(
    {
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("name"): vol.All(str, vol.Length(max=80)),
        vol.Optional("quantity"): vol.All(vol.Coerce(int), vol.Range(min=0, max=9999)),
        vol.Optional("unit"): vol.In(UNITS),
        vol.Optional("best_before"): vol.Coerce(date.fromisoformat),
        vol.Optional("best_before_read"): vol.All(str, vol.Match(r"^\d{4}-\d{2}-\d{2}$")),  # 7.19.2: from a photo, not confirmed
        vol.Optional("vacuum"): bool,
        vol.Optional("area_id"): vol.Any(str, None),  # 7.61 (#515): a place of its own
        vol.Optional("compartment"): vol.All(str, vol.Length(max=60)),
        vol.Optional("product"): dict,
        # 6.16 (#292): `quantity` counts packs of this many pieces (Kinder bars 5, a crate 6 bottles)
        vol.Optional("pack_size"): vol.All(vol.Coerce(int), vol.Range(min=1, max=999)),
        # 7.31 (#483): counted the way its barcode remembers (g / ml: one entry per pack with its full size)
        vol.Optional("remembered"): bool,
        # 7.9.1: the content of one pack ("2 × 200 g") – becomes the size per piece of the product (#255)
        vol.Optional("piece_size"): {
            vol.Required("amount"): vol.All(vol.Coerce(float), vol.Range(min=0.1, max=99999)),
            vol.Required("unit"): vol.In(["g", "ml"]),
        },
    }
)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/create_items", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("kind"): vol.In(DISPOSABLE_KINDS),
        vol.Required("items"): vol.All([_ITEM], vol.Length(min=1, max=MAX_ITEMS)),
        vol.Optional("area_id"): vol.Any(str, None),
        vol.Optional("compartment"): vol.All(str, vol.Length(max=60)),
        # own shopping list for these products (remembered per product)
        vol.Optional("shopping_list"): vol.Any(None, vol.All(str, vol.Match(r"^todo\."))),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_create_items(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Create bags or packs (for all users: part of everyday use like filling)."""
    try:
        if msg["kind"] in PACK_KINDS:
            msg = {**msg, "items": expand_remembered(hass, msg["items"])}
        created = await async_create_items(hass, msg["kind"], msg["items"], msg.get("area_id"), msg.get("compartment"))
        from .stock_data import async_get_stock  # noqa: PLC0415 - avoids an import cycle

        stock = await async_get_stock(hass)
        if msg.get("shopping_list"):
            for item in msg["items"]:
                stock.set_list(str(item["content"]), msg["shopping_list"])
        if msg["kind"] in PACK_KINDS:
            # 6.1 (#167): new packs show up in "Recently put away" to finish price and date
            for made, item in zip(created, msg["items"], strict=False):
                stock.log_put_away(made["device_id"], str(item["content"]), msg["kind"], int(item.get("quantity") or 1), item.get("best_before_read"))
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "create_failed", err)
        return
    connection.send_result(msg["id"], {"items": created})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/transfer", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("device_id"): str,
        vol.Required("target"): str,
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_transfer(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    pack, target = cc_of_device(hass, msg["device_id"]), cc_of_device(hass, msg["target"])
    try:
        if not pack or not target:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="transfer_invalid")
        result = await async_transfer(hass, pack, target)
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "transfer_failed", err)
        return
    connection.send_result(msg["id"], result)


@callback
def async_setup_disposable_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_WS):
        return
    websocket_api.async_register_command(hass, ws_create_items)
    websocket_api.async_register_command(hass, ws_transfer)
    domain_data[DATA_WS] = True


