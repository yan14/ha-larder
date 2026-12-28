"""Tests Block 121 (7.36, #491, #494): smaller journal, fewer writes, faster week plan, files kept, prices for years."""

import asyncio
import copy
import json
from pathlib import Path
import random
import re

import pytest

from custom_components.larder.const import DOMAIN
from custom_components.larder.journal import SAVE_DELAY, async_get_journal
from custom_components.larder.journal_pack import pack, unpack
from custom_components.larder.measure import Worked
from custom_components.larder.price_log import MAX_PER_PRODUCT, PriceLog
from custom_components.larder.stock_data import async_get_stock
from custom_components.larder.week_plan import contents_of, uses_content
from homeassistant.const import EVENT_HOMEASSISTANT_FINAL_WRITE
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup

FRONTEND = Path(__file__).parent.parent / "custom_components" / DOMAIN / "frontend"


@pytest.fixture(autouse=True)
def _enable(enable_custom_integrations):
    yield


def _value(rnd: random.Random):
    return rnd.choice([None, "", 0, 0.0, 1, 1.0, True, False, "Milch", 'Käse "alt"', [1000.0, "g"], {"fat": 1.5}, []])


def _snap(rnd: random.Random):
    if rnd.random() < 0.1:
        return rnd.choice([None, {"loading": True}])
    keys = ["cc", "device_id", "kind", "name", "content", "count", "unit", "amount", "held", "area_id", "compartment", "best_before", "filled_at"]
    snap = {k: _value(rnd) for k in keys if rnd.random() < 0.9}
    if rnd.random() < 0.9:
        snap["product"] = {k: _value(rnd) for k in ("brand", "price", "opened", "left", "nutrients") if rnd.random() < 0.6}
    return snap


def test_a_packed_booking_is_the_same_again() -> None:
    rnd = random.Random(1)
    for n in range(3000):
        before = _snap(rnd)
        after = copy.deepcopy(before) if rnd.random() < 0.5 else _snap(rnd)
        if after and "product" in after and rnd.random() < 0.7:
            after["product"]["opened"] = "2026-12-26"
        record = {"id": f"{n}", "ts": "2026-12-26T01:00:00+01:00", "kind": "taken", "n": 1, "parts": [{"cc": "a", "before": before, "after": after}]}
        for key in ("user_id", "user", "from", "to", "note", "undone"):
            if rnd.random() < 0.6:
                record[key] = _value(rnd)
        again = unpack(pack(record))
        assert json.dumps(again, sort_keys=True) == json.dumps(record, sort_keys=True)  # also 1 and 1.0 and True


def test_a_broken_line_is_skipped() -> None:
    assert unpack("{") is None and unpack("[1]") is None and unpack('{"parts":[{"before":null,"after":{"=":{}}}]}') is None


async def _add(hass, hass_ws_client, *contents: str) -> None:
    for content in contents:
        assert (await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[{"content": content}]))["success"]
        await hass.async_block_till_done()
        await (await async_get_journal(hass)).async_flush()


