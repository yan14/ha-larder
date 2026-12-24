"""7.17 (Block 102): device triggers and conditions (#413), events (#414), preheat (#415), add_to_shopping_list (#430)."""

from datetime import timedelta
from pathlib import Path

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_get_device_automations
import yaml

from custom_components.larder.const import DOMAIN
from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.journal import async_get_journal
from custom_components.larder.plan import async_get_plan
from custom_components.larder.preheat import step_heat
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.stock_data import async_get_stock
from homeassistant.components import todo as ha_todo
from homeassistant.components.device_automation import DeviceAutomationType
from homeassistant.components.todo import TodoListEntityFeature
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import device_registry as dr
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .test_ai_estimate import _eid
from .test_block29 import ShopTodo, _list
from .test_block94 import _leisure, _packs
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401


def _device(hass, cc: str) -> str:
    return next(d.id for d in dr.async_get(hass).devices.values() if (DOMAIN, cc) in d.identifiers)


async def _settle(hass) -> None:
    await hass.async_block_till_done()
    await (await async_get_journal(hass)).async_flush()
    await hass.async_block_till_done()


async def _content(hass, cc, value) -> None:
    await hass.services.async_call("text", "set_value", {"entity_id": _eid(hass, "text", cc), "value": value}, blocking=True)
    await _settle(hass)


async def _best_before(hass, cc, days) -> None:
    day = (dt_util.now().date() + timedelta(days=days)).isoformat()
    await hass.services.async_call("date", "set_value", {"entity_id": _eid(hass, "date", cc), "date": day}, blocking=True)
    await hass.async_block_till_done()


async def _automation(hass, trigger: dict, condition: dict | None = None) -> list:
    calls: list = []
    name = f"larder_test_{trigger['type']}"
    hass.bus.async_listen(name, lambda e: calls.append(e.data))
    data = {k: f"{{{{ trigger.{k} | default('') }}}}" for k in ("product", "days_left", "type")}
    assert await async_setup_component(hass, "automation", {"automation": [{
        "alias": name,
        "triggers": [{"trigger": "device", "domain": DOMAIN, **trigger}],
        "conditions": [{"condition": "device", "domain": DOMAIN, **condition}] if condition else [],
        "actions": [{"event": name, "event_data": data}],
    }]})
    await hass.async_block_till_done()
    return calls


async def test_device_triggers_are_listed(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [{"content": "Milch", "quantity": 2, "unit": "pieces", "product": {}}], None)
    pack = next(p for p in __import__("custom_components.larder.stock", fromlist=["x"]).pack_entries(hass))
    for device_id, triggers, conditions in (
        (_device(hass, "AAAA"), {"expires", "emptied", "filled", "opened"}, {"is_empty", "expires_soon", "in_freezer"}),
        (pack["device_id"], {"expires", "emptied", "opened"}, {"expires_soon", "in_freezer"}),
    ):
        got = await async_get_device_automations(hass, DeviceAutomationType.TRIGGER, device_id)
        assert {t["type"] for t in got if t["domain"] == DOMAIN} == triggers
        got = await async_get_device_automations(hass, DeviceAutomationType.CONDITION, device_id)
        assert {t["type"] for t in got if t["domain"] == DOMAIN} == conditions
    # the form for the days, as the editor asks for it
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": "device_automation/trigger/capabilities", "trigger": {
        "platform": "device", "domain": DOMAIN, "device_id": _device(hass, "AAAA"), "type": "expires"}})
    fields = (await client.receive_json())["result"]["extra_fields"]
    assert fields[0]["name"] == "days" and fields[0]["default"] == 3


@pytest.mark.parametrize("wanted", ["filled", "emptied"])
async def test_filled_and_emptied(hass: HomeAssistant, wanted: str) -> None:
    await _setup(hass, "AAAA")
    await _settle(hass)
    calls = await _automation(hass, {"device_id": _device(hass, "AAAA"), "type": wanted})
    await _content(hass, "AAAA", "Lasagne")
    assert [c["product"] for c in calls] == (["Lasagne"] if wanted == "filled" else [])
    await _content(hass, "AAAA", "")
    assert [c["product"] for c in calls] == ["Lasagne"]


async def test_opened_and_used_up_pack(hass: HomeAssistant, hass_ws_client) -> None:
    from custom_components.larder.stock_view import pack_entries

    await _setup(hass, "AAAA")
    await _packs(hass, hass_ws_client, [{"content": "Milch", "quantity": 1, "unit": "pieces", "product": {}}], None)
    await _settle(hass)
    device_id = pack_entries(hass)[0]["device_id"]
    opened = await _automation(hass, {"device_id": device_id, "type": "opened"})
    from homeassistant.helpers.dispatcher import async_dispatcher_connect

    seen: list = []
    async_dispatcher_connect(hass, f"larder_happened_{device_id}", lambda what, details: seen.append(what))
    await hass.services.async_call(DOMAIN, "mark_opened", {"product": "Milch"}, blocking=True, return_response=True)
    await _settle(hass)
    assert [c["product"] for c in opened] == ["Milch"]
    await hass.services.async_call(DOMAIN, "take", {"product": "Milch"}, blocking=True, return_response=True)
    await _settle(hass)
    assert seen == ["opened", "emptied"]


