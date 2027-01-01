"""Block 145 (7.60, #514): lend containers and appliances."""

from __future__ import annotations

from datetime import date, timedelta

from pytest_homeassistant_custom_component.common import async_capture_events

from custom_components.larder.calendar import async_events
from custom_components.larder.const import DOMAIN
from custom_components.larder.cooking import stock_items
from custom_components.larder.expiry import collect_expiring
from custom_components.larder.lending import Lending, async_check_overdue, async_get_lending, is_lent
from custom_components.larder.recall import stock_items as recall_items
from custom_components.larder.tidy import stored_items
from custom_components.larder.voice import entries
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401


def _in(days: int) -> str:
    return (dt_util.now().date() + timedelta(days=days)).isoformat()


def _ids(hass: HomeAssistant, cc: str = "AAAA") -> tuple[str, str]:
    from custom_components.larder.devices import device_of
    from custom_components.larder.entries import entity_id_of

    return device_of(hass, cc).id, entity_id_of(hass, "text", cc, "content")


async def _fill(hass: HomeAssistant, entity: str, text: str) -> None:
    await hass.services.async_call("text", "set_value", {"entity_id": entity, "value": text}, blocking=True)
    await hass.async_block_till_done()


async def _lend(hass, client, **what):
    res = await _ws(hass, client, type="larder/lend", **what)
    await hass.async_block_till_done()
    return res


async def test_a_container_with_its_contents(hass: HomeAssistant, hass_ws_client) -> None:
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    await _setup(hass, "BBBB")
    device, text = _ids(hass)
    await _fill(hass, text, "Gulasch")
    assert "lent" not in hass.states.get(text).attributes and [i["content"] for i in stock_items(hass)] == ["Gulasch"]

    res = (await _lend(hass, hass_ws_client, device_id=device, to="  Oma  Erna ", until=_in(3)))["result"]
    (lent,) = res["lent"]
    assert (lent["kind"], lent["content"], lent["to"], lent["since"], lent["days"]) == ("container", "Gulasch", "Oma Erna", _in(0), 3)
    assert res["due"] == [] and res["names"] == ["Oma Erna"]
    assert hass.states.get(text).attributes["lent"] == {"to": "Oma Erna", "since": _in(0), "until": _in(3)}
    # no food at home – but a recall would still be told
    assert is_lent(hass, "AAAA") and stock_items(hass) == [] and stored_items(hass) == [] and not any(e["content"] for e in entries(hass))
    assert not any(i["content"] for i in collect_expiring(hass, None, include_undated=True)) and [i["content"] for i in recall_items(hass)] == ["Gulasch"]
    day = dt_util.now().date()
    assert [e.summary for e in await async_events(hass, day, day + timedelta(days=9)) if e.uid.startswith("lent-")][0].startswith("🤝 Zurück von Oma Erna: ")

    # the same call changes it; since stays
    res = (await _lend(hass, hass_ws_client, device_id=device, to="Oma Erna", until=None))["result"]
    assert "until" not in res["lent"][0] and res["lent"][0]["since"] == _in(0) and res["lent"][0]["days"] is None
    back = (await _ws(hass, hass_ws_client, type="larder/lend_back", device_id=device))["result"]
    await hass.async_block_till_done()
    assert back["was"] == {"to": "Oma Erna", "since": _in(0)} and back["lent"] == [] and back["names"] == ["Oma Erna"]
    assert "lent" not in hass.states.get(text).attributes and len(stock_items(hass)) == 1
    assert (await _ws(hass, hass_ws_client, type="larder/lend_back", device_id=device))["result"]["was"] is None


