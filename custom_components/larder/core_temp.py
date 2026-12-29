"""7.51 (Block 136, #505): the temperature inside meat, poultry and fish.

Two sources, looked up on 29 December 2026:

* **USDA** (FSIS, Safe Minimum Internal Temperature Chart): poultry 165 °F (74 °C); ground meat 160 °F (71 °C); steaks,
  roasts and chops of beef, veal, lamb and pork 145 °F (63 °C) and 3 minutes of rest; fish 145 °F; leftovers 165 °F;
  game 160 °F (foodsafety.gov).
* **BfR** (Bundesinstitut für Risikobewertung): 70 °C for two minutes everywhere inside, for meat, poultry and fish.

Only values these sources call safe are in the table – no "rare", and for poultry and minced meat a single value. What a
recipe says comes first; when it is below the lowest safe value, Larder says so. Hints, no guarantee.
"""

from __future__ import annotations

import re
from typing import Any

SOURCES = [
    {"name": "USDA FSIS", "url": "https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/safe-temperature-chart"},
    {"name": "BfR", "url": "https://www.bfr.bund.de/cm/350/verbrauchertipps-schutz-vor-lebensmittelbedingten-infektionen-mit-campylobacter.pdf"},
]
_WHOLE = ({"level": "pink", "c": 63, "rest": 3, "source": "USDA"}, {"level": "done", "c": 70, "hold": 2, "source": "BfR"})
TABLE: dict[str, tuple[dict[str, Any], ...]] = {
    "poultry": ({"level": "safe", "c": 74, "source": "USDA"},),
    "minced": ({"level": "safe", "c": 71, "source": "USDA"},),
    "beef": _WHOLE,
    "pork": _WHOLE,
    "lamb": _WHOLE,
    "game": ({"level": "safe", "c": 71, "source": "USDA"},),
    "fish": ({"level": "safe", "c": 63, "source": "USDA"},),
    "leftovers": ({"level": "safe", "c": 74, "source": "USDA"},),
}
# below this a recipe gets a word of warning: 70 °C for two minutes (BfR) is safe for everything
LOWEST = {kind: min(70, *(row["c"] for row in rows)) for kind, rows in TABLE.items()}
MIN_C, MAX_C = 30, 100

