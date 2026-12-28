"""7.45 (Block 130, #53): several people – who put it away, reminders only for them, figures. Own feature, off by default."""

from pathlib import Path

import pytest

from custom_components.larder.const import DOMAIN
from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.journal import async_get_journal, journal_scope
from custom_components.larder.people import async_get_people, async_share_out
from custom_components.larder.stock_view import pack_entries
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

from . import test_daily_summary as daily
from .test_block102 import _best_before, _content, _device, _settle
from .test_block129 import _setup
from .test_disposable import _ws
from .test_recipes import auto_enable_custom_integrations  # noqa: F401


async def _on(hass, on: bool = True):
    (await async_get_estimator(hass)).feature_people = on
    return await async_get_people(hass) if on else None


async def _users(hass, *names: str):
    return [await hass.auth.async_create_user(n, group_ids=["system-admin"]) for n in names]


async def _fill(hass, cc: str, content: str, user=None, days: int = 1) -> None:
    with journal_scope("added" if content else "eaten", user.id if user else None):
        await _content(hass, cc, content)
    if content:
        await _best_before(hass, cc, days)
    await _settle(hass)


async def _pack(hass, name: str, count: int, user=None, area=None) -> str:
    from custom_components.larder.disposable import async_create_items

    with journal_scope("added", user.id if user else None):
        (made,) = await async_create_items(hass, "pack", [{"content": name, "quantity": count, "unit": "pieces", "product": {}}], area, None)
    await _settle(hass)
    return made["cc"]


async def _info(hass, hass_ws_client, **what) -> dict:
    return (await _ws(hass, hass_ws_client, type="larder/people_info", **what))["result"]


async def _expiring(hass, **data) -> dict:
    return await hass.services.async_call(DOMAIN, "get_expiring", {"days": 3, **data}, blocking=True, return_response=True)


# ----- off: nothing of it -----


