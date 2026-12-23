"""7.22 (#436): own mixes – muesli, spice and baking mixes – from the stock into one container.

A mix has parts in grams or percent; only their proportion counts. *Mix 800 g* takes every part from the packs (opened
ones first, then the earliest date) and from containers in g / ml, and fills a container: the earliest best-before date
of the parts, their allergens, the nutrition by weight (when it is known for every part) and the price.

Nothing is taken when a part is missing; on request as much as the stock allows, in the same proportions. All bookings
carry the name of the mix as their note, and one undo takes the whole mix back.

Administrators edit mixes, everyone may mix. "Genuss / Hobby" stays out (that is what the mix maker is for).
"""

from __future__ import annotations

from collections import OrderedDict
from datetime import date, timedelta
import logging
import secrets
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DATA_STOCK, DOMAIN, KIND_CONTAINER, PACK_KINDS, lang_code, larder_id
from .devices import entry_of
from .entity import kind_of
from .journal import async_get_journal, journal_scope, journal_user
from .request_ids import REQUEST_ID, idempotent
from .singleton import async_singleton
from .storage_guard import load_guarded

_LOGGER = logging.getLogger(__name__)

STORAGE_KEY = f"{DOMAIN}.mixes"
STORAGE_VERSION = 1
DATA = "mixes"
DATA_UNDO = "mix_undo"
KEEP_UNDO = 20
MAX_MIXES = 100
MAX_PARTS = 30
LOW_SHARE = 0.2  # less than this of the last amount: "mix again"
SMALL_SHARE = 0.03  # unknown nutrition of a part this small (salt, spices) does not matter
UNITS = ("percent", "grams")
_NUTRIENTS = {
    "de": ("Fett", "Kohlenhydrate", "Eiweiß", "pro 100 g"),
    "en": ("Fat", "Carbohydrates", "Protein", "per 100 g"),
    "fr": ("Matières grasses", "Glucides", "Protéines", "pour 100 g"),
    "nl": ("Vet", "Koolhydraten", "Eiwitten", "per 100 g"),
}


class MixError(Exception):
    """`code` for the dashboard."""

    def __init__(self, code: str, text: str = "") -> None:
        super().__init__(text or code)
        self.code = code


class Mixes:
    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.mixes: dict[str, dict[str, Any]] = {}

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "mixes")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.mixes = {str(m["id"]): m for m in data.get("mixes") or [] if isinstance(m, dict) and m.get("id") and m.get("name") and m.get("parts")}

    def save(self) -> None:
        self._store.async_delay_save(lambda: {"mixes": list(self.mixes.values())}, 1)

    def put(self, mix_id: str | None, name: str, unit: str, parts: list[dict[str, Any]]) -> dict[str, Any]:
        from .stock import product_key  # noqa: PLC0415 - avoids an import cycle

        merged: dict[str, dict[str, Any]] = {}
        for part in parts:
            product = " ".join(part["product"].split())
            if not product:
                continue
            old = merged.setdefault(product_key(product), {"product": product, "amount": 0.0})
            old["amount"] = round(old["amount"] + float(part["amount"]), 1)
        name = " ".join(name.split())
        if not name or not merged or product_key(name) in merged:
            raise MixError("invalid")
        if mix_id and mix_id not in self.mixes:
            raise MixError("not_found")
        if not mix_id and len(self.mixes) >= MAX_MIXES:
            raise MixError("too_many")
        mix_id = mix_id or secrets.token_hex(4)
        self.mixes[mix_id] = {**self.mixes.get(mix_id, {}), "id": mix_id, "name": name, "unit": unit, "parts": list(merged.values())}
        self.save()
        return self.mixes[mix_id]


async def async_get_mixes(hass: HomeAssistant) -> Mixes:
    async def create() -> Mixes:
        mixes = Mixes(hass)
        await mixes.async_load()
        return mixes

    return await async_singleton(hass, DATA, create)


# ---------- stock check ----------


