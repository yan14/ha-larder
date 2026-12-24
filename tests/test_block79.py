"""Tests block 79 (6.34): robustness – bookings not twice, old stored data, speed guard."""

import asyncio

from custom_components.larder.request_ids import idempotent
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


async def test_same_request_books_once(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    item = {"content": "Milch", "quantity": 1}
    first = await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[item], request_id="r-1")
    again = await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[item], request_id="r-1")
    assert first["success"] and again["success"]
    assert again["result"] == first["result"]
    assert len([p for p in pack_entries(hass) if p["content"] == "Milch"]) == 1
    # another request is another booking; without an id everything stays as before
    await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[item], request_id="r-2")
    await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[item])
    assert len([p for p in pack_entries(hass) if p["content"] == "Milch"]) == 3


async def test_change_done_once(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _ws(hass, hass_ws_client, type="larder/change_save", name="Wasserfilter", weeks=4)
    for _ in range(2):
        res = await _ws(hass, hass_ws_client, type="larder/change_done", key="wasserfilter", request_id="c-1")
        assert res["success"]
    assert (await async_get_stock(hass)).interval_info("Wasserfilter")["count"] == 1


class _Conn:
    def __init__(self) -> None:
        self.user = None
        self.results: list = []
        self.errors: list = []

    def send_result(self, msg_id, result=None) -> None:
        self.results.append((msg_id, result))

    def send_error(self, msg_id, code, message) -> None:
        self.errors.append((msg_id, code))

    def async_handle_exception(self, msg, err) -> None:
        self.errors.append((msg["id"], "exception"))


async def test_running_request_answers_the_repeat_and_errors_may_retry(hass: HomeAssistant) -> None:
    calls = []
    gate = asyncio.Event()

    def handler(hass, connection, msg):
        calls.append(msg["id"])

        async def run():
            await gate.wait()
            if msg.get("fail"):
                connection.send_error(msg["id"], "x", "no")
            else:
                connection.send_result(msg["id"], {"n": len(calls)})

        hass.async_create_task(run())

    wrapped = idempotent(handler)
    conn = _Conn()
    wrapped(hass, conn, {"id": 1, "request_id": "a"})
    wrapped(hass, conn, {"id": 2, "request_id": "a"})  # while the first one is still running
    gate.set()
    await hass.async_block_till_done()
    assert calls == [1] and sorted(conn.results) == [(1, {"n": 1}), (2, {"n": 1})]
    # a failed booking may be tried again
    wrapped(hass, conn, {"id": 3, "request_id": "b", "fail": True})
    await hass.async_block_till_done()
    wrapped(hass, conn, {"id": 4, "request_id": "b"})
    await hass.async_block_till_done()
    assert calls == [1, 3, 4] and (4, {"n": 3}) in conn.results


# ---------- #334: old and broken stored data ----------

import logging  # noqa: E402
from pathlib import Path  # noqa: E402
import re  # noqa: E402

import pytest  # noqa: E402

from custom_components.larder.journal import async_get_journal  # noqa: E402

SOURCE = Path(__file__).resolve().parent.parent / "custom_components" / "larder"
READS = [
    "stock", "batteries", "changes", "journal", "data_gaps", "statistics", "recipes", "plan_list", "shopping_lists", "estimates",
    "sizes", "history", "recalls", "running_low", "replace_due", "supply", "tidy", "settings", "nfc_tags", "place_tags", "stores",
    "recurring", "shopping_templates", "bought",
]


def _stored_keys() -> dict[str, list[str]]:
    """Every store and the keys its loader reads (found in the source, so new keys are covered too)."""
    out = {}
    for path in SOURCE.glob("*.py"):
        text = path.read_text(encoding="utf-8")
        if m := re.search(r'STORAGE_KEY\s*=\s*f"\{DOMAIN\}\.([a-z_]+)"', text):
            out[m.group(1)] = sorted(set(re.findall(r'data\.get\("([a-z_]+)"', text)) | set(re.findall(r'data\["([a-z_]+)"\]', text)))
    return out


def _store(hass_storage, key: str, data) -> None:
    hass_storage[f"larder.{key}"] = {"version": 1, "minor_version": 1, "key": f"larder.{key}", "data": data}


@pytest.mark.parametrize("broken", ["text", "list", "dict", "number"])
async def test_broken_stored_data_does_not_stop_the_start(hass: HomeAssistant, hass_ws_client, hass_storage, caplog, broken) -> None:
    value = {"text": "kaputt", "list": [1, "x", None, {"a": None}], "dict": {"a": None, "b": [1], "c": "x"}, "number": 7}[broken]
    stores = _stored_keys()
    assert len(stores) >= 12
    for key, fields in stores.items():
        _store(hass_storage, key, dict.fromkeys(fields, value))
    await _setup(hass, "AAAA")
    failed = []
    for name in READS:
        res = await _ws(hass, hass_ws_client, type=f"larder/{name}")
        if not res["success"] and res["error"]["code"] != "invalid_format":
            failed.append((name, res["error"]))
    errors = [r.getMessage()[:200] for r in caplog.records if r.levelno >= logging.ERROR]
    assert failed == [] and errors == []


async def test_data_from_old_versions_is_still_there(hass: HomeAssistant, hass_ws_client, hass_storage, caplog) -> None:
    """Stored data as 5.x / early 6.x wrote it: no months, history or code yet – and one broken entry in between."""
    _store(
        hass_storage,
        "stock",
        {
            "minimums": {"milch": {"name": "Milch", "min": 2}, "kaputt": None},
            "intervals": {"wasserfilter": {"name": "Wasserfilter", "weeks": 4, "last": "2026-01-01", "notified": "2026-01-29"}},
            "rechargeables": {"r1": {"name": "Eneloop", "interval": 90, "last": "2026-11-01", "cycles": 3}},
            "snoozed": {"milch": "2026-01-01"},
            "takes": [{"content": "Milch", "at": "2026-11-30T10:00:00"}, "kaputt"],
        },
    )
    now = dt_util.now().isoformat(timespec="seconds")
    _store(hass_storage, "journal", {"records": [{"seq": 1, "ts": now, "kind": "eaten", "content": "Joghurt"}, {"seq": "kaputt", "ts": now}]})
    with caplog.at_level(logging.WARNING):
        await _setup(hass, "AAAA")
    stock = await async_get_stock(hass)
    assert stock.minimums["milch"]["min"] == 2 and "kaputt" not in stock.minimums
    info = stock.interval_info("Wasserfilter")
    assert info["weeks"] == 4 and info["last"] == "2026-01-01" and "history" not in info
    rows = (await _ws(hass, hass_ws_client, type="larder/batteries"))["result"]["rechargeables"]
    assert rows[0]["name"] == "Eneloop" and rows[0]["cycles"] == 3 and rows[0]["code"] is False
    journal = await async_get_journal(hass)
    assert [r.get("content") for r in journal.records] == ["Joghurt"]
    assert any("journal" in r.getMessage() and "skipped" in r.getMessage() for r in caplog.records)
