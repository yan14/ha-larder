"""Own barcode list (7.31, Block 116): products by their barcode, also when nothing of them is left.

* **Lookup order** (#477): own list (entered, confirmed or learned from packs) → imported list → Open Food Facts.
* **Learned** (#483) from every pack that has a barcode: name, brand, size and weights of the *full* pack, grams or
  pieces, kind and place. Never on the barcode: opening date, rest, best-before date, price paid. A product without a
  barcode is remembered by its name.
* **File** (shared with Mixmaker, #477 / #487): `ean,brand,name,pack_grams,aromas`. Columns Larder does not know are kept
  and exported again. Nothing ships with Larder and nothing is downloaded.

The list has a file of its own (`larder.barcodes`): an imported list can be long, and bookings save the stock file.
"""

from __future__ import annotations

import csv
import io
import json
import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DATA_STOCK, DOMAIN, PACK_KINDS
from .keys import product_key
from .storage_guard import load_guarded

STORAGE_KEY = f"{DOMAIN}.barcodes"
SAVE_DELAY = 5
MAX_OWN = 5000
MAX_IMPORTED = 30000
MAX_ROWS = 30000
MAX_EXTRA = 10  # columns Larder does not know
COLUMNS = ("ean", "brand", "name", "pack_grams", "aromas")
WEIGHTS = ("net", "gross", "tare")
UNITS = ("g", "ml")
# product data that belongs to the product, not to the single pack
_PRODUCT = (
    "brand", "package", "kcal_100g", "kcal_portion", "nutrients", "nutri_score", "allergens", "source", "table", "image",
    "pack_size", "piece", "pao", "battery", "use_by",
)
_TOLERANCE = 1.0


def valid_check_digit(digits: str) -> bool:
    """EAN-8, UPC-A (12), EAN-13 and GTIN-14 with a correct check digit."""
    if not re.fullmatch(r"\d{8}|\d{12,14}", digits or "", re.ASCII):
        return False
    total = sum(int(d) * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(digits[:-1])))
    return (10 - total % 10) % 10 == int(digits[-1])


def code_key(code: Any) -> str:
    """How barcodes compare: a 12-digit UPC, the same with a leading 0 and a GTIN-14 with one more 0 are one code."""
    digits = "".join(ch for ch in str(code or "") if ch in "0123456789")
    if len(digits) == 12:
        return f"0{digits}"
    return digits[1:] if len(digits) == 14 and digits[0] == "0" else digits


def _text(value: Any, limit: int = 255) -> str:
    return " ".join(str(value if value is not None else "").split())[:limit]


def _grams(value: Any) -> float | int | None:
    try:
        number = round(float(str(value).strip().replace(",", ".")), 1)
    except (TypeError, ValueError):
        return None
    if not 0 < number <= 100000:
        return None
    return int(number) if number.is_integer() else number


def _words(entry: dict[str, Any]) -> set[str]:
    return set(re.findall(r"\w+", f"{entry.get('brand') or ''} {entry.get('name') or ''}".casefold()))


def same_product(a: dict[str, Any], b: dict[str, Any]) -> bool:
    """The same name (the brand may stand in the name) and no different pack size."""
    if product_key(a.get("name")) != product_key(b.get("name")) and _words(a) != _words(b):
        return False
    sizes = [_grams(x.get("pack_grams")) for x in (a, b)]
    return None in sizes or abs(sizes[0] - sizes[1]) <= _TOLERANCE


# ---------- file ----------


