"""Appliances and warranties (7.34, Block 119: #266, #106).

What a household owns with a warranty: washing machine, drill, phone. An appliance is no stock – it is not eaten, not
bought again and has no best-before date –, so it is no entry with entities (these would only slow the start down):
all of them live in `.storage/larder.appliances`, their photos (receipt, name plate) in `<config>/larder_appliance_photos`,
served through signed addresses. Nothing goes online.

The warranty ends on a date typed in, or so many months after the purchase. From `remind_days` before the end on, the
dashboard says so on the start page, `calendar.larder` has the day, and `larder.get_appliances` serves the notification
(blueprint `warranty_reminder`). Maintenance (7.37, #492) is a change interval (changes.py) that belongs to an appliance:
remembered there, reminded there, only shown here as well. Devices of Home Assistant can be linked (appliance_devices.py, #493). Claims, contacts and
shared receipts (7.43, #497) are in appliance_claims.py. The feature *Appliances* switches all of it off; the data stays.
"""

from __future__ import annotations

import calendar
import csv
from datetime import date
from http import HTTPStatus
import io
import re
import secrets
from typing import Any

from aiohttp import web
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, HomeAssistantView
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.helpers import area_registry as ar, config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .appliance_claims import (
    NO_PHOTO,
    async_set_receipt,
    async_setup_claims,
    clean_claim,
    clean_contact,
    contact_key,
    contacts_of,
    receipt_key,
    receipt_users,
)
from .appliance_devices import DEVICE_IDS, linked, public_devices, ws_appliance_devices
from .changes import async_forget_appliance, async_maintenance
from .const import DOMAIN
from .estimate import feature_on
from .journal import journal_user
from .recipe_pictures import PictureFolder, decode_jpeg
from .request_ids import REQUEST_ID, idempotent
from .singleton import async_singleton
from .storage_guard import load_guarded

STORAGE_KEY = f"{DOMAIN}.appliances"
URL = f"/api/{DOMAIN}/appliance_photo"
FOLDER = "larder_appliance_photos"
DATA_APPLIANCES = "appliances"
SERVICE_GET_APPLIANCES = "get_appliances"
MAX_APPLIANCES = 500
MAX_PHOTO = 1_500_000  # a receipt must stay readable: about 1600 px, larger than the other photos
REMIND_DAYS = 30
SLOTS = ("receipt", "plate")
_TEXTS = {"name": 80, "brand": 60, "model": 80, "serial": 80, "shop": 80, "receipt_place": 80, "note": 1000}

SPEECH: dict[str, dict[str, Any]] = {
    "de": {
        "none": "In nächster Zeit endet keine Garantie.",
        "line": lambda name, day, left: f"{name}: Garantie {'endete am ' + day if left < 0 else 'endet heute' if left == 0 else 'endet morgen' if left == 1 else f'endet in {left} Tagen ({day})'}",
        "event": "🛡 Garantie endet:",
    },
    "en": {
        "none": "No warranty ends soon.",
        "line": lambda name, day, left: f"{name}: warranty {'ended on ' + day if left < 0 else 'ends today' if left == 0 else 'ends tomorrow' if left == 1 else f'ends in {left} days ({day})'}",
        "event": "🛡 Warranty ends:",
    },
    "fr": {
        "none": "Aucune garantie ne se termine bientôt.",
        "line": lambda name, day, left: f"{name} : garantie {'terminée le ' + day if left < 0 else 'jusqu’à aujourd’hui' if left == 0 else 'jusqu’à demain' if left == 1 else f'encore {left} jours ({day})'}",
        "event": "🛡 Fin de garantie :",
    },
    "nl": {
        "none": "Er loopt binnenkort geen garantie af.",
        "line": lambda name, day, left: f"{name}: garantie {'liep af op ' + day if left < 0 else 'loopt vandaag af' if left == 0 else 'loopt morgen af' if left == 1 else f'loopt over {left} dagen af ({day})'}",
        "event": "🛡 Garantie loopt af:",
    },
}
_COLUMNS = {
    "de": ["Gerät", "Marke", "Modell", "Seriennummer", "Gekauft am", "Laden", "Preis", "Garantie bis", "Bereich", "Beleg liegt in", "Anleitung", "Notiz"],
    "en": ["Appliance", "Brand", "Model", "Serial number", "Bought on", "Shop", "Price", "Warranty until", "Area", "Receipt kept in", "Manual", "Note"],
    "fr": ["Appareil", "Marque", "Modèle", "Numéro de série", "Acheté le", "Magasin", "Prix", "Garantie jusqu'au", "Pièce", "Ticket rangé dans", "Notice", "Note"],
    "nl": ["Apparaat", "Merk", "Model", "Serienummer", "Gekocht op", "Winkel", "Prijs", "Garantie tot", "Ruimte", "Bon ligt in", "Handleiding", "Notitie"],
}


