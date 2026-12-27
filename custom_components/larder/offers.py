"""Offers, coupons and receipts from other integrations (7.11, Block 96).

Larder fetches nothing itself: it only reads the sensors chosen in the settings (section *Offers*).

- #378 **Offer sensors** (e.g. ha-rewe, ha-lidl or an own REST sensor): the first attribute holding a list of offers
  is read; known keys for title, price, regular price, category, validity, brand and picture (German and English
  names, a simple mapping for anything else). An unavailable sensor simply has no offers.
- #379 **Matching**: shopping list entries, products below their minimum stock and things bought often get the
  cheapest matching offer – conservatively, word by word (*Butter* matches *Kerrygold Süßrahmbutter 250 g*, *Milch*
  not *Milchschokolade*). A match can be dismissed per product (for that offer).
- #380 **Push**: `larder.get_offers` answers the matches with summary and speech; with `only_new` each product comes
  at most once a week. A stock-up hint when the product keeps long and is used regularly.
- #381 **Coupons** of other integrations in the checkout view (coupon sensors), and a **new receipt** (receipt
  sensors): event `larder_receipt_detected` and a notification *Lidl purchase 23.40 € – put away now?*.
- #382 By voice: *What is on offer this week that we need?*, *Is butter on offer?*
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
import logging
import math
import re
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .journal import journal_user
from .keys import product_key
from .singleton import async_singleton
from .storage_guard import load_guarded

_LOGGER = logging.getLogger(__name__)

STORAGE_KEY = f"{DOMAIN}.offers"
STORAGE_VERSION = 1
DATA_OFFERS = "offers"
DATA_SETUP = "offers_setup"
EVENT_RECEIPT = f"{DOMAIN}_receipt_detected"
SERVICE_GET_OFFERS = "get_offers"
DISMISS_DAYS = 30
OFTEN_DAYS = 60
OFTEN_MIN = 2  # put away at least this often in OFTEN_DAYS → "bought often"
MAX_OFFERS = 500
STOCK_UP_KEEPS_DAYS = 60  # a stock-up hint only for what keeps at least this long
STOCK_UP_WEEKS = 13  # … and enough for about three months
REASONS = ("list", "low", "often")

_LIST_KEYS = ("offers", "discounts", "angebote", "products", "items", "deals", "prospekt")
_COUPON_LIST_KEYS = ("coupons", "available_coupons", "activated_coupons", "items", "offers")
_TITLE = ("title", "name", "product", "product_name", "productName", "titel", "bezeichnung", "artikel", "headline")
_PRICE = ("price", "offer_price", "discount_price", "sale_price", "current_price", "price_current", "angebotspreis", "preis", "new_price")
_REGULAR = ("regular_price", "original_price", "old_price", "price_before", "normal_price", "strike_price", "regularPrice",
            "oldPrice", "uvp", "streichpreis", "price_regular")
_CATEGORY = ("category", "kategorie", "category_name", "categoryName")
_VALID = ("valid_until", "valid_to", "validTo", "end_date", "endDate", "until", "gueltig_bis", "gültig_bis", "valid_till", "expires", "end")
_IMAGE = ("picture", "image", "image_url", "imageUrl", "picture_link", "img", "thumbnail")
_BRAND = ("brand", "marke", "manufacturer")
_DESCRIPTION = ("description", "beschreibung", "subtitle", "text", "discount", "rabatt")
_ACTIVE = ("activated", "active", "is_activated", "aktiviert")
_SHOP_ATTRS = ("store", "shop", "market", "market_name", "retailer", "merchant", "markt")
_TOTAL = ("total", "sum", "amount", "price", "summe", "betrag", "total_price")
_SHOPS = ("rewe", "lidl", "aldi süd", "aldi nord", "aldi", "edeka", "kaufland", "penny", "netto", "dm", "rossmann", "norma",
          "globus", "real", "tegut", "hit", "marktkauf", "denns", "alnatura", "bioc", "migros", "coop", "spar", "billa", "hofer",
          "albert heijn", "jumbo", "plus", "carrefour", "leclerc", "intermarché", "auchan", "tesco", "sainsbury", "asda")

_WORD = re.compile(r"[^\W\d_]+", re.UNICODE)
_NUMBER = re.compile(r"-?\d+(?:[.,]\d{1,2})?")
_STOP = {"und", "mit", "ohne", "der", "die", "das", "von", "and", "with", "the", "of", "et", "avec", "en", "met", "de", "le", "la",
         "bio", "frisch", "fresh", "pack", "packung", "stück", "stk", "je", "per", "pro", "ca", "versch", "verschiedene", "sorten"}


# ----- reading sensors -----


def _first(item: dict[str, Any], keys: tuple[str, ...]) -> Any:
    for key in keys:
        if (value := item.get(key)) not in (None, "", []):
            return value
    return None


def _text(value: Any) -> str:
    if isinstance(value, dict):
        value = value.get("name") or value.get("title") or ""
    return " ".join(str(value or "").split())


def price_of(value: Any) -> float | None:
    """1.49, "1,49 €", "€ 1.49" → 1.49; percentages and empty → None."""
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        return round(float(value), 2) if value > 0 else None
    if isinstance(value, dict):
        return price_of(value.get("value") or value.get("amount") or value.get("price"))
    text = str(value)
    if "%" in text:
        return None
    if not (found := _NUMBER.search(text.replace(" ", ""))):
        return None
    number = float(found.group().replace(",", "."))
    return round(number, 2) if number > 0 else None


def _day(value: Any) -> str | None:
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    text = str(value or "").strip()
    if not text:
        return None
    if match := re.match(r"(\d{4})-(\d{2})-(\d{2})", text):
        return "-".join(match.groups())
    if match := re.match(r"(\d{1,2})\.(\d{1,2})\.(\d{2,4})", text):
        day, month, year = (int(g) for g in match.groups())
        year += 2000 if year < 100 else 0
        try:
            return date(year, month, day).isoformat()
        except ValueError:
            return None
    try:
        return datetime.fromtimestamp(float(text), tz=dt_util.UTC).date().isoformat() if text.replace(".", "").isdigit() and len(text) >= 9 else None
    except (ValueError, OverflowError, OSError):
        return None


def shop_of(state: Any) -> str:
    """The shop of a sensor: an attribute (store, market …), else a known chain in its name, else its name."""
    attrs = state.attributes
    for key in _SHOP_ATTRS:
        if isinstance(value := attrs.get(key), str) and value.strip() and not value.strip().isdigit():
            return value.strip()[:40]
    friendly = str(attrs.get("friendly_name") or "")
    name = f"{friendly} {state.entity_id}".replace("_", " ")
    for shop in _SHOPS:
        if found := re.search(rf"(?<![^\W\d_]){re.escape(shop)}(?![^\W\d_])", name, re.IGNORECASE):
            word = found.group()
            return word if found.start() < len(friendly) else (shop.title() if len(shop) > 3 else shop.upper())
    return str(attrs.get("friendly_name") or state.entity_id)[:40]


def _list_of(attrs: dict[str, Any], keys: tuple[str, ...]) -> list[dict[str, Any]]:
    for key in keys:
        if isinstance(value := attrs.get(key), list) and any(isinstance(v, dict) for v in value):
            return [v for v in value if isinstance(v, dict)]
    for value in attrs.values():  # the simple mapping: any list of objects
        if isinstance(value, list) and value and all(isinstance(v, dict) for v in value[:5]):
            return value
    return []


def read_offers(hass: HomeAssistant, entity_ids: list[str], today: date | None = None) -> list[dict[str, Any]]:
    """The offers of the chosen sensors – still valid ones, with a title and a price or a regular price."""
    today = today or dt_util.now().date()
    out: list[dict[str, Any]] = []
    for entity_id in entity_ids:
        state = hass.states.get(entity_id)
        if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            continue
        shop = shop_of(state)
        for raw in _list_of(dict(state.attributes), _LIST_KEYS):
            title = _text(_first(raw, _TITLE))
            if not title:
                continue
            price = price_of(_first(raw, _PRICE))
            regular = price_of(_first(raw, _REGULAR))
            if regular is not None and price is not None and regular <= price:
                regular = None
            until = _day(_first(raw, _VALID))
            if until and until < today.isoformat():
                continue
            offer: dict[str, Any] = {"title": title[:120], "shop": shop, "entity_id": entity_id}
            for key, value in (("price", price), ("regular", regular), ("valid_until", until),
                               ("category", _text(_first(raw, _CATEGORY))[:60]), ("brand", _text(_first(raw, _BRAND))[:60])):
                if value:
                    offer[key] = value
            image = _first(raw, _IMAGE)
            if isinstance(image, str) and image.startswith("https://"):
                offer["image"] = image[:500]
            out.append(offer)
            if len(out) >= MAX_OFFERS:
                return out
    return out


def read_coupons(hass: HomeAssistant, entity_ids: list[str], store: str | None, today: date | None = None) -> list[dict[str, Any]]:
    """#381: coupons of other integrations (only those of the shop when one is given), activated ones first."""
    from .checkout import _same_shop  # noqa: PLC0415

    today = today or dt_util.now().date()
    out = []
    for entity_id in entity_ids:
        state = hass.states.get(entity_id)
        if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            continue
        shop = shop_of(state)
        if store and not _same_shop(shop.casefold(), store.casefold()):
            continue
        for raw in _list_of(dict(state.attributes), _COUPON_LIST_KEYS):
            title = _text(_first(raw, _TITLE))
            if not title:
                continue
            until = _day(_first(raw, _VALID))
            if until and until < today.isoformat():
                continue
            coupon = {"title": title[:120], "shop": shop}
            if description := _text(_first(raw, _DESCRIPTION)):
                coupon["description"] = description[:200]
            if until:
                coupon["valid_until"] = until
            active = _first(raw, _ACTIVE)
            if active is not None:
                coupon["activated"] = bool(active) and str(active).casefold() not in ("false", "0", "no")
            out.append(coupon)
    out.sort(key=lambda c: (not c.get("activated"), c.get("valid_until") or "9999", c["title"].casefold()))
    return out[:50]


