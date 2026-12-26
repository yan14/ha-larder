"""Group and convert products (6.11, Block 60).

* **Parent products** (#254): a product can belong to a group chosen by hand (*Milk* over *whole milk* and
  *low-fat milk*). The products stay separate – nothing is ever merged or grouped automatically. The group
  shows the total, can have its own minimum stock and a recipe asking for the group accepts every member.
  A product named exactly like the group counts as a member too (what the shopping list puts back into stock).
* **Size per pack** (#255): what one counted piece holds (500 g, 1 l, 6 pieces). Your own value wins, else it
  is read from the package size (Open Food Facts, *500 g*, *6 x 0,33 l*).
* **Unit price** (#256): price per kg, litre or piece from the price per pack and the size.
* **Amount per tap** (#257): how much −1 takes (2 slices, 100 g).
"""

from __future__ import annotations

from functools import lru_cache
import re
from typing import Any

SIZE_UNITS = ("g", "ml", "pcs")
_NUM = r"(\d+(?:[.,]\d+)?)"
_FACTOR = {"g": ("g", 1), "gr": ("g", 1), "kg": ("g", 1000), "mg": ("g", 0.001), "ml": ("ml", 1), "cl": ("ml", 10), "dl": ("ml", 100), "l": ("ml", 1000), "ltr": ("ml", 1000), "liter": ("ml", 1000), "litre": ("ml", 1000)}
_SIZE = re.compile(rf"(?:{_NUM}\s*[x×*]\s*)?{_NUM}\s*(kg|mg|gr|g|ml|cl|dl|ltr|liter|litre|l)\b", re.IGNORECASE)
_PIECES = re.compile(rf"^\s*{_NUM}\s*(?:stück|stk|st\.|pcs|pieces|piece|x)\s*$", re.IGNORECASE)
# a recipe line starting with an amount: "200 g Mehl", "0,5 l Milch", "1 kg Kartoffeln"
_LINE = re.compile(rf"^\s*{_NUM}\s*(kg|g|ml|cl|dl|l)\.?\s+\S", re.IGNORECASE)


def _num(text: str) -> float:
    return float(text.replace(",", "."))


def parse_size(text: Any) -> tuple[float, str] | None:
    """(amount, unit) of a package size text in g, ml or pieces; None if it cannot be read."""
    value = str(text or "").strip()
    if not value:
        return None
    if match := _SIZE.search(value):
        times = _num(match.group(1)) if match.group(1) else 1
        unit, factor = _FACTOR[match.group(3).casefold()]
        amount = round(times * _num(match.group(2)) * factor, 1)
        return (amount, unit) if amount > 0 else None
    if match := _PIECES.match(value):
        amount = _num(match.group(1))
        return (amount, "pcs") if amount > 0 else None
    return None


def line_amount(line: str) -> tuple[float, str] | None:
    """Amount at the start of an ingredient line in g or ml ("200 g Mehl" → (200, "g"))."""
    if not (match := _LINE.match(str(line or ""))):
        return None
    unit, factor = _FACTOR[match.group(2).casefold()]
    return round(_num(match.group(1)) * factor, 1), unit


def unit_price(price: float | None, size: dict[str, Any] | None, pack_size: int = 1) -> dict[str, Any] | None:
    """Price per kg, litre or piece from the price of one pack (`pack_size` counted pieces of `size` each)."""
    if not price or not size or not size.get("amount"):
        return None
    total = float(size["amount"]) * max(1, int(pack_size or 1))
    if size["unit"] == "g":
        return {"price": round(price / total * 1000, 2), "per": "kg"}
    if size["unit"] == "ml":
        return {"price": round(price / total * 1000, 2), "per": "l"}
    return {"price": round(price / total, 2), "per": "piece"}


def amount_text(amount: float, unit: str) -> str:
    """1500 g → "1.5 kg", 330 ml → "330 ml" (the dashboard formats numbers itself; for messages and tests)."""
    if unit == "g" and amount >= 1000:
        return f"{amount / 1000:g} kg"
    if unit == "ml" and amount >= 1000:
        return f"{amount / 1000:g} l"
    return f"{amount:g} {'pcs' if unit == 'pcs' else unit}"