def _lang(hass: HomeAssistant) -> str:
    lang = (hass.config.language or "en")[:2].lower()
    return lang if lang in SPEECH else "en"


def _day(value: Any) -> date | None:
    try:
        return date.fromisoformat(str(value)[:10]) if value else None
    except ValueError:
        return None


def add_months(day: date, months: int) -> date:
    """24 months after 29 February is 28 February: the last day of a shorter month."""
    year, month = divmod(day.year * 12 + day.month - 1 + months, 12)
    return date(year, month + 1, min(day.day, calendar.monthrange(year, month + 1)[1]))


def warranty_end(item: dict[str, Any]) -> date | None:
    """The date typed in counts before the months from the purchase."""
    if until := _day(item.get("warranty_until")):
        return until
    bought, months = _day(item.get("bought")), item.get("warranty_months")
    return add_months(bought, int(months)) if bought and months else None


def _checked(item: dict[str, Any]) -> dict[str, Any]:
    """7.39 (#493): links that are not readable are left out, the appliance stays."""
    if "claims" in item:  # 7.43 (#497)
        claims = [c for raw in item["claims"] if (c := clean_claim(raw))] if isinstance(item["claims"], list) else []
        item = {**{k: v for k, v in item.items() if k != "claims"}, **({"claims": claims} if claims else {})}
    if "devices" not in item:
        return item
    good = [d for d in item["devices"] if isinstance(d, dict) and isinstance(d.get("id"), str) and isinstance(d.get("name"), str)] if isinstance(item["devices"], list) else []
    return {**{k: v for k, v in item.items() if k != "devices"}, **({"devices": good} if good else {})}


