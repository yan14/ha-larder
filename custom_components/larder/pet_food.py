"""7.42 (#496): the animals, what they must not have, and how long their food lasts.

Only with the feature "pets". A file of its own (`larder.pets`); the names of the animals never leave it: they are in the
answers for the dashboard only – not in actions, events, notifications, lists, diagnoses or questions to an AI.

**Check** of a product against what an animal must not have, by its name and its ingredients:

* `contains`   – it is named there.
* `unclear`    – only a group is named that may contain it ("meat and animal derivatives", "cereals").
* `not_listed` – there are ingredients, and it is not among them. Never "fits": a list can be old or incomplete.
* `unknown`    – no ingredients are known.

**After opening** (what the pack says comes first): wet food 2 days in the fridge, dry food 30 days. Royal Canin gives
two days for wet food and one month of best quality for dry food (FAQ). The FDA asks to put opened wet food into the
fridge at once.

No feeding advice: amounts are only what the household typed in.
"""

from __future__ import annotations

from datetime import date
import re
from typing import Any
from uuid import uuid4

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN, KIND_HOUSEHOLD
from .errors import send_error
from .journal import journal_user
from .keys import product_key
from .pets import is_pet, pets_on
from .request_ids import REQUEST_ID, idempotent
from .singleton import async_singleton
from .storage_guard import load_guarded

DATA = "pet_food"
STORAGE_KEY = f"{DOMAIN}.pets"
SAVE_DELAY = 2
KINDS = ("cat", "dog", "small", "bird", "fish", "other")
FOODS = ("wet", "dry", "treat", "none")  # none: no food at all (litter, toys)
FEED_TYPES = ("complete", "complementary")
ANALYSIS = ("protein", "fat", "fibre", "ash", "moisture")
UNITS = ("g", "ml", "pcs")
OPENED_DAYS = {"wet": 2, "dry": 30}
MAX_ANIMALS = 20
MAX_AVOID = 20
MAX_TEXT = 4000
MAX_CODES = 500
MONTH = 30.4

