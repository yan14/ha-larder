"""7.45 (#53): who put it away, who took it – and a reminder only for the one it concerns.

Only with the feature "people" (off by default). The journal already knows the person of each booking for 30 days; here
it is kept for as long as an entry is in the stock.

* **Unknown stays unknown.** Automations, voice speakers and accounts of the system have no person; an account that
  several share (a tablet on the wall) can be marked as shared. Nobody is guessed.
* **Not named:** everybody may ask for it, and only they themselves can take it back. What was noted about them goes.
* **Reminders:** `larder.get_expiring` divides its entries among phones when asked to (`targets`). An entry goes to one
  phone only when everybody who put it away is known and has one; otherwise it goes to all, as before.
* **Figures per person** have a switch of their own. No ranking, no comparison: the order is the alphabet.
"""

from __future__ import annotations

from datetime import timedelta
import re
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import CONF_CC, DOMAIN
from .devices import cc_of_device, device_of
from .entries import entity_id_of
from .estimate import feature_on
from .household import leisure_allowed, leisure_area_ids
from .journal import KEEP_DAYS, async_get_journal, journal_user
from .keys import product_key
from .nfc import notify_service_of
from .singleton import async_singleton
from .storage_guard import load_guarded

FEATURE = "people"
DATA = "people"
DATA_SETUP = "people_setup"
STORAGE_KEY = f"{DOMAIN}.people"
SAVE_DELAY = 30
AUTO, NONE = "auto", "none"
NOTIFY_RE = re.compile(r"^notify\.[a-z0-9_]+$")
MONTHS_KEPT = 13
BOOKINGS_SHOWN = 5
FIGURES = {"added": "put_away", "taken": "used", "eaten": "used", "cooked": "used", "thrown": "thrown"}
UNKNOWN = ""  # key of the figures without a person


def people_on(hass: HomeAssistant) -> bool:
    return feature_on(hass, FEATURE)


def _content(snap: dict[str, Any] | None) -> str:
    return str((snap or {}).get("content") or "")


