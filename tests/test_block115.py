"""Block 115 (7.30): Larder measures itself – start, requests and amount of data, without any names."""

from __future__ import annotations

import json

from custom_components.larder.measure import DATA_MEASURE, Measure, async_get_measure
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState
from homeassistant.helpers.storage import Store

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


async def test_start_is_measured_from_the_first_to_the_last(hass) -> None:
    hass.set_state(CoreState.not_running)
    await _setup(hass, "AAAA")
    await _setup(hass, "BBBB")
    measure = async_get_measure(hass)
    assert measure.start is None
    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()
    start = measure.start
    assert start["entries"] >= 2 and 0 <= start["seconds"] < 30 and start["version"] and start["ha_seconds"] >= 0
    # a reload while running is no start
    entry = hass.config_entries.async_entries("larder")[0]
    await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert async_get_measure(hass).start == start


async def test_the_last_ten_starts_are_kept(hass) -> None:
    store = Store(hass, 1, "larder.diagnosis")
    await store.async_save({"starts": [{"at": f"2026-12-{d:02}", "version": "7.29.0", "seconds": d, "entries": 1} for d in range(1, 11)] + ["broken"]})
    hass.set_state(CoreState.not_running)
    await _setup(hass, "AAAA")
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()
    starts = (await store.async_load())["starts"]
    assert len(starts) == 10 and starts[0]["seconds"] == 2 and starts[-1] == async_get_measure(hass).start


async def test_diagnosis_without_names(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await hass.services.async_call("text", "set_value", {"entity_id": next(s.entity_id for s in hass.states.async_all("text") if "content" in s.entity_id), "value": "Geheimes Gulasch"}, blocking=True)
    await _ws(hass, hass_ws_client, type="larder/stock_code", content="Geheimes Gulasch")
    res = (await _ws(hass, hass_ws_client, type="larder/diagnosis"))["result"]
    assert res["start"] is None and res["starts"] == []  # added while running
    assert res["entries"] == {"container": 1} and set(res["records"]) == {"history", "journal", "log"}
    row = next(r for r in res["requests"] if r["command"] == "stock_code")
    assert row["count"] == 1 and row["average_ms"] == row["longest_ms"] == row["last_ms"] >= 0
    assert "Gulasch" not in json.dumps(res) and all(set(f) == {"name", "kb"} for f in res["files"])


async def test_diagnosis_only_for_administrators(hass, hass_ws_client, hass_read_only_access_token) -> None:
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json_auto_id({"type": "larder/diagnosis"})
    assert (await client.receive_json())["error"]["code"] == "unauthorized"


def test_requests_are_added_up(hass) -> None:
    measure = Measure(hass)
    for ms in (0.010, 0.030):
        measure.note("stats", ms)
    measure.note("fast", 0.001)
    assert measure.slowest()[0] == {"command": "stats", "count": 2, "average_ms": 20.0, "longest_ms": 30.0, "last_ms": 30.0, "first_ms": 10.0, "work_ms": 20.0}
    assert DATA_MEASURE == "measure"
