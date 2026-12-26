"""Larder measures itself (7.30, #475): how long the start took, which requests are slow and how much is stored.

For the page *Diagnosis* (administrators only). Only times, counts and names of commands are kept, never products,
people or places; nothing is sent anywhere. The last starts are stored so that a new version can be compared with the
one before; the requests are counted in memory since the start.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Coroutine, Generator, Iterator
from contextlib import contextmanager
import time
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, __version__ as HA_VERSION
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.loader import async_get_integration
from homeassistant.setup import async_get_setup_timings
from homeassistant.util import dt as dt_util

from .const import CONF_CC, DOMAIN

DATA_MEASURE = "measure"
STORAGE_KEY = f"{DOMAIN}.diagnosis"
STORAGE_VERSION = 1
MAX_STARTS = 10
MAX_REQUESTS = 25


class Worked:
    """7.36 (#491): awaits a coroutine and counts only the time it runs itself, not the time it waits for something else."""

    def __init__(self, coro: Coroutine[Any, Any, Any]) -> None:
        self._coro = coro
        self.seconds = 0.0

    def __await__(self) -> Generator[Any, Any, Any]:
        step, value = self._coro.send, None
        while True:
            began = time.monotonic()
            try:
                waiting = step(value)
            except StopIteration as done:
                return done.value
            finally:
                self.seconds += time.monotonic() - began
            try:
                step, value = self._coro.send, (yield waiting)
            except BaseException as err:  # noqa: BLE001 - cancelled or failed: the coroutine decides what happens
                step, value = self._coro.throw, err


class Measure:
    """Times of the start and of the requests since then."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.requests: dict[str, list[float]] = {}  # command → [count, sum, longest, last, first, sum of the work]
        self.start: dict[str, Any] | None = None
        self._first: float | None = None
        self._last = 0.0
        self._entries = 0
        self._closed = hass.is_running  # Larder added or reloaded while Home Assistant runs: that is no start
        if not self._closed:
            hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, self._started)

    @contextmanager
    def setup(self) -> Iterator[None]:
        """Around the setup of one entry. They run side by side: the start is from the first to the last."""
        if self._closed:
            yield
            return
        if self._first is None:
            self._first = time.monotonic()
        try:
            yield
        finally:
            if not self._closed:
                self._last = time.monotonic()
                self._entries += 1

    async def _started(self, _event: Event) -> None:
        self._closed = True
        if self._first is None or not self._entries:
            return
        integration = await async_get_integration(self.hass, DOMAIN)
        self.start = {
            "at": dt_util.now().isoformat(timespec="seconds"), "version": str(integration.version),
            "seconds": round(max(0.0, self._last - self._first), 2), "entries": self._entries,
        }
        # what Home Assistant shows under "Integration startup time"
        if (own := async_get_setup_timings(self.hass).get(DOMAIN)) is not None:
            self.start["ha_seconds"] = round(own, 2)
        store = _store(self.hass)
        await store.async_save({"starts": [*await _starts(store), self.start][-MAX_STARTS:]})

    @callback
    def note(self, command: str, seconds: float, worked: float | None = None) -> None:
        row = self.requests.setdefault(command, [0, 0.0, 0.0, 0.0, seconds, 0.0])
        row[0] += 1
        row[1] += seconds
        row[2] = max(row[2], seconds)
        row[3] = seconds
        row[5] += seconds if worked is None else worked

    def slowest(self) -> list[dict[str, Any]]:
        rows = [
            {"command": name, "count": int(n), "average_ms": round(total / n * 1000, 1), "longest_ms": round(longest * 1000, 1), "last_ms": round(last * 1000, 1),
             "first_ms": round(first * 1000, 1), "work_ms": round(work / n * 1000, 1)}
            for name, (n, total, longest, last, first, work) in self.requests.items()
        ]
        return sorted(rows, key=lambda r: (-r["average_ms"], r["command"]))[:MAX_REQUESTS]


@callback
def async_get_measure(hass: HomeAssistant) -> Measure:
    data = hass.data.setdefault(DOMAIN, {})
    if (measure := data.get(DATA_MEASURE)) is None:
        measure = data[DATA_MEASURE] = Measure(hass)
    return measure


def _store(hass: HomeAssistant) -> Store:
    return Store(hass, STORAGE_VERSION, STORAGE_KEY)


async def _starts(store: Store) -> list[dict[str, Any]]:
    data = await store.async_load()
    return [s for s in (data or {}).get("starts") or [] if isinstance(s, dict) and isinstance(s.get("seconds"), int | float)]


def _file_sizes(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Size of each file Larder stores (runs in the executor)."""
    from pathlib import Path  # noqa: PLC0415

    out = []
    for path in Path(hass.config.path(".storage")).glob(f"{DOMAIN}.*"):
        try:
            out.append({"name": path.name[len(DOMAIN) + 1:], "kb": round(path.stat().st_size / 1024, 1)})
        except OSError:
            continue  # just being replaced
    return sorted(out, key=lambda f: (-f["kb"], f["name"]))


async def async_diagnosis(hass: HomeAssistant) -> dict[str, Any]:
    from .entity import kind_of  # noqa: PLC0415 - avoids an import cycle

    measure = async_get_measure(hass)
    data = hass.data.get(DOMAIN, {})
    entries = Counter(kind_of(e) for e in hass.config_entries.async_entries(DOMAIN) if e.data.get(CONF_CC))
    records = {
        "history": len(getattr(data.get("history"), "records", None) or []),
        "journal": len(getattr(data.get("journal"), "records", None) or []),
        "log": len(getattr(data.get("leisure_log"), "entries", None) or []),
    }
    integration = await async_get_integration(hass, DOMAIN)
    return {
        "version": str(integration.version),
        "home_assistant": HA_VERSION,
        "start": measure.start,
        "starts": list(reversed(await _starts(_store(hass)))),
        "entries": dict(sorted(entries.items())),
        "records": records,
        "files": await hass.async_add_executor_job(_file_sizes, hass),
        "requests": measure.slowest(),
    }


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/diagnosis"})
@websocket_api.async_response
async def ws_diagnosis(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_diagnosis(hass))


@callback
def async_setup_measure(hass: HomeAssistant) -> None:
    data = hass.data.setdefault(DOMAIN, {})
    if data.get("measure_ws"):
        return
    data["measure_ws"] = True
    websocket_api.async_register_command(hass, ws_diagnosis)
