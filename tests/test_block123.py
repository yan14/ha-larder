"""Tests Block 123 (7.38, #267): own fields for products."""

import json

import pytest

from custom_components.larder.export import inventory_csv
from custom_components.larder.own_fields import MAX_FIELDS, FieldError, OwnFields, async_get_fields
from homeassistant.core import HomeAssistant

from .test_recipes import _fill, _setup, auto_enable_custom_integrations  # noqa: F401


async def _fields(hass: HomeAssistant) -> tuple[OwnFields, dict, dict, dict]:
    fields = OwnFields(hass)
    organic = fields.save_field(" Bio ", "bool")
    origin = fields.save_field("Herkunft", "choice", [{"name": "Regional"}, {"name": "EU"}, {"name": "regional"}])
    note = fields.save_field("Notiz", "text")
    return fields, organic, origin, note


async def _call(ws, msg: dict) -> dict:
    await ws.send_json_auto_id(msg)
    return await ws.receive_json()


def _code(call) -> str:
    with pytest.raises(FieldError) as err:
        call()
    return str(err.value)


async def test_define(hass: HomeAssistant) -> None:
    fields, organic, origin, _ = await _fields(hass)
    assert organic["name"] == "Bio" and origin["options"] == ["Regional", "EU"]
    assert _code(lambda: fields.save_field("bio", "text")) == "exists"
    assert _code(lambda: fields.save_field("  ", "text")) == "no_name"
    assert _code(lambda: fields.save_field("X", "choice", [{"name": " "}])) == "no_options"
    assert _code(lambda: fields.save_field("X", "text", field_id="00000000")) == "not_found"
    fields.move(origin["id"], -1)
    assert [f["name"] for f in fields.fields] == ["Herkunft", "Bio", "Notiz"]
    fields.move(origin["id"], -1)  # already on top
    assert fields.fields[0]["name"] == "Herkunft"
    for n in range(MAX_FIELDS - 3):
        fields.save_field(f"F{n}", "text")
    assert _code(lambda: fields.save_field("one more", "text")) == "too_many"


async def test_values(hass: HomeAssistant) -> None:
    fields, organic, origin, note = await _fields(hass)
    fields.set_value("Süßkartoffel", organic["id"], False)
    fields.set_value(" süßkartoffel ", origin["id"], "eu")
    fields.set_value("Süßkartoffel", note["id"], "  vom   Markt ")
    assert fields.of("SÜSSKARTOFFEL") == {organic["id"]: False, origin["id"]: "EU", note["id"]: "vom Markt"}
    assert _code(lambda: fields.set_value("Milch", organic["id"], "yes")) == "invalid_value"
    assert _code(lambda: fields.set_value("Milch", origin["id"], "Mond")) == "invalid_value"
    assert _code(lambda: fields.set_value("Milch", note["id"], True)) == "invalid_value"
    assert _code(lambda: fields.set_value("Milch", "00000000", "x")) == "not_found"
    assert list(fields.values) == ["süsskartoffel"]  # nothing left behind by what was refused
    for field in (organic, origin, note):
        fields.set_value("Süßkartoffel", field["id"], None)
    assert fields.values == {}


async def test_changing_a_choice_moves_the_products(hass: HomeAssistant) -> None:
    fields, _, origin, _ = await _fields(hass)
    fields.set_value("Milch", origin["id"], "Regional")
    fields.set_value("Reis", origin["id"], "EU")
    fields.save_field("Woher", "choice", [{"name": "EU", "was": "EU"}, {"name": "Aus der Region", "was": "Regional"}], origin["id"])
    assert fields.of("Milch") == {origin["id"]: "Aus der Region"} and fields.of("Reis") == {origin["id"]: "EU"}
    # two names swapped: nothing gets mixed up
    fields.save_field("Woher", "choice", [{"name": "Aus der Region", "was": "EU"}, {"name": "EU", "was": "Aus der Region"}], origin["id"])
    assert fields.of("Milch") == {origin["id"]: "EU"} and fields.of("Reis") == {origin["id"]: "Aus der Region"}
    # a choice in use goes only when it is said twice
    only = [{"name": "EU", "was": "EU"}]
    assert _code(lambda: fields.save_field("Woher", "choice", only, origin["id"])) == "in_use"
    assert fields.of("Reis") and len(fields.get(origin["id"])["options"]) == 2
    fields.save_field("Woher", "choice", only, origin["id"], force=True)
    assert fields.of("Reis") == {} and fields.of("Milch") == {origin["id"]: "EU"}
    # the kind stays
    assert fields.save_field("Woher", "text", only, origin["id"])["type"] == "choice"