_START = r"(?<![a-zà-ÿœ])"
_POULTRY = r"geflügel|poultry|volaille|gevogelte|pluimvee"
_MEAT = (
    r"tierische[nrs]? (?:neben)?erzeugnis|tierische[nrs]? (?:proteine?|eiweiss|fett)|animal (?:derivative|by-?product|protein|fat)|"
    r"(?:sous-produits|protéines|graisses)[^,;]{0,12} animal|dierlijke (?:bijproduct|eiwit|vet)|"
    r"(?:frisch|muskel)?fleisch(?:mehl)?(?![a-zà-ÿ])|meat(?: meal)?(?![a-z])|viandes?(?![a-z])|vlees(?:meel)?(?![a-z])"
)
_CEREAL = r"getreide|cereal|céréale|granen|graan(?![a-z])|grains?(?![a-z])"
_PLANT = r"pflanzliche[nrs]? (?:neben|eiweiss|protein)|vegetable (?:protein|derivative|by-?product)|(?:protéines|sous-produits)[^,;]{0,12} végétal|plantaardige (?:eiwit|bijproduct)"
# what an animal must not have: (named, only a group that may contain it); casefolded text, so "ß" is "ss"
AVOID: dict[str, tuple[str, str | None]] = {
    "chicken": (r"huhn|hühn|hähnchen|hahn(?![a-zà-ÿ])|chicken|poulet|kip(?![a-z])|kippen|kuiken", f"{_POULTRY}|{_MEAT}"),
    "turkey": (r"pute|truthahn|truthuhn|turkey|dinde|kalkoen", f"{_POULTRY}|{_MEAT}"),
    "duck": (r"enten|ente(?![a-zà-ÿ])|duck|canard|eend", f"{_POULTRY}|{_MEAT}"),
    "beef": (r"rind(?!en?(?![a-zà-ÿ]))|kalb|beef|veal|b(?:œ|oe)uf|veau|runder|rundvlees|rund(?![a-z])(?!\s+\d)", _MEAT),
    "pork": (r"schwein|speck|pork|bacon|porc(?![a-z])|varken", _MEAT),
    "lamb": (r"lamm|schaf|hammel|lamb|mutton|agneau|mouton|lams|schaap", _MEAT),
    "rabbit": (r"kaninchen|rabbit|lapin|konijn", _MEAT),
    "fish": (r"fisch|fish|lachs|salmon|thunfisch|tuna|forelle|trout|hering|herring|sardin|kabeljau|makrele|poisson|saumon|thon(?![a-z])|vis(?![a-z])|visolie|zalm|tonijn", None),
    "egg": (r"ei(?![a-zà-ÿ])|eier|vollei|eggs?(?![a-z])|(?:œ|oe)ufs?(?![a-z])|eieren", None),
    "milk": (r"milch|molke|käse|joghurt|quark|la[ck]tose|milk|whey|cheese|yogh?urt|casein|kasein|lait|fromage|melk|kaas", None),
    "grain": (rf"{_CEREAL}|weizen|gerste|hafer|roggen|dinkel|hirse|mais|reis|wheat|barley|oat|rye(?![a-z])|maize|corn|rice|blé|orge|avoine|maïs|riz|tarwe|gerst|haver|rogge|rijst", None),
    "wheat": (r"weizen|dinkel|wheat|spelt|blé|froment|épeautre|tarwe", f"{_CEREAL}|gluten"),
    "corn": (r"mais|maize|corn|maïs", _CEREAL),
    "soy": (r"soja|soy", _PLANT),
    "potato": (r"kartoffel|potato|pommes? de terre|aardappel", None),
    "pea": (r"erbse|peas?(?![a-z])|pois(?![a-z])|erwt", _PLANT),
}
_IN_WORD = {"egg": r"hühnerei|wachtelei|vollei", "fish": r"fisch|lachs", "chicken": r"hähnchen|hühnchen", "milk": r"milch|käse", "grain": r"getreide|weizen", "wheat": r"weizen"}
_WITHOUT = re.compile(r"(?<![a-zà-ÿ])(?:ohne|frei von|without|free (?:from|of)|no|sans|zonder|vrij van)\s+(?:zusatz von\s+|added\s+)?[a-zà-ÿœ]+")
_FREE = re.compile(r"[a-zà-ÿœ]+(?:-?(?:frei|vrij)(?:e[nrsm]?)?|[-\s]free(?![-\s](?:range|from|of)))(?![a-z])")

_CATS = re.compile(rf"{_START}(?:katze|kater|kätzchen|kitten|cats?(?![a-z])|chat(?:on)?s?(?![a-z])|katten|kat(?![a-z])|whiskas|sheba|kitekat|dreamies|felix|gourmet gold)")
_DOGS = re.compile(rf"{_START}(?:hund|welpe|dogs?(?![a-z])|pupp(?:y|ies)|chien|chiot|hond|pedigree|frolic|chappi|rinti)")
_NOT_FOOD = re.compile(r"(?<!be)streu|litter|litière|strooisel|kattenbak|catsan|kotbeutel|hundebeutel|poop|spielzeug|(?:cat|dog|pet) toy|jouet|speelgoed|shampoo|bürste|windel|unterlage|vogelsand")
_WET = re.compile(r"nass(?:futter|nahrung)?|dosenfutter|feuchtfutter|wet ?food|pâtée|natvoer|in (?:gelee|jelly|sauce|sosse|gravy|saus)|en (?:gelée|sauce)|pastete|frischebeutel|portionsbeutel|pouch")
_DRY = re.compile(r"trocken(?:futter|nahrung|voll)|dry ?food|kibble|croquette|droogvoer|brokken|brokjes|kroketten")
_TREAT = re.compile(r"leckerli|snack|treat|friandise|kaustange|kauknochen|dreamies")


def _norm(text: Any) -> str:
    return " ".join(str(text or "").split()).casefold()