async def test_expires_in_days(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    tz = dt_util.get_default_time_zone()
    day = dt_util.now().replace(hour=7, minute=0, second=0, microsecond=0) + timedelta(days=1)
    freezer.move_to(day)
    await _setup(hass, "AAAA")
    await _content(hass, "AAAA", "Suppe")
    await _best_before(hass, "AAAA", 3)
    calls = await _automation(hass, {"device_id": _device(hass, "AAAA"), "type": "expires", "days": 2},)

    async def morning(n):
        at = (day + timedelta(days=n)).astimezone(tz).replace(hour=8, second=1)
        freezer.move_to(at)
        async_fire_time_changed(hass, at)
        await hass.async_block_till_done()

    await morning(0)
    assert calls == []  # 3 days left
    await morning(1)
    assert [(c["product"], str(c["days_left"])) for c in calls] == [("Suppe", "2")]
    await morning(2)
    assert len(calls) == 1  # once
    await _best_before(hass, "AAAA", 2)  # new date; tomorrow only one day is left
    await morning(3)
    assert len(calls) == 2


async def test_conditions(hass: HomeAssistant) -> None:
    from custom_components.larder.device_condition import async_condition_from_config
    from homeassistant.helpers import area_registry as ar

    await _setup(hass, "AAAA")
    device_id = _device(hass, "AAAA")

    def is_(kind, **extra):
        return async_condition_from_config(hass, {"condition": "device", "domain": DOMAIN, "device_id": device_id, "type": kind, **extra})(hass, {})

    await _content(hass, "AAAA", "")
    assert is_("is_empty") and not is_("expires_soon") and not is_("in_freezer")
    await _content(hass, "AAAA", "Suppe")
    await _best_before(hass, "AAAA", 5)
    assert not is_("is_empty") and not is_("expires_soon") and is_("expires_soon", days=5)
    area = ar.async_get(hass).async_create("Gefrierschrank")
    dr.async_get(hass).async_update_device(device_id, area_id=area.id)
    assert is_("in_freezer")
    # in a real automation
    calls = await _automation(hass, {"device_id": device_id, "type": "emptied"}, {"device_id": device_id, "type": "in_freezer"})
    await _content(hass, "AAAA", "")
    assert len(calls) == 1


async def test_put_away_and_cooked_events(hass: HomeAssistant, hass_ws_client) -> None:
    put, cooked = [], []
    hass.bus.async_listen("larder_put_away", lambda e: put.append(e.data))
    hass.bus.async_listen("larder_cooked", lambda e: cooked.append(e.data))
    humidor, _bar = await _leisure(hass, hass_ws_client)
    await _settle(hass)
    put.clear()
    await _packs(hass, hass_ws_client, [{"content": "Nudeln", "quantity": 3, "unit": "pieces", "product": {"brand": "Barilla"}}], None)
    await _settle(hass)
    await _packs(hass, hass_ws_client, [{"content": "Zigarre", "quantity": 1, "unit": "pieces", "product": {}}], humidor.id)
    await _settle(hass)
    assert [(e["product"], e["count"], e["brand"], e["leisure"]) for e in put] == [("Nudeln", 3, "Barilla", False), ("Zigarre", 1, None, True)]
    assert put[1]["area"] == humidor.name and put[0]["who"]
    # taking and undoing is no putting away
    res = await hass.services.async_call(DOMAIN, "take", {"product": "Nudeln", "amount": 1}, blocking=True, return_response=True)
    await hass.services.async_call(DOMAIN, "undo", {"undo_id": res["undo_id"]}, blocking=True, return_response=True)
    await _settle(hass)
    assert len(put) == 2

    book = await async_get_recipe_book(hass)
    recipe = await book.async_save(title="Pasta", ingredients=["500 g Nudeln"], steps=["Kochen"])
    recipe_id = recipe["id"] if isinstance(recipe, dict) else recipe
    await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[], recipe_id=recipe_id, servings=4)
    await _ws(hass, hass_ws_client, type="larder/cook_done", device_ids=[], title="Reste-Idee")
    await hass.async_block_till_done()
    assert (cooked[0]["recipe"], cooked[0]["recipe_id"], cooked[0]["servings"]) == ("Pasta", recipe_id, 4) and cooked[0]["who"]
    assert (cooked[1]["recipe"], cooked[1]["recipe_id"]) == ("Reste-Idee", None)
    assert len(book.get(recipe_id)["cooked"]) == 1
    await async_get_plan(hass)


