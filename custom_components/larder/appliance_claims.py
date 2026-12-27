"""7.43 (#497): what to do when an appliance breaks – claims, contacts of maker and shop, one receipt for several.

* **Claims** live at the appliance (`claims`): reported → sent in → done, each step with its day. A reminder to ask again
  is optional and only shown on the start page. Finished claims stay as history.
* **Contacts** are kept once per brand or shop (`contacts` in the same file) and shown at every appliance with that brand
  or shop. There is no built-in list, and no AI adds a number from its own knowledge: wrong support numbers are a common
  fraud. Only what somebody typed in, or what is printed on the receipt (appliance_read.py).
* **One receipt for several appliances:** `receipt_key` names the photo an appliance shows (its own id when it is not
  set, "-" for none). A photo is deleted only when no appliance shows it any more.

For the dashboard only: nothing of this is in actions, events or notifications, and nothing is sent anywhere.
"""

from __future__ import annotations

from collections.abc import Callable
from datetime import date
import re
import secrets
from typing import TYPE_CHECKING, Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .estimate import feature_on
from .journal import journal_user
from .request_ids import REQUEST_ID, idempotent

if TYPE_CHECKING:
    from .appliances import Appliances

STATUSES = ("reported", "sent", "done")
RESULTS = ("repaired", "replaced", "refunded", "refused")
CONTACT_KINDS = ("maker", "shop")
MAX_CLAIMS = 50
MAX_CONTACTS = 500
NO_PHOTO = "-"
_CLAIM_TEXTS = {"problem": 500, "number": 60, "note": 1000}
_CLAIM_DAYS = ("reported", "sent", "done", "remind_on")
CONTACT_FIELDS = {"url": 500, "phone": 40, "email": 120, "address": 300, "hours": 200, "note": 500}
_URL = re.compile(r"https?://[^\s\"'<>]+")
_MAIL = re.compile(r"[^\s@<>\"',;:?&]+@[^\s@<>\"',;:?&]+\.[^\s@<>\"',;:?&]+")
_PHONE = re.compile(r"\+?[\d\s()/.\-]{3,40}")


def _day(value: Any) -> str | None:
    try:
        return date.fromisoformat(str(value)).isoformat()
    except ValueError:
        return None


def _text(value: Any, size: int, lines: bool = False) -> str:
    if not isinstance(value, str):
        return ""
    return (value.strip() if lines else " ".join(value.split()))[:size]


def clean_claim(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict) or raw.get("status") not in STATUSES:
        return None
    out: dict[str, Any] = {"id": str(raw.get("id") or secrets.token_hex(4)), "status": raw["status"]}
    if raw.get("to") in CONTACT_KINDS:
        out["to"] = raw["to"]
    out.update({k: v for k, size in _CLAIM_TEXTS.items() if (v := _text(raw.get(k), size, k != "number"))})
    out.update({k: v for k in _CLAIM_DAYS if (v := _day(raw.get(k)))})
    if out["status"] == "done":
        out.pop("remind_on", None)
        if raw.get("result") in RESULTS:
            out["result"] = raw["result"]
        if serial := _text(raw.get("old_serial"), 80):
            out["old_serial"] = serial
    return out


def contact_key(kind: str, name: str) -> str:
    return f"{kind}:{' '.join(name.split()).casefold()}"


def clean_contact(raw: Any) -> dict[str, Any] | None:
    """None when nothing usable is left; addresses that could run something are dropped."""
    if not isinstance(raw, dict) or raw.get("kind") not in CONTACT_KINDS or not (name := _text(raw.get("name"), 80)):
        return None
    found = {k: v for k, size in CONTACT_FIELDS.items() if (v := _text(raw.get(k), size, k in ("address", "hours", "note")))}
    for field, pattern in (("url", _URL), ("email", _MAIL), ("phone", _PHONE)):
        if field in found and not pattern.fullmatch(found[field]):
            del found[field]
    return {"kind": raw["kind"], "name": name, **found} if found else None


def contacts_of(contacts: dict[str, dict[str, Any]], item: dict[str, Any]) -> dict[str, Any]:
    pairs = (("maker", item.get("brand")), ("shop", item.get("shop")))
    return {kind: found for kind, name in pairs if name and (found := contacts.get(contact_key(kind, name)))}


