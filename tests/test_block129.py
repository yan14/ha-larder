"""7.44 (Block 129, #268): print a label when putting away – own feature, off by default."""

from datetime import timedelta
import io
from pathlib import Path
import shutil

from PIL import Image
import pytest
from pytest_homeassistant_custom_component.common import async_fire_time_changed
import yaml

from custom_components.larder.const import DOMAIN
from custom_components.larder.estimate import async_get_estimator
from custom_components.larder.label_picture import SIZES, LabelText, render_label
from custom_components.larder.label_print import async_get_printer, label_details
from custom_components.larder.labels import _format_date
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import area_registry as ar
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

from .test_block94 import _packs
from .test_block102 import _best_before, _content, _device, _settle
from .test_disposable import _ws
from .test_recipes import _setup as _one, auto_enable_custom_integrations  # noqa: F401

BLUEPRINT = Path(__file__).parent.parent / "blueprints/automation/larder/print_label.yaml"


async def _setup(hass, *codes: str) -> None:
    for cc in codes or ("ZZZZ",):
        await _one(hass, cc)
    await _settle(hass)


def _data(hass, name: str) -> list:
    seen: list = []
    hass.bus.async_listen(name, callback(lambda e: seen.append(e.data)))
    return seen


async def _on(hass, on: bool = True, **settings) -> list:
    (await async_get_estimator(hass)).feature_label_print = on
    printed = _data(hass, "larder_label_print")
    if on:
        await (await async_get_printer(hass)).async_set(settings)
    return printed


async def _later(hass, seconds: float = 2) -> None:
    await _settle(hass)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=seconds))
    await hass.async_block_till_done()


async def _undated(hass) -> None:
    for _round in range(6):
        await _later(hass, 4)


async def _listen(hass, hass_ws_client):
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": "larder/label_print_subscribe"})
    return client, await client.receive_json()


async def _next(client) -> dict:
    return (await client.receive_json(timeout=2))["event"]


async def _now(client, msg_id: int, **values) -> dict:
    await client.send_json({"id": msg_id, "type": "larder/label_print_now", **values})
    while (msg := await client.receive_json(timeout=2)).get("type") != "result":
        pass
    return msg


# ----- the picture -----


@pytest.mark.parametrize("size", SIZES)
@pytest.mark.parametrize("text", [
    LabelText("Lachs"),
    LabelText("Hähnchenbrustfilet Süßkartoffel-Auflauf 🥕 nach Omas Art mit extra viel Soße für den Winter", ("Verbrauchen bis 28.12.2026", "Eingelagert 28.12.2026", "Gefrierschrank · Schublade 2"), "homeassistant://navigate/larder?cc=01J9ZK3Q8W"),
    LabelText("Donaudampfschifffahrtsgesellschaftskapitänsmützenaufbewahrungsdose", ("À consommer jusqu'au 28/12/2026",)),
    LabelText("🥕"),
])
def test_picture(size: str, text: LabelText) -> None:
    picture = Image.open(io.BytesIO(render_label(text, size)))
    assert picture.size == SIZES[size][2:] and picture.mode == "1"
    if text.lines:
        assert picture.convert("L").getextrema() == (0, 255)
        # nothing touches the right edge: a printer would cut it off
        assert picture.convert("L").crop((picture.width - 4, 0, picture.width, picture.height)).getextrema() == (255, 255)


# ----- off: nothing of it -----


async def test_off_means_nothing(hass: HomeAssistant, hass_ws_client, hass_client) -> None:
    await _setup(hass, "AAAA")
    printed = await _on(hass, False)
    for command in ("info", "set", "subscribe"):
        assert (await _ws(hass, hass_ws_client, type=f"larder/label_print_{command}"))["error"]["code"] == "feature_off"
    client = await hass_ws_client(hass)
    answer = await _now(client, 1, test=True)
    assert answer["error"]["code"] == "feature_off"
    await _content(hass, "AAAA", "Lachs")
    await _later(hass)
    assert printed == [] and "label_print" not in hass.data[DOMAIN]
    assert (await (await hass_client()).get("/api/larder/label_print/AAAA.png")).status == 404


# ----- right away -----


