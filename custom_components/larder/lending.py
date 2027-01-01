"""Lent out (7.60, #514): box 5 is at grandma's, the drill at the neighbour's.

A container (with what is in it) or an appliance: to whom, since when and, if known, back by when. It lives in
`.storage/larder.lending`, next to the things themselves, so nothing of them changes. While a container is away

* it says so itself (attribute `lent` of its contents, so every open dashboard knows at once),
* its contents do not count as food at home: no reminders, recipes, overviews, stocktakes – see `is_lent`. Recall
  warnings stay, whoever eats it should know,
* and filling it again means it is back.

The day after *back by* the start page says so and `larder_lent_overdue` fires once; `calendar.larder` has the day.
"""

from __future__ import annotations

from datetime import date, datetime
import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, KIND_CONTAINER, SIGNAL_STOCK_CHANGED, pick
from .devices import cc_of_device, device_of, entry_of
from .entity import kind_of
from .entries import entity_id_of
from .estimate import feature_on
from .journal import journal_user
from .request_ids import REQUEST_ID, idempotent
from .singleton import async_singleton
from .storage_guard import load_guarded

_LOGGER = logging.getLogger(__name__)

STORAGE_KEY = f"{DOMAIN}.lending"
DATA_LENDING = "lending"
EVENT_LENT_OVERDUE = f"{DOMAIN}_lent_overdue"
CHECK_HOUR = 8
MAX_LENT = 500
MAX_NAMES = 12

_TEXT = {
    "de": {"title": "🤝 Verliehen", "late": "{what} sollte seit {days} Tagen von {to} zurück sein.", "late1": "{what} sollte gestern von {to} zurück sein.", "back": "🤝 Zurück von"},
    "en": {"title": "🤝 Lent out", "late": "{what} should have been back from {to} {days} days ago.", "late1": "{what} should have been back from {to} yesterday.", "back": "🤝 Back from"},
    "fr": {"title": "🤝 Prêté", "late": "{what} devait revenir de chez {to} il y a {days} jours.", "late1": "{what} devait revenir de chez {to} hier.", "back": "🤝 Retour de chez"},
    "nl": {"title": "🤝 Uitgeleend", "late": "{what} had {days} dagen geleden terug moeten zijn van {to}.", "late1": "{what} had gisteren terug moeten zijn van {to}.", "back": "🤝 Terug van"},
}


def _day(value: Any) -> date | None:
    try:
        return date.fromisoformat(str(value)[:10]) if value else None
    except ValueError:
        return None


