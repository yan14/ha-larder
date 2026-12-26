"""7.38 (#267): own fields for products – organic, origin, for guests …

An administrator defines a field once (text, yes/no or a choice); everyone fills it in at the product. The values belong
to the product, not to a single pack, so they are there again after buying it again. A file of its own: the file of the
stock is written after every booking. Without own fields nothing is stored and nothing looks different; actions, events
and the answers for other integrations do not contain them.
"""

from __future__ import annotations

import json
import re
from typing import Any
from uuid import uuid4

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .journal import journal_user
from .keys import product_key
from .singleton import async_singleton
from .storage_guard import load_guarded

DATA = "own_fields"
STORAGE_KEY = f"{DOMAIN}.fields"
SAVE_DELAY = 2
TYPES = ("text", "bool", "choice")
MAX_FIELDS = 20
MAX_OPTIONS = 40
MAX_NAME = 40
MAX_TEXT = 120
_ID = re.compile(r"^[0-9a-f]{8}$")

Value = str | bool


def _text(value: Any, size: int) -> str:
    return " ".join(str(value).split())[:size] if isinstance(value, str | int | float) and not isinstance(value, bool) else ""


def _same(a: str, b: str) -> bool:
    return a.casefold() == b.casefold()


class FieldError(ValueError):
    """The code goes to the dashboard."""


def _field(raw: Any) -> dict[str, Any] | None:
    """A stored or imported field, None when it is unusable."""
    if not isinstance(raw, dict) or raw.get("type") not in TYPES or not _ID.match(str(raw.get("id") or "")):
        return None
    name = _text(raw.get("name"), MAX_NAME)
    out: dict[str, Any] = {"id": raw["id"], "name": name, "type": raw["type"]}
    if raw["type"] == "choice":
        options = raw.get("options") if isinstance(raw.get("options"), list) else []
        out["options"] = _options([_text(o, MAX_NAME) for o in options])
        if not out["options"]:
            return None
    return out if name else None


def _options(names: list[str]) -> list[str]:
    out: list[str] = []
    for name in names:
        if name and not any(_same(name, o) for o in out):
            out.append(name)
    return out[:MAX_OPTIONS]


def clean_value(field: dict[str, Any], value: Any) -> Value | None:
    """The value as it is stored; None = not filled in."""
    if value is None or value == "":
        return None
    if field["type"] == "bool":
        return value if isinstance(value, bool) else None
    text = _text(value, MAX_TEXT)
    if field["type"] == "choice":
        return next((o for o in field["options"] if _same(o, text)), None)
    return text or None