async def test_auto(hass: HomeAssistant, hass_ws_client, hass_client_no_auth) -> None:
    await _setup(hass, "AAAA", "BBBB")
    printed = await _on(hass, mode="auto")
    client, ok = await _listen(hass, hass_ws_client)
    assert ok["success"]
    await _content(hass, "AAAA", "Lachs")
    await _later(hass)
    assert printed == []  # the date may still be estimated: it waits a little
    await _best_before(hass, "AAAA", 60)
    await _later(hass, 4)
    assert [(e["product"], e["reason"], e["test"], e["kind"], e["device_id"]) for e in printed] == [("Lachs", "put_away", False, "container", _device(hass, "AAAA"))]
    event = printed[0]
    best = (dt_util.now().date() + timedelta(days=60)).isoformat()
    assert event["best_before"] == best and _format_date(best, "en") in event["best_before_text"] and event["qr"].endswith("cc=AAAA")
    assert (event["width"], event["height"], event["size"]) == (696, 271, "62x29")
    assert await _next(client) == {"event": "auto", "count": 1, "listening": True}
    # the address needs no login, and only this one counts
    http = await hass_client_no_auth()
    got = await http.get(event["image_path"])
    assert got.status == 200 and got.content_type == "image/png"
    assert (await http.get("/api/larder/label_print/AAAA.png?size=62x29")).status == 401
    assert (await http.get(event["image_path"].replace("62x29", "54x25"))).status == 401
    # a new date, taking, undo: no label
    await _best_before(hass, "AAAA", 30)
    await _packs(hass, hass_ws_client, [{"content": "Nudeln", "quantity": 2, "unit": "pieces", "product": {}}], None)
    await _later(hass)
    await (await async_get_printer(hass)).async_set({"kinds": ["pack", "container"]})
    res = await hass.services.async_call(DOMAIN, "take", {"product": "Nudeln", "amount": 2}, blocking=True, return_response=True)
    await _later(hass)
    await hass.services.async_call(DOMAIN, "undo", {"undo_id": res["undo_id"]}, blocking=True, return_response=True)
    await _later(hass)
    assert len(printed) == 1