def _sources(hass: HomeAssistant, items: list[dict[str, Any]], product: str, exclude: str | None) -> list[dict[str, Any]]:
    """Entries of the stock a part can come from, with a known amount: opened ones first, then the earliest date."""
    from .stock import pack_entries, product_key  # noqa: PLC0415 - avoids an import cycle

    key = product_key(product)
    own = [i for i in items if product_key(i["content"]) == key] or [i for i in items if product_key(i.get("group")) == key]
    opened = {p["cc"] for p in pack_entries(hass) if p["opened"]}
    found = [i for i in own if i.get("by_amount") and i.get("amount") and i["amount"][0] > 0 and i["cc"] != exclude]
    return sorted(found, key=lambda i: i["cc"] not in opened)  # stable: `items` are in the order of their date


def plan_mix(hass: HomeAssistant, mix: dict[str, Any], grams: float, exclude: str | None = None) -> dict[str, Any]:
    """What `grams` of the mix need, what is there, and how much could be mixed at most."""
    from .cooking import stock_items  # noqa: PLC0415 - avoids an import cycle

    items = stock_items(hass)
    total = sum(p["amount"] for p in mix["parts"])
    rows, most = [], None
    for part in mix["parts"]:
        share = part["amount"] / total
        sources = _sources(hass, items, part["product"], exclude)
        have = round(sum(s["amount"][0] for s in sources), 1)
        possible = have / share
        most = possible if most is None else min(most, possible)
        rows.append({"product": part["product"], "share": share, "need": round(grams * share, 1), "have": have, "sources": sources})
    return {"grams": round(grams, 1), "max": int(most or 0), "parts": rows}


def _public_plan(plan: dict[str, Any]) -> dict[str, Any]:
    return {
        "grams": plan["grams"],
        "max": plan["max"],
        "parts": [
            {"product": r["product"], "percent": round(r["share"] * 100, 1), "need": r["need"], "have": r["have"], "short": r["have"] < r["need"] - 0.05}
            for r in plan["parts"]
        ],
    }


# ---------- what the mix contains ----------


def _attrs(hass: HomeAssistant, cc: str) -> dict[str, Any]:
    entry = entry_of(hass, cc)
    return dict(entry.runtime_data.resettable["content"].product) if entry is not None else {}


def _gram_price(hass: HomeAssistant, item: dict[str, Any], attrs: dict[str, Any]) -> float | None:
    """Euros per gram: the price of the pack (else the last known one) by its content."""
    from .stock import product_key  # noqa: PLC0415 - avoids an import cycle

    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    price = attrs.get("price") or ((stock.prices.get(product_key(item["content"])) or {}).get("price") if stock is not None else None)
    size = stock.size_of(item["content"], attrs.get("package")) if stock is not None else None
    if not price or not size or size["unit"] not in ("g", "ml") or not size["amount"]:
        return None
    return float(price) / (float(size["amount"]) * max(1, int(attrs.get("pack_size") or 1)))


def contents_of(used: list[dict[str, Any]], language: str | None) -> dict[str, Any]:
    """Best-before date, allergens, nutrition per 100 g and cost of what went in.

    `used`: {"grams", "best_before", "attrs", "gram_price", "nutrition"}.
    """
    total = sum(u["grams"] for u in used) or 1
    dates = [u["best_before"] for u in used if u.get("best_before")]
    allergens = list(dict.fromkeys(a.strip() for u in used for a in str(u["attrs"].get("allergens") or "").split(",") if a.strip()))
    product: dict[str, Any] = {}
    if allergens:
        product["allergens"] = ", ".join(allergens)
    unknown = sum(u["grams"] for u in used if not u.get("nutrition"))
    if unknown / total <= SMALL_SHARE and unknown < total:

        def mean(key: str) -> float | None:
            rows = [u for u in used if u.get("nutrition")]
            if any(u["nutrition"].get(key) is None for u in rows):
                return None
            return sum(u["nutrition"][key] * u["grams"] for u in rows) / total

        if (kcal := mean("kcal")) is not None:
            product["kcal_100g"] = round(kcal)
        values = [mean(k) for k in ("fat", "carbs", "protein")]
        if all(v is not None for v in values):
            *names, per = _NUTRIENTS[lang_code(language)]
            comma = lang_code(language) != "en"
            text = ", ".join(f"{n} {round(v, 1):g} g".replace(".", "," if comma else ".") for n, v in zip(names, values, strict=True))
            product["nutrients"] = f"{text} ({per})"
    prices = [u["grams"] * u["gram_price"] for u in used if u.get("gram_price")]
    unpriced = sum(1 for u in used if not u.get("gram_price"))
    return {"best_before": min(dates) if dates else None, "product": product, "cost": round(sum(prices), 2) if prices and not unpriced else None}