class Lending:
    """What is away: `cc:<container>` or `appliance:<id>` → to, since, until, told."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.items: dict[str, dict[str, Any]] = {}
        self.names: list[str] = []  # who got something lately, for the form

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "lending")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.items = {k: dict(v) for k, v in (data.get("lent") or {}).items() if isinstance(v, dict) and v.get("to") and _day(v.get("since"))}
        self.names = [str(n) for n in data.get("names") or []][:MAX_NAMES]

    async def async_write(self) -> None:
        await self._store.async_save({"lent": self.items, "names": self.names})
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)  # the contents of the containers say it

    async def async_lend(self, key: str, to: str, since: date, until: date | None) -> None:
        had = self.items.get(key) or {}
        told = had.get("told") if had.get("until") == (until.isoformat() if until else None) else None
        self.items[key] = {"to": to, "since": since.isoformat(), **({"until": until.isoformat()} if until else {}), **({"told": told} if told else {})}
        self.names = [to, *(n for n in self.names if n.casefold() != to.casefold())][:MAX_NAMES]
        await self.async_write()

    async def async_back(self, key: str) -> dict[str, Any] | None:
        had = self.items.pop(key, None)
        if had is not None:
            await self.async_write()
        return had

    def info(self, key: str) -> dict[str, Any] | None:
        """For the dashboard: to, since, until – None when it is at home."""
        item = self.items.get(key)
        return {k: item[k] for k in ("to", "since", "until") if k in item} if item else None


async def async_get_lending(hass: HomeAssistant) -> Lending:
    async def create() -> Lending:
        lending = Lending(hass)
        await lending.async_load()
        return lending

    return await async_singleton(hass, DATA_LENDING, create)


def lent_info(hass: HomeAssistant, key: str) -> dict[str, Any] | None:
    lending = hass.data.get(DOMAIN, {}).get(DATA_LENDING)
    return lending.info(key) if isinstance(lending, Lending) else None


def lent_container(hass: HomeAssistant, cc: str | None) -> dict[str, Any] | None:
    return lent_info(hass, f"cc:{cc}")


def is_lent(hass: HomeAssistant, cc: str | None) -> bool:
    """Away from home: its contents are no food to eat, cook or count here."""
    lending = hass.data.get(DOMAIN, {}).get(DATA_LENDING)
    return isinstance(lending, Lending) and f"cc:{cc}" in lending.items


def _content(hass: HomeAssistant, cc: str) -> str:
    entity_id = entity_id_of(hass, "text", cc, "content")
    state = hass.states.get(entity_id) if entity_id else None
    return "" if state is None or state.state in ("unknown", "unavailable") else state.state.strip()


async def async_lent_list(hass: HomeAssistant, hidden: set[str] | None = None) -> list[dict[str, Any]]:
    """Everything that is away, the most overdue first; what is no longer there is left out."""
    from .appliances import async_get_appliances  # noqa: PLC0415 - avoids an import cycle

    lending, today, out = await async_get_lending(hass), dt_util.now().date(), []
    for key in list(lending.items):
        kind, ident = key.split(":", 1)
        info = lending.info(key) or {}
        if kind == "cc":
            entry, device = entry_of(hass, ident), device_of(hass, ident)
            if entry is None or device is None or device.area_id in (hidden or set()):
                continue
            what = {"kind": "container", "cc": ident, "device_id": device.id, "name": device.name_by_user or device.name or entry.title, "content": _content(hass, ident)}
        else:
            item = (await async_get_appliances(hass)).items.get(ident)
            if item is None or not feature_on(hass, "appliances"):
                continue
            what = {"kind": "appliance", "appliance_id": ident, "name": item["name"], "content": ""}
        until = _day(info.get("until"))
        out.append({**what, **info, "days": (until - today).days if until else None})
    return sorted(out, key=lambda i: (i["days"] is None, i["days"] or 0, i["since"], i["name"].casefold()))


async def async_lent_due(hass: HomeAssistant, hidden: set[str] | None = None) -> list[dict[str, Any]]:
    """What the start page says: back by today or earlier."""
    lending = await async_get_lending(hass)
    if not any(i.get("until") for i in lending.items.values()):
        return []
    return [i for i in await async_lent_list(hass, hidden) if i["days"] is not None and i["days"] <= 0]


async def async_check_overdue(hass: HomeAssistant) -> int:
    """Once per thing, from the day after *back by*."""
    lending, text, told = await async_get_lending(hass), pick(_TEXT, hass.config.language or "en"), 0
    for item in await async_lent_due(hass):
        key = f"cc:{item['cc']}" if item["kind"] == "container" else f"appliance:{item['appliance_id']}"
        if item["days"] >= 0 or lending.items[key].get("told"):
            continue
        lending.items[key]["told"] = dt_util.now().date().isoformat()
        what = f"{item['name']} ({item['content']})" if item["content"] else item["name"]
        late = -item["days"]
        message = text["late1" if late == 1 else "late"].format(what=what, to=item["to"], days=late)
        hass.bus.async_fire(EVENT_LENT_OVERDUE, {**{k: v for k, v in item.items() if k not in ("cc", "days")}, "days_late": late, "title": text["title"], "message": message})
        told += 1
    if told:
        await lending.async_write()
    return told


async def async_calendar_days(hass: HomeAssistant, start: date, end: date) -> list[tuple[date, str, str]]:
    """(day, text, id) for calendar.larder."""
    from .household import leisure_area_ids  # noqa: PLC0415

    text = pick(_TEXT, hass.config.language or "en")["back"]
    days = [(_day(i.get("until")), i) for i in await async_lent_list(hass, leisure_area_ids(hass))]
    return [(day, f"{text} {i['to']}: {i['name']}", i.get("cc") or i["appliance_id"]) for day, i in days if day and start <= day < end]


@callback
def async_lending_booked(hass: HomeAssistant, parts: list[dict[str, Any]]) -> None:
    """From the journal: an empty container that is filled again is back."""
    lending = hass.data.get(DOMAIN, {}).get(DATA_LENDING)
    if not isinstance(lending, Lending) or not lending.items:
        return
    for part in parts:
        before, after = part["before"] or {}, part["after"] or {}
        if after.get("content") and not before.get("content") and f"cc:{part.get('cc')}" in lending.items:
            hass.async_create_task(lending.async_back(f"cc:{part['cc']}"), f"{DOMAIN}_lending")


async def async_forget(hass: HomeAssistant, key: str) -> None:
    """The container or the appliance was deleted."""
    await (await async_get_lending(hass)).async_back(key)


# ---------- WebSocket ----------

_TARGET = {
    vol.Exclusive("device_id", "what"): vol.All(str, vol.Length(min=1, max=80)),
    vol.Exclusive("appliance_id", "what"): vol.All(str, vol.Length(min=1, max=40)),
}
_DATE = vol.All(str, vol.Date())


def _hidden(hass: HomeAssistant, connection: websocket_api.ActiveConnection) -> set[str]:
    from .household import hidden_areas  # noqa: PLC0415

    return hidden_areas(hass, connection.user, True)


async def _key(hass: HomeAssistant, msg: dict[str, Any], hidden: set[str]) -> str | None:
    if msg.get("appliance_id"):
        from .appliances import async_get_appliances  # noqa: PLC0415 - avoids an import cycle

        return f"appliance:{msg['appliance_id']}" if msg["appliance_id"] in (await async_get_appliances(hass)).items else None
    cc = cc_of_device(hass, msg["device_id"]) if msg.get("device_id") else None
    entry = entry_of(hass, cc) if cc else None
    device = device_of(hass, cc) if cc else None
    return f"cc:{cc}" if entry is not None and device is not None and kind_of(entry) == KIND_CONTAINER and device.area_id not in hidden else None


async def _answer(hass: HomeAssistant, hidden: set[str]) -> dict[str, Any]:
    lent = await async_lent_list(hass, hidden)
    return {"lent": lent, "due": [i for i in lent if i["days"] is not None and i["days"] <= 0], "names": (await async_get_lending(hass)).names}


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/lent"})
@websocket_api.async_response
@journal_user
async def ws_lent(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await _answer(hass, _hidden(hass, connection)))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/lend",
        vol.Optional("request_id"): REQUEST_ID,
        **_TARGET,
        vol.Required("to"): vol.All(str, vol.Length(min=1, max=60)),
        vol.Optional("since"): _DATE,
        vol.Optional("until"): vol.Any(None, _DATE),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_lend(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """For everyone in the household; the same call changes what was typed in."""
    hidden, lending = _hidden(hass, connection), await async_get_lending(hass)
    key, to = await _key(hass, msg, hidden), " ".join(msg["to"].split())
    if key is None:
        connection.send_error(msg["id"], "not_found", "container or appliance not found")
        return
    since = _day(msg.get("since")) or _day((lending.items.get(key) or {}).get("since")) or dt_util.now().date()
    until = _day(msg.get("until"))
    if not to or (until and until < since) or (key not in lending.items and len(lending.items) >= MAX_LENT):
        connection.send_error(msg["id"], "invalid_format", "no name, back before it was lent, or too many")
        return
    await lending.async_lend(key, to, since, until)
    connection.send_result(msg["id"], await _answer(hass, hidden))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/lend_back", vol.Optional("request_id"): REQUEST_ID, **_TARGET})
@idempotent
@websocket_api.async_response
@journal_user
async def ws_lend_back(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Back at home. `was`: what was noted, to take it back; None when it was not away."""
    hidden = _hidden(hass, connection)
    key = await _key(hass, msg, hidden)
    if key is None:
        connection.send_error(msg["id"], "not_found", "container or appliance not found")
        return
    lending = await async_get_lending(hass)
    was = lending.info(key)
    await lending.async_back(key)
    connection.send_result(msg["id"], {**await _answer(hass, hidden), "was": was})


async def async_setup_lending(hass: HomeAssistant) -> None:
    await async_get_lending(hass)  # before the contents are counted the first time
    domain_data = hass.data.setdefault(DOMAIN, {})
    if not domain_data.get("lending_ws"):
        domain_data["lending_ws"] = True
        for command in (ws_lent, ws_lend, ws_lend_back):
            websocket_api.async_register_command(hass, command)
    if domain_data.get("lending_unsub"):
        return

    async def tick(_now: datetime) -> None:
        try:
            await async_check_overdue(hass)
        except Exception:  # noqa: BLE001 - must not stop the next day
            _LOGGER.debug("The check of what is lent out failed", exc_info=True)

    domain_data["lending_unsub"] = async_track_time_change(hass, tick, hour=CHECK_HOUR, minute=0, second=30)


@callback
def async_stop_lending(hass: HomeAssistant) -> None:
    if unsub := hass.data.get(DOMAIN, {}).pop("lending_unsub", None):
        unsub()