def container_amount(quantity: Any, unit: Any) -> tuple[float, str] | None:
    """Amount of a container filled in grams or millilitres."""
    try:
        value = float(quantity or 0)
    except (TypeError, ValueError):
        return None
    if value <= 0:
        return None
    return (value, "g") if unit == "grams" else (value, "ml") if unit == "milliliters" else None


_WORD = re.compile(r"[^\W\d_]+", re.UNICODE)
MAX_SUGGESTIONS = 10


def _words(name: str) -> list[str]:
    return _WORD.findall(name)


@lru_cache(maxsize=8192)  # 7.37.1
def _low_words(name: str) -> tuple[str, ...]:
    return tuple(w.casefold() for w in _words(name))


def _has_base(name: str, base: str) -> bool:
    """The base word alone ("Wild Preiselbeeren") or at the end of a compound ("Vollmilch")."""
    for low in _low_words(name):
        if low == base or (low.endswith(base) and len(low) - len(base) >= 3):
            return True
    return False


def group_suggestions(names: list[str], group_of: Any, existing: list[str], dismissed: set[str], limit: int = MAX_SUGGESTIONS) -> list[dict[str, Any]]:
    """#269: groups worth suggesting – products sharing their base word (the last word of one of them).

    Only a suggestion: nothing is grouped until you confirm it. Products already in a group are left out;
    a declined suggestion (its group key in `dismissed`) does not come back. `group_of(name)` → group or None.
    7.20 (#450): a product left out of a suggestion is in `dismissed` as "key|product" and is not offered for it again.
    """
    free = [n for n in dict.fromkeys(names) if n and not group_of(n)]
    existing_keys = {" ".join(g.casefold().split()): g for g in existing}
    out: dict[str, dict[str, Any]] = {}
    # 7.20: the names of existing groups too ("Kokosmilch" alone fits the group Milch)
    for name in [*free, *(g for g in existing if len(_words(g)) == 1)]:
        words = _words(name)
        if not words or len(words[-1]) < 4:
            continue
        base = words[-1].casefold()
        if base in out or base in dismissed:
            continue
        members = [n for n in free if _has_base(n, base) and f"{base}|{' '.join(n.casefold().split())}" not in dismissed]
        group = existing_keys.get(base)
        if len(members) < (1 if group else 2):
            continue
        display = group or next((w for n in members for w in _words(n) if w.casefold() == base), words[-1].capitalize())
        out[base] = {"key": base, "group": display, "members": sorted(members, key=str.casefold), "exists": bool(group)}
    return sorted(out.values(), key=lambda s: (-len(s["members"]), s["group"].casefold()))[:limit]


# ----- 6.14 (Block 51): portions, amounts in recipe lines -----