class Appliances:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.folder = PictureFolder(hass, FOLDER, URL)
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.items: dict[str, dict[str, Any]] = {}
        self.contacts: dict[str, dict[str, Any]] = {}  # 7.43 (#497): "maker:miele" → phone, address …

    async def async_load(self) -> None:
        await self.folder.async_load()
        load_guarded(await self._store.async_load(), self._load_data, "appliances")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.items = {
            str(i["id"]): _checked(i) for i in data.get("appliances") or [] if isinstance(i, dict) and i.get("id") and str(i.get("name") or "").strip()
        }
        self.contacts = {contact_key(c["kind"], c["name"]): c for raw in data.get("contacts") or [] if (c := clean_contact(raw))}

    async def async_write(self) -> None:
        await self._store.async_save({"appliances": list(self.items.values()), **({"contacts": list(self.contacts.values())} if self.contacts else {})})

    async def async_save(self, item_id: str | None, values: dict[str, Any]) -> dict[str, Any]:
        """Create (no id) or change an appliance; a field that is not sent stays, None or "" clears it."""
        if item_id is None and len(self.items) >= MAX_APPLIANCES:
            raise OverflowError
        item = dict(self.items[item_id]) if item_id else {"id": secrets.token_hex(6), "created": dt_util.now().date().isoformat()}
        for key, value in values.items():
            if value in (None, ""):
                item.pop(key, None)
            else:
                item[key] = value
        if not item.get("name"):
            raise ValueError("name")
        self.items[item["id"]] = item
        await self.async_write()
        return item

    async def async_remove(self, item_id: str) -> None:
        key = receipt_key(self.items.pop(item_id))
        await self.folder.async_save(f"{item_id}-plate", None)
        if key != NO_PHOTO and not receipt_users(self.items, key, item_id):  # 7.43: others may show the same receipt
            await self.folder.async_save(f"{key}-receipt", None)
        await self.async_write()

    def public(self, item: dict[str, Any], today: date | None = None) -> dict[str, Any]:
        """An appliance for the dashboard: with the end of the warranty, days left, room and photo addresses."""
        from .lending import lent_info  # noqa: PLC0415 - avoids an import cycle

        today = today or dt_util.now().date()
        until = warranty_end(item)
        left = (until - today).days if until else None
        remind = item.get("remind_days", REMIND_DAYS)
        area = ar.async_get(self.hass).async_get_area(item["area_id"]) if item.get("area_id") else None
        key = receipt_key(item)
        photos = {slot: url for slot in SLOTS if (url := self.folder.url(f"{key if slot == 'receipt' else item['id']}-{slot}"))}
        shared = sorted((i["name"] for i in receipt_users(self.items, key, item["id"])), key=str.casefold) if "receipt" in photos else []
        contacts = contacts_of(self.contacts, item)
        return {
            **{k: v for k, v in item.items() if k != "receipt_key"},
            "remind_days": remind,
            "until": until.isoformat() if until else None,
            "days_left": left,
            "status": "none" if left is None else "ended" if left < 0 else "soon" if remind and left <= remind else "ok",
            "area": area.name if area else None,
            "photos": photos,
            **({"lent": lent} if (lent := lent_info(self.hass, f"appliance:{item['id']}")) else {}),  # 7.60 (#514)
            **({"receipt_shared": shared} if shared else {}),  # 7.43 (#497)
            **({"contacts": contacts} if contacts else {}),
            **({"devices": public_devices(self.hass, item)} if item.get("devices") else {}),  # 7.39 (#493)
        }

    def as_list(self) -> list[dict[str, Any]]:
        today = dt_util.now().date()
        return sorted((self.public(i, today) for i in self.items.values()), key=lambda i: i["name"].casefold())

    def ending(self) -> list[dict[str, Any]]:
        """What the start page says: the warranties ending soon, the next one first."""
        today = dt_util.now().date()
        out = []
        for item in self.items.values():
            until, remind = warranty_end(item), item.get("remind_days", REMIND_DAYS)
            if until and remind and 0 <= (left := (until - today).days) <= remind:
                out.append({"id": item["id"], "name": item["name"], "until": until.isoformat(), "days_left": left})
        return sorted(out, key=lambda i: (i["days_left"], i["name"].casefold()))


async def async_get_appliances(hass: HomeAssistant) -> Appliances:
    async def create() -> Appliances:
        appliances = Appliances(hass)
        await appliances.async_load()
        return appliances

    return await async_singleton(hass, DATA_APPLIANCES, create)


async def async_ending(hass: HomeAssistant) -> list[dict[str, Any]]:
    return (await async_get_appliances(hass)).ending() if feature_on(hass, "appliances") else []


async def async_calendar_days(hass: HomeAssistant, start: date, end: date) -> list[tuple[date, str, str]]:
    """(day, text, id) of the warranties ending from `start` to before `end`, for calendar.larder."""
    if not feature_on(hass, "appliances"):
        return []
    text = SPEECH[_lang(hass)]["event"]
    days = [(warranty_end(i), i) for i in (await async_get_appliances(hass)).items.values()]
    return [(day, f"{text} {i['name']}", i["id"]) for day, i in days if day and start <= day < end]


def _shown_day(lang: str, day: str) -> str:
    y, m, d = day.split("-")
    return f"{int(d)}.{int(m)}.{y}" if lang == "de" else day if lang == "en" else f"{d}/{m}/{y}" if lang == "fr" else f"{int(d)}-{int(m)}-{y}"