def claims_due(items: list[dict[str, Any]], today: date) -> list[dict[str, Any]]:
    """For the start page: the open claims whose day to ask again has come."""
    out = [
        {"id": i["id"], "name": i["name"], "since": c["remind_on"]}
        for i in items for c in i.get("claims") or [] if c["status"] != "done" and c.get("remind_on") and c["remind_on"] <= today.isoformat()
    ]
    return sorted(out, key=lambda c: (c["since"], c["name"].casefold()))


async def async_claims_due(hass: HomeAssistant) -> list[dict[str, Any]]:
    from .appliances import async_get_appliances  # noqa: PLC0415 - avoids an import cycle

    return claims_due(list((await async_get_appliances(hass)).items.values()), dt_util.now().date()) if feature_on(hass, "appliances") else []


# ----- one photo for several appliances -----


def receipt_key(item: dict[str, Any]) -> str:
    return str(item.get("receipt_key") or item["id"])


def receipt_users(items: dict[str, dict[str, Any]], key: str, but: str) -> list[dict[str, Any]]:
    """The other appliances that show this receipt."""
    return [i for i in items.values() if i["id"] != but and receipt_key(i) == key]


async def async_set_receipt(appliances: Appliances, item: dict[str, Any], data: bytes | None) -> None:
    """A new photo, or none, for one appliance; the others keep theirs."""
    key = receipt_key(item)
    if receipt_users(appliances.items, key, item["id"]) or key == NO_PHOTO:
        if data is None:
            item["receipt_key"] = NO_PHOTO
            await appliances.async_write()
            return
        # its own name may be the photo the others go on showing
        key = item["receipt_key"] = f"{item['id']}-{secrets.token_hex(3)}"
        await appliances.folder.async_save(f"{key}-receipt", data)
        await appliances.async_write()
        return
    await appliances.folder.async_save(f"{key}-receipt", data)


async def async_share_receipt(appliances: Appliances, item: dict[str, Any], source: dict[str, Any]) -> None:
    """Show the receipt of `source` here, too; day and shop of the purchase are filled in when they are empty."""
    old = receipt_key(item)
    new = receipt_key(source)
    if old != new:
        if old != NO_PHOTO and not receipt_users(appliances.items, old, item["id"]):
            await appliances.folder.async_save(f"{old}-receipt", None)
        item["receipt_key"] = new
    for field in ("bought", "shop"):
        if not item.get(field) and source.get(field):
            item[field] = source[field]
    await appliances.async_write()


# ----- for the dashboard -----

_ID = vol.All(str, vol.Length(min=1, max=40))
_DATE = vol.Any(None, "", vol.All(str, vol.Date()))


async def _found(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any], *ids: str) -> Appliances | None:
    from .appliances import async_get_appliances  # noqa: PLC0415 - avoids an import cycle

    appliances = await async_get_appliances(hass)
    if any(msg[key] not in appliances.items for key in ids):
        connection.send_error(msg["id"], "not_found", "appliance not found")
        return None
    return appliances