_NOT = r"(?!\w*(?:brüh|fond\b|fett|schmalz|leber|ei(?:er)?\b))"
_KINDS: tuple[tuple[str, re.Pattern[str]], ...] = tuple(
    (kind, re.compile(pattern, re.IGNORECASE))
    for kind, pattern in (  # the strictest first: "Putenhack" is poultry, "Rinderhack" is minced meat
        ("poultry", rf"\b(?:brat)?(?:hähnchen|hühnchen|huhn|hühner|puten?|truthahn|geflügel|gans|gänse|enten?(?=brust|keule|\b)|poularde|maispoularde){_NOT}|"
         r"\bchicken(?!\s+(?:stock|broth))|\bturkey|\bpoultry|\bduck\b|\bgoose\b|\bpoulet|\bdinde|\bvolaille|\bcanard|\bkip(?!penbouillon)|\bkalkoen|\bgevogelte|\beend\b"),
        ("minced", r"hack(?:fleisch|braten|bällchen|steak)|rinderhack|schweinehack|\bhack\b|\bmett\b|frikadelle|bulette|fleischpflanzerl|fleischküchle|\bburger|\bpatt(?:y|ies)\b|"
         r"köfte|cevapcici|bratwurst|bratwürste|fleischbällchen|\bground\s+(?:beef|meat|pork|lamb)|\bminced?\s+(?:beef|meat|pork|lamb)|meat\s?balls?|meat\s?loaf|sausages?\b|"
         r"viande\s+hachée|steak\s+haché|boulettes|saucisse|gehakt"),
        ("game", r"\breh(?:rücken|keule|braten|fleisch)?\b|hirsch|wildschwein|\bwild(?:fleisch|braten|gulasch)\b|hase(?:n|\b)|kaninchen|venison|\bdeer\b|wild\s+boar|rabbit|chevreuil|sanglier|"
         r"lapin|\bcerf\b|\bhert\b|konijn|\bree\b"),
        ("pork", r"schwein|kassler|kasseler|spare\s?ribs?|rippchen|pulled\s+pork|krustenbraten|spanferkel|\bpork|\bporc\b|varken"),
        ("lamb", r"\blamm|\blamb\b|agneau|\blams"),
        ("beef", r"\brind(?:er|s|fleisch|\b)(?!\w*(?:brüh|fond\b))|roast\s?beef|\bkalb|entrec[oô]te|rumpsteak|rib-?\s?eye|t-bone|tafelspitz|brisket|tomahawk|\bsteaks?\b|\bbeef(?!\s+(?:stock|broth))|"
         r"\bveal\b|b[oœ]e?uf|\bveau\b|rund(?:vlees|erbraad|ersteak)?\b|\bkalfs"),
        ("fish", r"\bfisch|lachs(?!schinken|schnitzel)|forelle|kabeljau|zander|\bdorade|thunfisch|wolfsbarsch|\bfish\b|\bsalmon|\btrout|\bcod\b|\btuna|poisson|saumon|truite|cabillaud|\bvis\b|\bzalm|\bforel"),
    )
)
_CORE = r"kerntemperatu\w*|\bkern\b|core\s+temperature|internal\s+temperature|température\s+à\s+c(?:œ|oe)ur|à\s+c(?:œ|oe)ur|kerntemperatuur"
_DEGREES = r"(\d{2,3})(?:\s*(?:-|–|bis|to|à|tot)\s*(\d{2,3}))?\s*(?:°\s*([CF])?|(?:grad|degrees|degrés|graden)(?:\s*(celsius|fahrenheit|C|F)\b)?)"
_AFTER = re.compile(rf"(?:{_CORE})\W+(?:[^\W\d]+\W+){{0,6}}?(?:\w{{1,3}}\W+)?{_DEGREES}", re.IGNORECASE)
_BEFORE = re.compile(rf"{_DEGREES}\s*(?:im|in\s+the|au|in\s+de)?\s*(?:{_CORE})", re.IGNORECASE)
# steps where the inside matters: a whole piece, roasted, grilled, smoked
_COOKS = re.compile(
    r"brat|grill|\bgar(?:en|t)?\b|ofen|smok|\brost|\bback|roast|\bcook|\bbake|oven|rôti|griller|\bcui|\bfour\b|fumer|braad|braden|\bgaren\b|\brook", re.IGNORECASE
)
_PIECE = re.compile(
    r"steak|filet|(?-i:\bBraten\b)|(?:schweine|rinder|kalbs|sauer|krusten|roll|hack|nacken|reh|wild|lamm|puten|enten|gänse)braten|roast|(?:hähnchen|hühnchen|huhn|pute|chicken|turkey|poulet|dinde|\bkip)\b|keule|schenkel|brust|rücken|lende|haxe|kotelett|nacken|schulter|\bganze[ns]?\b|brisket|tafelspitz|entrec|rib|gans\b|ente\b|"
    r"frikadelle|bulette|burger|patt(?:y|ies)|hackbraten|bratw|bällchen|balls?\b|meat\s?loaf|sausage|breast|thigh|\bleg\b|\bloin|\bchops?\b|whole|shoulder|"
    r"pavé|cuisse|poitrine|gigot|magret|côte|entier|boulettes|saucisse|\brôti\b|kipfilet|\bbout\b|\bborst|\bheel|karbonade|gehaktbal|forelle|dorade",
    re.IGNORECASE,
)
_BRAISE = re.compile(r"schmor|gulasch|ragout|eintopf|\bstew|brais|mijot|stoof|\bfond\b|\bsuppe|\bsoup", re.IGNORECASE)


def kind_of(text: str) -> str | None:
    return next((kind for kind, pattern in _KINDS if pattern.search(text or "")), None)


def named_core(text: str) -> int | None:
    """The core temperature a text names, in °C – the lower value of a range ("Kerntemperatur 56–58 °C" → 56)."""
    for pattern in (_AFTER, _BEFORE):
        for match in pattern.finditer(text or ""):
            value = float(match.group(1))
            if (match.group(3) or match.group(4) or "C")[0].upper() == "F":
                value = (value - 32) * 5 / 9
            if MIN_C <= value <= MAX_C:
                return round(value)
    return None


def step_core(step: str, recipe: dict[str, Any] | None = None) -> dict[str, Any] | None:
    """What the cooking mode shows at a step: {"kind", "recipe" (°C it names), "below", "levels"}; None = nothing to say."""
    text = step or ""
    named = named_core(text)
    kind = kind_of(text)
    if named is None and (kind is None or not _COOKS.search(text) or not _PIECE.search(text) or _BRAISE.search(text)):
        return None
    if kind is None and recipe:  # "bis 58 °C Kerntemperatur": what is it?
        kind = kind_of(str(recipe.get("title") or "")) or kind_of(" · ".join(str(line) for line in recipe.get("ingredients") or []))
    return {
        **({"kind": kind} if kind else {}),
        **({"recipe": named} if named is not None else {}),
        **({"below": LOWEST[kind]} if kind and named is not None and named < LOWEST[kind] else {}),
        "levels": [dict(row) for row in TABLE.get(kind or "", ())],
    }


def table() -> dict[str, Any]:
    return {"kinds": [{"kind": kind, "levels": [dict(row) for row in rows]} for kind, rows in TABLE.items()], "sources": SOURCES}