def kinds_of(content: str) -> set[str] | None:
    """The kinds a product is meant for by its name; None: it does not say."""
    name = _norm(content)
    found = {kind for kind, pattern in (("cat", _CATS), ("dog", _DOGS)) if pattern.search(name)}
    return found if len(found) == 1 else None


def food_of(content: str, facts: dict[str, Any] | None = None) -> str | None:
    """wet | dry | treat | none; what the household said first, then the name. None: not known."""
    if facts and facts.get("food") in FOODS:
        return facts["food"]
    name = _norm(content)
    if _NOT_FOOD.search(name):
        return "none"
    for food, pattern in (("treat", _TREAT), ("wet", _WET), ("dry", _DRY)):
        if pattern.search(name):
            return food
    return None


def _hit(pattern: str, text: str) -> bool:
    return bool(re.search(f"{_START}(?:{pattern})", text))


def check_term(term: str, name: str, ingredients: str) -> str:
    """contains | unclear | not_listed | unknown for one thing an animal must not have."""
    known = bool(ingredients.strip())
    text = _FREE.sub(" ", _WITHOUT.sub(" ", f"{_norm(name)} ; {_norm(ingredients)}"))
    if term in AVOID:
        named, group = AVOID[term]
        if _hit(named, text) or (term in _IN_WORD and re.search(_IN_WORD[term], text)):
            return "contains"
        if known and group and _hit(group, text):
            return "unclear"
    else:
        own = re.escape(_norm(term))
        # a short word only as a whole one, a longer one also inside another ("Lupine" in "Süsslupinen")
        if re.search(own if len(_norm(term)) >= 4 else rf"{_START}{own}(?![a-zà-ÿœ])", text):
            return "contains"
    return "not_listed" if known else "unknown"


_RANK = {"contains": 0, "unclear": 1, "unknown": 2, "not_listed": 3}


