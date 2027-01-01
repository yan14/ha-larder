"""In the shop and at the checkout (7.3, Block 88).

- **Loyalty cards** (#352): name, shop, number and barcode type (EAN-13, Code 128, QR) – the barcode is drawn here as
  SVG (EAN-13 and Code 128 by hand, QR with segno), nothing goes to an outside service. A card can instead show the
  picture of an **image entity** of another integration (e.g. the loyalty card QR code of ha-lidl or ha-rewe); the
  dashboard loads it through Home Assistant like any entity picture. Optional: the zone of the shop, so being there
  picks the card. Shared for the household.
- **Checkout view** (#359): the card(s) of the current shop and its valid vouchers, closest expiry first.
- **"Didn't get it"** (#360): an item stays for the next trip or goes to another shop; Larder counts per product and
  shop how often it was missing and suggests another shop up front.
- **Expected total** (#361): the shopping view's total at a shop is remembered for the day, so a receipt read later
  can be compared with it.

Everything lives in `.storage/larder.checkout`, apart from the big stock store.
"""

from __future__ import annotations

from datetime import date, timedelta
from html import escape
import io
import re
import secrets
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import CONF_CC, DOMAIN, KIND_VOUCHER
from .journal import journal_user
from .keys import product_key, store_key
from .singleton import async_singleton
from .storage_guard import load_guarded

STORAGE_KEY = f"{DOMAIN}.checkout"
STORAGE_VERSION = 1
DATA_CHECKOUT = "checkout"

FORMATS = ("ean13", "code128", "qr")
MAX_CARDS = 30
MISSED_KEEP_DAYS = 180
MISSED_PER_STORE = 10
OFTEN_DAYS = 90
EXPECTED_DAYS = 2  # a receipt within this many days is compared with the expected total

# ----- Barcodes as SVG -----

_EAN_L = ("0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011")
_EAN_G = tuple("".join("1" if c == "0" else "0" for c in code)[::-1] for code in _EAN_L)
_EAN_R = tuple("".join("1" if c == "0" else "0" for c in code) for code in _EAN_L)
_EAN_PARITY = ("LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL")

# Code 128 patterns (bar/space widths) for the values 0–106
_C128 = (
    "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 "
    "123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 "
    "232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 "
    "313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 "
    "111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 "
    "111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 "
    "114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112"
).split()
_C128_START_B, _C128_START_C, _C128_STOP = 104, 105, 106


def ean13_check(digits12: str) -> str:
    total = sum(int(d) * (3 if i % 2 else 1) for i, d in enumerate(digits12))
    return str((10 - total % 10) % 10)


def ean13_digits(number: str) -> str | None:
    """12 or 13 digits (spaces allowed) → the 13 digits with a correct check digit, else None."""
    digits = re.sub(r"\s", "", number or "")
    if not re.fullmatch(r"\d{12,13}", digits):
        return None
    if len(digits) == 12:
        return digits + ean13_check(digits)
    return digits if digits[-1] == ean13_check(digits[:12]) else None


def _bars_svg(modules: str, label: str, guards: set[int] | None = None) -> str:
    """A row of modules ("1" = bar) as SVG, 2 px per module, the number below."""
    quiet = 10
    width = len(modules) + 2 * quiet
    rects = []
    run_start = None
    for i, bit in enumerate(modules + "0"):
        if bit == "1" and run_start is None:
            run_start = i
        elif bit != "1" and run_start is not None:
            tall = guards is not None and any(g in guards for g in range(run_start, i))
            rects.append(f'<rect x="{quiet + run_start}" y="0" width="{i - run_start}" height="{56 if tall else 50}"/>')
            run_start = None
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} 66" width="{width * 3}" height="198" shape-rendering="crispEdges">'
        f'<rect width="{width}" height="66" fill="#fff"/><g fill="#000">{"".join(rects)}</g>'
        f'<text x="{width / 2}" y="64" font-family="monospace" font-size="8" text-anchor="middle" fill="#000">{escape(label)}</text></svg>'
    )