async def test_removing(hass: HomeAssistant) -> None:
    fields, organic, origin, _ = await _fields(hass)
    fields.set_value("Milch", organic["id"], True)
    assert _code(lambda: fields.remove(organic["id"])) == "in_use"
    fields.remove(organic["id"], force=True)
    fields.remove(origin["id"])
    assert fields.values == {} and [f["name"] for f in fields.fields] == ["Notiz"]


async def test_export_and_import(hass: HomeAssistant) -> None:
    fields, organic, origin, note = await _fields(hass)
    fields.set_value("Milch", organic["id"], True)
    fields.set_value("Milch", origin["id"], "EU")
    fields.set_value("Reis", note["id"], "Basmati")
    file = json.loads(json.dumps({"domain": "larder", "kind": "fields", **fields.data()}))

    empty = OwnFields(hass)
    assert empty.import_data(file) == {"fields": 3, "values": 3, "kept": 0, "skipped": 0}
    assert empty.data() == fields.data()
    assert empty.import_data(file) == {"fields": 0, "values": 0, "kept": 0, "skipped": 0}  # twice changes nothing

    # another household: same names, other ids, an own value, another kind
    other = OwnFields(hass)
    mine = other.save_field("BIO", "bool")
    where = other.save_field("Herkunft", "choice", [{"name": "Italien"}])
    other.save_field("Notiz", "bool")
    other.set_value("Milch", mine["id"], False)
    assert other.import_data(file) == {"fields": 0, "values": 1, "kept": 1, "skipped": 1}
    assert other.of("Milch") == {mine["id"]: False, where["id"]: "EU"}
    assert other.get(where["id"])["options"] == ["Italien", "Regional", "EU"]
    assert other.import_data(file, replace=True)["values"] == 1 and other.of("Milch")[mine["id"]] is True

    for wrong in (None, [], {}, {"domain": "larder", "estimates": []}, {"domain": "larder", "kind": "fields", "fields": "x"}):
        assert _code(lambda wrong=wrong: other.import_data(wrong)) == "invalid_file"
    broken = {"domain": "larder", "kind": "fields", "fields": [None, {"id": "x", "name": "A", "type": "text"}, {"id": "0123abcd", "name": "B", "type": "choice"}], "values": {"a": 1, "b": {"name": "B", "values": 3}}}
    assert other.import_data(broken) == {"fields": 0, "values": 0, "kept": 0, "skipped": 3}


async def test_commands_file_and_table(hass: HomeAssistant, hass_ws_client, hass_client, hass_storage) -> None:
    await _setup(hass, "AAAA")
    await _setup(hass, "BBBB")
    await _fill(hass, "AAAA", "Milch", 5)
    before = (await inventory_csv(hass)).decode()
    ws = await hass_ws_client(hass)
    assert (await _call(ws, {"type": "larder/fields"}))["result"] == {"fields": [], "values": {}}
    res = await _call(ws, {"type": "larder/field_save", "name": "Bio", "kind": "bool"})
    fid = res["result"]["fields"][0]["id"]
    assert (await _call(ws, {"type": "larder/field_save", "name": "bio"}))["error"]["code"] == "exists"
    res = await _call(ws, {"type": "larder/field_value", "content": "Milch", "field_id": fid, "value": True})
    assert next(iter(res["result"]["values"].values())) == {"name": "Milch", "values": {fid: True}}

    # the table: only a further column at the end
    after = (await inventory_csv(hass)).decode()
    for old, new in zip(before.splitlines(), after.splitlines(), strict=True):
        assert new.startswith(old + ",")
    assert after.splitlines()[0].endswith("Bio") and any(line.endswith("yes") for line in after.splitlines())

    # the stock view, and with it the answers for other integrations, know nothing of it
    stock = (await _call(ws, {"type": "larder/stock"}))["result"]
    assert "Bio" not in json.dumps(stock) and fid not in json.dumps(stock)

    client = await hass_client()
    resp = await client.get("/api/larder/export/fields.json")
    data = json.loads(await resp.text())
    assert resp.status == 200 and data["kind"] == "fields" and data["fields"][0]["name"] == "Bio"
    res = await _call(ws, {"type": "larder/field_remove", "field_id": fid, "force": True})
    assert res["result"] == {"fields": [], "values": {}}
    res = await _call(ws, {"type": "larder/fields_import", "data": data})
    assert res["result"]["result"] == {"fields": 1, "values": 1, "kept": 0, "skipped": 0}
    assert (await _call(ws, {"type": "larder/fields_import", "data": {"x": 1}}))["error"]["code"] == "invalid_file"

    # stored and read again; a broken entry does not take the others along
    fields = await async_get_fields(hass)
    stored = json.loads(json.dumps(fields.data()))
    stored["values"]["kaputt"] = {"name": "Kaputt", "values": None}
    hass_storage["larder.fields"] = {"version": 1, "minor_version": 1, "key": "larder.fields", "data": stored}
    again = OwnFields(hass)
    await again.async_load()
    assert again.data() == fields.data()