def check(animals: list[dict[str, Any]], content: str, facts: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    """The product against every animal it may be for, worst first: [{"id", "name", "level", "terms"}]."""
    if food_of(content, facts) == "none":
        return []
    kinds = kinds_of(content)
    out = []
    for animal in animals:
        if not animal["avoid"] or (kinds and animal["kind"] in ("cat", "dog") and animal["kind"] not in kinds):
            continue
        levels = {term: check_term(term, content, (facts or {}).get("ingredients") or "") for term in animal["avoid"]}
        level = min(levels.values(), key=_RANK.__getitem__)
        out.append({"id": animal["id"], "name": animal["name"], "level": level, "terms": [t for t, found in levels.items() if found == level]})
    return sorted(out, key=lambda r: _RANK[r["level"]])


def _number(value: Any, top: float = 100) -> float | None:
    try:
        number = float(str(value).replace(",", ".").strip().rstrip("%"))
    except ValueError:
        return None
    return round(number, 2) if 0 <= number <= top else None


def clean_facts(raw: Any) -> dict[str, Any]:
    """Only what is usable: ingredients, kind of food, complete or complementary, analysis in %."""
    if not isinstance(raw, dict):
        return {}
    out: dict[str, Any] = {}
    if isinstance(raw.get("ingredients"), str) and (text := " ".join(raw["ingredients"].split())[:MAX_TEXT]):
        out["ingredients"] = text
    if raw.get("food") in FOODS:
        out["food"] = raw["food"]
    if raw.get("feed_type") in FEED_TYPES:
        out["feed_type"] = raw["feed_type"]
    analysis = raw.get("analysis") if isinstance(raw.get("analysis"), dict) else {}
    if values := {k: n for k in ANALYSIS if (n := _number(analysis.get(k))) is not None}:
        out["analysis"] = values
    return out


# names at Open Pet Food Facts, with "_100g" or without
_OFF = {
    "protein": ("crude-protein", "proteins"), "fat": ("crude-fat", "fat"), "fibre": ("crude-fibre", "crude-fiber", "fiber"),
    "ash": ("crude-ash", "ash"), "moisture": ("moisture", "water"),
}


def facts_from_off(product: dict[str, Any], language: str) -> dict[str, Any]:
    """Ingredients and analysis of an answer of Open Pet Food Facts."""
    lang = language.lower()[:2]
    text = next((v for k in (f"ingredients_text_{lang}", "ingredients_text", "ingredients_text_de", "ingredients_text_en") if (v := str(product.get(k) or "").strip())), "")
    n = product.get("nutriments") if isinstance(product.get("nutriments"), dict) else {}
    analysis = {k: next((n[f] for name in names for f in (f"{name}_100g", name) if n.get(f) is not None), None) for k, names in _OFF.items()}
    return clean_facts({"ingredients": text.replace("_", ""), "analysis": analysis})


class PetFood:
    def __init__(self, hass: HomeAssistant) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.animals: list[dict[str, Any]] = []
        self.products: dict[str, dict[str, Any]] = {}  # product → {"name", facts, "source", "amounts": {animal: {amount, unit}}}
        self.codes: dict[str, dict[str, Any]] = {}  # barcode → facts of Open Pet Food Facts

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "pets")

    def _load_data(self, data: dict[str, Any]) -> None:
        self.animals = [a for raw in data.get("animals") or [] if (a := self._animal(raw))][:MAX_ANIMALS]
        ids = {a["id"] for a in self.animals}
        self.products = {}
        for key, raw in (data.get("products") or {}).items():
            if not isinstance(raw, dict) or not raw.get("name"):
                continue
            row = {"name": str(raw["name"]), **clean_facts(raw)}
            if raw.get("source"):
                row["source"] = str(raw["source"])
            if amounts := self._amounts(raw.get("amounts"), ids):
                row["amounts"] = amounts
            self.products[str(key)] = row
        self.codes = {str(k): facts for k, v in (data.get("codes") or {}).items() if (facts := clean_facts(v))}

    @staticmethod
    def _animal(raw: Any) -> dict[str, Any] | None:
        if not isinstance(raw, dict) or not (name := " ".join(str(raw.get("name") or "").split())[:40]):
            return None
        avoid = [t for t in dict.fromkeys(" ".join(str(t).split())[:40] for t in raw.get("avoid") or [] if isinstance(t, str)) if t]
        return {"id": str(raw.get("id") or uuid4().hex[:8]), "name": name, "kind": raw["kind"] if raw.get("kind") in KINDS else "other", "avoid": avoid[:MAX_AVOID]}

    @staticmethod
    def _amounts(raw: Any, ids: set[str]) -> dict[str, dict[str, Any]]:
        out = {}
        for animal, row in (raw.items() if isinstance(raw, dict) else ()):
            if animal in ids and isinstance(row, dict) and row.get("unit") in UNITS and (n := _number(row.get("amount"), 100000)):
                out[animal] = {"amount": n, "unit": row["unit"]}
        return out

    def data(self) -> dict[str, Any]:
        return {"animals": self.animals, "products": self.products, "codes": self.codes}

    def save(self) -> None:
        self._store.async_delay_save(self.data, SAVE_DELAY)

    def save_animal(self, raw: dict[str, Any]) -> dict[str, Any]:
        animal = self._animal(raw)
        if animal is None:
            raise ValueError("no_name")
        if any(a["name"].casefold() == animal["name"].casefold() and a["id"] != animal["id"] for a in self.animals):
            raise ValueError("exists")
        at = next((i for i, a in enumerate(self.animals) if a["id"] == animal["id"]), None)
        if raw.get("id") and at is None:
            raise ValueError("not_found")
        if at is None:
            if len(self.animals) >= MAX_ANIMALS:
                raise ValueError("too_many")
            self.animals.append(animal)
        else:
            self.animals[at] = animal
        self.save()
        return animal

    def delete_animal(self, animal_id: str) -> None:
        self.animals = [a for a in self.animals if a["id"] != animal_id]
        for key, row in list(self.products.items()):
            if (row.get("amounts") or {}).pop(animal_id, None) and not row["amounts"]:
                row.pop("amounts")
            if set(row) <= {"name"}:
                del self.products[key]
        self.save()

    def save_product(self, content: str, changes: dict[str, Any]) -> None:
        """Set what is in `changes`; None or empty removes it."""
        key = product_key(content)
        row = dict(self.products.get(key) or {"name": content.strip()})
        clean = clean_facts(changes)
        for field in ("ingredients", "food", "feed_type", "analysis"):
            if field in changes:
                row.pop(field, None)
                if field in clean:
                    row[field] = clean[field]
        if "ingredients" in changes:
            row.pop("source", None)
            if "ingredients" in clean:
                row["source"] = changes.get("source") if changes.get("source") in ("manual", "photo") else "manual"
        if "amounts" in changes:
            row.pop("amounts", None)
            if amounts := self._amounts(changes["amounts"], {a["id"] for a in self.animals}):
                row["amounts"] = amounts
        if set(row) <= {"name"}:
            self.products.pop(key, None)
        else:
            self.products[key] = row
        self.save()

    def remember_code(self, code: str, facts: dict[str, Any]) -> None:
        if not (facts := clean_facts(facts)) or self.codes.get(code) == facts:
            return
        self.codes.pop(code, None)
        self.codes[code] = facts
        while len(self.codes) > MAX_CODES:
            self.codes.pop(next(iter(self.codes)))
        self.save()

    def facts(self, content: str, codes: set[str] | tuple[str, ...] = ()) -> dict[str, Any]:
        """What is known of a product: typed or read here first, field by field, then Open Pet Food Facts."""
        own = self.products.get(product_key(content)) or {}
        found = next((self.codes[c] for c in codes if c in self.codes), {})
        out = {k: own.get(k) or found.get(k) for k in ("ingredients", "food", "feed_type", "analysis") if own.get(k) or found.get(k)}
        if out.get("ingredients"):
            out["source"] = own.get("source", "manual") if own.get("ingredients") else "openpetfoodfacts"
        return out