def ean13_svg(number: str) -> str | None:
    digits = ean13_digits(number)
    if digits is None:
        return None
    parity = _EAN_PARITY[int(digits[0])]
    modules = "101"
    for i, d in enumerate(digits[1:7]):
        modules += (_EAN_L if parity[i] == "L" else _EAN_G)[int(d)]
    modules += "01010"
    for d in digits[7:]:
        modules += _EAN_R[int(d)]
    modules += "101"
    guards = {0, 1, 2, 45, 46, 47, 48, 49, 92, 93, 94}
    return _bars_svg(modules, f"{digits[0]} {digits[1:7]} {digits[7:]}", guards)


def code128_values(text: str) -> list[int] | None:
    """Code 128: set C for an even number of digits (shorter), else set B (printable ASCII)."""
    if not text or len(text) > 60:
        return None
    if re.fullmatch(r"(\d\d)+", text):
        values = [_C128_START_C, *(int(text[i : i + 2]) for i in range(0, len(text), 2))]
    elif all(32 <= ord(c) <= 126 for c in text):
        values = [_C128_START_B, *(ord(c) - 32 for c in text)]
    else:
        return None
    check = (values[0] + sum(v * i for i, v in enumerate(values[1:], 1))) % 103
    return [*values, check, _C128_STOP]


def code128_svg(text: str) -> str | None:
    text = (text or "").strip()
    values = code128_values(text)
    if values is None:
        return None
    modules = ""
    for value in values:
        bar = True
        for width in _C128[value]:
            modules += ("1" if bar else "0") * int(width)
            bar = not bar
    return _bars_svg(modules, text)


def qr_svg(text: str) -> str | None:
    import segno  # noqa: PLC0415

    text = (text or "").strip()
    if not text or len(text) > 300:
        return None
    buffer = io.BytesIO()
    segno.make(text, error="m").save(buffer, kind="svg", xmldecl=False, svgns=True, scale=6, border=3, dark="#000", light="#fff")
    return buffer.getvalue().decode()


def barcode_svg(fmt: str, number: str) -> str | None:
    """The barcode of a card or a voucher code as SVG, None if the number does not fit the type."""
    if fmt == "ean13":
        return ean13_svg(number)
    if fmt == "code128":
        return code128_svg(number)
    if fmt == "qr":
        return qr_svg(number)
    return None


def guess_format(number: str) -> str:
    """A voucher code: 12/13 digits with a valid check digit → EAN-13, else Code 128 (QR for long text)."""
    if ean13_digits(number):
        return "ean13"
    return "code128" if code128_values(number.strip()) else "qr"


# ----- Store -----