async def test_shopping_done_event(hass: HomeAssistant, hass_ws_client) -> None:
    done = []
    hass.bus.async_listen("larder_shopping_done", lambda e: done.append(e.data))
    await _setup(hass, "AAAA")
    res = await _ws(hass, hass_ws_client, type="larder/shopping_done", store="Rewe", count=4, total=23.456, request_id="r-1-abcdefgh")
    assert res["success"]
    await hass.async_block_till_done()
    assert (done[0]["store"], done[0]["count"], done[0]["total"]) == ("Rewe", 4, 23.46) and done[0]["who"]


@pytest.mark.parametrize(
    ("step", "heat"),
    [
        ("Backofen auf 180 °C Umluft vorheizen.", ("oven", 180, "fan")),
        ("Den Ofen auf 200 Grad Ober-/Unterhitze (180 Grad Umluft) vorheizen", ("oven", 200, "top_bottom")),
        ("Preheat the oven to 350°F.", ("oven", 175, None)),
        ("Bei 180–200 °C 20 Minuten backen", ("oven", 180, None)),
        ("Préchauffer le four à 210 °C, chaleur tournante", ("oven", 210, "fan")),
        ("Verwarm de oven voor op 190 °C hetelucht", ("oven", 190, "fan")),
        ("In der Heißluftfritteuse bei 190 °C 12 Minuten garen", ("airfryer", 190, None)),
        ("Im Ofen garen, bis die Kerntemperatur 58 °C beträgt", None),
        ("Öl auf 170 °C erhitzen", None),
        ("Backofen vorheizen", None),
        ("20 Minuten köcheln", None),
    ],
)
def test_step_heat(step: str, heat) -> None:
    got = step_heat(step)
    assert (got and (got["equipment"], got["temperature"], got["mode"])) == heat


