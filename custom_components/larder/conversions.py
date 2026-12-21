"""Spoons, cups and pieces in grams (7.15, #405).

*Cooked* takes the amount a recipe uses. "200 g Mehl" is clear; "2 EL Mehl", "1 Tasse Reis" or "2 Zwiebeln" are
converted per ingredient: your own value of the product first (*1 Zwiebel ≈ 80 g*), then this small table, then a
spoon of 15 g / 5 g. Always an estimate (≈).
"""

from __future__ import annotations

import re
from typing import Any

from .product_units import base_name, line_amount, line_count

# leading amount and a spoon or cup unit (de, en, fr, nl)
_SPOON = re.compile(
    r"^\s*(\d+[.,]\d+|\d+/\d+|\d+\s*[½¼¾]|\d+|[½¼¾])\s*"
    r"(el|esslöffel|eßlöffel|tl|teelöffel|tbsp|tablespoons?|tsp|teaspoons?|tassen?|cups?|c\.?\s?à\.?\s?s\.?|c\.?\s?à\.?\s?c\.?|cuillères? à soupe|cuillères? à café|tasses?|eetlepels?|el\.|theelepels?|kopjes?)\b\.?\s*",
    re.IGNORECASE,
)
_UNIT_OF = {
    "el": "tbsp", "esslöffel": "tbsp", "eßlöffel": "tbsp", "tbsp": "tbsp", "tablespoon": "tbsp", "tablespoons": "tbsp",
    "cuillère à soupe": "tbsp", "cuillères à soupe": "tbsp", "eetlepel": "tbsp", "eetlepels": "tbsp",
    "tl": "tsp", "teelöffel": "tsp", "tsp": "tsp", "teaspoon": "tsp", "teaspoons": "tsp",
    "cuillère à café": "tsp", "cuillères à café": "tsp", "theelepel": "tsp", "theelepels": "tsp",
    "tasse": "cup", "tassen": "cup", "cup": "cup", "cups": "cup", "tasses": "cup", "kopje": "cup", "kopjes": "cup",
}
_FRACTIONS = {"½": 0.5, "¼": 0.25, "¾": 0.75}

# ingredient words → grams per tablespoon, teaspoon, cup and piece (rounded household values)
TABLE: tuple[tuple[tuple[str, ...], dict[str, float]], ...] = (
    (("mehl", "flour", "farine", "bloem"), {"tbsp": 10, "tsp": 3, "cup": 125}),
    (("zucker", "sugar", "sucre", "suiker"), {"tbsp": 15, "tsp": 5, "cup": 200}),
    (("salz", "salt", "sel", "zout"), {"tbsp": 18, "tsp": 6}),
    (("butter", "beurre", "boter"), {"tbsp": 15, "tsp": 5, "cup": 225}),
    (("öl", "oil", "huile", "olie"), {"tbsp": 14, "tsp": 5, "cup": 220}),
    (("reis", "rice", "riz", "rijst"), {"tbsp": 15, "cup": 190}),
    (("haferflocken", "oats", "flocons d'avoine", "havermout"), {"tbsp": 8, "cup": 90}),
    (("honig", "honey", "miel", "honing"), {"tbsp": 21, "tsp": 7}),
    (("senf", "mustard", "moutarde", "mosterd"), {"tbsp": 15, "tsp": 5}),
    (("tomatenmark", "tomato paste", "concentré de tomate", "tomatenpuree"), {"tbsp": 16, "tsp": 5}),
    (("kakao", "cocoa", "cacao"), {"tbsp": 7, "tsp": 2.5}),
    (("milch", "milk", "lait", "melk"), {"tbsp": 15, "tsp": 5, "cup": 240}),
    (("sahne", "cream", "crème", "room"), {"tbsp": 15, "tsp": 5, "cup": 240}),
    (("zwiebel", "onion", "oignon", "ui"), {"pcs": 80}),
    (("knoblauch", "garlic", "ail", "knoflook"), {"pcs": 5}),
    (("ei", "eier", "egg", "eggs", "œuf", "oeuf", "œufs", "ei", "eieren"), {"pcs": 55}),
    (("kartoffel", "potato", "pomme de terre", "aardappel"), {"pcs": 150}),
    (("karotte", "möhre", "carrot", "carotte", "wortel"), {"pcs": 70}),
    (("tomate", "tomato", "tomaat"), {"pcs": 100}),
    (("apfel", "äpfel", "apple", "pomme", "appel"), {"pcs": 150}),
    (("zitrone", "lemon", "citron", "citroen"), {"pcs": 100}),
    (("paprika", "bell pepper", "poivron"), {"pcs": 150}),
    (("banane", "banana", "banaan"), {"pcs": 120}),
)
DEFAULT_SPOON = {"tbsp": 15.0, "tsp": 5.0}


def _value(text: str) -> float:
    text = text.strip()
    if text in _FRACTIONS:
        return _FRACTIONS[text]
    if m := re.match(r"(\d+)\s*([½¼¾])", text):
        return int(m.group(1)) + _FRACTIONS[m.group(2)]
    if "/" in text:
        a, b = text.split("/", 1)
        return float(a) / float(b) if float(b) else 0.0
    return float(text.replace(",", "."))


def spoon_of(line: str) -> tuple[float, str] | None:
    """(count, "tbsp" | "tsp" | "cup") of a line like "2 EL Mehl"."""
    if not (match := _SPOON.match(line or "")):
        return None
    unit = " ".join(match.group(2).casefold().replace(".", " ").split())
    squeezed = unit.replace(" ", "")
    key = _UNIT_OF.get(unit) or {"càs": "tbsp", "cas": "tbsp", "càc": "tsp", "cac": "tsp"}.get(squeezed)
    return (_value(match.group(1)), key) if key else None


def _words(text: str) -> set[str]:
    return set(re.findall(r"[^\W\d_]+", (text or "").casefold()))


def table_grams(name: str, unit: str) -> float | None:
    words = _words(name)
    text = (name or "").casefold()
    for keys, grams in TABLE:
        if unit in grams and any((k in words) if " " not in k else (k in text) for k in keys):
            return float(grams[unit])
        # compound words and plurals: "Weizenmehl", "Rohrzucker", "Zwiebeln", "Knoblauchzehen"
        if unit in grams and any(len(k) >= 4 and any(w.endswith(k) or (w.startswith(k) and len(w) - len(k) <= 6) for w in words) for k in keys):
            return float(grams[unit])
    return None


def need_amount(line: str, content: str | None, own: dict[str, float] | None = None) -> dict[str, Any] | None:
    """What a recipe line needs in g / ml: {"amount", "unit", "approx"} – None when it cannot be told."""
    if exact := line_amount(line):
        return {"amount": exact[0], "unit": exact[1], "approx": False}
    own = own or {}
    name = base_name(line) or content or ""
    if spoon := spoon_of(line):
        count, unit = spoon
        grams = own.get(unit) or table_grams(name, unit) or (table_grams(content or "", unit) if content else None) or DEFAULT_SPOON.get(unit)
        if grams:
            return {"amount": round(count * grams, 1), "unit": "g", "approx": True}
        return None
    if (count := line_count(line)) is not None:
        grams = own.get("pcs") or table_grams(name, "pcs") or (table_grams(content or "", "pcs") if content else None)
        if grams:
            return {"amount": round(count * grams, 1), "unit": "g", "approx": True}
    return None