class OwnFields:
    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.fields: list[dict[str, Any]] = []
        self.values: dict[str, dict[str, Any]] = {}  # product → {"name", "values": {field id: value}}

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "fields")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.fields = [f for raw in data.get("fields") or [] if (f := _field(raw))][:MAX_FIELDS]
        self.values = {}
        for raw in (data.get("values") or {}).values():
            self._take(raw, {f["id"]: f for f in self.fields})

    def _take(self, raw: Any, fields: dict[str, dict[str, Any]], replace: bool = True) -> tuple[int, int]:
        """Read the values of one product; `fields`: id in the file → field here. Returns (taken, kept)."""
        if not isinstance(raw, dict) or not (name := _text(raw.get("name"), 255)) or not isinstance(raw.get("values"), dict):
            return 0, 0
        taken = kept = 0
        own = dict((self.values.get(product_key(name)) or {}).get("values") or {})
        for fid, value in raw["values"].items():
            field = fields.get(fid)
            value = clean_value(field, value) if field else None
            if value is None or own.get(field["id"]) == value:
                continue
            if field["id"] in own and not replace:
                kept += 1
                continue
            own[field["id"]] = value
            taken += 1
        if taken:
            self.values.setdefault(product_key(name), {"name": name})["values"] = own
        return taken, kept

    def data(self) -> dict[str, Any]:
        return {"fields": self.fields, "values": self.values}

    def _save(self) -> None:
        self._store.async_delay_save(self.data, SAVE_DELAY)

    def get(self, field_id: str) -> dict[str, Any] | None:
        return next((f for f in self.fields if f["id"] == field_id), None)

    def used(self, field_id: str, options: set[str] | None = None) -> int:
        """How many products have this field filled in (with one of these options)."""
        return sum(1 for v in self.values.values() if field_id in v["values"] and (options is None or v["values"][field_id] in options))

    def of(self, content: str | None) -> dict[str, Value]:
        return (self.values.get(product_key(content)) or {}).get("values") or {}

    def save_field(
        self, name: str, kind: str, options: list[dict[str, str]] | None = None, field_id: str | None = None, force: bool = False
    ) -> dict[str, Any]:
        """Add or change a field. An option may name what it was called (`was`), then the products move along."""
        name = _text(name, MAX_NAME)
        old = self.get(field_id) if field_id else None
        if field_id and old is None:
            raise FieldError("not_found")
        if not name:
            raise FieldError("no_name")
        if any(_same(f["name"], name) for f in self.fields if f is not old):
            raise FieldError("exists")
        if old is None and len(self.fields) >= MAX_FIELDS:
            raise FieldError("too_many")
        kind = old["type"] if old else kind  # what is filled in would not fit another type
        field: dict[str, Any] = {"id": old["id"] if old else uuid4().hex[:8], "name": name, "type": kind}
        moved: dict[str, str] = {}
        if kind == "choice":
            rows = [(_text(o.get("name"), MAX_NAME), o.get("was")) for o in options or []]
            field["options"] = _options([n for n, _ in rows])
            if not field["options"]:
                raise FieldError("no_options")
            if old:
                for option, was in rows:
                    if option and was in old["options"]:
                        moved[was] = next(o for o in field["options"] if _same(o, option)) if any(_same(o, option) for o in field["options"]) else ""
                for option in old["options"]:
                    if option not in moved and (same := next((o for o in field["options"] if _same(o, option)), None)):
                        moved[option] = same
                lost = {o for o in old["options"] if not moved.get(o)}
                if lost and not force and self.used(old["id"], lost):
                    raise FieldError("in_use")
        if old is None:
            self.fields = [*self.fields, field]
        else:
            self.fields = [field if f is old else f for f in self.fields]
            if kind == "choice":
                for product in self.values.values():
                    if (value := product["values"].get(field["id"])) is not None:
                        if new := moved.get(value):
                            product["values"][field["id"]] = new
                        else:
                            product["values"].pop(field["id"])
                self._tidy()
        self._save()
        return field

    def move(self, field_id: str, by: int) -> None:
        at = next((n for n, f in enumerate(self.fields) if f["id"] == field_id), None)
        if at is None:
            raise FieldError("not_found")
        fields = list(self.fields)
        field = fields.pop(at)
        fields.insert(max(0, min(len(fields), at + by)), field)
        self.fields = fields
        self._save()

    def remove(self, field_id: str, force: bool = False) -> None:
        if self.get(field_id) is None:
            raise FieldError("not_found")
        if not force and self.used(field_id):
            raise FieldError("in_use")
        self.fields = [f for f in self.fields if f["id"] != field_id]
        for product in self.values.values():
            product["values"].pop(field_id, None)
        self._tidy()
        self._save()

    def _tidy(self) -> None:
        self.values = {k: v for k, v in self.values.items() if v["values"]}

    def set_value(self, content: str, field_id: str, value: Any) -> None:
        if (field := self.get(field_id)) is None:
            raise FieldError("not_found")
        name = _text(content, 255)
        cleaned = clean_value(field, value)
        if not name or (cleaned is None and value not in (None, "")):
            raise FieldError("invalid_value")
        product = self.values.setdefault(product_key(name), {"name": name, "values": {}})
        product["name"] = name
        if cleaned is None:
            product["values"].pop(field_id, None)
        else:
            product["values"][field_id] = cleaned
        self._tidy()
        self._save()

    def import_data(self, data: Any, replace: bool = False) -> dict[str, int]:
        """Take over an exported file: fields by their name, own values stay unless `replace`."""
        if not isinstance(data, dict) or data.get("domain") != DOMAIN or data.get("kind") != "fields" or not isinstance(data.get("fields"), list):
            raise FieldError("invalid_file")
        added = skipped = 0
        known: dict[str, dict[str, Any]] = {}
        for raw in data["fields"]:
            field = _field(raw)
            if field is None:
                skipped += 1
                continue
            mine = next((f for f in self.fields if _same(f["name"], field["name"])), None)
            if mine is None and len(self.fields) < MAX_FIELDS:
                mine = {**field, "id": field["id"] if self.get(field["id"]) is None else uuid4().hex[:8]}
                self.fields = [*self.fields, mine]
                added += 1
            elif mine is None or mine["type"] != field["type"]:
                skipped += 1
                continue
            elif mine["type"] == "choice":
                merged = {**mine, "options": _options([*mine["options"], *field["options"]])}
                self.fields = [merged if f is mine else f for f in self.fields]
                mine = merged
            known[raw["id"]] = mine
        values = kept = 0
        rows = data.get("values")
        for raw in rows.values() if isinstance(rows, dict) else ():
            taken, own = self._take(raw, known, replace)
            values += taken
            kept += own
        self._save()
        return {"fields": added, "values": values, "kept": kept, "skipped": skipped}


