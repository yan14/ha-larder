"""7.51 (Block 136, #505): the baking tin a recipe names ("Springform (26 cm)", "9 x 13 inch pan").

Converting is geometry: the ingredients follow the area of the tin (or its volume where both heights are known). How
long it bakes then nobody can calculate – Larder only says that it changes.
"""

from __future__ import annotations

import math
import re
from typing import Any

_NUM = r"(\d{1,2}(?:[.,]\d)?)"
_UNIT = r"\s*(cm|inch(?:es)?|in\b|\"|”|po\b|pouces?)?"
_TIN = (
    r"(springform\w*|tortenform\w*|tarteform\w*|quicheform\w*|obstbodenform\w*|kuchenform\w*|backform\w*|kastenform\w*|königskuchenform\w*|auflaufform\w*|backblech\w*|\bblech\b|pizzablech\w*|"
    r"(?:cake|spring\s?-?form|loaf|baking|tart|pie|brownie|square|round|sheet|rectangular)\s+(?:tin|pan|dish)|\bpans?\b|\btins?\b|baking\s+(?:tray|sheet)|"
    r"moule(?:\s+à\s+\w+)*|plat\s+à\s+gratin|plaque(?:\s+de\s+cuisson)?|bakvorm|springvorm|taartvorm|cakevorm|ovenschaal|bakblik|bakplaat)"
)
_RECT = re.compile(rf"{_NUM}{_UNIT}\s*(?:x|×|\*|by|auf|sur|bij|mal)\s*{_NUM}{_UNIT}", re.IGNORECASE)
_ONE = re.compile(rf"{_NUM}\s*(?:-|–)?\s*(cm|er\b|inch(?:es)?|in\b|\"|”)", re.IGNORECASE)
_WORD = re.compile(_TIN, re.IGNORECASE)
_LOAF = re.compile(r"kasten|königskuchen|loaf|cakevorm|moule\s+à\s+cake", re.IGNORECASE)
_TRAY = re.compile(r"blech|sheet|tray|plaque|bakplaat", re.IGNORECASE)
_SQUARE = re.compile(r"square|quadrat|brownie|carré|vierkant", re.IGNORECASE)
MIN_CM, MAX_CM = 5, 60
SHAPES = ("round", "square", "rect", "loaf", "tray")


def _cm(value: str, unit: str | None) -> float:
    number = float(value.replace(",", "."))
    if (unit or "cm").casefold() not in ("cm", "er"):
        number *= 2.54
    return round(number, 1)


def _near(text: str, start: int, end: int) -> str | None:
    """The word for a tin close to a size, before or after it."""
    window = text[max(0, start - 40) : end + 40]
    found = _WORD.search(window)
    return window if found else None


def recognise(recipe: dict[str, Any]) -> dict[str, Any] | None:
    """{"shape", "a", "b"?} in cm – None when the recipe names no size."""
    for text in (str(t) for t in (recipe.get("title") or "", *(recipe.get("steps") or []), *(recipe.get("ingredients") or []))):
        for match in _RECT.finditer(text):
            window = _near(text, match.start(), match.end())
            unit = match.group(4) or match.group(2)
            a, b = _cm(match.group(1), unit), _cm(match.group(3), unit)
            if window and all(MIN_CM <= v <= MAX_CM for v in (a, b)):
                shape = "loaf" if _LOAF.search(window) else "tray" if _TRAY.search(window) else "square" if a == b else "rect"
                return {"shape": shape, "a": max(a, b), "b": min(a, b)} if shape != "square" else {"shape": shape, "a": a}
        for match in _ONE.finditer(text):
            window = _near(text, match.start(), match.end())
            a = _cm(match.group(1), match.group(2))
            if not window or not 14 <= a <= MAX_CM or _LOAF.search(window) or _TRAY.search(window):
                continue  # one number says nothing about a loaf tin or a tray; "2 cm dick" is no tin
            return {"shape": "square" if _SQUARE.search(window) else "round", "a": a}
    return None


def area(tin: dict[str, Any]) -> float:
    if tin["shape"] == "round":
        return math.pi * tin["a"] ** 2 / 4
    return tin["a"] * (tin.get("b") or tin["a"])


def factor(old: dict[str, Any], new: dict[str, Any]) -> float:
    """How much of the recipe the new tin takes: by volume when both heights are known, else by area."""
    ratio = area(new) / area(old)
    if old.get("h") and new.get("h"):
        ratio *= new["h"] / old["h"]
    return round(ratio, 3)