async def appliances_csv(hass: HomeAssistant) -> bytes:
    """The list for the insurance: everything but the photos."""
    lang = _lang(hass)
    out = io.StringIO()
    writer = csv.writer(out, delimiter=";")
    writer.writerow(_COLUMNS[lang])
    for i in (await async_get_appliances(hass)).as_list():
        price = "" if i.get("price") is None else f"{i['price']:.2f}"
        row = [
            i["name"], i.get("brand"), i.get("model"), i.get("serial"), i.get("bought"), i.get("shop"), price if lang == "en" else price.replace(".", ","),
            i["until"], i["area"], i.get("receipt_place"), i.get("manual_url"), i.get("note"),
        ]
        # a text that a spreadsheet would read as a formula stays a text
        writer.writerow([f"'{v}" if str(v or "")[:1] in ("=", "+", "-", "@") else v or "" for v in row])
    return ("\ufeff" + out.getvalue()).encode()


class AppliancePhotoView(HomeAssistantView):
    """A photo of an appliance (signed address, so an <img> can load it)."""

    url = URL + "/{name}"
    name = f"api:{DOMAIN}:appliance_photo"

    async def get(self, request: web.Request, name: str) -> web.StreamResponse:
        folder = (await async_get_appliances(request.app[KEY_HASS])).folder
        if not re.fullmatch(r"[a-z0-9_-]+\.jpg", name) or name not in folder.keys:
            return web.Response(status=HTTPStatus.NOT_FOUND)
        return web.FileResponse(folder.folder / name, headers={"Cache-Control": "private, max-age=604800"})


_ID = vol.All(str, vol.Length(min=1, max=40))
_DATE = vol.Any(None, "", vol.All(str, vol.Date()))


async def async_with_maintenance(hass: HomeAssistant, items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """7.37 (#492): the recurring changes that belong to each appliance (changes.py) – for the dashboard only."""
    known = await async_maintenance(hass)
    return [{**i, "maintenance": known.get(i["id"], [])} for i in items]


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/appliances"})
@websocket_api.async_response
@journal_user
async def ws_appliances(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"appliances": await async_with_maintenance(hass, (await async_get_appliances(hass)).as_list())})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/appliance_save",
        vol.Optional("request_id"): REQUEST_ID,
        vol.Optional("appliance_id"): _ID,
        **{vol.Optional(key): vol.Any(None, vol.All(str, vol.Length(max=size))) for key, size in _TEXTS.items()},
        vol.Optional("bought"): _DATE,
        vol.Optional("warranty_until"): _DATE,
        vol.Optional("warranty_months"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=1, max=600))),
        vol.Optional("remind_days"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=365))),
        vol.Optional("price"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=1_000_000))),
        vol.Optional("area_id"): vol.Any(None, vol.All(str, vol.Length(max=80))),
        vol.Optional("device_ids"): DEVICE_IDS,  # 7.39 (#493)
        vol.Optional("manual_url"): vol.Any(None, "", vol.All(str, vol.Length(max=1000), vol.Match(r"^https?://[^\s\"'<>]+$"))),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_appliance_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    appliances = await async_get_appliances(hass)
    item_id = msg.get("appliance_id")
    if item_id is not None and item_id not in appliances.items:
        connection.send_error(msg["id"], "not_found", "appliance not found")
        return
    values = {k: v for k, v in msg.items() if k not in ("id", "type", "request_id", "appliance_id")}
    for key in _TEXTS:
        if values.get(key):
            values[key] = values[key].strip() if key == "note" else " ".join(values[key].split())
    if "device_ids" in values:
        try:
            values["devices"] = linked(hass, values.pop("device_ids"), (appliances.items.get(item_id) or {}).get("devices"))
        except LookupError:
            connection.send_error(msg["id"], "device_not_found", "device not found")
            return
    try:
        item = await appliances.async_save(item_id, values)
    except ValueError:
        connection.send_error(msg["id"], "invalid_format", "name missing")
        return
    except OverflowError:
        connection.send_error(msg["id"], "too_many", f"at most {MAX_APPLIANCES} appliances")
        return
    connection.send_result(msg["id"], {"appliance": (await async_with_maintenance(hass, [appliances.public(item)]))[0]})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/appliance_remove", vol.Required("appliance_id"): _ID})