# ---------- mixing ----------


def _target(hass: HomeAssistant, device_id: str, name: str) -> tuple[str, Any, float]:
    """The container: empty, or with the rest of the same mix in grams. Returns cc, its entities and the rest."""
    from homeassistant.helpers import device_registry as dr  # noqa: PLC0415

    from .stock import product_key  # noqa: PLC0415 - avoids an import cycle

    device = dr.async_get(hass).async_get(device_id)
    cc = larder_id(device) if device else None
    entry = entry_of(hass, cc) if cc else None
    if entry is None or kind_of(entry) != KIND_CONTAINER:
        raise MixError("target")
    ents = entry.runtime_data.resettable
    content = (ents["content"].native_value or "").strip()
    if not content:
        return cc, ents, 0.0
    if product_key(content) != product_key(name) or ents["unit"].current_option != "grams":
        raise MixError("target")
    return cc, ents, float(ents["portions"].native_value or 0)


async def async_make(hass: HomeAssistant, mix: dict[str, Any], grams: float, device_id: str, partial: bool = False, user_id: str | None = None) -> dict[str, Any]:
    from .history import async_get_history  # noqa: PLC0415 - avoids an import cycle
    from .weight_service import async_take_amount  # noqa: PLC0415 - avoids an import cycle

    cc, ents, rest = _target(hass, device_id, mix["name"])
    plan = plan_mix(hass, mix, grams, cc)
    if plan["max"] < plan["grams"] - 0.5:
        if not partial or plan["max"] < 1:
            raise MixError("short")
        plan = plan_mix(hass, mix, plan["max"], cc)
    before = dt_util.now()
    used: list[dict[str, Any]] = []
    touched: set[str] = set()
    journal = await async_get_journal(hass)
    with journal_scope("transfer", user_id, note=mix["name"]) as scope:
        try:
            for row in plan["parts"]:
                left = row["need"]
                for source in row["sources"]:
                    if left <= 0.05:
                        break
                    attrs, price = _attrs(hass, source["cc"]), None
                    price = _gram_price(hass, source, attrs)
                    # "transfer": it went into a container, nobody has eaten it yet
                    result = await async_take_amount(hass, source["cc"], min(left, source["amount"][0]), "transfer")
                    touched.add(source["cc"])
                    left = round(left - result["taken"], 1)
                    used.append({"grams": result["taken"], "best_before": source.get("best_before"), "attrs": attrs, "gram_price": price, "nutrition": source.get("nutrition")})
                if left > 0.5:
                    raise MixError("short")
            made = round(sum(u["grams"] for u in used), 1)
            inside = contents_of(used, hass.config.language)
            if rest:
                # the rest of the last batch stays below: its date and allergens count too
                old = dict(ents["content"].product)
                old_date = ents["best_before"].native_value
                dates = [d for d in (inside["best_before"], old_date.isoformat() if old_date else None) if d]
                inside["best_before"] = min(dates) if dates else None
                names = [a.strip() for text in (old.get("allergens"), inside["product"].get("allergens")) for a in str(text or "").split(",") if a.strip()]
                product = {**inside["product"], **({"allergens": ", ".join(dict.fromkeys(names))} if names else {})}
                price = round(old["price"] * rest / size, 2) if old.get("price") and (size := _size(old.get("package"))) else None
                cost = round(inside["cost"] + price, 2) if inside["cost"] and price else None
            else:
                product, cost = inside["product"], inside["cost"]
            full = round(rest + made)
            await ents["content"].async_set_value(mix["name"])
            await ents["content"].async_set_product({**product, "package": f"{full} g", **({"price": cost, "price_source": "own"} if cost else {})})
            await ents["filled_at"].async_set_value(dt_util.now())
            await ents["unit"].async_select_option("grams")
            await ents["portions"].async_set_native_value(float(full))
            if inside["best_before"]:
                await ents["best_before"].async_set_value(date.fromisoformat(inside["best_before"][:10]))
        except Exception:
            # half a mix is no mix: what was taken goes back
            await _async_take_back(hass, [r["id"] for r in await journal.async_flush(scope["group"])])
            raise
    # used-up packs are not "emptied" for the statistics: the mix is still there
    (await async_get_history(hass)).remove_since(touched, before - timedelta(seconds=1))
    booked = await journal.async_flush(scope["group"])
    token = secrets.token_hex(6)
    undos: OrderedDict[str, dict[str, Any]] = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_UNDO, OrderedDict())
    undos[token] = {"ids": [r["id"] for r in booked], "user_id": user_id, "mix": mix["id"], "before": {k: mix.get(k) for k in ("last_grams", "last_at", "times")}}
    while len(undos) > KEEP_UNDO:
        undos.popitem(last=False)
    mix.update({"last_grams": full, "last_at": dt_util.now().isoformat(timespec="seconds"), "times": int(mix.get("times") or 0) + 1})
    (await async_get_mixes(hass)).save()
    return {"grams": made, "total": full, "best_before": inside["best_before"], "cost": inside["cost"], "undo": token, "partial": made < grams - 0.5}