def read_file(text: str) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """(rows, problems) of a CSV or JSON file. A problem: {"line", "ean", "reason": "ean" | "name" | "duplicate"}."""
    text = text.lstrip("\ufeff").strip()
    if not text:
        raise ValueError("empty")
    raw: list[tuple[int, dict[str, Any]]] = []
    if text[0] in "[{":
        data = json.loads(text)
        if isinstance(data, dict):
            data = next((v for k in ("barcodes", "products", "items") if isinstance(v := data.get(k), list)), None)
        if not isinstance(data, list):
            raise ValueError("format")
        raw = [(i, r) for i, r in enumerate(data, 1) if isinstance(r, dict)]
    else:
        head = text.split("\n", 1)[0]
        delimiter = max(",;\t", key=head.count)
        reader = csv.DictReader(io.StringIO(text), delimiter=delimiter)
        raw = [(reader.line_num, r) for r in reader]
    rows: dict[str, dict[str, Any]] = {}
    problems: list[dict[str, Any]] = []
    refused: set[str] = set()
    seen_ean = False
    for line, record in raw[:MAX_ROWS]:
        fields = {str(k).strip().casefold(): v for k, v in record.items() if k}
        seen_ean = seen_ean or "ean" in fields
        ean = re.sub(r"[\s-]", "", str(fields.get("ean") or ""))
        name = _text(fields.get("name"))
        if not ean and not name:
            continue
        if not valid_check_digit(ean):
            problems.append({"line": line, "ean": ean[:20], "name": name, "reason": "ean"})
            continue
        if not name:
            problems.append({"line": line, "ean": ean, "name": "", "reason": "name"})
            continue
        row: dict[str, Any] = {"ean": ean, "name": name}
        if brand := _text(fields.get("brand"), 120):
            row["brand"] = brand
        if grams := _grams(fields.get("pack_grams")):
            row["pack_grams"] = grams
        extra: dict[str, str] = {}
        for column, value in fields.items():
            if column in ("ean", "name", "brand", "pack_grams"):
                continue
            joined = ",".join(_text(v) for v in value) if isinstance(value, list) else _text(value, 500)
            if joined and len(extra) < MAX_EXTRA:
                extra[column[:40]] = joined[:500]
        if extra:
            row["extra"] = extra
        key = code_key(ean)
        if key in refused:
            continue
        if (first := rows.get(key)) is not None:
            if not same_product(first, row):
                # two different products with one barcode: reported, not guessed
                del rows[key]
                refused.add(key)
                problems.append({"line": line, "ean": ean, "name": f"{first['name']} / {name}", "reason": "duplicate"})
            continue
        rows[key] = row
    if not seen_ean:
        raise ValueError("format")
    return list(rows.values()), problems


def _cell(value: Any) -> str:
    """A text that a spreadsheet would run as a formula gets an apostrophe – never the barcode or a number."""
    text = "" if value is None else str(value)
    return f"'{text}" if text[:1] in ("=", "@", "+") or (text[:1] == "-" and not re.fullmatch(r"-?[\d.,]+", text)) else text


def write_csv(rows: list[dict[str, Any]]) -> str:
    """The agreed columns first; other columns of an imported file follow."""
    more = list(dict.fromkeys(c for r in rows for c in r.get("extra") or {} if c not in COLUMNS))
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow([*COLUMNS, *more])
    for r in rows:
        extra = r.get("extra") or {}
        writer.writerow([r["ean"], _cell(r.get("brand")), _cell(r["name"]), r.get("pack_grams") or "", *(_cell(extra.get(c)) for c in ("aromas", *more))])
    return out.getvalue()


# ---------- list ----------