@websocket_api.async_response
@journal_user
async def ws_appliance_remove(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    appliances = await async_get_appliances(hass)
    if msg["appliance_id"] not in appliances.items:
        connection.send_error(msg["id"], "not_found", "appliance not found")
        return
    await appliances.async_remove(msg["appliance_id"])
    await async_forget_appliance(hass, msg["appliance_id"])
    from .lending import async_forget  # noqa: PLC0415 - avoids an import cycle

    await async_forget(hass, f"appliance:{msg['appliance_id']}")
    connection.send_result(msg["id"], {"ok": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/appliance_photo",
        vol.Required("appliance_id"): _ID,
        vol.Required("slot"): vol.In(SLOTS),
        vol.Required("data"): vol.Any(None, vol.All(str, vol.Length(max=MAX_PHOTO * 2))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_appliance_photo(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The photo of the receipt or the name plate (JPEG as base64, already small) – or None to remove it."""
    appliances = await async_get_appliances(hass)
    item = appliances.items.get(msg["appliance_id"])
    if item is None:
        connection.send_error(msg["id"], "not_found", "appliance not found")
        return
    data = None
    if msg["data"] is not None and (data := decode_jpeg(msg["data"], MAX_PHOTO)) is None:
        connection.send_error(msg["id"], "invalid", "not a small JPEG")
        return
    if msg["slot"] == "receipt":
        await async_set_receipt(appliances, item, data)  # 7.43 (#497): others may show the same one
    else:
        await appliances.folder.async_save(f"{item['id']}-{msg['slot']}", data)
    connection.send_result(msg["id"], {"appliance": (await async_with_maintenance(hass, [appliances.public(item)]))[0]})


@callback
def async_setup_appliances(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("appliances_ws"):
        return
    domain_data["appliances_ws"] = True
    hass.http.register_view(AppliancePhotoView())
    for command in (ws_appliances, ws_appliance_save, ws_appliance_remove, ws_appliance_photo, ws_appliance_devices):
        websocket_api.async_register_command(hass, command)
    async_setup_claims(hass)  # 7.43 (#497)

    async def handle(call: ServiceCall) -> dict[str, Any]:
        """For notifications: neither price, serial number nor photos."""
        lang = _lang(hass)
        found = []
        for i in (await async_get_appliances(hass)).as_list() if feature_on(hass, "appliances") else []:
            left, days = i["days_left"], call.data.get("days")
            if call.data["only_ending"] and not (left is not None and 0 <= left <= (i["remind_days"] if days is None else days) and (days is not None or i["remind_days"])):
                continue
            found.append({k: i.get(k) for k in ("id", "name", "brand", "model", "area", "bought", "until", "days_left", "status", "receipt_place", "manual_url")})
        found.sort(key=lambda i: (i["days_left"] is None, i["days_left"] or 0, i["name"].casefold()))
        text = SPEECH[lang]
        lines = [text["line"](i["name"], _shown_day(lang, i["until"]), i["days_left"]) for i in found if i["until"]]
        return {
            "count": len(found), "appliances": found,
            "summary": "\n".join(f"• {line}" for line in lines) or text["none"], "speech": ". ".join(lines) + "." if lines else text["none"],
        }

    hass.services.async_register(
        DOMAIN, SERVICE_GET_APPLIANCES, handle,
        schema=vol.Schema({vol.Optional("days"): vol.All(vol.Coerce(int), vol.Range(min=0, max=3650)), vol.Optional("only_ending", default=True): cv.boolean}),
        supports_response=SupportsResponse.ONLY,
    )