async def _answer(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any], appliances: Appliances, item: dict[str, Any]) -> None:
    from .appliances import async_with_maintenance  # noqa: PLC0415 - avoids an import cycle

    connection.send_result(
        msg["id"], {"appliance": (await async_with_maintenance(hass, [appliances.public(item)]))[0], "claims_due": await async_claims_due(hass)}
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/appliance_claim_save",
        vol.Optional("request_id"): REQUEST_ID,
        vol.Required("appliance_id"): _ID,
        vol.Optional("claim_id"): _ID,
        vol.Optional("status"): vol.In(STATUSES),
        vol.Optional("to"): vol.Any(None, vol.In(CONTACT_KINDS)),
        vol.Optional("result"): vol.Any(None, vol.In(RESULTS)),
        **{vol.Optional(k): vol.Any(None, vol.All(str, vol.Length(max=size))) for k, size in _CLAIM_TEXTS.items()},
        **{vol.Optional(k): _DATE for k in _CLAIM_DAYS},
        # replaced: what the new one has; the old serial number stays with the claim
        vol.Optional("new_serial"): vol.Any(None, vol.All(str, vol.Length(max=80))),
        vol.Optional("new_until"): _DATE,
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_claim_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (appliances := await _found(hass, connection, msg, "appliance_id")) is None:
        return
    item = appliances.items[msg["appliance_id"]]
    claims = item.get("claims") or []
    old = next((c for c in claims if c["id"] == msg.get("claim_id")), None)
    if msg.get("claim_id") and old is None:
        connection.send_error(msg["id"], "not_found", "claim not found")
        return
    if old is None and len(claims) >= MAX_CLAIMS:
        connection.send_error(msg["id"], "too_many", f"at most {MAX_CLAIMS} claims")
        return
    sent = {k: v for k, v in msg.items() if k in (*_CLAIM_TEXTS, *_CLAIM_DAYS, "status", "to", "result")}
    values = {"status": "reported", **(old or {}), **sent}
    # the day of the step reached now is today, unless another one is given
    if (old is None or old["status"] != values["status"]) and not values.get(values["status"]):
        values[values["status"]] = dt_util.now().date().isoformat()
    if values["status"] == "done" and values.get("result") == "replaced":
        if (serial := _text(msg.get("new_serial"), 80)) and serial != item.get("serial"):
            if item.get("serial") and not values.get("old_serial"):
                values["old_serial"] = item["serial"]
            item["serial"] = serial
        if until := _day(msg.get("new_until")):
            item["warranty_until"] = until
            item.pop("warranty_months", None)
    claim = clean_claim(values)
    item["claims"] = [claim if c["id"] == claim["id"] else c for c in claims] if old else [*claims, claim]
    await appliances.async_write()
    await _answer(hass, connection, msg, appliances, item)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/appliance_claim_remove", vol.Required("appliance_id"): _ID, vol.Required("claim_id"): _ID})
@websocket_api.async_response
@journal_user
async def ws_claim_remove(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (appliances := await _found(hass, connection, msg, "appliance_id")) is None:
        return
    item = appliances.items[msg["appliance_id"]]
    left = [c for c in item.get("claims") or [] if c["id"] != msg["claim_id"]]
    item.pop("claims", None)
    if left:
        item["claims"] = left
    await appliances.async_write()
    await _answer(hass, connection, msg, appliances, item)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/appliance_contact_save",
        vol.Required("appliance_id"): _ID,
        vol.Required("kind"): vol.In(CONTACT_KINDS),
        **{vol.Optional(k): vol.Any(None, vol.All(str, vol.Length(max=size))) for k, size in CONTACT_FIELDS.items()},
    }
)
@websocket_api.async_response
@journal_user
async def ws_contact_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The contact of the brand or the shop of this appliance, for all with the same one; all fields empty removes it."""
    if (appliances := await _found(hass, connection, msg, "appliance_id")) is None:
        return
    item = appliances.items[msg["appliance_id"]]
    if not (name := item.get("brand" if msg["kind"] == "maker" else "shop")):
        connection.send_error(msg["id"], "no_name", "brand or shop missing")
        return
    wanted = {k: msg[k] for k in CONTACT_FIELDS if msg.get(k) and msg[k].strip()}
    contact = clean_contact({"kind": msg["kind"], "name": name, **wanted})
    for field in ("url", "email", "phone"):
        if field in wanted and field not in (contact or {}):
            connection.send_error(msg["id"], f"bad_{field}", f"{field} cannot be used")
            return
    key = contact_key(msg["kind"], name)
    if contact is None:
        appliances.contacts.pop(key, None)
    elif key not in appliances.contacts and len(appliances.contacts) >= MAX_CONTACTS:
        connection.send_error(msg["id"], "too_many", f"at most {MAX_CONTACTS} contacts")
        return
    else:
        appliances.contacts[key] = contact
    await appliances.async_write()
    await _answer(hass, connection, msg, appliances, item)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/appliance_receipt_share", vol.Required("appliance_id"): _ID, vol.Required("from_id"): _ID})
@websocket_api.async_response
@journal_user
async def ws_receipt_share(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if (appliances := await _found(hass, connection, msg, "appliance_id", "from_id")) is None:
        return
    item, source = appliances.items[msg["appliance_id"]], appliances.items[msg["from_id"]]
    if not appliances.folder.url(f"{receipt_key(source)}-receipt"):
        connection.send_error(msg["id"], "no_photo", "no receipt there")
        return
    await async_share_receipt(appliances, item, source)
    await _answer(hass, connection, msg, appliances, item)


COMMANDS: tuple[Callable[..., None], ...] = (ws_claim_save, ws_claim_remove, ws_contact_save, ws_receipt_share)


@callback
def async_setup_claims(hass: HomeAssistant) -> None:
    for command in COMMANDS:
        websocket_api.async_register_command(hass, command)