class People:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.persons: dict[str, dict[str, Any]] = {}  # user → {"shared", "left_out", "notify"}
        self.entries: dict[str, dict[str, Any]] = {}  # cc → {"by": [user | None], "at", "content", "gone"?, "before"?}
        self.stats_on = False
        self.stats_since: str | None = None
        self.months: dict[str, dict[str, dict[str, int]]] = {}  # "2026-12" → user → figures
        self._counted: dict[str, list[str]] = {}  # booking → [month, user, figure], for undo
        self.last: str | None = None  # the time of the last booking seen …
        self._seen: list[str] = []  # … and the last bookings themselves
        self.active = False

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "people")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.persons = {k: v for k, v in (data.get("persons") or {}).items() if isinstance(v, dict)}
        self.entries = {k: v for k, v in (data.get("entries") or {}).items() if isinstance(v, dict) and isinstance(v.get("by"), list)}
        self.stats_on = data.get("stats_on") is True
        self.stats_since = data.get("stats_since")
        self.months = {k: v for k, v in (data.get("months") or {}).items() if isinstance(v, dict)}
        self._counted = {k: v for k, v in (data.get("counted") or {}).items() if isinstance(v, list) and len(v) == 3}
        self.last = data.get("last")
        self._seen = [s for s in data.get("seen") or [] if isinstance(s, str)]

    def _data(self) -> dict[str, Any]:
        return {
            "persons": self.persons, "entries": self.entries, "stats_on": self.stats_on, "stats_since": self.stats_since,
            "months": self.months, "counted": self._counted, "last": self.last, "seen": self._seen,
        }

    def save(self) -> None:
        self._store.async_delay_save(self._data, SAVE_DELAY)

    # ----- from the journal -----

    def catch_up(self, records: list[dict[str, Any]], new: set[str]) -> None:
        """Switched on (or started): what was booked meanwhile. The figures only count from now on."""
        if self.active:
            return
        self.active = True
        cutoff = (dt_util.now() - timedelta(days=KEEP_DAYS)).isoformat()
        if self.last and self.last < cutoff:
            self.entries.clear()  # longer than the journal reaches back: what is known may be wrong by now
        known = {e.data.get(CONF_CC) for e in self.hass.config_entries.async_entries(DOMAIN)}
        self.entries = {cc: e for cc, e in self.entries.items() if (e.get("gone") or "9") >= cutoff and (cc in known or e.get("gone"))}
        for record in records:
            if not record.get("undone") and record.get("id") not in new and (not self.last or str(record.get("ts")) >= self.last):
                self.note(record, count=False)
        self.save()

    def note(self, record: dict[str, Any], count: bool = True) -> None:
        if record.get("id") in self._seen:
            return
        self._seen = [*self._seen, record["id"]][-100:]
        ts = str(record.get("ts") or "")
        self.last = max(self.last or "", ts)
        user_id = record.get("user_id") or None
        if user_id and self.persons.get(user_id, {}).get("left_out"):
            user_id = None
        parts = record.get("parts") or []
        for part in parts:
            if content := _content(part.get("after")):
                self._filled(part, parts, content, user_id, record)
        for part in parts:
            if not _content(part.get("after")) and part["cc"] in self.entries:
                self.entries[part["cc"]]["gone"] = ts
        if count and self.stats_on:
            self._count(record, user_id)
        self.save()

    def _filled(self, part: dict[str, Any], parts: list[dict[str, Any]], content: str, user_id: str | None, record: dict[str, Any]) -> None:
        cc, before, after = part["cc"], part.get("before") or {}, part.get("after") or {}
        old = self.entries.get(cc)
        same = _content(before).casefold() == content.casefold()
        more = not same or int(after.get("count") or 0) > int(before.get("count") or 0)
        if record.get("kind") == "added":
            if not more:
                return
            by = [user_id]
            if same:  # joined what is there: it concerns both
                by = list(dict.fromkeys([*(old["by"] if old else [None]), user_id]))
            kept = {k: v for k, v in old.items() if k != "before"} if old else None
            self.entries[cc] = {"by": by, "at": record["ts"], "content": content, "from": record["id"], "before": kept}
            return
        if not more:
            return
        # moved, opened, decanted: whoever put it away stays the same
        sources = [self.entries[p["cc"]] for p in parts if p["cc"] != cc and _content(p.get("before")) and p["cc"] in self.entries]
        if same and old:
            sources.append(old)
        if sources:
            self.entries[cc] = {"by": list(dict.fromkeys(u for s in sources for u in s["by"])), "at": max(str(s["at"]) for s in sources), "content": content}
        elif not same:
            self.entries.pop(cc, None)

    def _count(self, record: dict[str, Any], user_id: str | None) -> None:
        figure = FIGURES.get(record.get("kind"))
        areas = {(record.get(k) or {}).get("area_id") for k in ("from", "to")}
        if figure is None or areas & leisure_area_ids(self.hass):
            return  # "Genuss / Hobby" is nobody's business
        month, who = str(record["ts"])[:7], user_id or UNKNOWN
        row = self.months.setdefault(month, {}).setdefault(who, {})
        row[figure] = row.get(figure, 0) + 1
        self._counted = dict([*self._counted.items(), (record["id"], [month, who, figure])][-1000:])
        for old in sorted(self.months)[:-MONTHS_KEPT]:
            del self.months[old]

    def undone(self, record: dict[str, Any]) -> None:
        for part in record.get("parts") or []:
            cc = part["cc"]
            for was in reversed(part.get("was_cc") or []):  # a pack that came back with a new code
                if was in self.entries and cc not in self.entries:
                    self.entries[cc] = self.entries.pop(was)
            if (entry := self.entries.get(cc)) is None:
                continue
            if record.get("kind") == "added" and entry.get("from") == record["id"]:
                if entry.get("before"):
                    self.entries[cc] = entry["before"]
                else:
                    del self.entries[cc]
            elif _content(part.get("before")):
                entry.pop("gone", None)
        if counted := self._counted.pop(record["id"], None):
            month, who, figure = counted
            row = self.months.get(month, {}).get(who)
            if row and row.get(figure):
                row[figure] -= 1
        self.save()

    # ----- persons -----

    def leave_out(self, user_id: str, on: bool) -> None:
        self._set(user_id, "left_out", on)
        if on:
            for entry in self.entries.values():
                for known in (entry, entry.get("before") or {}):
                    if "by" in known:
                        known["by"] = list(dict.fromkeys(None if u == user_id else u for u in known["by"]))
            for month in self.months.values():  # the figures of the household stay right, without the person
                for figure, n in (month.pop(user_id, None) or {}).items():
                    row = month.setdefault(UNKNOWN, {})
                    row[figure] = row.get(figure, 0) + n
            for counted in self._counted.values():
                if counted[1] == user_id:
                    counted[1] = UNKNOWN
        self.save()

    def _set(self, user_id: str, key: str, value: Any) -> None:
        person = self.persons.setdefault(user_id, {})
        if value in (False, None, AUTO):
            person.pop(key, None)
        else:
            person[key] = value
        if not person:
            del self.persons[user_id]

    def set_person(self, user_id: str, shared: bool | None, notify: str | None) -> None:
        if shared is not None:
            self._set(user_id, "shared", shared)
        if notify is not None:
            self._set(user_id, "notify", notify)
        self.save()

    def set_stats(self, on: bool) -> None:
        if on and not self.stats_on and not self.stats_since:
            self.stats_since = dt_util.now().date().isoformat()
        self.stats_on = on
        self.save()

    async def async_names(self) -> dict[str, str]:
        """The people that may be named: no accounts of the system, no shared ones, nobody who does not want it."""
        return {
            u.id: u.name
            for u in await self.hass.auth.async_get_users()
            if u.is_active and not u.system_generated and u.name and not (self.persons.get(u.id, {}).keys() & {"shared", "left_out"})
        }

    def suggested(self, user_id: str) -> str | None:
        """The phone of a person: the tracker the person entity uses, as far as the app of that phone can be notified."""
        for state in self.hass.states.async_all("person"):
            if state.attributes.get("user_id") != user_id:
                continue
            trackers = state.attributes.get("device_trackers") or [state.attributes.get("source")]
            for tracker in trackers:
                entity = er.async_get(self.hass).async_get(tracker) if tracker else None
                if entity is not None and (service := notify_service_of(self.hass, entity.device_id)):
                    return f"notify.{service}"
        return None

    def phone(self, user_id: str) -> str | None:
        chosen = self.persons.get(user_id, {}).get("notify", AUTO)
        if chosen == NONE:
            return None
        return self.suggested(user_id) if chosen == AUTO else chosen

    def owners(self, cc: str) -> dict[str, Any] | None:
        """Who put it away – only as long as the same thing is in it."""
        entry = self.entries.get(cc)
        if entry is None or entry.get("gone"):
            return None
        entity_id = entity_id_of(self.hass, "text", cc, "content")
        state = self.hass.states.get(entity_id) if entity_id else None
        return entry if state is not None and state.state.strip().casefold() == entry["content"].casefold() else None