class Barcodes:
    """`own` and `imported`: barcode → product; `names`: product without a barcode → what is remembered of it."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, STORAGE_KEY)
        self.own: dict[str, dict[str, Any]] = {}
        self.imported: dict[str, dict[str, Any]] = {}
        self.names: dict[str, dict[str, Any]] = {}
        self.taken_over = False
        self._by_name: dict[str, set[str]] | None = None

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "barcodes")

    def _load_data(self, data: dict[str, Any]) -> None:
        def entries(name: str) -> dict[str, dict[str, Any]]:
            return {str(k): v for k, v in (data.get(name) or {}).items() if isinstance(v, dict) and v.get("name")}

        self.own, self.imported, self.names = entries("own"), entries("imported"), entries("names")
        self.taken_over = bool(data.get("taken_over"))
        self._by_name = None

    def _data(self) -> dict[str, Any]:
        return {"own": self.own, "imported": self.imported, "names": self.names, "taken_over": self.taken_over}

    def save(self) -> None:
        self._by_name = None
        self._store.async_delay_save(self._data, SAVE_DELAY)

    def get(self, code: Any) -> dict[str, Any] | None:
        """The entry of a barcode, your own before an imported one; what the own one does not know comes from the file."""
        if not (key := code_key(code)):
            return None
        own, imported = self.own.get(key), self.imported.get(key)
        if own is None:
            return {**imported, "list": "imported"} if imported else None
        more = {k: v for k, v in (imported or {}).items() if k in ("brand", "pack_grams", "extra") and same_product(own, imported or {})}
        return {**more, **own, "list": "own"}

    def for_product(self, ean: Any, content: str | None) -> dict[str, Any] | None:
        """What is remembered for a pack: by its barcode, a product without one by its name."""
        return self.get(ean) if ean else self.names.get(product_key(content))

    def net_of(self, ean: Any, content: str | None = None) -> tuple[float, str] | None:
        """Size of the full pack (amount, "g" | "ml")."""
        entry = self.for_product(ean, content)
        if not entry:
            return None
        if entry.get("net"):
            return (float(entry["net"]), entry.get("unit") or "g")
        return (float(entry["pack_grams"]), "g") if entry.get("pack_grams") else None

    def tare_elsewhere(self, ean: Any, content: str | None, tare: float) -> bool:
        """The empty weight remembered for the name belongs to another size of the product (200 g and 1 kg)."""
        if self._by_name is None:
            self._by_name = {}
            for key, entry in self.own.items():
                self._by_name.setdefault(product_key(entry["name"]), set()).add(key)
        mine = code_key(ean)
        net = self.net_of(ean)
        for key in self._by_name.get(product_key(content), ()):
            other = self.own[key]
            if key != mine and other.get("tare") == tare and net and other.get("net") and abs(other["net"] - net[0]) > _TOLERANCE:
                return True
        return False

    # ----- learning -----

    def learn(self, ean: Any, name: str, patch: dict[str, Any]) -> None:
        """Remember what a pack says about its product; the newest value counts, missing ones stay."""
        name = _text(name)
        if not name:
            return
        if ean:
            key, target = code_key(ean), self.own
            if len(key) < 8:
                return
        else:
            key, target = product_key(name), self.names
        before = target.get(key) or {}
        entry = {**before, "name": name, **({"ean": before.get("ean") or "".join(ch for ch in str(ean) if ch.isdigit())} if ean else {})}
        if before and product_key(before["name"]) != product_key(name) and patch.get("product") is None:
            entry.pop("product", None)
        for field, value in patch.items():
            if value in (None, "", {}):
                continue
            entry[field] = value
        if entry == before:
            return
        target[key] = {**entry, "day": dt_util.now().date().isoformat()}
        while len(target) > MAX_OWN:
            target.pop(next(iter(target)))
        self.save()

    def set_net(self, content: str, amount: float | None, unit: str | None) -> None:
        """The size of a product was corrected on its card: the only barcode of it follows (with several nobody knows)."""
        keys = [k for k, v in self.own.items() if product_key(v["name"]) == product_key(content)]
        targets = [self.own[keys[0]]] if len(keys) == 1 else []
        if named := self.names.get(product_key(content)):
            targets.append(named)
        for entry in targets:
            for field in ("net", "gross", "pack_grams"):
                entry.pop(field, None)
            if amount and unit in UNITS:
                entry.update({"net": _grams(amount), "unit": unit, **({"pack_grams": _grams(amount)} if unit == "g" else {})})
        if targets:
            self.save()

    # ----- list, import, export -----

    def rows(self) -> list[dict[str, Any]]:
        """Every barcode once, as it counts, by brand and name."""
        out = []
        for key in {**self.imported, **self.own}:
            entry = self.get(key)
            row = {"ean": entry.get("ean") or key, "name": entry["name"], "list": entry["list"]}
            row["brand"] = entry.get("brand") or (entry.get("product") or {}).get("brand")
            grams = entry.get("pack_grams") or (entry.get("net") if entry.get("unit", "g") == "g" else None)
            row["pack_grams"] = grams
            row["pack_ml"] = entry.get("net") if entry.get("unit") == "ml" else None
            row["tare"] = entry.get("tare")
            row["extra"] = entry.get("extra")
            out.append({k: v for k, v in row.items() if v not in (None, "", {})})
        return sorted(out, key=lambda r: (str(r.get("brand") or "").casefold(), r["name"].casefold(), r["ean"]))

    def preview(self, text: str) -> dict[str, Any]:
        """What a file would change – nothing is saved."""
        rows, problems = read_file(text)
        new: list[dict[str, Any]] = []
        known = 0
        conflicts: list[dict[str, Any]] = []
        for row in rows:
            have = self.get(row["ean"])
            if have is None:
                new.append(row)
            elif same_product(self._compared(have), row):
                known += 1
            else:
                conflicts.append({"ean": row["ean"], "list": have["list"], "have": self._compared(have), "file": {k: row.get(k) for k in ("brand", "name", "pack_grams")}})
        return {"new": len(new), "sample": new[:5], "known": known, "conflicts": conflicts, "problems": problems, "rows": rows}

    @staticmethod
    def _compared(entry: dict[str, Any]) -> dict[str, Any]:
        brand = entry.get("brand") or (entry.get("product") or {}).get("brand")
        grams = entry.get("pack_grams") or (entry.get("net") if entry.get("unit", "g") == "g" else None)
        return {"brand": brand, "name": entry["name"], "pack_grams": grams}

    def take_file(self, text: str, replace: set[str]) -> dict[str, int]:
        """Take a file over; on a contradiction only the barcodes in `replace` (chosen by the user) change."""
        found = self.preview(text)
        open_keys = {code_key(c["ean"]) for c in found["conflicts"]}
        chosen = {code_key(c) for c in replace}
        added = changed = kept = 0
        for row in found["rows"]:
            key = code_key(row["ean"])
            if key in open_keys and key not in chosen:
                kept += 1
                continue
            before = self.imported.get(key)
            if key not in open_keys and before:
                row = {**before, **row, **({"extra": {**(before.get("extra") or {}), **(row.get("extra") or {})}} if before.get("extra") or row.get("extra") else {})}
            if key not in self.imported and len(self.imported) >= MAX_IMPORTED:
                break
            if key in open_keys:
                changed += 1
                if own := self.own.get(key):
                    # chosen by hand: the file corrects the own entry, too – old sizes and data were of another product
                    self.own[key] = {k: v for k, v in own.items() if k in ("ean", "kind", "area_id", "compartment")} | {k: v for k, v in row.items() if k != "extra"} | {"day": dt_util.now().date().isoformat()}
            elif before is None and key not in self.own:
                added += 1
            self.imported[key] = row
        self.save()
        return {"added": added, "changed": changed, "kept": kept, "known": found["known"], "problems": len(found["problems"])}

    def set_entry(self, ean: str, name: str, brand: str | None, pack_grams: float | None, tare: float | None) -> None:
        """Entered or corrected in the list: it is an own entry from now on."""
        key = code_key(ean)
        have = self.get(ean) or {}
        entry = {k: v for k, v in {**have, "ean": have.get("ean") or ean}.items() if k not in ("list", "extra", "gross", "brand", "pack_grams", "net", "unit", "tare")}
        old_ml = have.get("net") if have.get("unit") == "ml" else None
        entry["name"] = _text(name)
        if product_key(have.get("name")) != product_key(name):
            entry.pop("product", None)
        elif entry.get("product"):
            entry["product"] = {k: v for k, v in entry["product"].items() if k != "brand"}
        if brand := _text(brand, 120):
            entry["brand"] = brand
        if grams := _grams(pack_grams):
            entry.update({"pack_grams": grams, "net": grams, "unit": "g"})
        elif old_ml:
            entry.update({"net": old_ml, "unit": "ml"})
        if (number := _grams(tare)) is not None:
            entry["tare"] = number
        entry["day"] = dt_util.now().date().isoformat()
        self.own[key] = entry
        self.save()

    def remove(self, ean: str) -> bool:
        key = code_key(ean)
        found = [d.pop(key, None) for d in (self.own, self.imported)]
        self.save()
        return any(found)


def barcodes_of(hass: HomeAssistant) -> Barcodes | None:
    return getattr(hass.data.get(DOMAIN, {}).get(DATA_STOCK), "barcodes", None)


# ---------- what a pack knows about its product ----------


def pack_facts(stock: Any, pack: dict[str, Any], product: dict[str, Any] | None = None) -> dict[str, Any]:
    """The part of a pack that belongs to its barcode: the full pack, how it is counted, kind and place."""
    from .weights import full_weights  # noqa: PLC0415 - avoids an import cycle

    out: dict[str, Any] = {"kind": pack["kind"], "brand": pack.get("brand")}
    if pack.get("area_id"):
        out.update({"area_id": pack["area_id"], "compartment": pack.get("compartment") or None})
    details = {k: v for k in _PRODUCT if (v := (product if product is not None else pack).get(k)) not in (None, "") and not (k == "pack_size" and v == 1)}
    if details:
        out["product"] = details
    measured = pack.get("measured")
    full = full_weights(pack, stock=stock, content=pack["content"], kind=pack["kind"], cc=pack.get("cc"))
    values, source = full["values"], full["source"]
    known = stock.barcodes.net_of(pack.get("ean"), pack["content"]) if stock is not None else None
    unit = measured["unit"] if measured else None
    if net := values.get("net"):
        by_hand = source["net"] in ("entered", "calculated")
        # what a pack held when it was put away is its size – unless a bigger one is known (then it was open already)
        start = pack.get("start_amount")
        if not by_hand and measured and start and not pack.get("package") and (known is None or float(start) > known[0] + _TOLERANCE):
            net, by_hand = float(start), True
        if by_hand or source["net"] in ("package", "own"):
            size = stock.size_of(pack["content"], pack.get("package")) if stock is not None else None
            out["net"] = _grams(net)
            out["unit"] = unit or (size["unit"] if size and size["unit"] in UNITS else (known[1] if known else "g"))
            if out["unit"] == "g":
                out["pack_grams"] = out["net"]
    if source.get("tare") in ("entered", "calculated") and values.get("tare"):
        out["tare"] = values["tare"]
    if "gross" in values and "remembered" not in source.values() and source.get("gross") in ("entered", "calculated") and "tare" in out:
        out["gross"] = values["gross"]
    out["counted"] = unit or "pieces"
    return out


def learn_pack(hass: HomeAssistant, cc: str) -> None:
    """Remember the product of a pack (put away, corrected, weighed or just before it is used up)."""
    from .devices import entry_of  # noqa: PLC0415 - avoids an import cycle
    from .stock_view import pack_of  # noqa: PLC0415 - avoids an import cycle

    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if stock is None or (pack := pack_of(hass, cc)) is None or pack["kind"] not in PACK_KINDS:
        return
    entity = entry_of(hass, cc).runtime_data.resettable.get("content")
    stock.barcodes.learn(pack.get("ean"), pack["content"], pack_facts(stock, pack, entity.product if entity is not None else None))


def suggestion_of(hass: HomeAssistant, entry: dict[str, Any], user: Any = None, check_user: bool = False) -> dict[str, Any]:
    """What a barcode of the list fills in: always a suggestion that can be changed before saving."""
    from homeassistant.helpers import area_registry as ar  # noqa: PLC0415

    from .household import leisure_allowed, leisure_area_ids  # noqa: PLC0415 - avoids an import cycle

    area_id = entry.get("area_id")
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    if area is not None and check_user and area_id in leisure_area_ids(hass) and not leisure_allowed(hass, user):
        area = None
    net = entry.get("net") or entry.get("pack_grams")
    unit = entry.get("unit") or "g"
    # a file knows the size only: a new pack is counted in pieces unless this product was counted in g / ml before
    counted = entry.get("counted") if entry.get("counted") in UNITS and net else None
    return {
        "list": entry.get("list") or "own",
        **({"net": net, "unit": unit} if net else {}),
        **({"counted": counted} if counted else {}),
        **{k: entry[k] for k in ("gross", "tare", "kind") if entry.get(k)},
        **({"area_id": area_id, "area": area.name, "compartment": entry.get("compartment") or ""} if area is not None else {}),
    }


def product_of(entry: dict[str, Any], code: str | None) -> dict[str, Any]:
    """Product data of an entry in the form of a scan ("source": where it comes from stays as it was)."""
    out = dict(entry.get("product") or {})
    if entry.get("brand"):
        out["brand"] = entry["brand"]
    net, unit = entry.get("net") or entry.get("pack_grams"), entry.get("unit") or "g"
    if net and not out.get("package"):
        out["package"] = f"{net:g} {unit}"
    if code:
        out["ean"] = code
    return out


def complete(entry: dict[str, Any]) -> bool:
    """Enough to do without Open Food Facts (a name alone, remembered before 7.31, still asks there)."""
    return bool(entry.get("product") or entry.get("brand") or entry.get("pack_grams") or entry.get("net"))


def expand_remembered(hass: HomeAssistant, items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """New packs of a product that was counted in g / ml: one entry per pack with its full size, not *1 piece*.

    Only for items marked `remembered` – where the user chose the unit, that choice counts.
    """
    codes = barcodes_of(hass)
    out: list[dict[str, Any]] = []
    for item in items:
        marked = item.get("remembered")
        item = {k: v for k, v in item.items() if k != "remembered"}
        entry = codes.for_product((item.get("product") or {}).get("ean"), item.get("content")) if codes is not None and marked else None
        net = entry.get("net") if entry else None
        if not net or entry.get("counted") not in UNITS or item.get("unit", "pieces") != "pieces" or int(item.get("pack_size") or 1) > 1:
            out.append(item)
            continue
        packs = min(50, max(1, int(item.get("quantity") or 1)))
        unit = "grams" if entry["counted"] == "g" else "milliliters"
        out += [{**item, "quantity": max(1, round(net)), "unit": unit, "product": dict(item.get("product") or {})} for _ in range(packs)]
    return out


def differing_names(hass: HomeAssistant) -> dict[str, list[str]]:
    """Barcodes that packs in stock carry under more than one name."""
    from .stock_view import pack_entries  # noqa: PLC0415 - avoids an import cycle

    names: dict[str, dict[str, str]] = {}
    for pack in pack_entries(hass):
        if pack.get("ean"):
            names.setdefault(code_key(pack["ean"]), {}).setdefault(product_key(pack["content"]), pack["content"])
    return {code: sorted(found.values(), key=str.casefold) for code, found in names.items() if len(found) > 1}