async def async_get_pet_food(hass: HomeAssistant) -> PetFood:
    async def create() -> PetFood:
        store = PetFood(hass)
        await store.async_load()
        return store

    return await async_singleton(hass, DATA, create)


# ----- how long it lasts and what it costs -----


def reach(amounts: dict[str, dict[str, Any]], product: dict[str, Any] | None) -> dict[str, Any]:
    """{"days", "per_day" (pieces), "cost": {animal: per month}} for one product; "missing": size | stock | price."""
    count = float((product or {}).get("count") or 0)
    size = (product or {}).get("size") or {}
    per_piece = float(size.get("amount") or 0)
    pieces: dict[str, float] = {}
    for animal, row in amounts.items():
        if row["unit"] == "pcs":
            pieces[animal] = row["amount"]
        elif per_piece and size.get("unit") == row["unit"]:
            pieces[animal] = row["amount"] / per_piece
        else:
            return {"days": None, "missing": "size"}
    total = sum(pieces.values())
    if not total:
        return {"days": None}
    left = count
    if per_piece and product and product.get("amount") is not None and size.get("unit") in ("g", "ml"):
        left = float(product["amount"]) / per_piece  # an opened pack counts with what is left
    out: dict[str, Any] = {"days": int(left / total + 1e-9), "per_day": round(total, 3)}
    if price := ((product or {}).get("price") or {}).get("price"):
        each = float(price) / max(1, int((product or {}).get("pack_size") or 1))
        out["cost"] = {a: round(n * each * MONTH, 2) for a, n in pieces.items()}
        out["estimated"] = (product or {})["price"].get("source") == "openprices"
    else:
        out["missing"] = "price"
    return out


def _codes(hass: HomeAssistant) -> dict[str, set[str]]:
    from .stock_view import pack_entries  # noqa: PLC0415

    out: dict[str, set[str]] = {}
    for pack in pack_entries(hass):
        if pack.get("ean"):
            out.setdefault(product_key(pack["content"]), set()).add(str(pack["ean"]))
    return out