async def test_off_means_nothing(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    (yan,) = await _users(hass, "Yan")
    for command, more in (("people", {}), ("people_me", {"left_out": True}), ("people_set", {"stats": True}), ("people_info", {"content": "Lachs"})):
        assert (await _ws(hass, hass_ws_client, type=f"larder/{command}", **more))["error"]["code"] == "feature_off"
    await _fill(hass, "AAAA", "Lachs", yan)
    assert "people" not in hass.data[DOMAIN]
    answer = await _expiring(hass)
    assert "pushes" not in answer and answer["count"] == 1
    # asked for, but switched off: everything to everybody
    (push,) = (await _expiring(hass, targets=["notify.a"]))["pushes"]
    assert push["target"] == "notify.a" and push["count"] == 1 and "people" not in hass.data[DOMAIN]


# ----- who -----


async def test_who_put_it_away_and_took_it(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    yan, anna = await _users(hass, "Yan", "Anna")
    await _on(hass)
    await _fill(hass, "AAAA", "Lachs", yan)
    info = await _info(hass, hass_ws_client, device_id=_device(hass, "AAAA"))
    assert info["put_away"]["who"] == ["Yan"] and not info["put_away"]["unknown"]
    assert [(b["kind"], b["who"]) for b in info["bookings"]] == [("added", "Yan")]
    await _fill(hass, "AAAA", "", anna)
    info = await _info(hass, hass_ws_client, device_id=_device(hass, "AAAA"))
    assert info["put_away"] is None and info["bookings"][0]["who"] == "Anna"
    # nobody known: an automation, a speaker
    await _fill(hass, "AAAA", "Lachs")
    info = await _info(hass, hass_ws_client, content="lachs")
    assert [b["who"] for b in info["bookings"]] == [None, "Anna", "Yan"]
    info = await _info(hass, hass_ws_client, device_id=_device(hass, "AAAA"))
    assert info["put_away"]["who"] == [] and info["put_away"]["unknown"]


async def test_joined_moved_undone(hass: HomeAssistant) -> None:
    await _setup(hass, "AAAA")
    yan, anna = await _users(hass, "Yan", "Anna")
    people = await _on(hass)
    cc = await _pack(hass, "Reis", 2, yan)
    assert people.owners(cc)["by"] == [yan.id]
    device = next(p["device_id"] for p in pack_entries(hass) if p["cc"] == cc)
    # more of it by somebody else: it concerns both
    number = er.async_get(hass).async_get_entity_id("number", DOMAIN, f"{cc}_portions")
    with journal_scope("added", anna.id):
        await hass.services.async_call("number", "set_value", {"entity_id": number, "value": 5}, blocking=True)
    await _settle(hass)
    assert people.owners(cc)["by"] == [yan.id, anna.id]
    journal = await async_get_journal(hass)
    await journal.async_undo(journal.records[-1]["id"])
    assert people.owners(cc)["by"] == [yan.id]
    # moved to another area by Anna: still Yan's
    cellar = ar.async_get(hass).async_get_or_create("Cellar")
    with journal_scope(None, anna.id):
        dr.async_get(hass).async_update_device(device, area_id=cellar.id)
    await _settle(hass)
    assert people.owners(cc)["by"] == [yan.id]
    # used up and undone: it comes back with a new code, and is still Yan's
    res = await hass.services.async_call(DOMAIN, "take", {"product": "Reis", "amount": 2}, blocking=True, return_response=True)
    await _settle(hass)
    assert people.owners(cc) is None
    await hass.services.async_call(DOMAIN, "undo", {"undo_id": res["undo_id"]}, blocking=True, return_response=True)
    await _settle(hass)
    back = next(p["cc"] for p in pack_entries(hass) if p["content"] == "Reis")
    assert people.owners(back)["by"] == [yan.id]
    # undoing what put it there leaves nothing behind
    moved = next(r for r in journal.records if r["kind"] == "moved")
    await journal.async_undo(moved["id"])
    first = next(r for r in journal.records if r["kind"] == "added" and not r.get("undone") and r["content"] == "Reis")
    await journal.async_undo(first["id"])
    assert not [e for e in people.entries.values() if e["content"] == "Reis" and not e.get("gone")]


async def test_split_keeps_the_person(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass)
    yan, anna = await _users(hass, "Yan", "Anna")
    people = await _on(hass)
    cc = await _pack(hass, "Nudeln", 4, yan)
    device = next(p["device_id"] for p in pack_entries(hass) if p["cc"] == cc)
    cellar = ar.async_get(hass).async_get_or_create("Cellar")
    with journal_scope(None, anna.id):
        res = await _ws(hass, hass_ws_client, type="larder/pack_move", device_id=device, count=1, area_id=cellar.id, compartment="")
    assert res["success"], res
    await _settle(hass)
    packs = [p for p in pack_entries(hass) if p["content"] == "Nudeln"]
    assert len(packs) == 2 and all(people.owners(p["cc"])["by"] == [yan.id] for p in packs)


async def test_switched_on_later_and_off_between(hass: HomeAssistant) -> None:
    await _setup(hass, "AAAA", "BBBB")
    yan, anna = await _users(hass, "Yan", "Anna")
    await _fill(hass, "AAAA", "Lachs", yan)
    people = await _on(hass)
    assert people.owners("AAAA")["by"] == [yan.id]  # from the journal of the last 30 days
    await _on(hass, False)
    await _fill(hass, "AAAA", "", yan)
    await _fill(hass, "AAAA", "Lachs", anna)
    assert people.entries["AAAA"]["by"] == [yan.id]  # nothing noted while it is off
    assert (await _on(hass)).owners("AAAA")["by"] == [anna.id]


async def test_leisure_stays_hidden(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token) -> None:
    await _setup(hass)
    (yan,) = await _users(hass, "Yan")
    people = await _on(hass)
    people.set_stats(True)
    area = ar.async_get(hass).async_get_or_create("Humidor")
    await _ws(hass, hass_ws_client, type="larder/area_scope_set", area_id=area.id, scope="leisure")
    cc = await _pack(hass, "Zigarren", 2, yan, area.id)
    device = next(p["device_id"] for p in pack_entries(hass) if p["cc"] == cc)
    assert (await _info(hass, hass_ws_client, device_id=device))["put_away"]["who"] == ["Yan"]
    other = await hass_ws_client(hass, hass_read_only_access_token)
    for i, what in enumerate(({"device_id": device}, {"content": "Zigarren"}), 1):
        await other.send_json({"id": i, "type": "larder/people_info", **what})
        assert (await other.receive_json())["result"] == {"put_away": None, "bookings": []}
    assert people.months == {}  # and in no figures


# ----- not named, shared accounts -----


async def test_not_named(hass: HomeAssistant, hass_ws_client, hass_admin_user, hass_read_only_access_token, hass_read_only_user) -> None:
    await _setup(hass, "AAAA", "BBBB")
    people = await _on(hass)
    people.set_stats(True)
    anna = hass_read_only_user
    await _fill(hass, "AAAA", "Lachs", anna)
    client = await hass_ws_client(hass, hass_read_only_access_token)
    await client.send_json({"id": 1, "type": "larder/people_me", "left_out": True})
    mine = (await client.receive_json())["result"]
    assert mine["left_out"] and "people" not in mine and "phones" not in mine
    assert people.entries["AAAA"]["by"] == [None] and anna.id not in str(people.months) and anna.id not in str(people._counted)
    await _fill(hass, "BBBB", "Suppe", anna)
    assert people.entries["BBBB"]["by"] == [None]
    journal = (await _ws(hass, hass_ws_client, type="larder/journal"))["result"]
    assert len(journal["records"]) == 2 and all(r["user"] is None for r in journal["records"]) and journal["users"] == []
    assert (await _ws(hass, hass_ws_client, type="larder/journal", user_id=anna.id))["result"]["records"] == []
    # their own journal still shows it, and it can still be undone
    await client.send_json({"id": 2, "type": "larder/journal"})
    assert (await client.receive_json())["result"]["records"][0]["user"] == anna.name
    # nobody else takes it back
    res = await _ws(hass, hass_ws_client, type="larder/people_set", user_id=anna.id, person={"left_out": False})
    assert res["error"]["code"] == "invalid_format"
    await client.send_json({"id": 3, "type": "larder/people_set", "stats": False})
    assert (await client.receive_json())["error"]["code"] == "unauthorized"


async def test_shared_tablet_and_figures(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA", "BBBB")
    yan, anna, tablet = await _users(hass, "Yan", "anna", "Tablet")
    people = await _on(hass)
    await _fill(hass, "BBBB", "Suppe", yan)
    assert (await _ws(hass, hass_ws_client, type="larder/people"))["result"]["stats"] == {"on": False, "since": None}
    assert people.months == {}
    await _ws(hass, hass_ws_client, type="larder/people_set", stats=True)
    await _fill(hass, "AAAA", "Lachs", yan)
    await _fill(hass, "AAAA", "", yan)
    await _fill(hass, "AAAA", "Lachs", tablet)
    await _fill(hass, "BBBB", "", anna)
    await _fill(hass, "BBBB", "Suppe")
    res = (await _ws(hass, hass_ws_client, type="larder/people_set", user_id=tablet.id, person={"shared": True}))["result"]
    assert next(p for p in res["people"] if p["user_id"] == tablet.id)["shared"]
    (month,) = res["stats"]["months"]
    assert month["month"] == dt_util.now().strftime("%Y-%m") and res["stats"]["since"] == dt_util.now().date().isoformat()
    # by the alphabet, not by who did more; the tablet and the automation are one "unknown"
    assert [(p["name"], p["put_away"], p["used"], p["thrown"]) for p in month["people"]] == [("anna", 0, 1, 0), ("Yan", 1, 1, 0), (None, 2, 0, 0)]
    journal = await async_get_journal(hass)
    await journal.async_undo(journal.records[-1]["id"])
    assert people.months[month["month"]][""]["put_away"] == 0  # the tablet has its own row until it is shown


async def test_kept_over_a_restart(hass: HomeAssistant, hass_storage) -> None:
    hass_storage["larder.people"] = {"version": 1, "key": "larder.people", "data": {"persons": {"u": {"shared": True}, "x": 5}, "entries": {"AAAA": {"by": "nonsense"}}, "stats_on": True, "months": None, "seen": [1, "a"]}}
    await _setup(hass, "AAAA")
    (yan,) = await _users(hass, "Yan")
    (await async_get_estimator(hass)).feature_people = True
    # the first booking after a start is counted too
    await _fill(hass, "AAAA", "Lachs", yan)
    people = await async_get_people(hass)
    assert people.persons == {"u": {"shared": True}} and people.owners("AAAA")["by"] == [yan.id]
    assert next(iter(people.months.values())) == {yan.id: {"put_away": 1}}


# ----- reminders -----


async def _phones(hass, people, yan, anna) -> dict:
    calls = daily._notify(hass, "mobile_app_yans_iphone", "mobile_app_anna", "familie")
    # Yan's phone comes from his person entity, Anna's was chosen
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    entry = MockConfigEntry(domain="mobile_app")
    entry.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(config_entry_id=entry.entry_id, identifiers={("mobile_app", "1")}, name="Yans iPhone")
    tracker = er.async_get(hass).async_get_or_create("device_tracker", "mobile_app", "1", device_id=device.id)
    hass.states.async_set("person.yan", "home", {"user_id": yan.id, "device_trackers": [tracker.entity_id]})
    people.set_person(anna.id, None, "notify.mobile_app_anna")
    return calls


async def test_only_whom_it_concerns(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA", "BBBB", "CCCC")
    yan, anna = await _users(hass, "Yan", "Anna")
    people = await _on(hass)
    await _phones(hass, people, yan, anna)
    await _fill(hass, "AAAA", "Lachs", yan)
    await _fill(hass, "BBBB", "Suppe", anna)
    await _fill(hass, "CCCC", "Gouda")
    answer = await _expiring(hass, targets=["notify.mobile_app_yans_iphone", "notify.familie"])
    got = {p["target"]: ([i["content"] for i in p["items"]], p["everyone"]) for p in answer["pushes"]}
    assert got == {"notify.mobile_app_yans_iphone": (["Lachs", "Gouda"], True), "notify.familie": (["Gouda"], True), "notify.mobile_app_anna": (["Suppe"], False)}
    assert answer["count"] == 3 and "Suppe" not in answer["pushes"][0]["summary"] and "Lachs" in answer["pushes"][0]["summary_short"]
    # no phone: everybody hears of it, nothing gets lost
    people.set_person(anna.id, None, "none")
    shares = await async_share_out(hass, answer["items"], ["notify.familie"])
    assert {t: [i["content"] for i in items] for t, _all, items in shares}["notify.familie"] == ["Suppe", "Gouda"]
    # the content was changed without a booking of its own: not Yan's any more
    people.entries["AAAA"]["content"] = "Forelle"
    assert people.owners("AAAA") is None


@pytest.mark.parametrize("item_pushes", [False, True])
async def test_daily_summary(hass: HomeAssistant, blueprint, freezer, item_pushes: bool) -> None:
    await _setup(hass, "AAAA", "BBBB", "CCCC")
    yan, anna = await _users(hass, "Yan", "Anna")
    people = await _on(hass)
    calls = await _phones(hass, people, yan, anna)
    await daily._at(hass, freezer, "06:00:00", days=1)
    await _fill(hass, "AAAA", "Lachs", yan)
    await _fill(hass, "BBBB", "Suppe", anna)
    await _fill(hass, "CCCC", "Gouda")
    await daily._automation(hass, notify_action="notify.mobile_app_yans_iphone", personal=True, item_pushes=item_pushes)
    await daily._at(hass, freezer, "08:00:00")
    his = [c["message"] for c in calls["mobile_app_yans_iphone"]]
    (hers,) = calls["mobile_app_anna"]
    assert "Suppe" in hers["message"] and "Lachs" not in hers["message"] and "Gouda" not in hers["message"]
    assert len(his) == (2 if item_pushes else 1) and "Lachs" in " ".join(his) and "Gouda" in " ".join(his) and "Suppe" not in " ".join(his)
    assert (hers["data"]["actions"][0]["action"] == "LARDER_EATEN_BBBB") is item_pushes


blueprint = daily.blueprint


async def test_opened_reminder(hass: HomeAssistant, blueprint, freezer, monkeypatch) -> None:
    import shutil

    from homeassistant.setup import async_setup_component

    path = Path(__file__).parents[1] / "blueprints/automation/larder/opened_reminder.yaml"
    shutil.copy(path, hass.config.path("blueprints/automation/larder", path.name))
    await _setup(hass, "AAAA", "BBBB")
    yan, anna = await _users(hass, "Yan", "Anna")
    people = await _on(hass)
    calls = await _phones(hass, people, yan, anna)
    await daily._at(hass, freezer, "06:00:00", days=1)
    await _fill(hass, "AAAA", "Milch", anna, 2)
    await _fill(hass, "BBBB", "Pesto", None, 2)
    for cc in ("AAAA", "BBBB"):
        await hass.services.async_call(DOMAIN, "mark_opened", {"days": 1, "entity_id": er.async_get(hass).async_get_entity_id("date", DOMAIN, f"{cc}_best_before")}, blocking=True)
    await _settle(hass)
    weekday = dt_util.now().strftime("%a").lower()
    assert await async_setup_component(hass, "automation", {"automation": {"alias": "o", "use_blueprint": {"path": "larder/opened_reminder.yaml", "input": {
        "notify_action": "notify.mobile_app_yans_iphone", "weekday": weekday, "send_time": "08:00:00", "personal": True}}}})
    await hass.async_block_till_done()
    await daily._at(hass, freezer, "08:00:00")
    (his,), (hers,) = calls["mobile_app_yans_iphone"], calls["mobile_app_anna"]
    assert "Pesto" in his["message"] and "Milch" not in his["message"]
    assert "Milch" in hers["message"] and "Pesto" not in hers["message"]