# ----- matching -----


def _stem(word: str) -> str:
    for end in ("en", "n", "e", "s"):
        if len(word) > 4 and word.endswith(end):
            return word[: -len(end)]
    return word


def words(text: str) -> list[str]:
    return [_stem(w) for w in _WORD.findall((text or "").casefold().replace("ß", "ss")) if len(w) > 1 and w not in _STOP]


def matches(product: str, offer: dict[str, Any]) -> bool:
    """Conservative: every word of the product is a word of the offer, or the end of one (a German compound)."""
    wanted = words(product)
    if not wanted or all(len(w) < 3 for w in wanted):
        return False
    have = words(f"{offer.get('title', '')} {offer.get('brand', '')}")
    return all(any(h == w or (len(w) >= 4 and h.endswith(w)) for h in have) for w in wanted)


def best_offer(product: str, offers: list[dict[str, Any]], dismissed: set[str] | None = None) -> dict[str, Any] | None:
    """The cheapest matching offer (offers without a price last), not a dismissed one."""
    found = [o for o in offers if matches(product, o) and offer_key(o) not in (dismissed or set())]
    if not found:
        return None
    found.sort(key=lambda o: (o.get("price") is None, o.get("price") or 0, o["title"].casefold()))
    return found[0]


def offer_key(offer: dict[str, Any]) -> str:
    return f"{(offer.get('shop') or '').casefold()}|{(offer.get('title') or '').casefold()}"