async def async_pets_view(hass: HomeAssistant) -> dict[str, Any]:
    from .estimate import feature_on  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415
    from .stock_view import stock_overview  # noqa: PLC0415

    store = await async_get_pet_food(hass)
    stock = await async_get_stock(hass)
    codes = _codes(hass)
    prices = feature_on(hass, "prices")
    there = {p["key"]: p for p in stock_overview(hass, stock.minimums, stock) if p.get("kind") == KIND_HOUSEHOLD and is_pet(hass, p["name"])}
    rows = []
    cost: dict[str, float] = {}
    unpriced = []
    for key in dict.fromkeys([*there, *(k for k, r in store.products.items() if r.get("amounts"))]):
        product = there.get(key)
        name = product["name"] if product else store.products[key]["name"]
        facts = store.facts(name, codes.get(key, ()))
        food = food_of(name, facts)
        if food == "none":
            continue
        row: dict[str, Any] = {"name": name, "food": food, "count": (product or {}).get("count", 0), "checks": check(store.animals, name, facts)}
        if amounts := (store.products.get(key) or {}).get("amounts"):
            found = reach(amounts, product)
            row["amounts"] = amounts
            if prices:
                for animal, value in (found.get("cost") or {}).items():
                    cost[animal] = round(cost.get(animal, 0) + value, 2)
                if "cost" not in found:
                    unpriced.append(name)
            else:
                found.pop("cost", None)
                if found.get("missing") == "price":
                    found.pop("missing")
            row.update(found)
        rows.append(row)
    rows.sort(key=lambda r: (r.get("days") is None, r.get("days") or 0, r["name"].casefold()))
    return {
        "animals": store.animals, "avoid": list(AVOID), "products": rows,
        "cost": {"total": round(sum(cost.values()), 2), "animals": cost, "unpriced": unpriced} if cost else None,
    }


async def async_opened_days(hass: HomeAssistant, content: str, codes: tuple[str, ...] = ()) -> int | None:
    """Days after opening for pet food: what the pack says, else by wet or dry. None: not pet food, or not known."""
    if not pets_on(hass) or not is_pet(hass, content):
        return None
    from .stock_data import async_get_stock  # noqa: PLC0415

    if own := (await async_get_stock(hass)).opened_after.get(product_key(content)):
        return int(own["days"])
    return OPENED_DAYS.get(food_of(content, (await async_get_pet_food(hass)).facts(content, codes)) or "")


# ----- for the dashboard -----


