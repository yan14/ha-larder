"""Temperature warning: a storage place with a temperature sensor is too warm for too long (e.g. freezer open).

Which kind of storage place an area is comes from name, label and template ("Storage:"), not from
the sensor itself (a warm freezer is still a freezer). Limits:

- freezer: warmer than −12 °C for 30 minutes,
- fridge: warmer than 8 °C for 60 minutes,
- 0 °C compartment: warmer than 6 °C for 60 minutes.

Then there is a repair hint with the filled containers there and the event
`larder_temperature_warning` (for own notifications). Once it is cold enough again, 1 °C below
the limit, the hint disappears and `larder_temperature_ok` is fired.

7.40 (#188): next to the warning Larder remembers what happened at a place – since when, how long, the highest
temperature –, also when it is cold again and over a restart, until somebody has looked after it (temperature_ws.py says
what to do with the food, food_safety.py why). A sensor that says nothing is named; it is no reason for an all-clear.
Home Assistant is usually off as well during a power cut: every ten minutes, and when it stops, Larder notes that it is
alive and how cold it was. A gap after the start is asked about – 30 minutes when Home Assistant did not stop by itself,
two hours when it did, so that a restart or an update is not taken for a power cut.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, EVENT_HOMEASSISTANT_STOP
from homeassistant.core import CALLBACK_TYPE, Event, HomeAssistant, callback
from homeassistant.helpers import area_registry as ar, device_registry as dr, issue_registry as ir
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from . import shelf_life
from .const import DOMAIN
from .devices import device_of
from .entries import entity_id_of
from .estimate import storage_context
from .food_safety import WARM_C
from .singleton import async_singleton
from .storage_guard import load_guarded

DATA_TEMPERATURE = "temperature_watch"
CHECK_EVERY = timedelta(minutes=5)
HYSTERESIS = 1.0
EVENT_WARNING = f"{DOMAIN}_temperature_warning"
EVENT_OK = f"{DOMAIN}_temperature_ok"
ISSUE_PREFIX = "temperature_"
STORAGE_KEY = f"{DOMAIN}.temperature"
NOTE_EVERY = timedelta(minutes=10)  # a sign of life; only written when a place has a sensor
GAP_CRASHED = timedelta(minutes=30)
GAP_STOPPED = timedelta(hours=2)
WAIT_FOR_SENSORS = timedelta(minutes=30)
SILENT_AFTER = timedelta(hours=12)  # some sensors only report a change
UNAVAILABLE_AFTER = timedelta(hours=1)
KEEP_DAYS = 14


@dataclass(frozen=True)
class Limit:
    max_c: float
    minutes: int


LIMITS = {
    shelf_life.FREEZER: Limit(-12.0, 30),
    shelf_life.FRIDGE: Limit(8.0, 60),
    shelf_life.ZERO: Limit(6.0, 60),
}


@dataclass
class AreaInfo:
    area_id: str
    name: str
    temperature_c: float | None
    limit: Limit
    containers: list[str]
    storage: str = ""
    entity_id: str | None = None


def _sensor(hass: HomeAssistant, area_id: str) -> str | None:
    area = ar.async_get(hass).async_get_area(area_id)
    return area.temperature_entity_id if area else None


def cooled_areas(hass: HomeAssistant) -> dict[str, AreaInfo]:
    """Areas with containers, a temperature sensor and a known kind (freezer, fridge, 0 °C compartment) – also when the
    sensor says nothing right now (`temperature_c` is None)."""
    dr.async_get(hass)
    areas: dict[str, AreaInfo] = {}
    for entry in hass.config_entries.async_entries(DOMAIN):
        cc = entry.data.get("cc")
        device = device_of(hass, cc) if cc else None
        if device is None or not device.area_id:
            continue
        context = storage_context(hass, cc)
        storage = shelf_life.classify_storage(context.area_name, None, context.label_texts, context.storage_hint)
        limit = LIMITS.get(storage.key) if storage else None
        if limit is None:
            continue
        info = areas.get(device.area_id)
        if info is None:
            info = areas[device.area_id] = AreaInfo(device.area_id, context.area_name or "", context.temperature_c, limit, [], storage.key, _sensor(hass, device.area_id))
        content_id = entity_id_of(hass, "text", cc, "content")
        content = hass.states.get(content_id) if content_id else None
        if content is not None and content.state not in ("", "unknown", "unavailable"):
            info.containers.append(f"{content.state} ({device.name_by_user or device.name or cc})")
    # only areas with a sensor
    return {k: v for k, v in areas.items() if v.entity_id}


def watched_areas(hass: HomeAssistant) -> dict[str, AreaInfo]:
    """The cooled areas whose sensor says something."""
    return {k: v for k, v in cooled_areas(hass).items() if v.temperature_c is not None}


def warm_from(info: AreaInfo) -> float:
    """Above this it counts as warm: 1 °C below the limit, where the warning also ends (fridge 7 °C, freezer −13 °C)."""
    return info.limit.max_c - HYSTERESIS


def _time(value: Any) -> datetime | None:
    return dt_util.parse_datetime(value) if isinstance(value, str) else None


class TemperatureWatch:
    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._since: dict[str, datetime] = {}
        self._warned: set[str] = set()
        self._unsubs: list[CALLBACK_TYPE] = []
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.incidents: dict[str, dict[str, Any]] = {}  # area → what happened there
        self.outage: dict[str, Any] | None = None  # the gap that is asked about
        self.silent: dict[str, dict[str, Any]] = {}  # area → sensor that says nothing
        self._quiet_since: dict[str, datetime] = {}
        self._before: dict[str, Any] = {}  # the last sign of life before this start
        self._begun: datetime | None = None
        self._temps: dict[str, float] = {}
        self._noted: datetime | None = None
        self._stopped = False

    # ----- remembered -----

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "temperature")
        if (outage := self.outage) and (at := _time(outage.get("to"))) and dt_util.utcnow() - at > timedelta(days=KEEP_DAYS):
            self.outage = None

    def _load_data(self, data: dict[str, Any]) -> None:
        self.incidents = {
            k: i for k, i in (data.get("incidents") or {}).items()
            if isinstance(i, dict) and _time(i.get("since")) and _time(i.get("last")) and isinstance(i.get("peak"), int | float) and isinstance(i.get("minutes"), int | float)
        }
        outage = data.get("outage")
        self.outage = outage if isinstance(outage, dict) and _time(outage.get("from")) and _time(outage.get("to")) and isinstance(outage.get("areas"), dict) else None
        self._before = {"alive": data.get("alive"), "stopped": bool(data.get("stopped")), "temps": data.get("temps") if isinstance(data.get("temps"), dict) else {}}

    def _data(self) -> dict[str, Any]:
        return {
            "alive": (self._noted or dt_util.utcnow()).isoformat(timespec="seconds"), "stopped": self._stopped, "temps": self._temps,
            "incidents": self.incidents, "outage": self.outage,
        }

    @callback
    def async_save(self) -> None:
        self._store.async_delay_save(self._data, 1)

    async def _async_stop_noted(self, _event: Event) -> None:
        """Home Assistant stops by itself: a restart, an update, a shutdown."""
        if self._noted is None:
            return  # no place with a sensor: nothing is written at all
        self._stopped, self._noted = True, dt_util.utcnow()
        await self._store.async_save(self._data())

    @callback
    def async_start(self) -> None:
        if self._unsubs:
            return
        self._unsubs.append(async_track_time_interval(self.hass, self._tick, CHECK_EVERY))
        self._unsubs.append(self.hass.bus.async_listen(EVENT_HOMEASSISTANT_STOP, self._async_stop_noted))
        if self.hass.is_running:
            self.async_check()
        else:
            self._unsubs.append(
                self.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, self._started)
            )

    @callback
    def async_stop(self) -> None:
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()

    @callback
    def _started(self, _event: Event) -> None:
        self.async_check()

    @callback
    def _tick(self, now: datetime) -> None:
        self.async_check(now)

    @callback
    def async_check(self, now: datetime | None = None) -> None:
        hass = self.hass
        now = now or dt_util.utcnow()
        estimator = hass.data.get(DOMAIN, {}).get("estimator")
        enabled = getattr(estimator, "temperature_warning", True)
        cooled = cooled_areas(hass) if enabled else {}
        areas = {k: v for k, v in cooled.items() if v.temperature_c is not None}
        self._look_after(now, cooled, areas)
        for area_id in list(self._since) + list(self._warned):
            if area_id not in cooled:  # 7.40: a sensor that only says nothing right now is no all-clear
                self._clear(area_id, None)
        for area_id, info in areas.items():
            temp = info.temperature_c
            if temp > info.limit.max_c:
                since = self._since.setdefault(area_id, now)
                if area_id not in self._warned and now - since >= timedelta(minutes=info.limit.minutes):
                    self._warn(info, temp)
            elif temp <= info.limit.max_c - HYSTERESIS:
                self._clear(area_id, info)

    # ----- 7.40 (#188): what happened -----

    @callback
    def _look_after(self, now: datetime, cooled: dict[str, AreaInfo], areas: dict[str, AreaInfo]) -> None:
        if self._begun is None:
            self._begun = now
        changed = self._find_gap(now, areas)
        for info in areas.values():
            changed = self._follow(now, info) or changed
        for area_id in [k for k, i in self.incidents.items() if not i.get("open") and k not in cooled]:
            self.incidents.pop(area_id)
            changed = True
        for area_id, incident in list(self.incidents.items()):
            if (ended := _time(incident.get("ended"))) and now - ended > timedelta(days=KEEP_DAYS):
                self.incidents.pop(area_id)
                changed = True
        self._find_silent(now, cooled)
        self._temps = {k: round(i.temperature_c, 1) for k, i in areas.items() if i.temperature_c is not None}
        if cooled and (self._noted is None or now - self._noted >= NOTE_EVERY):
            self._noted = now
            changed = True
        if changed:
            self.async_save()

    def _follow(self, now: datetime, info: AreaInfo) -> bool:
        """How long and how warm. True when something should be written."""
        temp, incident = info.temperature_c, self.incidents.get(info.area_id)
        assert temp is not None
        warm = temp > warm_from(info)
        if incident is None:
            if warm:
                self.incidents[info.area_id] = self._incident(info, now, now, temp)
            return False
        passed = max(0.0, (now - (_time(incident["last"]) or now)).total_seconds() / 60)
        if incident.get("was", 0) > warm_from(info):  # it was warm since the last look
            incident["minutes"] = round(incident["minutes"] + passed, 1)
            if max(incident["was"], temp) > WARM_C:
                incident["warm_minutes"] = round(incident.get("warm_minutes", 0) + passed, 1)
        higher = temp > incident["peak"]
        incident.update({"last": now.isoformat(timespec="seconds"), "was": round(temp, 1), "peak": round(max(incident["peak"], temp), 1), "name": info.name, "storage": info.storage})
        if warm:
            again = incident.pop("ended", None) is not None
            return again or (higher and bool(incident.get("open")))
        if not incident.get("open"):
            self.incidents.pop(info.area_id)  # only a moment, e.g. the door was open
            return False
        if "ended" not in incident:
            incident["ended"] = incident["last"]
            return True
        return False

    @staticmethod
    def _incident(info: AreaInfo, since: datetime, now: datetime, temp: float) -> dict[str, Any]:
        minutes = round((now - since).total_seconds() / 60, 1)
        return {
            "name": info.name, "storage": info.storage, "limit": info.limit.max_c, "since": since.isoformat(timespec="seconds"), "last": now.isoformat(timespec="seconds"),
            "was": round(temp, 1), "peak": round(temp, 1), "minutes": minutes, "warm_minutes": minutes if temp > WARM_C else 0,
        }

    def _find_gap(self, now: datetime, areas: dict[str, AreaInfo]) -> bool:
        """After the start: was Home Assistant off for long? Asked once every place has a reading (or after 30 minutes)."""
        before = self._before
        if not before or (alive := _time(before.get("alive"))) is None:
            self._before = {}
            return False
        assert self._begun is not None
        gap = self._begun - alive
        temps = {k: v for k, v in before["temps"].items() if isinstance(v, int | float)}
        if gap < (GAP_STOPPED if before["stopped"] else GAP_CRASHED) or not temps:
            self._before = {}
            return False
        if not all(k in areas for k in temps) and now - self._begun < WAIT_FOR_SENSORS:
            return False
        self._before = {}
        registry, places = ar.async_get(self.hass), {}
        for area_id, was in temps.items():
            info = areas.get(area_id)
            area = registry.async_get_area(area_id)
            after = info.temperature_c if info else None
            places[area_id] = {"name": info.name if info else area.name if area else area_id, "before": was, **({"after": round(after, 1)} if after is not None else {})}
            if info is not None and after is not None and after > warm_from(info):
                # nobody measured in between: the stricter reading counts, warm since the beginning of the gap
                known = self.incidents.get(area_id)
                incident = self._incident(info, alive, now, after)
                if known and known.get("open"):
                    incident.update({"since": known["since"], "peak": max(known["peak"], incident["peak"]), "minutes": round(known["minutes"] + incident["minutes"], 1),
                                     "warm_minutes": round(known.get("warm_minutes", 0) + incident["warm_minutes"], 1)})
                self.incidents[area_id] = {**incident, "open": True, "outage": True}
        self.outage = {"from": alive.isoformat(timespec="seconds"), "to": self._begun.isoformat(timespec="seconds"), "areas": places}
        return True

    @callback
    def async_answer_outage(self, was_outage: bool) -> None:
        """Yes: what is known stays. No: the places that are warm are only counted from the start on."""
        outage, self.outage = self.outage, None
        if outage is None:
            return
        if not was_outage:
            start = _time(outage["to"])
            for area_id in outage["areas"]:
                incident = self.incidents.get(area_id)
                if not incident or not incident.pop("outage", None):
                    continue
                last = _time(incident["last"]) or start
                minutes = round(max(0.0, (last - start).total_seconds() / 60), 1)
                incident.update({"since": outage["to"], "minutes": minutes, "warm_minutes": minutes if incident["peak"] > WARM_C else 0})
                if area_id not in self._warned:
                    incident.pop("open", None)
        self.async_save()

    @callback
    def async_done(self, area_id: str) -> bool:
        """Somebody looked after it. Only once it is cold again – before, it would be back in a moment."""
        incident = self.incidents.get(area_id)
        if not incident or not incident.get("open") or "ended" not in incident:
            return False
        self.incidents.pop(area_id)
        self.async_save()
        return True

    def _find_silent(self, now: datetime, cooled: dict[str, AreaInfo]) -> None:
        silent = {}
        for area_id, info in cooled.items():
            state = self.hass.states.get(info.entity_id or "")
            if info.temperature_c is None:
                since = self._quiet_since.setdefault(area_id, now)
                if now - since < UNAVAILABLE_AFTER:
                    continue
            else:
                self._quiet_since.pop(area_id, None)
                since = getattr(state, "last_reported", None) or state.last_updated
                if now - since < SILENT_AFTER:
                    continue
            silent[area_id] = {"name": info.name, "entity_id": info.entity_id, "since": since.isoformat(timespec="seconds"), **({"last": round(info.temperature_c, 1)} if info.temperature_c is not None else {})}
        self.silent = silent
        for area_id in [k for k in self._quiet_since if k not in cooled]:
            self._quiet_since.pop(area_id)

    def _warn(self, info: AreaInfo, temp: float) -> None:
        self._warned.add(info.area_id)
        if (incident := self.incidents.get(info.area_id)) is not None and not incident.get("open"):
            incident["open"] = True
            self.async_save()
        lang_de = (self.hass.config.language or "en").lower().startswith("de")
        none = "keine" if lang_de else "none"
        ir.async_create_issue(
            self.hass,
            DOMAIN,
            f"{ISSUE_PREFIX}{info.area_id}",
            is_fixable=False,
            is_persistent=False,
            severity=ir.IssueSeverity.ERROR,
            translation_key="temperature_too_high",
            translation_placeholders={
                "area": info.name,
                "temperature": f"{temp:.1f}",
                "limit": f"{info.limit.max_c:g}",
                "minutes": str(info.limit.minutes),
                "containers": "\n".join(f"- {c}" for c in info.containers) or f"- {none}",
            },
        )
        self.hass.bus.async_fire(
            EVENT_WARNING,
            {
                "area_id": info.area_id,
                "area": info.name,
                "temperature": round(temp, 1),
                "limit": info.limit.max_c,
                "containers": info.containers,
                "language": self.hass.config.language or "en",  # 7.40: for the text of the blueprint
            },
        )

    def _clear(self, area_id: str, info: AreaInfo | None) -> None:
        self._since.pop(area_id, None)
        if area_id in self._warned:
            self._warned.discard(area_id)
            ir.async_delete_issue(self.hass, DOMAIN, f"{ISSUE_PREFIX}{area_id}")
            data: dict[str, Any] = {"area_id": area_id, "language": self.hass.config.language or "en"}
            if info is not None:
                data.update(area=info.name, temperature=round(info.temperature_c or 0, 1))
            self.hass.bus.async_fire(EVENT_OK, data)


async def async_get_temperature_watch(hass: HomeAssistant) -> TemperatureWatch:
    async def create() -> TemperatureWatch:
        watch = TemperatureWatch(hass)
        await watch.async_load()
        return watch

    return await async_singleton(hass, DATA_TEMPERATURE, create)