def offer_text(offer: dict[str, Any], lang: str) -> str:
    """🏷 at Lidl 0.99 € instead of 1.49 €"""
    def money(value: float) -> str:
        text = f"{value:.2f}"
        return f"{text.replace('.', ',')} €" if lang != "en" else f"€{text}"

    at = {"de": "bei", "en": "at", "fr": "chez", "nl": "bij"}.get(lang, "at")
    instead = {"de": "statt", "en": "instead of", "fr": "au lieu de", "nl": "i.p.v."}.get(lang, "instead of")
    parts = [f"🏷 {at} {offer['shop']}"]
    if offer.get("price"):
        parts.append(money(offer["price"]))
        if offer.get("regular"):
            parts.append(f"{instead} {money(offer['regular'])}")
    return " ".join(parts)


# ----- the store -----


class Offers:
    """Dismissed matches, the week of the last push per product, the last state of the receipt sensors."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.dismissed: dict[str, dict[str, str]] = {}  # product key → offer key → day
        self.notified: dict[str, str] = {}  # product key → ISO week ("2026-W51")
        self.receipts: dict[str, str] = {}  # entity → last state

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "offers")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.dismissed = {k: dict(v) for k, v in (data.get("dismissed") or {}).items() if isinstance(v, dict)}
        self.notified = {k: str(v) for k, v in (data.get("notified") or {}).items()}
        self.receipts = {k: str(v) for k, v in (data.get("receipts") or {}).items()}

    def _save(self) -> None:
        self._store.async_delay_save(lambda: {"dismissed": self.dismissed, "notified": self.notified, "receipts": self.receipts}, 1)

    def tidy(self, today: date) -> None:
        since = (today - timedelta(days=DISMISS_DAYS)).isoformat()
        for key in list(self.dismissed):
            self.dismissed[key] = {o: d for o, d in self.dismissed[key].items() if d >= since}
            if not self.dismissed[key]:
                del self.dismissed[key]
        week = _week(today)
        self.notified = {k: w for k, w in self.notified.items() if w >= _week(today - timedelta(days=21)) or w == week}

    def dismissed_for(self, key: str) -> set[str]:
        return set(self.dismissed.get(key) or {})

    def dismiss(self, key: str, okey: str, today: date) -> None:
        self.dismissed.setdefault(key, {})[okey] = today.isoformat()
        self._save()


def _week(day: date) -> str:
    iso = day.isocalendar()
    return f"{iso[0]}-W{iso[1]:02d}"


async def async_get_offers(hass: HomeAssistant) -> Offers:
    async def create() -> Offers:
        offers = Offers(hass)
        await offers.async_load()
        return offers

    return await async_singleton(hass, DATA_OFFERS, create)


def _settings(hass: HomeAssistant) -> Any:
    return hass.data.get(DOMAIN, {}).get("estimator")


def offer_sensors(hass: HomeAssistant) -> list[str]:
    return list(getattr(_settings(hass), "offer_sensors", None) or [])


def coupon_sensors(hass: HomeAssistant) -> list[str]:
    return list(getattr(_settings(hass), "coupon_sensors", None) or [])


def receipt_sensors(hass: HomeAssistant) -> list[str]:
    return list(getattr(_settings(hass), "receipt_sensors", None) or [])


def current_offers(hass: HomeAssistant) -> list[dict[str, Any]]:
    return read_offers(hass, offer_sensors(hass))


# ----- what we need -----


async def async_needed(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Products we need with their best offer: on a shopping list, below the minimum stock, bought often.

    One entry per product: {key, name, reason, count, offer, stock_up?}.
    """
    from .price_trends import rate_offer  # noqa: PLC0415 - avoids an import cycle
    from .shopping_mode import _base_name, _open_items, shopping_lists  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415
    from .stock_view import stock_overview  # noqa: PLC0415

    offers = current_offers(hass)
    if not offers:
        return []
    stock = await async_get_stock(hass)
    store = await async_get_offers(hass)
    today = dt_util.now().date()
    store.tidy(today)
    overview = {p["key"]: p for p in stock_overview(hass, stock.minimums, stock)}
    wanted: dict[str, tuple[str, str]] = {}
    for entity_id in shopping_lists(hass, stock):
        try:
            items = await _open_items(hass, entity_id)
        except Exception:  # noqa: BLE001 - a list that cannot be read has no offers
            continue
        for item in items:
            if name := _base_name(str(item.get("summary") or "")):
                wanted.setdefault(product_key(name), (name, "list"))
    for key, product in overview.items():
        if product.get("low"):
            wanted.setdefault(key, (product["name"], "low"))
    since = (today - timedelta(days=OFTEN_DAYS)).isoformat()
    counts: dict[str, int] = {}
    names: dict[str, str] = {}
    for record in stock.put_away_log:
        if str(record.get("day") or "") >= since and (name := str(record.get("content") or "").strip()):
            key = product_key(name)
            counts[key] = counts.get(key, 0) + 1
            names.setdefault(key, name)
    for key, count in counts.items():
        if count >= OFTEN_MIN:
            wanted.setdefault(key, (names[key], "often"))
    out = []
    for key, (name, reason) in wanted.items():
        offer = best_offer(name, offers, store.dismissed_for(key))
        if offer is None:
            continue
        product = overview.get(key) or {}
        offer = rate_offer(hass, stock, name, offer, today)  # 7.41 (#495)
        entry: dict[str, Any] = {"key": key, "name": name, "reason": reason, "count": int(product.get("count") or 0), "offer": offer}
        if hint := stock_up(product, today):
            entry["stock_up"] = hint
        out.append(entry)
    out.sort(key=lambda e: (REASONS.index(e["reason"]), e["name"].casefold()))
    return out


