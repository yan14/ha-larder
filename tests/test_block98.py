"""7.13 (Block 98, #387, #424, #425, #426): questions in the kitchen view, take by tag, Genuss list, mark_opened by name."""

from pathlib import Path

import pytest
import yaml

from custom_components.larder import voice_dialog
from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.shopping import shopping_list_for
from homeassistant.components import todo as ha_todo
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import ServiceValidationError

from .test_block29 import ShopTodo, _list
from .test_block94 import _leisure
from .test_disposable import _ws
from .test_recipes import _options, _setup, auto_enable_custom_integrations  # noqa: F401

BLUEPRINT = Path(__file__).parent.parent / "blueprints" / "automation" / "larder" / "tag_take.yaml"


class _Loader(yaml.SafeLoader):
    pass


_Loader.add_constructor("!input", lambda loader, node: {"!input": loader.construct_scalar(node)})


async def test_mark_opened_by_product_and_target(hass: HomeAssistant, hass_ws_client) -> None:
    humidor, bar = await _leisure(hass, hass_ws_client)
    res = await hass.services.async_call("larder", "mark_opened", {"product": "Al Fakher Mint", "days": 30}, blocking=True, return_response=True)
    assert res["product"] == "Al Fakher Mint" and res["already_open"] is False and res["date_entity_id"].startswith("date.")
    assert res["best_before"] and res["area_id"] in (humidor.id, bar.id)
    again = await hass.services.async_call("larder", "mark_opened", {"product": "Al Fakher Mint"}, blocking=True, return_response=True)
    assert again["already_open"] is True and again["device_id"] == res["device_id"]
    # narrowed to the other area: that pack is opened
    other = bar.id if res["area_id"] == humidor.id else humidor.id
    res2 = await hass.services.async_call("larder", "mark_opened", {"product": "Al Fakher Mint", "area_id": other, "days": 20}, blocking=True, return_response=True)
    assert res2["area_id"] == other and res2["already_open"] is False
    # by target, as before
    whisky = next(p for p in (await hass.services.async_call("larder", "get_stock", {"product": "Whisky"}, blocking=True, return_response=True))["products"])
    container = whisky["areas"][0]["containers"][0]
    assert container["date_entity_id"].startswith("date.") and container["device_id"] and container["opened"] is False and container["packs"] == 1
    by_target = await hass.services.async_call("larder", "mark_opened", {"entity_id": container["date_entity_id"], "days": 10}, blocking=True, return_response=True)
    assert container["date_entity_id"] in by_target
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call("larder", "mark_opened", {"product": "Gibt es nicht"}, blocking=True, return_response=True)
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call("larder", "mark_opened", {}, blocking=True, return_response=True)


async def test_mark_opened_leisure_only_for_admins(hass: HomeAssistant, hass_ws_client, hass_read_only_user) -> None:
    await _leisure(hass, hass_ws_client)
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(
            "larder", "mark_opened", {"product": "Whisky"}, blocking=True, return_response=True, context=Context(user_id=hass_read_only_user.id)
        )


async def test_take_says_what_is_left(hass: HomeAssistant, hass_ws_client) -> None:
    await _leisure(hass, hass_ws_client)
    res = await hass.services.async_call("larder", "take", {"product": "Al Fakher Mint"}, blocking=True, return_response=True)
    assert res["product"] == "Al Fakher Mint" and res["total_left"] == 2


def test_tag_take_blueprint() -> None:
    data = yaml.load(BLUEPRINT.read_text(encoding="utf-8"), Loader=_Loader)  # noqa: S506 - only !input
    inputs = data["blueprint"]["input"]
    assert {"tag_id", "product", "amount", "ask", "notify_action", "timeout", "question", "done", "missing"} <= set(inputs)
    assert data["triggers"][0] == {"trigger": "tag", "tag_id": {"!input": "tag_id"}}
    take = next(a for a in data["actions"] if a.get("action") == "larder.take")
    assert take["data"]["product"] == "{{ product }}" and take["response_variable"] == "taken"
    assert "total_left" in yaml.safe_dump(data["actions"])


async def test_genuss_shopping_list(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    food = await _list(hass)
    genuss = ShopTodo("todo.genuss")
    await hass.data[ha_todo.DATA_COMPONENT].async_add_entities([genuss])
    await _leisure(hass, hass_ws_client)
    entry = hass.config_entries.async_entries("larder")[0]
    await _options(hass, entry, todo_entity="todo.einkaufen")
    assert shopping_list_for(hass, "Whisky") == "todo.einkaufen"  # no Genuss list chosen
    await (await async_get_estimator(hass)).async_update_settings({"todo_leisure": "todo.genuss"})
    assert shopping_list_for(hass, "Whisky") == "todo.genuss" and shopping_list_for(hass, "Minztee") == "todo.einkaufen"
    # remembered when it is used up
    await hass.services.async_call("larder", "take", {"product": "Whisky"}, blocking=True, return_response=True)
    assert shopping_list_for(hass, "Whisky") == "todo.genuss"
    # the shopping page: the Genuss list only for those who may see it
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.genuss", "item": "Whisky"}, blocking=True)
    await hass.services.async_call("todo", "add_item", {"entity_id": "todo.einkaufen", "item": "Al Fakher Mint"}, blocking=True)
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]
    assert {i["summary"] for i in view["items"]} == {"Whisky", "Al Fakher Mint"}
    hass_admin_user.groups = []
    view = (await _ws(hass, hass_ws_client, type="larder/shopping_mode"))["result"]
    assert [i["summary"] for i in view["items"]] == [] and "todo.genuss" not in [li["entity_id"] for li in view["lists"]]
    assert food is not None


async def test_open_questions_answered_by_tap(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": "larder/voice_questions_subscribe"})
    assert (await client.receive_json())["success"]
    assert (await client.receive_json())["event"] == {"questions": []}
    ask = {"kind": "yes_no", "question": "Auf die Einkaufsliste?", "then": {"intent": "LarderAddToList", "slots": {"product": "Joghurt"}}}
    qid = voice_dialog.register_question(hass, ask, "de", None, None)
    event = (await client.receive_json())["event"]
    assert event["questions"][0]["id"] == qid and event["questions"][0]["question"] == "Auf die Einkaufsliste?"
    await client.send_json({"id": 2, "type": "larder/voice_question_answer", "question_id": qid, "answer": "no"})
    msgs = [await client.receive_json(), await client.receive_json()]
    result = next(m for m in msgs if m.get("id") == 2 and m.get("type") == "result")
    assert result["success"] and result["result"]["speech"] == ""
    await client.send_json({"id": 3, "type": "larder/voice_question_answer", "question_id": qid, "answer": "yes"})
    assert (await client.receive_json())["error"]["code"] == "question_gone"
    # a voice answer with a question and no satellite registers it
    out = await hass.services.async_call("larder", "voice", {"intent": "plan_add", "product": "Pizza", "day": "heute", "language": "de"}, blocking=True, return_response=True)
    assert "question_id" not in out or out["question_id"] in voice_dialog._questions(hass)
