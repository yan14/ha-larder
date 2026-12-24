"""7.21 (Block 107): what helps to check a photo of the shopping before it is put away.

* #445 corrections: *read as → meant* for exactly the same reading, from the photo of the shopping and the receipt;
  readings that were removed several times (*bag*, *table*) are suggested unticked,
* #444 names of the household an unsure product could be (from the AI and from similar names),
* #446 the shopping list next to the photo: what is on it, what was not seen,
* the household's choice to put sure products away right away, as before 7.21.

Kept in `larder.photo_check`: only names, never a picture.
"""

from __future__ import annotations

from collections.abc import Iterable
import difflib
import re
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .journal import journal_user
from .keys import product_key
from .singleton import async_singleton
from .storage_guard import load_guarded

STORAGE_KEY = f"{DOMAIN}.photo_check"
STORAGE_VERSION = 1
DATA = "photo_check"
MAX_CORRECTIONS = 500
MAX_DROPPED = 300
DROP_AFTER = 2  # removed this often: suggested unticked
MAX_MAYBE = 3
SOURCES = ("photo", "receipt")

_NAME = vol.All(str, vol.Length(min=1, max=120))


def _key(source: str, read: str) -> str:
    return f"{source}|{' '.join(read.casefold().split())}"


class PhotoCheck:
    """What the household corrected."""

    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.corrections: dict[str, dict[str, Any]] = {}  # key → {"read", "meant", "source", "at"}, newest last
        self.dropped: dict[str, dict[str, Any]] = {}  # key → {"read", "n"}
        self.direct = False

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "photo_check")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.corrections = {
            str(k): v for k, v in (data.get("corrections") or {}).items() if isinstance(v, dict) and v.get("read") and v.get("meant")
        }
        self.dropped = {str(k): v for k, v in (data.get("dropped") or {}).items() if isinstance(v, dict) and v.get("read") and v.get("n")}
        self.direct = data.get("direct") is True

    def _save(self) -> None:
        self._store.async_delay_save(lambda: {"corrections": self.corrections, "dropped": self.dropped, "direct": self.direct}, 1)

    def meant(self, source: str, read: str | None) -> str | None:
        return (self.corrections.get(_key(source, read)) or {}).get("meant") if read else None

    def often_dropped(self, read: str) -> bool:
        return int((self.dropped.get(_key("photo", read)) or {}).get("n") or 0) >= DROP_AFTER

    def learn(self, corrections: Iterable[dict[str, str]] = (), dropped: Iterable[str] = (), kept: Iterable[str] = ()) -> None:
        for row in corrections:
            read, meant = " ".join(row["read"].split()), " ".join(row["meant"].split())
            source = row.get("source") or "photo"
            key = _key(source, read)
            self.corrections.pop(key, None)
            if read and meant and read != meant:
                self.corrections[key] = {"read": read, "meant": meant, "source": source, "at": dt_util.now().date().isoformat()}
            self.dropped.pop(_key("photo", read), None)
        for read in kept:  # it was a product after all
            self.dropped.pop(_key("photo", read), None)
        for read in dropped:
            key = _key("photo", read)
            self.dropped[key] = {"read": " ".join(read.split()), "n": int((self.dropped.pop(key, None) or {}).get("n") or 0) + 1}
        self.corrections = dict(list(self.corrections.items())[-MAX_CORRECTIONS:])
        self.dropped = dict(list(self.dropped.items())[-MAX_DROPPED:])
        self._save()

    def forget(self, source: str | None = None, read: str | None = None) -> None:
        """One reading, or everything."""
        if read is None:
            self.corrections, self.dropped = {}, {}
        else:
            self.corrections.pop(_key(source or "photo", read), None)
            if (source or "photo") == "photo":
                self.dropped.pop(_key("photo", read), None)
        self._save()

    def set_direct(self, on: bool) -> None:
        self.direct = on
        self._save()

    def as_dict(self) -> dict[str, Any]:
        return {
            "direct": self.direct,
            "corrections": [{k: v.get(k) for k in ("read", "meant", "source", "at")} for v in reversed(self.corrections.values())],
            "dropped": [{"read": v["read"], "n": v["n"]} for v in reversed(self.dropped.values()) if v["n"] >= DROP_AFTER],
        }


async def async_get_photo_check(hass: HomeAssistant) -> PhotoCheck:
    async def create() -> PhotoCheck:
        check = PhotoCheck(hass)
        await check.async_load()
        return check

    return await async_singleton(hass, DATA, create)


# ---------- what belongs to a photo ----------


async def async_known_names(hass: HomeAssistant, user: Any) -> list[str]:
    """The household's product names this user may see ("Genuss / Hobby" only with access)."""
    from .household import hidden_areas  # noqa: PLC0415 - avoids an import cycle
    from .stock_data import async_get_stock  # noqa: PLC0415 - avoids an import cycle
    from .stock_view import stock_overview  # noqa: PLC0415 - avoids an import cycle
    from .stock_ws import _without_areas  # noqa: PLC0415 - avoids an import cycle

    stock = await async_get_stock(hass)
    return [p["name"] for p in _without_areas(stock_overview(hass, stock.minimums, stock), hidden_areas(hass, user, True))]