async def test_preheat_runs_the_script(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    ran = []
    hass.bus.async_listen("heated", lambda e: ran.append(e.data))
    assert await async_setup_component(hass, "script", {"script": {"backofen": {"sequence": [
        {"event": "heated", "event_data": {"t": "{{ temperature }}", "m": "{{ mode }}", "r": "{{ recipe }}"}}]}}})
    book = await async_get_recipe_book(hass)
    recipe = await book.async_save(title="Pizza", ingredients=["Teig"], steps=["Backofen auf 250 °C Umluft vorheizen", "Belegen"])
    recipe_id = recipe["id"] if isinstance(recipe, dict) else recipe
    session = (await _ws(hass, hass_ws_client, type="larder/cooking_start", recipe_id=recipe_id))["result"]
    assert "heat" not in session["steps"][0]  # no script chosen
    res = await _ws(hass, hass_ws_client, type="larder/equipment_save", equipment=["oven"], scripts={"oven": "script.backofen", "grill": "script.x"})
    assert res["result"]["equipment_scripts"] == {"oven": "script.backofen"}
    session = (await _ws(hass, hass_ws_client, type="larder/cooking_start", recipe_id=recipe_id))["result"]
    assert session["steps"][0]["heat"] == {"equipment": "oven", "temperature": 250, "mode": "fan"} and "heat" not in session["steps"][1]
    assert (await _ws(hass, hass_ws_client, type="larder/cooking_heat", step=0))["success"]
    await hass.async_block_till_done()
    assert [(str(e["t"]), e["m"], e["r"]) for e in ran] == [("250", "fan", "Pizza")]
    assert (await _ws(hass, hass_ws_client, type="larder/cooking_heat", step=1))["error"]["code"] == "no_script"
    # saving without scripts (older page) keeps them; without the oven its script goes
    assert (await _ws(hass, hass_ws_client, type="larder/equipment_save", equipment=["oven", "grill"]))["result"]["equipment_scripts"] == {"oven": "script.backofen"}
    assert (await _ws(hass, hass_ws_client, type="larder/equipment_save", equipment=["grill"]))["result"]["equipment_scripts"] == {}


class NoteTodo(ShopTodo):
    _attr_supported_features = (
        TodoListEntityFeature.CREATE_TODO_ITEM | TodoListEntityFeature.UPDATE_TODO_ITEM | TodoListEntityFeature.SET_DESCRIPTION_ON_ITEM
        | TodoListEntityFeature.DELETE_TODO_ITEM
    )

    async def async_update_todo_item(self, item) -> None:
        for own in self._attr_todo_items:
            if own.uid == item.uid:
                own.summary, own.description = item.summary or own.summary, item.description
                own.status = item.status or own.status
        self.async_write_ha_state()


class PlainTodo(ShopTodo):
    async def async_update_todo_item(self, item) -> None:
        for own in self._attr_todo_items:
            if own.uid == item.uid:
                own.summary = item.summary or own.summary
        self.async_write_ha_state()


async def _add(hass, **data):
    return await hass.services.async_call(DOMAIN, "add_to_shopping_list", data, blocking=True, return_response=True)


async def test_add_to_shopping_list(hass: HomeAssistant, hass_ws_client, hass_admin_user, hass_read_only_user) -> None:
    humidor, _bar = await _leisure(hass, hass_ws_client)
    with pytest.raises(ServiceValidationError):
        await _add(hass, product="Milch")
    await _list(hass)
    genuss = NoteTodo("todo.genuss")
    await hass.data[ha_todo.DATA_COMPONENT].async_add_entities([genuss])
    await _options(hass, hass.config_entries.async_entries(DOMAIN)[0], todo_entity="todo.einkaufen")
    await (await async_get_estimator(hass)).async_update_settings({"todo_leisure": "todo.genuss"})
    await _packs(hass, hass_ws_client, [{"content": "Mint", "quantity": 1, "unit": "pieces", "product": {"brand": "Al Fakher", "package": "200 g"}}], humidor.id)

    res = await _add(hass, product="mint", grams=450, note="Summer evening")
    assert (res["list"], res["added"], res["already"], res["packs"]) == ("todo.genuss", True, False, 3)
    assert res["item"].startswith("Mint (Al Fakher") and "add_to_shopping_list" in res["features"] and res["api_version"] == 1
    item = genuss._attr_todo_items[0]
    assert item.description == "3× · Summer evening"
    # the same again: nothing; more: the amount goes up, the note stays; less: stays
    assert (await _add(hass, product="Mint", packs=3))["updated"] is False
    res = await _add(hass, product="Mint", packs=5)
    assert (res["added"], res["already"], res["updated"], res["packs"]) == (False, True, True, 5)
    assert genuss._attr_todo_items[0].description == "5× · Summer evening" and len(genuss._attr_todo_items) == 1
    assert (await _add(hass, product="Mint", packs=2))["packs"] == 5
    stock = await async_get_stock(hass)
    assert stock.tracked[item.summary.casefold()]["count"] == 5
    # another brand is another product; without a known size the grams are named
    res = await _add(hass, product="Mint", brand="Adalya", grams=50)
    assert res["added"] and res["item"] == "Mint (Adalya)" and genuss._attr_todo_items[1].description == "50 g"
    # unknown products: the default list, with `leisure` the Genuss list
    assert (await _add(hass, product="Milch"))["list"] == "todo.einkaufen"
    assert (await _add(hass, product="Kokoskohle", leisure=True))["list"] == "todo.genuss"
    # Genuss only for administrators
    for data in ({"product": "Mint"}, {"product": "Neu", "leisure": True}):
        with pytest.raises(Unauthorized):
            await hass.services.async_call(DOMAIN, "add_to_shopping_list", data, blocking=True, context=Context(user_id=hass_read_only_user.id))
    await hass.services.async_call(DOMAIN, "add_to_shopping_list", {"product": "Brot"}, blocking=True, context=Context(user_id=hass_read_only_user.id))


async def test_add_to_a_list_without_descriptions(hass: HomeAssistant) -> None:
    entry = await _setup(hass, "AAAA")
    await _list(hass)
    plain = PlainTodo("todo.plain")
    await hass.data[ha_todo.DATA_COMPONENT].async_add_entities([plain])
    await _options(hass, entry or hass.config_entries.async_entries(DOMAIN)[0], todo_entity="todo.plain")
    assert (await _add(hass, product="Reis", brand="Oryza", packs=2, note="Risotto"))["item"] == "Reis (2× · Risotto · Oryza)"
    res = await _add(hass, product="Reis", packs=4)
    assert res["updated"] and res["item"] == "Reis (4× · Risotto · Oryza)" == plain._attr_todo_items[0].summary
    assert (await _add(hass, product="Reis", brand="Oryza"))["already"]


def test_after_cooking_blueprint() -> None:
    class Loader(yaml.SafeLoader):
        pass

    Loader.add_constructor("!input", lambda loader, node: {"!input": loader.construct_scalar(node)})
    path = Path(__file__).parent.parent / "blueprints" / "automation" / "larder" / "after_cooking.yaml"
    data = yaml.load(path.read_text(encoding="utf-8"), Loader)  # noqa: S506 - own file, safe loader
    assert data["blueprint"]["source_url"].endswith("after_cooking.yaml") and data["triggers"][0]["event_type"] == "larder_cooked"