async def test_bookings_are_written_together_and_at_the_latest_at_the_end(hass, hass_storage, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    journal = await async_get_journal(hass)
    await _add(hass, hass_ws_client, "Gulasch", "Suppe", "Reis")
    assert SAVE_DELAY >= 30 and "larder.journal" not in hass_storage and len(journal.records) >= 3
    hass.bus.async_fire(EVENT_HOMEASSISTANT_FINAL_WRITE)
    await hass.async_block_till_done()
    stored = hass_storage["larder.journal"]["data"]
    assert stored["records"] == [] and [unpack(line) for line in stored["lines"]] == journal.records
    # read again, and the journal of an older version
    known = copy.deepcopy(journal.records)
    journal._load_data(stored)
    assert journal.records == known
    journal._load_data({"records": known, "grams_fixed": True})
    assert journal.records == known


async def test_undo_reaches_the_file(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    journal = await async_get_journal(hass)
    await _add(hass, hass_ws_client, "Gulasch")
    first = journal._data()["lines"]
    journal._save(only_new=True)
    assert journal._data()["lines"] == first
    answer = await _ws(hass, hass_ws_client, type="larder/journal_undo", record_id=journal.records[-1]["id"])
    assert answer["success"]
    assert unpack(journal._data()["lines"][-1])["undone"]


def test_many_contents_at_once_answer_like_one_by_one() -> None:
    rnd = random.Random(3)
    words = "Tomate Tomaten Tomatensoße Rind Rinderhack Hack Ei Eier Eis Milch Vollmilch Butter Buttermilch Öl Olivenöl Reis Reisessig rote Bohnen und mit Käse".split()
    contents = tuple(" ".join(rnd.choices(words, k=rnd.randint(0, 3))) for _ in range(150))
    many = contents_of(contents)
    for _ in range(400):
        line = f"{rnd.randint(1, 500)} g " + " ".join(rnd.choices(words, k=rnd.randint(0, 4)))
        assert many.named_in(line) == [n for n, c in enumerate(contents) if uses_content(line, c)]


async def test_working_and_waiting_are_told_apart() -> None:
    async def job() -> str:
        await asyncio.sleep(0.05)
        try:
            await asyncio.wait_for(asyncio.sleep(5), 0.01)
        except TimeoutError:
            return "done"
        return "no"

    work = Worked(job())
    assert await work == "done" and work.seconds < 0.04

    async def fails() -> None:
        await asyncio.sleep(0)
        raise ValueError("x")

    with pytest.raises(ValueError):
        await Worked(fails())


async def test_files_may_be_kept_only_under_the_version(hass, hass_client) -> None:
    await _setup(hass, "AAAA")
    version = json.loads((FRONTEND.parent / "manifest.json").read_text())["version"]
    client = await hass_client()
    kept = await client.get(f"/larder_files/{version}/larder-tools.js?v={version}")
    asked = await client.get("/larder_static/larder-tools.js")
    assert kept.status == asked.status == 200
    assert "max-age" in kept.headers["Cache-Control"] and "max-age" not in asked.headers.get("Cache-Control", "")


def test_every_import_carries_the_version() -> None:
    for path in FRONTEND.glob("*.js"):
        for name in re.findall(r"""(?:import\(\s*|from\s+|import\s+)[`"']\./([^`"']+)""", path.read_text(encoding="utf-8")):
            assert re.search(r"\$\{(?:VERSION_QUERY|QUERY|new URL\(import\.meta\.url\)\.search)\}$", name), (path.name, name)


async def test_price_log(hass, hass_storage) -> None:
    log = PriceLog(hass)
    await log.async_load({"milk": [{"day": "2026-10-01", "price": 0.99, "store": "Rewe"}], "bad": [{"price": 1}]})
    assert log.prices == {"milk": [{"day": "2026-10-01", "price": 0.99, "store": "Rewe"}]}  # taken over once
    log.add("mustard", "2026-11-01", 1.99, "Aldi", "250 ml")
    log.add("mustard", "2026-11-02", 1.99, "ALDI", "250 ml")  # nothing new
    log.add("mustard", "2026-11-03", 1.99, "Aldi", "200 ml")  # less in it
    log.add("mustard", "2026-11-03", 1.89, "Aldi", "200 ml")  # corrected on the same day
    log.add("mustard", "2026-11-03", 1.79, "Rewe")
    assert [(r["day"], r["price"], r.get("store"), r.get("package")) for r in log.prices["mustard"]] == [
        ("2026-11-01", 1.99, "Aldi", "250 ml"), ("2026-11-03", 1.89, "Aldi", "200 ml"), ("2026-11-03", 1.79, "Rewe", None),
    ]
    for n in range(MAX_PER_PRODUCT + 20):
        log.add("paper", f"2026-12-{n % 28 + 1:02d}", 1 + n / 100, None, "8 Rollen", 8)
    assert len(log.prices["paper"]) <= MAX_PER_PRODUCT and log.prices["paper"][-1]["pieces"] == 8
    again = PriceLog(hass)
    again._load_data(json.loads(json.dumps(log._data())) | {})
    assert again.prices == log.prices
    again._load_data({"prices": {"x": ["{", "[]", '["2026-01-01",0]', 5], "y": "?"}})
    assert again.prices == {}


async def test_an_older_pack_does_not_bring_its_price_back(hass, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    today = dt_util.now().date().isoformat()
    ids = []
    for price in (0.99, 1.09):
        res = await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[{"content": "Milch", "product": {"price": price, "package": "1 l", "store": "Rewe"}}])
        assert res["success"], res
        ids.append(res["result"]["items"][0]["device_id"])
    stock = await async_get_stock(hass)
    assert stock.prices["milch"]["price"] == 1.09
    await _ws(hass, hass_ws_client, type="larder/pack_open", device_id=ids[0])
    await hass.async_block_till_done()
    assert stock.prices["milch"]["price"] == 1.09
    assert stock.price_log.prices["milch"] == [{"day": today, "price": 1.09, "store": "Rewe", "package": "1 l"}]


async def test_files_are_sent_packed(hass, hass_client_no_auth) -> None:
    """7.46 (#499): 0.6 instead of 2.1 MB after an update."""
    await _setup(hass, "AAAA")
    version = json.loads((FRONTEND.parent / "manifest.json").read_text())["version"]
    client = await hass_client_no_auth()  # the page loads its files before it has a login
    url = f"/larder_files/{version}/larder-dashboard.js"
    packed = await client.get(url, headers={"Accept-Encoding": "gzip"})
    plain = await client.get(url, headers={"Accept-Encoding": "identity"})
    own = (FRONTEND / "larder-dashboard.js").read_bytes()
    assert packed.headers["Content-Encoding"] == "gzip" and packed.headers["Vary"] == "Accept-Encoding" and packed.content_type == "text/javascript"
    assert int(packed.headers["Content-Length"]) < len(own) / 2 and await packed.read() == own
    assert "Content-Encoding" not in plain.headers and await plain.read() == own
    # nothing but the files of the dashboard
    for name in ("nothing.js", "..%2Fconst.py", "..%2Fmanifest.json", "../const.py"):
        assert (await client.get(f"/larder_files/{version}/{name}")).status in (400, 404)
    assert (await client.get("/larder_files/0.0.1/larder-dashboard.js")).status == 404