async def async_get_people(hass: HomeAssistant, new: set[str] | None = None) -> People:
    async def create() -> People:
        people = People(hass)
        await people.async_load()
        return people

    people = await async_singleton(hass, DATA, create)
    if people_on(hass):
        if not people.active:
            journal = await async_get_journal(hass)
            people.catch_up(journal.records, new or set())
    else:
        people.active = False
    return people


async def async_people_booked(hass: HomeAssistant, records: list[dict[str, Any]]) -> None:
    """From the journal, after a booking."""
    if not people_on(hass):
        if (people := hass.data.get(DOMAIN, {}).get(DATA)) is not None and isinstance(people, People):
            people.active = False
        return
    people = await async_get_people(hass, {r["id"] for r in records})
    for record in records:
        people.note(record)


async def async_people_undone(hass: HomeAssistant, record: dict[str, Any]) -> None:
    if people_on(hass):
        (await async_get_people(hass)).undone(record)


async def async_left_out(hass: HomeAssistant) -> set[str]:
    """Those the journal does not name in the dashboard."""
    if not people_on(hass):
        return set()
    return {u for u, p in (await async_get_people(hass)).persons.items() if p.get("left_out")}


async def async_share_out(hass: HomeAssistant, items: list[dict[str, Any]], targets: list[str]) -> list[tuple[str, bool, list[dict[str, Any]]]]:
    """(phone, one of `targets`?, its entries): what is known goes to the one who put it away, the rest to all."""
    shares: dict[str, list[dict[str, Any]]] = {t: [] for t in targets}
    people = await async_get_people(hass) if people_on(hass) else None
    names = await people.async_names() if people else {}
    for item in items:
        phones: list[str] | None = None
        owners = people.owners(item["cc"]) if people else None
        if owners and all(u in names for u in owners["by"]):
            phones = [p for u in owners["by"] if (p := people.phone(u))]
            if len(phones) < len(owners["by"]):
                phones = None  # somebody would hear nothing
        for phone in dict.fromkeys(phones or targets):
            shares.setdefault(phone, []).append(item)
    return [(phone, phone in targets, mine) for phone, mine in shares.items()]


# ----- dashboard -----


def _off(connection: websocket_api.ActiveConnection, msg_id: int) -> None:
    connection.send_error(msg_id, "feature_off", "This feature is switched off")


