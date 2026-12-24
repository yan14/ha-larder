"""Tests Block 106 (7.23): the interface for every area – stock, history, grams, event, undo from a push."""

import asyncio
from pathlib import Path

import pytest
from pytest_homeassistant_custom_component.common import async_mock_service
import yaml

from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.leisure_log import HISTORY_FIELDS, scope_of
from custom_components.larder.stock_view import pack_entries
from homeassistant.components.blueprint.models import Blueprint, BlueprintInputs
from homeassistant.core import Context, HomeAssistant, callback
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import area_registry as ar, device_registry as dr
from homeassistant.setup import async_setup_component

from .test_block94 import _leisure
from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401
from .test_stock import _packs

BLUEPRINTS = Path(__file__).parent.parent / "blueprints" / "automation" / "larder"


async def _call(hass, service, _context=None, **data):
    return await hass.services.async_call("larder", service, data, blocking=True, return_response=True, context=_context)


async def _house(hass, ws):
    """Genuss / Hobby from Block 94, plus a pantry with food, household and a container with coffee beans."""
    await _leisure(hass, ws)
    pantry = ar.async_get(hass).async_create("Küche")
    await _packs(hass, ws, [{"content": "Mehl", "quantity": 2, "unit": "pieces", "product": {"package": "1 kg"}}, {"content": "Kekse", "quantity": 1, "unit": "pieces"}], pantry.id)
    res = await _ws(hass, ws, type="larder/create_items", kind="household", items=[{"content": "Waschpulver", "quantity": 1, "unit": "pieces", "product": {"package": "2 kg"}}], area_id=pantry.id)
    assert res["success"]
    await hass.async_block_till_done()
    return pantry


async def _fill(hass, content, grams, unit="grams"):
    text = next(s.entity_id for s in hass.states.async_all("text") if s.entity_id.startswith("text.") and s.state in ("", "unknown") and "content" in s.entity_id or s.entity_id.endswith("inhalt"))
    base = text.split(".", 1)[1].rsplit("_", 1)[0]
    await hass.services.async_call("text", "set_value", {"entity_id": text, "value": content}, blocking=True)
    select = next(s.entity_id for s in hass.states.async_all("select") if s.entity_id.startswith(f"select.{base}") and "grams" in s.attributes["options"])
    await hass.services.async_call("select", "select_option", {"entity_id": select, "option": unit}, blocking=True)
    number = next(s.entity_id for s in hass.states.async_all("number") if s.entity_id.startswith(f"number.{base}"))
    await hass.services.async_call("number", "set_value", {"entity_id": number, "value": grams}, blocking=True)
    await hass.async_block_till_done()
    return number


async def test_get_stock_scope(hass: HomeAssistant, hass_ws_client) -> None:
    pantry = await _house(hass, hass_ws_client)
    await _fill(hass, "Kaffeebohnen", 500)
    old = await _call(hass, "get_stock")
    assert "scope" not in old and all("scope" not in p and "kind" not in p["areas"][0]["containers"][0] for p in old["products"])
    assert old["products"] == (await _call(hass, "get_stock", scope="leisure"))["products"]
    food = await _call(hass, "get_stock", scope="food")
    by = {p["product"]: p for p in food["products"]}
    assert food["scope"] == "food" and {"Mehl", "Kekse", "Kaffeebohnen"} <= set(by) and not {"Waschpulver", "Al Fakher Mint", "Whisky"} & set(by)
    assert by["Mehl"]["grams"] == 2000 and by["Mehl"]["scope"] == "food" and by["Mehl"]["areas"][0]["name"] == "Küche"
    beans = by["Kaffeebohnen"]["areas"][0]
    assert beans["grams"] == 500 and beans["containers"][0]["kind"] == "container"
    assert [p["product"] for p in (await _call(hass, "get_stock", scope="household"))["products"]] == ["Waschpulver"]
    everything = {p["product"]: p["scope"] for p in (await _call(hass, "get_stock", scope="all"))["products"]}
    assert everything["Al Fakher Mint"] == "leisure" and everything["Waschpulver"] == "household" and everything["Mehl"] == "food"
    assert {p["product"] for p in (await _call(hass, "get_stock", scope="all", area_id=pantry.id))["products"]} == {"Mehl", "Kekse", "Waschpulver"}