def _size(package: str | None) -> float | None:
    from .product_units import parse_size  # noqa: PLC0415

    parsed = parse_size(package)
    return float(parsed[0]) if parsed and parsed[0] else None


async def _async_take_back(hass: HomeAssistant, ids: list[str]) -> bool:
    """Undo these bookings together; False (nothing changed) when one of them was changed since."""
    from .stock import async_get_stock  # noqa: PLC0415 - avoids an import cycle

    journal = await async_get_journal(hass)
    await journal.async_flush()
    records = [r for r in journal.records if r.get("id") in ids]
    if len(records) != len(ids) or not all(journal._undoable(r) for r in records):  # noqa: SLF001
        return False
    stock = await async_get_stock(hass)
    for record in reversed(records):
        await journal.async_undo(record["id"])
        # packs used up for the mix counted as consumption
        for part in record["parts"]:
            old, new = part.get("before") or {}, part.get("after") or {}
            if old.get("kind") in PACK_KINDS and (gone := int(old.get("count") or 0) - int(new.get("count") or 0 if new.get("content") else 0)) > 0:
                stock.unlog_take(record["content"], gone, record["ts"][:10])
    return True


async def async_page(hass: HomeAssistant) -> dict[str, Any]:
    """All mixes with what is left of them; `low`: time to mix again."""
    from .cooking import stock_items  # noqa: PLC0415 - avoids an import cycle
    from .stock import product_key  # noqa: PLC0415 - avoids an import cycle

    held: dict[str, list[dict[str, Any]]] = {}
    for item in stock_items(hass):
        if item.get("kind") == KIND_CONTAINER and item.get("amount"):
            held.setdefault(product_key(item["content"]), []).append(item)
    out = []
    for mix in sorted((await async_get_mixes(hass)).mixes.values(), key=lambda m: m["name"].casefold()):
        boxes = held.get(product_key(mix["name"]), [])
        left = round(sum(b["amount"][0] for b in boxes))
        total = sum(p["amount"] for p in mix["parts"])
        stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        attrs = _attrs(hass, boxes[0]["cc"]) if boxes else {}
        per_gram = _gram_price(hass, boxes[0], attrs) if boxes and stock is not None and attrs.get("price") else None
        out.append(
            {
                **mix,
                "parts": [{**p, "percent": round(p["amount"] / total * 100, 1)} for p in mix["parts"]],
                "left": left,
                "boxes": [{"device_id": b["device_id"], "name": b.get("name"), "grams": b["amount"][0], "best_before": b.get("best_before")} for b in boxes],
                "low": bool(boxes and mix.get("last_grams") and left < mix["last_grams"] * LOW_SHARE),
                **({"per_100g": round(per_gram * 100, 2)} if per_gram else {}),
            }
        )
    return {"mixes": out}