def stock_up(product: dict[str, Any], today: date) -> dict[str, Any] | None:
    """#380: worth stocking up – it keeps long (best before at least two months away) and is used regularly."""
    usage = product.get("usage") or {}
    per_week = usage.get("per_week")
    earliest = product.get("earliest")
    if not per_week or per_week <= 0 or not earliest:
        return None
    keeps = (date.fromisoformat(earliest) - today).days
    if keeps < STOCK_UP_KEEPS_DAYS:
        return None
    weeks = min(STOCK_UP_WEEKS, keeps // 7)
    amount = math.ceil(per_week * weeks)
    if amount < 2:
        return None
    return {"amount": amount, "months": max(1, round(weeks / 4.33))}


TEXTS = {
    "de": {
        "reason": {"list": "auf der Liste", "low": "knapp", "often": "oft gekauft"},
        "line": lambda e, offer: f"{e['name']}: {offer}",
        "left": lambda n: f" – nur noch {n} da" if n else " – nichts mehr da",
        "stock": lambda s: f" Vorrat lohnt sich: {s['amount']} reichen bei eurem Verbrauch etwa {s['months']} Monat{'e' if s['months'] != 1 else ''}.",
        "head": "🏷 Angebote, die ihr braucht:",
        "title": "Larder: Angebote",
        "button": "🛒 Einkaufsliste",
        "speak": lambda e: f"{e['name']} ist diese Woche bei {e['offer']['shop']} im Angebot" + (f" für {e['offer']['price']:.2f} Euro".replace(".", ",") if e["offer"].get("price") else ""),
        "none": "Diese Woche ist nichts im Angebot, das ihr braucht.",
        "none_for": lambda p: f"{p} ist gerade nicht im Angebot.",
        "off": "Es sind keine Angebots-Sensoren eingerichtet.",
        "and": " und ",
        "receipt": lambda shop, total: f"{shop}-Einkauf{f' {total:.2f} €'.replace('.', ',') if total else ''} – jetzt einräumen?",
        "receipt_title": "Larder: neuer Kassenbon",
        "receipt_link": "📥 Einräumen",
    },
    "en": {
        "reason": {"list": "on the list", "low": "running low", "often": "bought often"},
        "line": lambda e, offer: f"{e['name']}: {offer}",
        "left": lambda n: f" – only {n} left" if n else " – none left",
        "stock": lambda s: f" Stocking up is worth it: {s['amount']} last about {s['months']} month{'s' if s['months'] != 1 else ''} at your rate.",
        "head": "🏷 Offers you need:",
        "title": "Larder: offers",
        "button": "🛒 Shopping list",
        "speak": lambda e: f"{e['name']} is on offer at {e['offer']['shop']} this week" + (f" for {e['offer']['price']:.2f} euros" if e["offer"].get("price") else ""),
        "none": "Nothing you need is on offer this week.",
        "none_for": lambda p: f"{p} is not on offer right now.",
        "off": "No offer sensors are set up.",
        "and": " and ",
        "receipt": lambda shop, total: f"{shop} purchase{f' €{total:.2f}' if total else ''} – put away now?",
        "receipt_title": "Larder: new receipt",
        "receipt_link": "📥 Put away",
    },
    "fr": {
        "reason": {"list": "sur la liste", "low": "presque épuisé", "often": "acheté souvent"},
        "line": lambda e, offer: f"{e['name']} : {offer}",
        "left": lambda n: f" – plus que {n}" if n else " – plus rien",
        "stock": lambda s: f" Faire des réserves vaut le coup : {s['amount']} durent environ {s['months']} mois à votre rythme.",
        "head": "🏷 Promotions dont vous avez besoin :",
        "title": "Larder : promotions",
        "button": "🛒 Liste de courses",
        "speak": lambda e: f"{e['name']} est en promotion chez {e['offer']['shop']} cette semaine" + (f" à {e['offer']['price']:.2f} euros".replace(".", ",") if e["offer"].get("price") else ""),
        "none": "Rien de ce dont vous avez besoin n'est en promotion cette semaine.",
        "none_for": lambda p: f"{p} n'est pas en promotion en ce moment.",
        "off": "Aucun capteur de promotions n'est configuré.",
        "and": " et ",
        "receipt": lambda shop, total: f"Achat {shop}{f' {total:.2f} €'.replace('.', ',') if total else ''} – ranger maintenant ?",
        "receipt_title": "Larder : nouveau ticket",
        "receipt_link": "📥 Ranger",
    },
    "nl": {
        "reason": {"list": "op de lijst", "low": "bijna op", "often": "vaak gekocht"},
        "line": lambda e, offer: f"{e['name']}: {offer}",
        "left": lambda n: f" – nog maar {n}" if n else " – niets meer",
        "stock": lambda s: f" Inslaan loont: {s['amount']} gaan bij jullie verbruik ongeveer {s['months']} maand{'en' if s['months'] != 1 else ''} mee.",
        "head": "🏷 Aanbiedingen die jullie nodig hebben:",
        "title": "Larder: aanbiedingen",
        "button": "🛒 Boodschappenlijst",
        "speak": lambda e: f"{e['name']} is deze week in de aanbieding bij {e['offer']['shop']}" + (f" voor {e['offer']['price']:.2f} euro".replace(".", ",") if e["offer"].get("price") else ""),
        "none": "Deze week is niets in de aanbieding dat jullie nodig hebben.",
        "none_for": lambda p: f"{p} is nu niet in de aanbieding.",
        "off": "Er zijn geen aanbiedingssensoren ingesteld.",
        "and": " en ",
        "receipt": lambda shop, total: f"Aankoop {shop}{f' {total:.2f} €'.replace('.', ',') if total else ''} – nu opruimen?",
        "receipt_title": "Larder: nieuw kassabon",
        "receipt_link": "📥 Opruimen",
    },
}


def texts(language: str | None) -> dict[str, Any]:
    return TEXTS.get((language or "en").split("-")[0], TEXTS["en"])


def summary_of(entries: list[dict[str, Any]], language: str) -> tuple[str, str]:
    lang = (language or "en").split("-")[0]
    t = texts(lang)
    if not entries:
        return "", t["none"]
    lines = [t["head"]]
    for entry in entries:
        line = f"• {t['line'](entry, offer_text(entry['offer'], lang if lang in TEXTS else 'en'))}"
        if entry["reason"] in ("low", "often") or entry["count"] <= 1:
            line += t["left"](entry["count"])
        if entry.get("stock_up"):
            line += "." + t["stock"](entry["stock_up"])
        lines.append(line)
    speech = t["and"].join(t["speak"](e) for e in entries[:3]) + "."
    return "\n".join(lines), speech


async def async_offers_response(hass: HomeAssistant, only_new: bool = False, product: str | None = None) -> dict[str, Any]:
    """The answer of `larder.get_offers` (and of voice): matches, summary and speech."""
    language = hass.config.language
    configured = bool(offer_sensors(hass))
    if product:
        offers = current_offers(hass)
        found = [o for o in offers if matches(product, o)]
        found.sort(key=lambda o: (o.get("price") is None, o.get("price") or 0))
        t = texts(language)
        lang = (language or "en").split("-")[0]
        if not found:
            return {"configured": configured, "count": 0, "offers": [], "summary": "", "speech": t["none_for"](product) if configured else t["off"]}
        lines = [offer_text(o, lang if lang in TEXTS else "en") + f" – {o['title']}" for o in found[:5]]
        return {"configured": configured, "count": len(found), "offers": found[:20], "summary": "\n".join(lines),
                "speech": t["speak"]({"name": product, "offer": found[0]}) + "."}
    entries = await async_needed(hass)
    if only_new:
        store = await async_get_offers(hass)
        week = _week(dt_util.now().date())
        entries = [e for e in entries if store.notified.get(e["key"]) != week]
        for entry in entries:
            store.notified[entry["key"]] = week
        if entries:
            store._save()
    summary, speech = summary_of(entries, language)
    t = texts(language)
    if not configured:
        speech = t["off"]
    from .const import PANEL_URL_PATH  # noqa: PLC0415

    return {"configured": configured, "count": len(entries), "matches": entries, "summary": summary, "speech": speech,
            "title": t["title"], "button": t["button"], "url": f"/{PANEL_URL_PATH}?view=shopping"}


# ----- receipts (#381) -----


def _receipt_total(state: Any) -> float | None:
    for key in _TOTAL:
        if (value := price_of(state.attributes.get(key))) is not None:
            return value
    try:
        value = float(state.state)
    except (TypeError, ValueError):
        return None
    return round(value, 2) if value > 0 else None


async def async_receipt_changed(hass: HomeAssistant, entity_id: str) -> bool:
    """A receipt sensor changed: a new purchase (not the first reading, not unavailable) → event and notification."""
    state = hass.states.get(entity_id)
    if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN, ""):
        return False
    store = await async_get_offers(hass)
    mark = f"{state.state}|{state.attributes.get('date') or state.attributes.get('purchase_date') or state.attributes.get('id') or ''}"
    before = store.receipts.get(entity_id)
    store.receipts[entity_id] = mark
    store._save()
    if before is None or before == mark:
        return False
    from .const import PANEL_URL_PATH  # noqa: PLC0415

    shop = shop_of(state)
    total = _receipt_total(state)
    hass.bus.async_fire(EVENT_RECEIPT, {"entity_id": entity_id, "shop": shop, "total": total})
    t = texts(hass.config.language)
    message = f"{t['receipt'](shop, total)}\n\n[{t['receipt_link']}](/{PANEL_URL_PATH}?putaway=1)"
    from homeassistant.components import persistent_notification  # noqa: PLC0415

    persistent_notification.async_create(hass, message, title=t["receipt_title"], notification_id=f"{DOMAIN}_receipt_{entity_id}")
    return True