_FRACTIONS = {"½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3}
_LEAD = re.compile(r"^\s*(\d+\s+\d+/\d+|\d+\s*[½¼¾⅓⅔]|\d+[.,]\d+|\d+/\d+|\d+|[½¼¾⅓⅔])(?=\s|[a-zA-Zäöü]|$)")
_SERVINGS = re.compile(r"^\s*(portionen|portion|personen|servings|serves|portions|porties|personnes|personen)\s*[:=]?\s*(\d{1,3})\b", re.IGNORECASE)
_COUNT_UNIT = re.compile(r"^\s*(?:\d+[.,]?\d*|[½¼¾⅓⅔])\s*(?:x|×|stk\.?|stück|st\.?)?\s+([^\d\s].*)$", re.IGNORECASE)


def _lead_value(text: str) -> float:
    if (mixed := re.match(r"(\d+)\s+(\d+)/(\d+)$", text.strip())) and int(mixed.group(3)):
        return int(mixed.group(1)) + int(mixed.group(2)) / int(mixed.group(3))
    text = text.replace(" ", "")
    if text[-1] in _FRACTIONS and len(text) > 1:
        return float(text[:-1]) + _FRACTIONS[text[-1]]
    if text in _FRACTIONS:
        return _FRACTIONS[text]
    if "/" in text:
        a, b = text.split("/", 1)
        return float(a) / float(b) if float(b) else 0
    return float(text.replace(",", "."))


def _fmt(value: float, comma: bool) -> str:
    rounded = round(value, 2 if value < 1 else 1 if value < 10 else 0)
    text = f"{rounded:g}"
    return text.replace(".", ",") if comma else text


def scale_line(line: str, factor: float, comma: bool = True) -> str:
    """#186: the leading amount of an ingredient line times `factor` ("500 g Hack" × 0.5 → "250 g Hack")."""
    if factor == 1 or not (match := _LEAD.match(line or "")):
        return line
    from .kitchen import fmt, nice  # noqa: PLC0415

    value = _lead_value(match.group(1)) * factor
    rest = line[match.end(1):]
    # 7.1 (#358): rounded like a cook would – 1.33 eggs → 1 egg, 237 ml → 250 ml, spoons to halves
    unit = re.match(r"\s*(kg|g|ml|l|el|tl|tbsp|tsp)\.?(?=\s|$)", rest, re.IGNORECASE)
    if unit:
        return f"{fmt(nice(value, unit.group(1)), comma)}{rest}"
    if _COUNT_UNIT.match(line) and line_amount(line) is None:
        return f"{fmt(nice(value, 'pcs'), comma)}{rest}"
    return f"{_fmt(value, comma)}{rest}"


def servings_line(line: str) -> int | None:
    """A line like "Portionen: 4" (recipe photos keep the servings as the first ingredient line)."""
    match = _SERVINGS.match(line or "")
    return int(match.group(2)) if match and 0 < int(match.group(2)) <= 100 else None


def section_line(line: str) -> str | None:
    """7.7 (#393): "Für den Teig:", "For the sauce:" – a heading among the ingredients, no ingredient.

    A short line ending with a colon, without digits; returns the heading without the colon."""
    text = " ".join(str(line or "").split())
    if not text.endswith(":") or len(text) > 60 or len(text) < 3 or re.search(r"\d", text):
        return None
    return text[:-1].strip() or None


def ingredient_lines(lines: list[str] | None) -> list[str]:
    """The real ingredient lines: without headings (#393) and "Portionen: 4"."""
    return [line for line in lines or [] if not section_line(line) and not servings_line(line)]


def line_count(line: str) -> float | None:
    """A leading count without a unit ("2 Eier", "3 Stück Zwiebeln") – None with a unit like g or ml."""
    if line_amount(line) is not None or not (match := _LEAD.match(line or "")):
        return None
    if not _COUNT_UNIT.match(line):
        return None
    return _lead_value(match.group(1))


def base_name(line: str) -> str:
    """The ingredient without its amount and unit ("400 g passierte Tomaten" → "passierte Tomaten")."""
    text = (line or "").strip()
    text = re.sub(r"^\s*(?:\d+\s+\d+/\d+|\d+\s*[½¼¾⅓⅔]|\d+[.,]\d+|\d+/\d+|\d+|[½¼¾⅓⅔])\s*", "", text)
    text = re.sub(r"^(?:kg|g|mg|ml|cl|dl|l|el|tl|stk\.?|stück|prise|prisen|bund|dose|dosen|glas|becher|pck\.?|päckchen|packung|tbsp|tsp|cups?|x|×)\.?\s+", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\s*\(.*?\)\s*", " ", text)
    return " ".join(text.split(",")[0].split())


# ----- 6.15 (#261): nutrition text of Open Food Facts → numbers per 100 g -----

_NUTRIENT_RES = {
    "fat": re.compile(r"(?:^|,\s*)(?:Fett|Fat|Matières grasses|Vet)\s+(\d+(?:[.,]\d+)?)\s*g", re.IGNORECASE),
    "carbs": re.compile(r"(?:^|,\s*)(?:Kohlenhydrate|Carbohydrates|Glucides|Koolhydraten)\s+(\d+(?:[.,]\d+)?)\s*g", re.IGNORECASE),
    "protein": re.compile(r"(?:^|,\s*)(?:Eiweiß|Eiweiss|Protein|Protéines|Eiwitten)\s+(\d+(?:[.,]\d+)?)\s*g", re.IGNORECASE),
}


def parse_nutrients(text: Any) -> dict[str, float]:
    """"Fett 3 g, …, Kohlenhydrate 50 g, …, Eiweiß 10 g (pro 100 g)" → {"fat": 3, "carbs": 50, "protein": 10}."""
    out: dict[str, float] = {}
    for key, pattern in _NUTRIENT_RES.items():
        if match := pattern.search(str(text or "")):
            out[key] = _num(match.group(1))
    return out
