"""Preheat from the cooking mode (7.17, #415).

*Backofen auf 180 °C Umluft vorheizen* → `{"equipment": "oven", "temperature": 180, "mode": "fan"}`. In the kitchen
equipment every device can have a script; the step then shows **🔥 Preheat 180 °C**, a tap runs the script with these
values. What the script does with them is up to the household (every oven integration is different). Nothing is ever
started without a tap.
"""

from __future__ import annotations

import re
from typing import Any

from .equipment import canonical, recognise

MODES: dict[str, re.Pattern[str]] = {
    key: re.compile(pattern, re.IGNORECASE)
    for key, pattern in {
        "fan": r"umluft|hei(?:ß|ss)luft(?!fritt)|\bfan\b|convection(?!\s+naturelle)|chaleur\s+tournante|hete\s?lucht(?!friteuse)",
        "top_bottom": r"ober-?\s*(?:und|/|&|\+)\s*unterhitze|top\s*(?:and|/|&)\s*bottom|conventional|chaleur\s+statique|convection\s+naturelle|boven-?\s*(?:en|/)\s*onderwarmte",
        "grill": r"grillfunktion|grillstufe|\bgrill\s?(?:mode|setting)\b|mode\s+gril\b|grillstand",
    }.items()
}
_TEMP = re.compile(
    r"(\d{2,3})(?:\s*(?:-|–|bis|to|à|tot)\s*\d{2,3})?\s*(?:°\s*([CF])?|(?:grad|degrees|degrés|graden)(?:\s*(celsius|fahrenheit|C|F)\b)?)",
    re.IGNORECASE,
)
# the temperature inside the food is not the one of the oven
_CORE = re.compile(r"kern\w*\W+(?:\w+\W+){0,3}$|(?:core|internal|kerntemperatuur|à\s+c(?:œ|oe)ur)\W+(?:\w+\W+){0,3}$", re.IGNORECASE)
MIN_C, MAX_C = 40, 300
MAX_BY = {"pizza_oven": 500, "grill": 350}  # 7.49 (#503): what gets hotter than an oven


def step_heat(step: str, own: list[str] | None = None) -> dict[str, Any] | None:
    """What a step asks to heat up: the equipment it names, its temperature in °C and the mode; else None."""
    text = step or ""
    needs = recognise({"steps": [text]}, own)
    if not needs:
        return None
    for match in _TEMP.finditer(text):
        value = int(match.group(1))
        unit = (match.group(2) or match.group(3) or "C")[0].upper()
        if unit == "F":
            value = round((value - 32) * 5 / 9 / 5) * 5
        if not MIN_C <= value <= MAX_BY.get(needs[0], MAX_C) or _CORE.search(text[: match.start()]):
            continue
        # "180 °C Ober-/Unterhitze (160 °C Umluft)": the mode closest to this temperature
        near = [(min(abs(m.start() - match.end()), abs(match.start() - m.end())), key) for key, p in MODES.items() for m in p.finditer(text)]
        return {"equipment": needs[0], "temperature": value, "mode": min(near)[1] if near else None}
    return None


def clean_scripts(values: dict[str, Any] | None, equipment: list[str] | None) -> dict[str, str]:
    """{"oven": "script.backofen"} – only for equipment the household has."""
    have = set(equipment or [])
    named = {canonical(k): v for k, v in (values or {}).items()}  # 7.49: an own "Smoker" keeps its script
    return {k: v for k, v in named.items() if k in have and isinstance(v, str) and re.fullmatch(r"script\.[a-z0-9_]+", v)}