async def test_only_what_was_chosen(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA")
    printed = await _on(hass, mode="auto")
    freezer = ar.async_get(hass).async_get_or_create("Freezer")
    await _packs(hass, hass_ws_client, [{"content": "Nudeln", "quantity": 1, "unit": "pieces", "product": {}}], freezer.id)
    await _undated(hass)
    assert printed == []  # packs are not chosen from the start
    await (await async_get_printer(hass)).async_set({"kinds": ["pack", "container"], "areas": [freezer.id]})
    await _packs(hass, hass_ws_client, [{"content": "Reis", "quantity": 1, "unit": "pieces", "product": {}}], None)
    await _packs(hass, hass_ws_client, [{"content": "Erbsen", "quantity": 2, "unit": "pieces", "product": {}}], freezer.id)
    await _content(hass, "AAAA", "Lachs")
    await _undated(hass)
    assert [(e["product"], e["place"], e["best_before_text"]) for e in printed] == [("Erbsen", "Freezer", None)]
    # the code of a pack leads to it too
    found = await _ws(hass, hass_ws_client, type="larder/resolve_code", code=printed[0]["qr"])
    found = found["result"]
    assert found["device_id"] == printed[0]["device_id"]


async def test_an_import_is_asked_about(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass)
    printed = await _on(hass, mode="auto", kinds=["pack"])
    client, _ok = await _listen(hass, hass_ws_client)
    await _packs(hass, hass_ws_client, [{"content": f"Ware {i}", "quantity": 1, "unit": "pieces", "product": {}} for i in range(12)], None)
    await _undated(hass)
    offer = await _next(client)
    assert offer["event"] == "offer" and offer["count"] == 12 and len(offer["items"]) == 5 and printed == []


# ----- ask -----


async def test_ask_once(hass: HomeAssistant, hass_ws_client) -> None:
    await _setup(hass, "AAAA", "BBBB")
    printed = await _on(hass)
    phone, _ = await _listen(hass, hass_ws_client)
    tablet, _ = await _listen(hass, hass_ws_client)
    await _content(hass, "AAAA", "Lachs")
    await _content(hass, "BBBB", "Suppe")
    await _later(hass)
    offer = await _next(phone)
    assert [i["product"] for i in offer["items"]] == ["Lachs", "Suppe"] and printed == []
    assert (await _next(tablet))["offer_id"] == offer["offer_id"]
    await _content(hass, "BBBB", "")  # emptied before the answer
    first = await _now(phone, 2, offer_id=offer["offer_id"], request_id="r1")
    again = await _now(phone, 3, offer_id=offer["offer_id"], request_id="r1")
    second = await _now(tablet, 2, offer_id=offer["offer_id"])
    assert [s["product"] for s in first["result"]["sent"]] == ["Lachs"] and again["result"] == first["result"]
    assert second["result"]["sent"] == [] and second["result"]["already"]
    assert [e["product"] for e in printed] == ["Lachs"]
    # print again and the test label, any household member may
    await _now(phone, 4, device_ids=[_device(hass, "AAAA"), _device(hass, "BBBB")])
    await _now(phone, 5, test=True)
    assert [e["reason"] for e in printed] == ["put_away", "again", "test"]
    assert printed[2]["test"] and printed[2]["product"] == "Test label" and label_details(hass, "test")["device_id"] is None


async def test_other_people_are_not_asked(hass: HomeAssistant, hass_ws_client, hass_read_only_access_token, hass_admin_user) -> None:
    await _setup(hass, "AAAA")
    await _on(hass)
    other = await hass_ws_client(hass, hass_read_only_access_token)
    await other.send_json({"id": 1, "type": "larder/label_print_subscribe"})
    assert (await other.receive_json())["success"]
    printer = await async_get_printer(hass)
    await _content(hass, "AAAA", "Lachs")
    told: list = []
    printer.tell = lambda user_id, data: told.append((user_id, data["event"]))
    printer.collect("AAAA", hass_admin_user.id, "container", None)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await hass.async_block_till_done()
    assert (hass_admin_user.id, "offer") in told
    # only administrators choose
    await other.send_json({"id": 2, "type": "larder/label_print_info"})
    assert (await other.receive_json())["error"]["code"] == "unauthorized"


# ----- the printer answers, or not -----


async def test_answers(hass: HomeAssistant, hass_ws_client, caplog) -> None:
    await _setup(hass, "AAAA")
    printed = await _on(hass)
    client, _ = await _listen(hass, hass_ws_client)
    await _content(hass, "AAAA", "Lachs")
    device = _device(hass, "AAAA")
    while True:  # the question after putting away
        await _later(hass)
        if (await _next(client))["event"] == "offer":
            break
    # nobody ever answered: a missing answer says nothing
    await _now(client, 2, device_ids=[device])
    await _later(hass, 90)
    hass.bus.async_fire("larder_label_printed", {"print_id": "unknown"})
    await _now(client, 3, device_ids=[device])
    hass.bus.async_fire("larder_label_printed", {"print_id": printed[1]["print_id"], "ok": False, "error": "no paper"})
    await hass.async_block_till_done()
    assert await _next(client) == {"event": "result", "print_id": printed[1]["print_id"], "product": "Lachs", "ok": False, "error": "no paper"}
    assert "no paper" in caplog.text
    # from now on it does
    await _now(client, 4, device_ids=[device])
    await _later(hass, 90)
    assert (await _next(client))["error"] == "timeout"


async def test_blueprint(hass: HomeAssistant, hass_ws_client, tmp_path) -> None:
    await _setup(hass, "AAAA")
    printed = await _on(hass, mode="auto")
    target = Path(hass.config.path("blueprints/automation/larder/print_label.yaml"))
    done = _data(hass, "larder_label_printed")
    seen: list = []
    hass.services.async_register("test", "print", lambda call: seen.append(call.data))
    fresh = not target.exists()
    try:
        await hass.async_add_executor_job(lambda: (target.parent.mkdir(parents=True, exist_ok=True), shutil.copy(BLUEPRINT, target)))
        assert await async_setup_component(hass, "automation", {"automation": [{
            "alias": "label",
            "use_blueprint": {"path": "larder/print_label.yaml", "input": {"print_actions": yaml.safe_load(
                "- action: test.print\n  data:\n    url: '{{ image_url }}'\n    width: '{{ width }}'\n    text: '{{ product }}'\n    before: '{{ best_before_text }}'")}},
        }]})
        await hass.async_block_till_done()
        await _content(hass, "AAAA", "Lachs")
        await _undated(hass)
    finally:
        if fresh:
            await hass.async_add_executor_job(lambda: target.unlink(missing_ok=True))
    assert len(printed) == 1 and seen[0]["text"] == "Lachs" and int(seen[0]["width"]) == 696
    assert seen[0]["url"] == str(printed[0]["image_url"])
    assert done == [{"print_id": printed[0]["print_id"], "ok": True}]


async def test_settings_are_kept(hass: HomeAssistant, hass_ws_client, hass_storage) -> None:
    hass_storage["larder.label_print"] = {"version": 1, "key": "larder.label_print", "data": {"settings": {"mode": "x", "kinds": ["bag", "nonsense"], "areas": 5, "size": "40x30"}, "answers": True}}
    await _setup(hass)
    (await async_get_estimator(hass)).feature_label_print = True
    info = await _ws(hass, hass_ws_client, type="larder/label_print_info")
    info = info["result"]
    assert info["settings"] == {"mode": "ask", "kinds": ["bag"], "areas": [], "size": "40x30"} and info["answers"] and not info["listening"]
    assert [s["key"] for s in info["sizes"]] == list(SIZES)
    await _ws(hass, hass_ws_client, type="larder/label_print_set", mode="auto", kinds=[])
    await hass.async_block_till_done()
    assert hass_storage["larder.label_print"]["data"]["settings"]["mode"] == "auto"