@callback
def _track_receipts(hass: HomeAssistant) -> None:
    data = hass.data.setdefault(DOMAIN, {})
    if unsub := data.pop("offers_receipt_unsub", None):
        unsub()
    entities = receipt_sensors(hass)
    if not entities:
        return

    async def changed(event: Event[EventStateChangedData]) -> None:
        await async_receipt_changed(hass, event.data["entity_id"])

    data["offers_receipt_unsub"] = async_track_state_change_event(hass, entities, changed)


# ----- WebSocket and actions -----


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/offers"})
@websocket_api.async_response
@journal_user
async def ws_offers(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The matches (what we need) and how many offers the sensors have."""
    connection.send_result(msg["id"], {"configured": bool(offer_sensors(hass)), "offers": len(current_offers(hass)), "matches": await async_needed(hass)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/offer_dismiss",
        vol.Required("product"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("shop"): vol.All(str, vol.Length(max=60)),
        vol.Required("title"): vol.All(str, vol.Length(min=1, max=200)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_offer_dismiss(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#379: this offer does not fit this product – it is not shown for it again (for 30 days)."""
    from .shopping_mode import _base_name  # noqa: PLC0415

    store = await async_get_offers(hass)
    store.dismiss(product_key(_base_name(msg["product"])), offer_key(msg), dt_util.now().date())
    connection.send_result(msg["id"], {"ok": True})


async def async_setup_offers(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if not domain_data.get(DATA_SETUP):
        domain_data[DATA_SETUP] = True
        for command in (ws_offers, ws_offer_dismiss):
            websocket_api.async_register_command(hass, command)

        async def handle(call: ServiceCall) -> dict[str, Any]:
            if call.context.user_id and await hass.auth.async_get_user(call.context.user_id) is None:
                raise Unauthorized(context=call.context)
            return await async_offers_response(hass, call.data["only_new"], call.data.get("product") or None)

        hass.services.async_register(
            DOMAIN,
            SERVICE_GET_OFFERS,
            handle,
            schema=vol.Schema({vol.Optional("only_new", default=False): bool, vol.Optional("product"): vol.All(str, vol.Length(max=100))}),
            supports_response=SupportsResponse.ONLY,
        )
        from homeassistant.helpers.dispatcher import async_dispatcher_connect  # noqa: PLC0415

        from .const import SIGNAL_SETTINGS_CHANGED  # noqa: PLC0415

        async def settings_changed() -> None:
            await async_setup_offers(hass)

        @callback
        def on_settings() -> None:
            hass.async_create_task(settings_changed(), f"{DOMAIN}_offers")

        async_dispatcher_connect(hass, SIGNAL_SETTINGS_CHANGED, on_settings)
    # the receipt sensors of the settings (again after a change of the settings)
    store = await async_get_offers(hass)
    for entity_id in receipt_sensors(hass):
        if entity_id not in store.receipts and (state := hass.states.get(entity_id)) is not None and state.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN):
            store.receipts[entity_id] = f"{state.state}|{state.attributes.get('date') or state.attributes.get('purchase_date') or state.attributes.get('id') or ''}"
    _track_receipts(hass)