async def _overview(hass: HomeAssistant, people: People, user: Any) -> dict[str, Any]:
    names = await people.async_names()
    result: dict[str, Any] = {
        "left_out": bool(people.persons.get(user.id, {}).get("left_out")),
        "stats": {"on": people.stats_on, "since": people.stats_since},
    }
    if people.stats_on:
        months = []
        for month in sorted(people.months, reverse=True):
            rows: dict[str, dict[str, Any]] = {}
            for user_id, figures in people.months[month].items():
                name = names.get(user_id)
                row = rows.setdefault(user_id if name else UNKNOWN, {"name": name, "put_away": 0, "used": 0, "thrown": 0})
                for figure, n in figures.items():
                    row[figure] = row.get(figure, 0) + n
            shown = [r for r in rows.values() if r["put_away"] or r["used"] or r["thrown"]]
            if shown:
                months.append({"month": month, "people": sorted(shown, key=lambda r: (r["name"] is None, (r["name"] or "").casefold()))})
        result["stats"]["months"] = months
    if user.is_admin:
        result["people"] = sorted(
            (
                {
                    "user_id": u.id, "name": u.name, "shared": bool(p.get("shared")), "left_out": bool(p.get("left_out")),
                    "notify": p.get("notify", AUTO), "suggested": people.suggested(u.id),
                }
                for u in await hass.auth.async_get_users()
                if u.is_active and not u.system_generated and u.name
                for p in (people.persons.get(u.id, {}),)
            ),
            key=lambda p: p["name"].casefold(),
        )
        result["phones"] = sorted(f"notify.{s}" for s in hass.services.async_services_for_domain("notify") if s.startswith("mobile_app_"))
    return result


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/people"})
@websocket_api.async_response
async def ws_people(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not people_on(hass):
        _off(connection, msg["id"])
        return
    connection.send_result(msg["id"], await _overview(hass, await async_get_people(hass), connection.user))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/people_me", vol.Required("left_out"): bool})
@websocket_api.async_response
@journal_user
async def ws_people_me(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Everybody decides for themselves whether they are named."""
    if not people_on(hass):
        _off(connection, msg["id"])
        return
    people = await async_get_people(hass)
    people.leave_out(connection.user.id, msg["left_out"])
    connection.send_result(msg["id"], await _overview(hass, people, connection.user))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/people_set",
        vol.Optional("stats"): bool,
        vol.Inclusive("user_id", "person"): vol.All(str, vol.Length(min=1, max=64)),
        vol.Inclusive("person", "person"): {
            vol.Optional("shared"): bool,
            vol.Optional("notify"): vol.Any(AUTO, NONE, vol.All(str, vol.Match(NOTIFY_RE), vol.Length(max=255))),
            vol.Optional("left_out"): True,  # an administrator may do it for somebody, taking it back is up to them
        },
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_people_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not people_on(hass):
        _off(connection, msg["id"])
        return
    people = await async_get_people(hass)
    if "stats" in msg:
        people.set_stats(msg["stats"])
    if user_id := msg.get("user_id"):
        if await hass.auth.async_get_user(user_id) is None:
            connection.send_error(msg["id"], "not_found", "unknown person")
            return
        people.set_person(user_id, msg["person"].get("shared"), msg["person"].get("notify"))
        if msg["person"].get("left_out"):
            people.leave_out(user_id, True)
    connection.send_result(msg["id"], await _overview(hass, people, connection.user))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/people_info",
        vol.Exclusive("device_id", "what"): vol.All(str, vol.Length(min=1, max=64)),
        vol.Exclusive("content", "what"): vol.All(str, vol.Length(min=1, max=255)),
    }
)
@websocket_api.async_response
async def ws_people_info(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Who put an entry away, and the last bookings of the entry or the product."""
    if not people_on(hass):
        _off(connection, msg["id"])
        return
    people = await async_get_people(hass)
    names = await people.async_names()
    hidden = set() if leisure_allowed(hass, connection.user) else leisure_area_ids(hass)
    cc = cc_of_device(hass, msg["device_id"]) if msg.get("device_id") else None
    key = product_key(msg["content"]) if msg.get("content") else None
    result: dict[str, Any] = {"put_away": None, "bookings": []}
    if cc:
        device = device_of(hass, cc)
        if (device.area_id if device else None) in hidden:
            connection.send_result(msg["id"], result)
            return
        if owners := people.owners(cc):
            known = sorted((names[u] for u in owners["by"] if u in names), key=str.casefold)
            result["put_away"] = {"who": known, "unknown": len(known) < len(owners["by"]), "at": owners["at"]}
    for record in reversed((await async_get_journal(hass)).records):
        if record.get("undone") or {(record.get(k) or {}).get("area_id") for k in ("from", "to")} & hidden:
            continue
        if not (cc and any(p["cc"] == cc for p in record.get("parts") or []) or key and product_key(record.get("content")) == key):
            continue
        result["bookings"].append({
            **{k: record[k] for k in ("ts", "kind", "content", "item_kind", "n", "grams", "ml", "portion", "via") if record.get(k) is not None},
            "who": names.get(record.get("user_id")),
        })
        if len(result["bookings"]) >= BOOKINGS_SHOWN:
            break
    connection.send_result(msg["id"], result)


@callback
def async_setup_people(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_SETUP):
        return
    domain_data[DATA_SETUP] = True
    for command in (ws_people, ws_people_me, ws_people_set, ws_people_info):
        websocket_api.async_register_command(hass, command)