async def async_expected(hass: HomeAssistant, user: Any) -> list[dict[str, Any]]:
    """#446: open items of the shopping lists and what was ticked off lately: {"name", "open"}; never fails."""
    from .household import leisure_allowed  # noqa: PLC0415 - avoids an import cycle
    from .shopping import is_leisure_product, leisure_list  # noqa: PLC0415
    from .shopping_mode import _base_name, _open_items, shopping_lists  # noqa: PLC0415 - avoids an import cycle
    from .stock_data import async_get_stock  # noqa: PLC0415 - avoids an import cycle

    stock = await async_get_stock(hass)
    leisure = leisure_allowed(hass, user)
    out: dict[str, dict[str, Any]] = {}

    def add(name: str, still_open: bool) -> None:
        if name and (leisure or not is_leisure_product(hass, name)):
            out.setdefault(product_key(name), {"name": name, "open": still_open})

    for entity_id in shopping_lists(hass, stock, leisure):
        try:
            items = await _open_items(hass, entity_id)
        except HomeAssistantError:
            continue
        for item in items:
            summary = str(item.get("summary") or "").strip()
            tracked = stock.tracked.get(summary.casefold()) or {}
            add(str(tracked.get("content") or _base_name(summary)), True)
    hide = None if leisure else leisure_list(hass)
    for item in stock.bought:
        if not hide or item.get("list") != hide:
            add(str(item.get("content") or item.get("summary") or ""), False)
    return list(out.values())[:200]


def listed_as(name: str, expected: list[dict[str, Any]], group: str | None = None) -> str | None:
    """The entry of the list this product fulfils: the same name, its group, or *Milch* for *Vollmilch*."""
    from .product_units import _has_base  # noqa: PLC0415

    key = product_key(name)
    by_key = {product_key(e["name"]): e["name"] for e in expected}
    if key in by_key:
        return by_key[key]
    if group and product_key(group) in by_key:
        return by_key[product_key(group)]
    return next((n for k, n in by_key.items() if len(k) >= 4 and " " not in k and _has_base(name, k)), None)


def _words(name: str) -> set[str]:
    return {w for w in re.findall(r"[^\W\d_]+", name.casefold()) if len(w) >= 4}


def maybe_names(name: str, known: list[str], from_ai: Iterable[str] = ()) -> list[str]:
    """#444: two or three products of the household that could be meant; the AI's ideas first, only real names."""
    by_key = {" ".join(n.casefold().split()): n for n in known}
    out = [by_key[k] for n in from_ai if (k := " ".join(str(n).casefold().split())) in by_key]
    me = " ".join(name.casefold().split())
    out += [by_key[k] for k in difflib.get_close_matches(me, by_key, n=MAX_MAYBE, cutoff=0.6)]
    mine = _words(name)
    out += [n for n in known if mine & _words(n)]
    return [n for n in dict.fromkeys(out) if n.casefold() != me][:MAX_MAYBE]


async def async_enrich(hass: HomeAssistant, items: list[dict[str, Any]], known: list[str], expected: list[dict[str, Any]]) -> None:
    """Corrections, suggestions and the shopping list for the items read from one photo (in place, only additions)."""
    from .stock_data import async_get_stock  # noqa: PLC0415 - avoids an import cycle

    check = await async_get_photo_check(hass)
    stock = await async_get_stock(hass)
    for item in items:
        ideas = item.pop("maybe", [])
        read = item["name"]
        if meant := check.meant("photo", read):
            item.update({"name": meant, "read": read, "corrected": True})
            item.pop("check", None)
        elif check.often_dropped(read):
            item.update({"check": True, "dropped": True})
        elif item.get("check") and (maybe := maybe_names(read, known, ideas)):
            item["maybe"] = maybe
        if expected and (entry := listed_as(item["name"], expected, stock.group_of(item["name"]))):
            item["listed"] = entry


# ---------- WebSocket ----------


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/photo_check"})
@websocket_api.async_response
async def ws_photo_check(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], (await async_get_photo_check(hass)).as_dict())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/photo_learn",
        vol.Optional("corrections", default=list): vol.All(
            [{vol.Required("read"): _NAME, vol.Required("meant"): _NAME, vol.Optional("source"): vol.In(SOURCES)}], vol.Length(max=200)
        ),
        vol.Optional("dropped", default=list): vol.All([_NAME], vol.Length(max=200)),
        vol.Optional("kept", default=list): vol.All([_NAME], vol.Length(max=200)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_photo_learn(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """After *Put away*: what was corrected, removed and kept."""
    (await async_get_photo_check(hass)).learn(msg["corrections"], msg["dropped"], msg["kept"])
    connection.send_result(msg["id"], {"saved": True})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/photo_forget",
        vol.Optional("read"): _NAME,
        vol.Optional("source"): vol.In(SOURCES),
    }
)
@websocket_api.async_response
@journal_user
async def ws_photo_forget(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    check = await async_get_photo_check(hass)
    check.forget(msg.get("source"), msg.get("read"))
    connection.send_result(msg["id"], check.as_dict())


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/photo_direct", vol.Required("on"): bool})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_photo_direct(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Put sure products away right away (as before 7.21) instead of checking first; for the whole household."""
    check = await async_get_photo_check(hass)
    check.set_direct(msg["on"])
    connection.send_result(msg["id"], check.as_dict())


@callback
def async_setup_photo_check_websocket(hass: HomeAssistant) -> None:
    for command in (ws_photo_check, ws_photo_learn, ws_photo_forget, ws_photo_direct):
        websocket_api.async_register_command(hass, command)