class Checkout:
    """Loyalty cards, missed items, preferred shops and expected totals."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.cards: list[dict[str, Any]] = []
        self.missed: dict[str, dict[str, Any]] = {}  # product → {"name", "stores": {store key: [ISO days]}}
        self.next_trip: dict[str, dict[str, Any]] = {}  # product → {"store": key, "day": ISO} (kept for the next trip)
        self.prefer: dict[str, dict[str, Any]] = {}  # product → {"name", "store": key} (get it at this shop)
        self.expected: dict[str, dict[str, Any]] = {}  # store key → {"day", "total", "missing"}

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "checkout")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.cards = [c for c in data.get("cards") or [] if isinstance(c, dict) and c.get("id") and c.get("name")]
        self.missed = {str(k): v for k, v in (data.get("missed") or {}).items() if isinstance(v, dict)}
        self.next_trip = {str(k): v for k, v in (data.get("next_trip") or {}).items() if isinstance(v, dict)}
        self.prefer = {str(k): v for k, v in (data.get("prefer") or {}).items() if isinstance(v, dict) and v.get("store")}
        self.expected = {str(k): v for k, v in (data.get("expected") or {}).items() if isinstance(v, dict)}

    def _save(self) -> None:
        self._store.async_delay_save(
            lambda: {"cards": self.cards, "missed": self.missed, "next_trip": self.next_trip, "prefer": self.prefer, "expected": self.expected}, 1
        )

    # cards

    def save_card(self, card: dict[str, Any]) -> dict[str, Any]:
        clean = {
            "id": card.get("id") or secrets.token_hex(4),
            "name": " ".join(str(card.get("name") or "").split())[:60],
            "store": " ".join(str(card.get("store") or "").split())[:60],
            "number": " ".join(str(card.get("number") or "").split())[:300],
            "format": card.get("format") if card.get("format") in FORMATS else "code128",
            "entity": str(card.get("entity") or "") if str(card.get("entity") or "").startswith("image.") else "",
            "zone": str(card.get("zone") or "") if str(card.get("zone") or "").startswith("zone.") else "",
        }
        others = [c for c in self.cards if c["id"] != clean["id"]]
        if len(others) >= MAX_CARDS:
            raise ValueError("too_many")
        self.cards = [*others, clean] if all(c["id"] != clean["id"] for c in self.cards) else [clean if c["id"] == clean["id"] else c for c in self.cards]
        self._save()
        return clean

    def delete_card(self, card_id: str) -> None:
        self.cards = [c for c in self.cards if c["id"] != card_id]
        self._save()

    def cards_for(self, store: str | None) -> list[dict[str, Any]]:
        skey = store_key(store)
        cards = [c for c in self.cards if not skey or _same_shop(skey, store_key(c.get("store") or c["name"]))]
        return sorted(cards, key=lambda c: c["name"].casefold())

    # missed items

    def miss(self, content: str, store: str | None, today: date) -> None:
        key = product_key(content)
        skey = store_key(store) or "-"
        record = self.missed.setdefault(key, {"name": content.strip(), "stores": {}})
        days = [d for d in record["stores"].get(skey, []) if d >= (today - timedelta(days=MISSED_KEEP_DAYS)).isoformat()]
        record["stores"][skey] = [*days, today.isoformat()][-MISSED_PER_STORE:]

    def missing_count(self, content: str, store: str | None, today: date) -> int:
        since = (today - timedelta(days=OFTEN_DAYS)).isoformat()
        days = ((self.missed.get(product_key(content)) or {}).get("stores") or {}).get(store_key(store), [])
        return sum(1 for d in days if d >= since)

    def keep_for_next_trip(self, content: str, store: str | None, today: date) -> None:
        self.next_trip[product_key(content)] = {"name": content.strip(), "store": store_key(store), "day": today.isoformat()}

    def kept_today(self, content: str, today: date) -> dict[str, Any] | None:
        kept = self.next_trip.get(product_key(content))
        return kept if kept and kept.get("day") == today.isoformat() else None

    def set_prefer(self, content: str, store: str | None, once: bool = False, always: bool = False) -> None:
        """Get it at this shop. 7.61 (#515): `once` – until it is ticked off; `always` – chosen for the product, stays."""
        key = product_key(content)
        if not store_key(store):
            self.prefer.pop(key, None)
            return
        back = self.always_store(content) if once else None
        self.prefer[key] = {
            "name": content.strip(), "store": store_key(store), **({"once": True} if once else {}), **({"back": back} if back else {}),
            **({"always": True} if always else {}),
        }

    def always_store(self, content: str) -> str | None:
        """The shop where it is always bought (also while it is got somewhere else once)."""
        record = self.prefer.get(product_key(content)) or {}
        return record.get("back") if record.get("once") else record.get("store")

    def _end_once(self, key: str) -> bool:
        record = self.prefer.get(key) or {}
        if not record.get("once"):
            return False
        if back := record.get("back"):
            self.prefer[key] = {"name": record.get("name") or "", "store": back, "always": True}
        else:
            self.prefer.pop(key)
        return True

    def bought(self, content: str) -> None:
        """Ticked off: "this time at …" is over."""
        if self._end_once(product_key(content)):
            self._save()

    def clear(self, content: str) -> None:
        key = product_key(content)
        self.next_trip.pop(key, None)
        if not self._end_once(key) and not (self.prefer.get(key) or {}).get("always"):
            self.prefer.pop(key, None)

    def tidy(self, today: date) -> None:
        """Old next-trip marks go away (a new day is a new trip)."""
        self.next_trip = {k: v for k, v in self.next_trip.items() if v.get("day") == today.isoformat()}

    # expected totals

    def remember_expected(self, store: str | None, total: float, missing: list[str], today: date) -> None:
        skey = store_key(store)
        if not skey or total <= 0:
            return
        current = self.expected.get(skey) or {}
        # one trip per day: the highest total of the day (ticked items leave the list while shopping)
        if current.get("day") == today.isoformat() and float(current.get("total") or 0) >= total:
            return
        self.expected[skey] = {"day": today.isoformat(), "total": round(total, 2), "missing": missing[:20]}
        self._save()

    def expected_for(self, store: str | None, today: date) -> dict[str, Any] | None:
        current = self.expected.get(store_key(store))
        if not current:
            return None
        try:
            day = date.fromisoformat(current["day"])
        except (KeyError, ValueError):
            return None
        return current if 0 <= (today - day).days <= EXPECTED_DAYS else None


async def async_get_checkout(hass: HomeAssistant) -> Checkout:
    async def create() -> Checkout:
        checkout = Checkout(hass)
        await checkout.async_load()
        return checkout

    return await async_singleton(hass, DATA_CHECKOUT, create)


def _same_shop(a: str, b: str) -> bool:
    """"aldi süd" and "aldi" are the same shop; "rewe" and "rewe city" too – word for word from the start."""
    if not a or not b:
        return False
    wa, wb = a.split(), b.split()
    n = min(len(wa), len(wb))
    return wa[:n] == wb[:n]


_PACKS = re.compile(r"(\d+)\s*[×x](?!\w)", re.IGNORECASE)


def packs_of(item: dict[str, Any]) -> int:
    """Like the dashboard: "2×" in the description (or in brackets of the summary) → 2, else 1."""
    for text in (item.get("description") or "", (item.get("summary") or "").partition("(")[2]):
        if match := _PACKS.search(str(text)):
            return max(1, min(99, int(match.group(1))))
    return 1


def expected_total(items: list[dict[str, Any]]) -> tuple[float, list[str]]:
    total = 0.0
    missing: list[str] = []
    for item in items:
        if item.get("price"):
            total += float(item["price"]) * packs_of(item)
        else:
            missing.append(str(item.get("summary") or "").split(" (", 1)[0])
    return round(total, 2), missing


# ----- Vouchers of a shop -----


def shop_vouchers(hass: HomeAssistant, store: str | None, today: date | None = None, codes: dict[str, str] | None = None) -> list[dict[str, Any]]:
    """Valid vouchers (all, or those of the shop), closest expiry first; `codes` only for administrators."""
    from .devices import device_of  # noqa: PLC0415
    from .entity import kind_of  # noqa: PLC0415

    today = today or dt_util.now().date()
    skey = store_key(store)
    rows: list[dict[str, Any]] = []
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        cc = entry.data.get(CONF_CC)
        if not cc or kind_of(entry) != KIND_VOUCHER or not getattr(entry, "runtime_data", None):
            continue
        ents = entry.runtime_data.resettable
        name = str(ents["content"].native_value or "").strip()
        if not name:
            continue
        # "Rewe City" → vouchers named "Rewe", "REWE Gutschein" (the first word of the shop as a word of the name)
        if skey and skey.split()[0] not in product_key(name).split():
            continue
        until = ents["best_before"].native_value
        if until is not None and until < today:
            continue
        product = ents["content"].product or {}
        try:
            value = round(float(product.get("value") or 0), 2)
        except (TypeError, ValueError):
            value = 0.0
        device = device_of(hass, cc, entry)
        row: dict[str, Any] = {
            "device_id": device.id if device else None,
            "name": name,
            "value": value,
            "valid_until": until.isoformat() if until else None,
            "days": (until - today).days if until else None,
        }
        if codes is not None and (code := codes.get(cc)):
            fmt = guess_format(code)
            row.update({"code": code, "svg": barcode_svg(fmt, code)})
        rows.append(row)
    return sorted(rows, key=lambda r: (r["valid_until"] or "9999", r["name"].casefold()))


def _card_out(card: dict[str, Any]) -> dict[str, Any]:
    out = dict(card)
    if not card.get("entity"):
        out["svg"] = barcode_svg(card["format"], card["number"])
    return out


# ----- WebSocket -----


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/loyalty_cards"})
@websocket_api.async_response
@journal_user
async def ws_loyalty_cards(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    checkout = await async_get_checkout(hass)
    connection.send_result(msg["id"], {"cards": [_card_out(c) for c in checkout.cards_for(None)]})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/loyalty_card_save",
        vol.Optional("card_id"): vol.All(str, vol.Length(max=20)),
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=60)),
        vol.Optional("store", default=""): vol.All(str, vol.Length(max=60)),
        vol.Optional("number", default=""): vol.All(str, vol.Length(max=300)),
        vol.Optional("format", default="code128"): vol.In(FORMATS),
        vol.Optional("entity", default=""): vol.All(str, vol.Length(max=255)),
        vol.Optional("zone", default=""): vol.All(str, vol.Length(max=255)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_loyalty_card_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Add or change a card. Without an image entity the number must fit the barcode type."""
    if not msg["entity"].startswith("image.") and barcode_svg(msg["format"], msg["number"]) is None:
        connection.send_error(msg["id"], "invalid_number", "the number does not fit the barcode type")
        return
    checkout = await async_get_checkout(hass)
    try:
        card = checkout.save_card({k: msg[k] for k in ("name", "store", "number", "format", "entity", "zone")} | {"id": msg.get("card_id")})
    except ValueError:
        connection.send_error(msg["id"], "too_many", f"at most {MAX_CARDS} cards")
        return
    if card["store"]:
        from .stock_data import async_get_stock  # noqa: PLC0415

        (await async_get_stock(hass)).learn_store(card["store"])
    connection.send_result(msg["id"], {"card": _card_out(card), "cards": [_card_out(c) for c in checkout.cards_for(None)]})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/loyalty_card_delete", vol.Required("card_id"): str})
@websocket_api.async_response
@journal_user
async def ws_loyalty_card_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    checkout = await async_get_checkout(hass)
    checkout.delete_card(msg["card_id"])
    connection.send_result(msg["id"], {"cards": [_card_out(c) for c in checkout.cards_for(None)]})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/checkout", vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60)))})
@websocket_api.async_response
@journal_user
async def ws_checkout(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The card(s) of the shop and its valid vouchers (codes for administrators)."""
    from .offers import coupon_sensors, read_coupons  # noqa: PLC0415
    from .vouchers import async_get_vouchers  # noqa: PLC0415

    checkout = await async_get_checkout(hass)
    store = msg.get("store") or None
    codes = (await async_get_vouchers(hass)).codes if connection.user.is_admin else None
    connection.send_result(
        msg["id"],
        {
            "store": store,
            "cards": [_card_out(c) for c in checkout.cards_for(store)],
            "vouchers": shop_vouchers(hass, store, codes=codes),
            "all_cards": len(checkout.cards),
            "coupons": read_coupons(hass, coupon_sensors(hass), store),  # 7.11 (#381)
        },
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/shopping_missed",
        vol.Required("summary"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("action"): vol.In(("next", "store", "clear")),
        vol.Optional("store"): vol.Any(None, vol.All(str, vol.Length(max=60))),
        vol.Optional("target"): vol.Any(None, vol.All(str, vol.Length(max=60))),
        vol.Optional("once", default=False): bool,  # 7.61 (#515): with "store" – only until it is ticked off
    }
)
@websocket_api.async_response
@journal_user
async def ws_shopping_missed(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#360: not got here – keep it for the next trip, get it at another shop, or take the mark back."""
    from .shopping_mode import _base_name  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415

    checkout = await async_get_checkout(hass)
    today = dt_util.now().date()
    content = _base_name(msg["summary"])
    if msg["action"] == "clear":
        checkout.clear(content)
    else:
        checkout.miss(content, msg.get("store"), today)
        if msg["action"] == "next":
            checkout.keep_for_next_trip(content, msg.get("store"), today)
        else:
            if not store_key(msg.get("target")):
                connection.send_error(msg["id"], "no_store", "a shop is needed")
                return
            (await async_get_stock(hass)).learn_store(msg["target"])
            checkout.set_prefer(content, msg["target"], once=msg["once"])
    checkout._save()
    connection.send_result(msg["id"], {"content": content, "missing": checkout.missing_count(content, msg.get("store"), today)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/product_store",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("store"): vol.Any(None, vol.All(str, vol.Length(max=60))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_product_store(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """7.61 (#515): "I always buy this at …" (None: nowhere in particular)."""
    from .stock_data import async_get_stock  # noqa: PLC0415

    checkout, stock = await async_get_checkout(hass), await async_get_stock(hass)
    store = stock.learn_store(msg["store"]) if store_key(msg["store"]) else None
    checkout.set_prefer(msg["content"], store, always=True)
    checkout._save()
    stock.save_now()
    connection.send_result(msg["id"], {"content": msg["content"], "store": store})


def async_setup_checkout_websocket(hass: HomeAssistant) -> None:
    for command in (ws_loyalty_cards, ws_loyalty_card_save, ws_loyalty_card_delete, ws_checkout, ws_shopping_missed, ws_product_store):
        websocket_api.async_register_command(hass, command)