async def test_get_stock_and_history_admins_only(hass: HomeAssistant, hass_ws_client, hass_read_only_user) -> None:
    await _house(hass, hass_ws_client)
    for service in ("get_stock", "get_history"):
        with pytest.raises(Unauthorized):
            await _call(hass, service, Context(user_id=hass_read_only_user.id), scope="all")


async def test_get_history_scope(hass: HomeAssistant, hass_ws_client) -> None:
    await _house(hass, hass_ws_client)
    await _call(hass, "take", product="Al Fakher Mint", grams=10, note="Mix: A")
    await _call(hass, "take", product="Kekse", outcome="thrown")
    await _call(hass, "take", product="Waschpulver", grams=100)
    recipe = (await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Pfannkuchen", ingredients=["250 g Mehl"]))["result"]["recipe"]
    await _call(hass, "cooked", recipe=recipe["title"])
    old = await _call(hass, "get_history")
    assert [e["product"] for e in old["entries"]] == ["Al Fakher Mint"] and "scope" not in old and "scope" not in old["entries"][0]
    food = await _call(hass, "get_history", scope="food")
    assert [(e["product"], e["outcome"], e["grams"], e["note"]) for e in food["entries"]] == [("Mehl", "cooked", 250, "Pfannkuchen"), ("Kekse", "thrown", None, None)]
    assert all(set(HISTORY_FIELDS) <= set(e) and e["undo_id"] and "kind" not in e for e in food["entries"])
    everything = await _call(hass, "get_history", scope="all")
    assert [e["scope"] for e in everything["entries"]] == ["food", "household", "food", "leisure"] and everything["total"] == 4


async def test_take_grams_everywhere(hass: HomeAssistant, hass_ws_client, hass_read_only_user) -> None:
    await _house(hass, hass_ws_client)
    number = await _fill(hass, "Kaffeebohnen", 50)
    res = await _call(hass, "take", product="Mehl", grams=1200)
    assert (res["grams"], res["total_left"], res["emptied"]) == (1200, 800, True) and [c["grams"] for c in res["containers"]] in ([1200], [1000, 200])
    res = await _call(hass, "take", product="Kaffeebohnen", grams=18.5)
    assert (res["grams"], res["left"], res["unit"], res["total_left"]) == (18.5, 31.5, "g", 31.5) and float(hass.states.get(number).state) == 31.5
    # all or nothing
    with pytest.raises(ServiceValidationError) as err:
        await _call(hass, "take", product="Kaffeebohnen", grams=40, strict=True)
    assert err.value.translation_key == "not_enough" and float(hass.states.get(number).state) == 31.5
    # by its device, more than there is: the rest is named
    device = next(d.id for d in dr.async_get(hass).devices.values() if any("AAAA" in str(i) for i in d.identifiers))
    res = await _call(hass, "take", device_id=device, grams=40)
    assert (res["grams"], res["short"], res["emptied"], res["total_left"]) == (31.5, 8.5, True, 0)
    # nobody knows how much is in it, or it is not there
    for product, key in (("Kekse", "weights_need_net"), ("Einhorn", "not_in_stock")):
        with pytest.raises(ServiceValidationError) as err:
            await _call(hass, "take", product=product, grams=1)
        assert err.value.translation_key == key
    # everyone in the household, except out of Genuss / Hobby
    reader = Context(user_id=hass_read_only_user.id)
    assert (await _call(hass, "take", reader, product="Mehl", grams=100))["total_left"] == 700
    with pytest.raises(Unauthorized):
        await _call(hass, "take", reader, product="Al Fakher Mint", grams=1)
    with pytest.raises(Unauthorized):
        await _call(hass, "take", reader, product="Mehl", grams=1, user_id="somebody")


async def test_same_product_in_leisure_comes_from_there(hass: HomeAssistant, hass_ws_client) -> None:
    """As before 7.23: a mix maker never takes from the kitchen when the product is in Genuss / Hobby."""
    pantry = await _house(hass, hass_ws_client)
    await _packs(hass, hass_ws_client, [{"content": "Al Fakher Mint", "quantity": 1, "unit": "pieces", "best_before": "2027-01-01", "product": {"package": "200 g"}}], pantry.id)
    leisure = sum(p["count"] for p in pack_entries(hass) if p["content"] == "Al Fakher Mint" and p["area_id"] != pantry.id)
    res = await _call(hass, "take", product="Al Fakher Mint", grams=5000)
    assert res["grams"] == leisure * 200 and res["short"] == 5000 - leisure * 200
    assert [p["area_id"] for p in pack_entries(hass) if p["content"] == "Al Fakher Mint"] == [pantry.id]


async def test_minimum_by_amount_counts_for_takes(hass: HomeAssistant, hass_ws_client) -> None:
    await _house(hass, hass_ws_client)
    events = []
    hass.bus.async_listen("larder_running_low", callback(lambda e: events.append(e.data) if e.data.get("reason") == "amount" else None))
    await _ws(hass, hass_ws_client, type="larder/min_amount", content="Mehl", amount=1000)
    await _call(hass, "take", product="Mehl", grams=900)
    await hass.async_block_till_done()
    assert events == []
    await _call(hass, "take", product="Mehl", grams=300)
    await hass.async_block_till_done()
    assert [e["amount"] for e in events] == [800]


async def test_inventory_event(hass: HomeAssistant, hass_ws_client) -> None:
    await _house(hass, hass_ws_client)
    old, new = [], []
    hass.bus.async_listen("larder_stock_changed", callback(lambda e: old.append(e.data)))
    hass.bus.async_listen("larder_inventory_changed", callback(lambda e: new.append(e.data)))
    await _call(hass, "take", product="Mehl", grams=100)
    await hass.async_block_till_done()
    assert old == [] and new == []  # off by default
    await (await async_get_estimator(hass)).async_update_settings({"inventory_event": True})
    booked = await _call(hass, "take", product="Mehl", grams=100, note="Test")
    await _call(hass, "take", product="Waschpulver")
    await _call(hass, "take", product="Al Fakher Mint", grams=1)
    await hass.async_block_till_done()
    assert [(e["product"], e["scope"], e["reason"]) for e in new] == [("Mehl", "food", "take"), ("Waschpulver", "household", "take")]
    assert (new[0]["grams_before"], new[0]["grams_after"], new[0]["note"], new[0]["undo_id"]) == (1900, 1800, "Test", booked["undo_id"])
    assert [e["product"] for e in old] == ["Al Fakher Mint"] and set(new[0]) == set(old[0]) | {"scope"}
    await _call(hass, "undo", undo_id=booked["undo_id"])
    await hass.async_block_till_done()
    assert new[-1]["reason"] == "undo" and new[-1]["grams_after"] == 1900


def test_scope_of() -> None:
    assert [scope_of(k, a, {"bar"}) for k, a in (("pack", "bar"), ("pack", None), ("container", "x"), ("household", "x"), ("medicine", "x"), (None, "x"))] == [
        "leisure", "food", "food", "household", "medicine", "food",
    ]


async def _tap(hass, action, user_id):
    done = []
    off = hass.bus.async_listen("larder_notification_action_done", callback(lambda e: done.append(e.data)))
    hass.bus.async_fire("mobile_app_notification_action", {"action": action}, context=Context(user_id=user_id))
    await hass.async_block_till_done()
    off()
    return done[-1]


async def test_undo_from_the_push(hass: HomeAssistant, hass_ws_client, hass_read_only_user, hass_admin_user) -> None:
    await _house(hass, hass_ws_client)

    def flour() -> int:
        return sum(p["count"] for p in pack_entries(hass) if p["content"] == "Mehl")

    hass.config.language = "de"
    booked = await _call(hass, "take", product="Mehl", user_id=hass_read_only_user.id)
    action = booked["undo_action"]
    assert action == {"action": f"LARDER_UNDO_{booked['undo_id']}", "title": "↩ Rückgängig"} and flour() == 1
    assert (await _tap(hass, action["action"], None))["reason"] == "not_allowed" and flour() == 1
    done = await _tap(hass, action["action"], hass_read_only_user.id)
    assert (done["undone"], done["content"], done["user_id"]) == (True, "Mehl", hass_read_only_user.id) and flour() == 2
    assert (await _tap(hass, action["action"], hass_read_only_user.id))["reason"] == "already_undone"
    # somebody else's booking: only an administrator
    booked = await _call(hass, "take", product="Mehl")
    assert (await _tap(hass, booked["undo_action"]["action"], hass_read_only_user.id))["reason"] == "not_allowed"
    assert (await _tap(hass, booked["undo_action"]["action"], hass_admin_user.id))["undone"] is True
    # changed since
    booked = await _call(hass, "take", product="Mehl", user_id=hass_read_only_user.id)
    await _call(hass, "take", product="Mehl", grams=10)
    assert (await _tap(hass, booked["undo_action"]["action"], hass_read_only_user.id))["reason"] == "changed"
    assert (await _tap(hass, "LARDER_UNDO_abcdef123456", hass_admin_user.id))["reason"] == "not_found"


async def test_buttons_of_the_push_name_the_undo(hass: HomeAssistant, hass_ws_client, hass_read_only_user) -> None:
    await _house(hass, hass_ws_client)
    pack = next(p for p in pack_entries(hass) if p["content"] == "Mehl")
    done = await _tap(hass, f"LARDER_THROWN_{pack['cc']}", hass_read_only_user.id)
    assert done["what"] == "THROWN" and (await _tap(hass, done["undo_action"]["action"], hass_read_only_user.id))["undone"] is True
    assert next(p for p in pack_entries(hass) if p["content"] == "Mehl")["count"] == 2


async def test_undo_a_whole_dish(hass: HomeAssistant, hass_ws_client) -> None:
    pantry = await _house(hass, hass_ws_client)
    await _packs(hass, hass_ws_client, [{"content": "Zucker", "quantity": 1, "unit": "pieces", "product": {"package": "1 kg"}}], pantry.id)
    cooked = []
    hass.bus.async_listen("larder_cooked", callback(lambda e: cooked.append(e.data)))
    await _ws(hass, hass_ws_client, type="larder/recipe_save", title="Kuchen", ingredients=["250 g Mehl", "100 g Zucker"])

    async def grams() -> dict[str, float]:
        return {p["product"]: p["grams"] for p in (await _call(hass, "get_stock", scope="food"))["products"] if p["product"] in ("Mehl", "Zucker")}

    res = await _call(hass, "cooked", recipe="Kuchen")
    assert await grams() == {"Mehl": 1750, "Zucker": 900} and cooked[0]["undo_id"] == res["undo_id"]
    # one of them changed since: nothing is undone
    extra = await _call(hass, "take", product="Zucker", grams=50)
    with pytest.raises(Exception, match="."):
        await _call(hass, "undo", undo_id=res["undo_id"])
    assert await grams() == {"Mehl": 1750, "Zucker": 850}
    await _call(hass, "undo", undo_id=extra["undo_id"])
    back = await _call(hass, "undo", undo_id=res["undo_id"])
    assert back["count"] == 2 and sorted(back["products"]) == ["Mehl", "Zucker"] and await grams() == {"Mehl": 2000, "Zucker": 1000}


class _Loader(yaml.SafeLoader):
    pass


async def _automation(hass, name, **inputs):
    from homeassistant.components.automation.config import AUTOMATION_BLUEPRINT_SCHEMA
    from homeassistant.util.yaml import parse_yaml

    blueprint = Blueprint(parse_yaml((BLUEPRINTS / name).read_text(encoding="utf-8")), expected_domain="automation", schema=AUTOMATION_BLUEPRINT_SCHEMA)
    filled = BlueprintInputs(blueprint, {"use_blueprint": {"path": name, "input": inputs}})
    filled.validate()
    assert await async_setup_component(hass, "automation", {"automation": {"alias": "Test", **{k: v for k, v in filled.async_substitute().items() if k != "blueprint"}}})
    await hass.async_block_till_done()


async def _until(what) -> None:
    """The automation waits for a tap, so `async_block_till_done` would never return."""
    async with asyncio.timeout(10):
        while not what():
            await asyncio.sleep(0.01)


async def test_tag_blueprint_with_undo(hass: HomeAssistant, hass_ws_client, hass_read_only_user) -> None:
    """Scan, "Yes", confirmation, "Undo" (before 7.23 the blueprint stopped with an error right after the scan)."""
    await _house(hass, hass_ws_client)
    pushes = async_mock_service(hass, "notify", "mobile_app_anna")
    await _automation(hass, "tag_take.yaml", tag_id="t1", product="Mehl", notify_action="notify.mobile_app_anna")
    anna = Context(user_id=hass_read_only_user.id)

    def tap(action: str) -> None:
        hass.bus.async_fire("mobile_app_notification_action", {"action": action}, context=Context(user_id=hass_read_only_user.id))

    hass.bus.async_fire("tag_scanned", {"tag_id": "t1", "device_id": None}, context=anna)
    await _until(lambda: len(pushes) == 1)
    assert pushes[0].data["message"] == "Take 1× Mehl?"
    await asyncio.sleep(0.05)
    tap(pushes[0].data["data"]["actions"][0]["action"])
    await _until(lambda: len(pushes) == 2)
    assert pushes[1].data["message"] == "Mehl taken – 1 left."
    await asyncio.sleep(0.05)
    tap(pushes[1].data["data"]["actions"][0]["action"])
    await _until(lambda: len(pushes) == 3)
    assert pushes[2].data["message"] == "Mehl is back in stock." and pushes[2].data["data"]["tag"] == pushes[0].data["data"]["tag"]
    record = (await _ws(hass, hass_ws_client, type="larder/journal"))["result"]["records"][0]
    assert record["user_id"] == hass_read_only_user.id and record["undone"]


async def test_appliance_blueprint(hass: HomeAssistant, hass_ws_client) -> None:
    await _house(hass, hass_ws_client)
    await _fill(hass, "Kaffeebohnen", 500)
    pushes = async_mock_service(hass, "notify", "mobile_app_anna")
    hass.states.async_set("sensor.coffee", "brewing")
    await _automation(
        hass, "appliance_take.yaml", trigger=[{"trigger": "state", "entity_id": "sensor.coffee", "from": "brewing", "to": "idle"}],
        product="Kaffeebohnen", amount=18, note="Espresso", notify_action="notify.mobile_app_anna",
    )
    hass.states.async_set("sensor.coffee", "idle")
    await hass.async_block_till_done()
    entry = (await _call(hass, "get_history", scope="food"))["entries"][0]
    assert (entry["product"], entry["grams"], entry["note"]) == ("Kaffeebohnen", 18, "Espresso")
    assert pushes[0].data["message"] == "Kaffeebohnen taken – 482.0 g left." and pushes[0].data["data"]["actions"][0]["action"].startswith("LARDER_UNDO_")


async def test_grams_do_not_need_a_name(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    with pytest.raises(ServiceValidationError):
        await _call(hass, "take", grams=5)