async def test_filled_again_is_back(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    device, text = _ids(hass)
    from custom_components.larder.journal import async_get_journal

    await _fill(hass, text, "Eis")
    await (await async_get_journal(hass)).async_flush()
    await _fill(hass, text, "")
    await (await async_get_journal(hass)).async_flush()
    await _lend(hass, hass_ws_client, device_id=device, to="Ben", since=_in(-5))
    assert hass.states.get(text).attributes["lent"]["to"] == "Ben"  # an empty one says so too
    await _fill(hass, text, "Suppe")
    await (await async_get_journal(hass)).async_flush()
    await hass.async_block_till_done()
    assert not is_lent(hass, "AAAA")


async def test_overdue_once(hass: HomeAssistant, hass_ws_client, hass_storage) -> None:
    await _setup(hass, "AAAA")
    device, text = _ids(hass)
    await _fill(hass, text, "Goulash")
    events = async_capture_events(hass, "larder_lent_overdue")
    await _lend(hass, hass_ws_client, device_id=device, to="Anna", since=_in(-9), until=_in(0))
    due = (await _ws(hass, hass_ws_client, type="larder/settings"))["result"]["lent_due"]
    assert due[0]["days"] == 0 and await async_check_overdue(hass) == 0  # today is the day, not late yet
    await _lend(hass, hass_ws_client, device_id=device, to="Anna", until=_in(-2))
    assert await async_check_overdue(hass) == 1 and await async_check_overdue(hass) == 0
    await hass.async_block_till_done()
    data = events[0].data
    assert (data["to"], data["content"], data["days_late"], data["device_id"]) == ("Anna", "Goulash", 2, device)
    assert data["message"].endswith("(Goulash) should have been back from Anna 2 days ago.")
    await _lend(hass, hass_ws_client, device_id=device, to="Anna", until=_in(-1))  # another day: told again
    assert await async_check_overdue(hass) == 1
    again = Lending(hass)
    await again.async_load()
    assert again.items == (await async_get_lending(hass)).items
    again._load_data({"lent": {"a": 5, "b": {"to": "x"}, "cc:C": {"to": "x", "since": "2027-01-01"}}})
    assert list(again.items) == ["cc:C"]


async def test_an_appliance(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    item = (await _ws(hass, hass_ws_client, type="larder/appliance_save", name="Drill"))["result"]["appliance"]
    res = (await _lend(hass, hass_ws_client, appliance_id=item["id"], to="Ben", since=_in(-4), until=_in(-1)))["result"]
    assert (res["due"][0]["kind"], res["due"][0]["name"]) == ("appliance", "Drill")
    (shown,) = (await _ws(hass, hass_ws_client, type="larder/appliances"))["result"]["appliances"]
    assert shown["lent"] == {"to": "Ben", "since": _in(-4), "until": _in(-1)}


async def test_refused(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    device, _text = _ids(hass)
    for wrong in ({"device_id": "nobody", "to": "x"}, {"appliance_id": "nobody", "to": "x"}, {"to": "x"}, {"device_id": device, "to": "  "}, {"device_id": device, "to": "x", "until": _in(-1)}):
        assert not (await _lend(hass, hass_ws_client, **wrong))["success"], wrong
    pack = (await _ws(hass, hass_ws_client, type="larder/create_items", kind="pack", items=[{"content": "Milk", "quantity": 1, "unit": "pieces"}]))["result"]["items"][0]["device_id"]
    await hass.async_block_till_done()
    assert not (await _lend(hass, hass_ws_client, device_id=pack, to="x"))["success"]  # given away is taken out
    item = (await _ws(hass, hass_ws_client, type="larder/appliance_save", name="Drill"))["result"]["appliance"]
    await _lend(hass, hass_ws_client, appliance_id=item["id"], to="Ben")
    await _lend(hass, hass_ws_client, device_id=device, to="Ben")
    await _ws(hass, hass_ws_client, type="larder/appliance_remove", appliance_id=item["id"])
    entry = next(e for e in hass.config_entries.async_entries(DOMAIN) if e.data.get("cc") == "AAAA")
    await hass.config_entries.async_remove(entry.entry_id)
    await hass.async_block_till_done()
    assert (await async_get_lending(hass)).items == {}


def test_dates() -> None:
    from custom_components.larder.lending import _day

    assert _day("2027-01-01T10:00:00") == date(2027, 1, 1) and _day("x") is None and _day(None) is None