# ---------- WebSocket ----------


async def _mix(hass: HomeAssistant, mix_id: str) -> dict[str, Any]:
    if (mix := (await async_get_mixes(hass)).mixes.get(mix_id)) is None:
        raise MixError("not_found")
    return mix


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/mixes"})
@websocket_api.async_response
async def ws_mixes(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_page(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/mix_save",
        vol.Optional("mix_id"): str,
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=80)),
        vol.Optional("unit", default="percent"): vol.In(UNITS),
        vol.Required("parts"): vol.All(
            [{vol.Required("product"): vol.All(str, vol.Length(min=1, max=255)), vol.Required("amount"): vol.All(vol.Coerce(float), vol.Range(min=0.1, max=100000))}],
            vol.Length(min=1, max=MAX_PARTS),
        ),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_mix_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        mix = (await async_get_mixes(hass)).put(msg.get("mix_id"), msg["name"], msg["unit"], msg["parts"])
    except MixError as err:
        connection.send_error(msg["id"], err.code, str(err))
        return
    connection.send_result(msg["id"], {**await async_page(hass), "saved": mix["id"]})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/mix_delete", vol.Required("mix_id"): str})
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_mix_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    mixes = await async_get_mixes(hass)
    if mixes.mixes.pop(msg["mix_id"], None) is not None:
        mixes.save()
    connection.send_result(msg["id"], await async_page(hass))


_GRAMS = vol.All(vol.Coerce(float), vol.Range(min=1, max=50000))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/mix_check", vol.Required("mix_id"): str, vol.Required("grams"): _GRAMS})
@websocket_api.async_response
async def ws_mix_check(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        connection.send_result(msg["id"], _public_plan(plan_mix(hass, await _mix(hass, msg["mix_id"]), msg["grams"])))
    except MixError as err:
        connection.send_error(msg["id"], err.code, str(err))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/mix_make",
        vol.Optional("request_id"): REQUEST_ID,
        vol.Required("mix_id"): str,
        vol.Required("grams"): _GRAMS,
        vol.Required("device_id"): str,
        vol.Optional("partial", default=False): bool,
    }
)
@idempotent
@websocket_api.async_response
async def ws_mix_make(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    try:
        result = await async_make(hass, await _mix(hass, msg["mix_id"]), msg["grams"], msg["device_id"], msg["partial"], connection.user.id)
    except MixError as err:
        connection.send_error(msg["id"], err.code, str(err))
        return
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "mix_failed", str(err))
        return
    connection.send_result(msg["id"], {**result, **await async_page(hass)})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/mix_undo", vol.Optional("request_id"): REQUEST_ID, vol.Required("undo"): vol.All(str, vol.Length(max=40))}
)
@idempotent
@websocket_api.async_response
async def ws_mix_undo(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The whole mix goes back – by the person who mixed it or an administrator."""
    undos = hass.data.get(DOMAIN, {}).get(DATA_UNDO, {})
    found = undos.get(msg["undo"])
    if found is None or not (connection.user.is_admin or found["user_id"] == connection.user.id):
        connection.send_error(msg["id"], "not_found", "nothing to undo")
        return
    if not await _async_take_back(hass, found["ids"]):
        connection.send_error(msg["id"], "changed", "changed since")
        return
    undos.pop(msg["undo"], None)
    mixes = await async_get_mixes(hass)
    if mix := mixes.mixes.get(found["mix"]):
        for key, value in found["before"].items():
            if value is None:
                mix.pop(key, None)
            else:
                mix[key] = value
        mixes.save()
    connection.send_result(msg["id"], await async_page(hass))


@callback
def async_setup_mixes_websocket(hass: HomeAssistant) -> None:
    for command in (ws_mixes, ws_mix_save, ws_mix_delete, ws_mix_check, ws_mix_make, ws_mix_undo):
        websocket_api.async_register_command(hass, command)