def _off(connection: websocket_api.ActiveConnection, msg: dict[str, Any], hass: HomeAssistant) -> bool:
    if pets_on(hass):
        return False
    connection.send_result(msg["id"], {"off": True})
    return True


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/pets"})
@websocket_api.async_response
@journal_user
async def ws_pets(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not _off(connection, msg, hass):
        connection.send_result(msg["id"], await async_pets_view(hass))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pet_animal_save", vol.Optional("request_id"): REQUEST_ID,
        vol.Optional("animal_id"): vol.All(str, vol.Length(min=1, max=40)),
        vol.Required("name"): vol.All(str, vol.Length(max=40)),
        vol.Required("kind"): vol.In(KINDS),
        vol.Optional("avoid", default=list): vol.All([vol.All(str, vol.Length(min=1, max=40))], vol.Length(max=MAX_AVOID)),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_animal_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if _off(connection, msg, hass):
        return
    try:
        animal = (await async_get_pet_food(hass)).save_animal({"id": msg.get("animal_id"), "name": msg["name"], "kind": msg["kind"], "avoid": msg["avoid"]})
    except ValueError as err:
        send_error(connection, msg["id"], str(err), err)
        return
    connection.send_result(msg["id"], {"animal": animal})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/pet_animal_delete", vol.Required("animal_id"): str})
@websocket_api.async_response
@journal_user
async def ws_animal_delete(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not _off(connection, msg, hass):
        (await async_get_pet_food(hass)).delete_animal(msg["animal_id"])
        connection.send_result(msg["id"], {})


async def _product_view(hass: HomeAssistant, content: str) -> dict[str, Any]:
    from .stock_data import async_get_stock  # noqa: PLC0415

    store = await async_get_pet_food(hass)
    codes = _codes(hass).get(product_key(content), set())
    facts = store.facts(content, codes)
    food = food_of(content, facts)
    own = (await async_get_stock(hass)).opened_after.get(product_key(content)) or {}
    return {
        **facts, "food": food, "food_set": bool((store.products.get(product_key(content)) or {}).get("food")),
        "amounts": (store.products.get(product_key(content)) or {}).get("amounts") or {},
        "animals": store.animals, "checks": check(store.animals, content, facts), "code": bool(codes),
        "opened_after": own.get("days"), "opened_default": OPENED_DAYS.get(food or ""),
    }


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/pet_product", vol.Required("content"): vol.All(str, vol.Length(min=1, max=255))})
@websocket_api.async_response
@journal_user
async def ws_pet_product(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if not _off(connection, msg, hass):
        connection.send_result(msg["id"], await _product_view(hass, msg["content"]))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pet_product_save",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("ingredients"): vol.All(str, vol.Length(max=MAX_TEXT)),
        vol.Optional("source"): vol.In(("manual", "photo")),
        vol.Optional("food"): vol.Any(None, vol.In(FOODS)),
        vol.Optional("feed_type"): vol.Any(None, vol.In(FEED_TYPES)),
        vol.Optional("analysis"): dict,
        vol.Optional("amounts"): dict,
    }
)
@websocket_api.async_response
@journal_user
async def ws_pet_product_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    if _off(connection, msg, hass):
        return
    (await async_get_pet_food(hass)).save_product(msg["content"], {k: v for k, v in msg.items() if k not in ("id", "type", "content")})
    connection.send_result(msg["id"], await _product_view(hass, msg["content"]))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/pet_lookup", vol.Required("content"): vol.All(str, vol.Length(min=1, max=255))})
@websocket_api.async_response
@journal_user
async def ws_pet_lookup(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Ask Open Pet Food Facts for the ingredients, by the barcode of the packs."""
    if _off(connection, msg, hass):
        return
    from .product import async_lookup  # noqa: PLC0415

    found = False
    store = await async_get_pet_food(hass)
    for code in sorted(_codes(hass).get(product_key(msg["content"]), ())):
        if facts := (await async_lookup(hass, code)).get("pet"):
            store.remember_code(code, facts)
            found = found or bool(facts.get("ingredients"))
    connection.send_result(msg["id"], {**await _product_view(hass, msg["content"]), "found": found})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pet_check",
        vol.Required("items"): vol.All([{vol.Required("content"): vol.All(str, vol.Length(max=255)), vol.Optional("ean"): vol.Any(None, str)}], vol.Length(max=300)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_pet_check(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The products of the shopping list or of putting away: one list of checks each (empty: not for pets)."""
    if _off(connection, msg, hass):
        return
    store = await async_get_pet_food(hass)
    if not any(a["avoid"] for a in store.animals):
        connection.send_result(msg["id"], {"items": []})
        return
    codes = _codes(hass)
    out = []
    for item in msg["items"]:
        content = item["content"].strip()
        known = {*codes.get(product_key(content), ()), *([item["ean"]] if item.get("ean") else [])}
        pet = content and (is_pet(hass, content) or any(c in store.codes for c in known))
        out.append(check(store.animals, content, store.facts(content, known)) if pet else [])
    connection.send_result(msg["id"], {"items": out})


@callback
def async_setup_pet_food(hass: HomeAssistant) -> None:
    for command in (ws_pets, ws_animal_save, ws_animal_delete, ws_pet_product, ws_pet_product_save, ws_pet_lookup, ws_pet_check):
        websocket_api.async_register_command(hass, command)


def opened_until(days: int, printed: date | None) -> date:
    best = date.fromordinal(dt_util.now().date().toordinal() + days)
    return printed if printed is not None and printed < best else best