async def async_get_fields(hass: HomeAssistant) -> OwnFields:
    async def create() -> OwnFields:
        fields = OwnFields(hass)
        await fields.async_load()
        return fields

    return await async_singleton(hass, DATA, create)


async def fields_json(hass: HomeAssistant) -> bytes:
    data = {"domain": DOMAIN, "kind": "fields", "format": 1, "exported": dt_util.now().isoformat(timespec="seconds"), **(await async_get_fields(hass)).data()}
    return json.dumps(data, ensure_ascii=False, indent=2).encode("utf-8")


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/fields"})
@websocket_api.async_response
@journal_user
async def ws_fields(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], (await async_get_fields(hass)).data())


def _answer(connection: websocket_api.ActiveConnection, msg: dict[str, Any], fields: OwnFields, change: Any) -> None:
    try:
        change()
    except FieldError as err:
        connection.send_error(msg["id"], str(err), f"own field: {err}")
        return
    connection.send_result(msg["id"], fields.data())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/field_save",
        vol.Optional("field_id"): str,
        vol.Required("name"): vol.All(str, vol.Length(max=200)),
        vol.Optional("kind", default="text"): vol.In(TYPES),
        vol.Optional("options"): vol.All([{vol.Required("name"): vol.All(str, vol.Length(max=200)), vol.Optional("was"): str}], vol.Length(max=MAX_OPTIONS)),
        vol.Optional("force", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_field_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    fields = await async_get_fields(hass)
    _answer(connection, msg, fields, lambda: fields.save_field(msg["name"], msg["kind"], msg.get("options"), msg.get("field_id"), msg["force"]))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/field_move", vol.Required("field_id"): str, vol.Required("by"): vol.In((-1, 1))})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_field_move(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    fields = await async_get_fields(hass)
    _answer(connection, msg, fields, lambda: fields.move(msg["field_id"], msg["by"]))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/field_remove", vol.Required("field_id"): str, vol.Optional("force", default=False): bool})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_field_remove(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    fields = await async_get_fields(hass)
    _answer(connection, msg, fields, lambda: fields.remove(msg["field_id"], msg["force"]))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/field_value",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("field_id"): str,
        vol.Required("value"): vol.Any(None, bool, vol.All(str, vol.Length(max=MAX_TEXT))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_field_value(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Everyone in the household may fill in a field of a product."""
    fields = await async_get_fields(hass)
    _answer(connection, msg, fields, lambda: fields.set_value(msg["content"], msg["field_id"], msg["value"]))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/fields_import", vol.Required("data"): dict, vol.Optional("replace", default=False): bool})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_fields_import(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    fields = await async_get_fields(hass)
    try:
        result = fields.import_data(msg["data"], msg["replace"])
    except FieldError as err:
        connection.send_error(msg["id"], str(err), "not a file with own fields of Larder")
        return
    connection.send_result(msg["id"], {**fields.data(), "result": result})


def async_setup_fields(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get("fields_ws"):
        return
    for command in (ws_fields, ws_field_save, ws_field_move, ws_field_remove, ws_field_value, ws_fields_import):
        websocket_api.async_register_command(hass, command)
    domain_data["fields_ws"] = True
