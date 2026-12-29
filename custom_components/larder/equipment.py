"""Kitchen equipment (7.8, #395; more of it and cookware since 7.49, #503).

The household ticks what it has (oven, airfryer, smoker, pizza oven … and own ones). A recipe names what it needs:
recognised from its title and steps, or chosen by hand in the editor (`equipment` on the recipe; a list that equals
what is recognised is not kept, so the recognition goes on to work). Recipes needing something the household lacks get
a hint and are left out of *Fill the week* and the ideas; the AI gets the list. As long as the household has ticked
nothing, nothing is left out.

7.49: devices Larder learned later are **asked** about once (`asked`); until then they are never missing. **Cookware**
(Dutch oven, wok, springform …) is a group of its own: it only gives a hint and never leaves a recipe out.
"""

from __future__ import annotations

from collections.abc import Iterable
import re
from typing import Any

FIRST = (  # since 7.8: every household that ticked something was asked about these
    "oven", "airfryer", "thermomix", "pressure_cooker", "microwave", "grill", "slow_cooker", "blender",
    "food_processor", "sous_vide",
)
KNOWN = (
    *FIRST, "smoker", "pizza_oven", "fire_pit", "steamer", "rice_cooker", "waffle_iron", "bread_maker", "deep_fryer",
    "raclette", "ice_cream_maker", "dehydrator",
)
COOKWARE = (
    "dutch_oven", "roaster", "wok", "grill_pan", "cast_iron_pan", "baking_dish", "springform", "pizza_stone", "tajine",
)
MAX_OWN = 20

# own names of a household that mean a known one (its own spelling before Larder knew the device)
_ALIASES: dict[str, tuple[str, ...]] = {
    "grill": ("gasgrill", "holzkohlegrill", "kohlegrill", "kugelgrill", "elektrogrill", "kontaktgrill", "gas grill", "charcoal grill",
              "contact grill", "bbq", "barbecue", "gasbarbecue", "contactgrill"),
    "smoker": ("räucherofen", "pelletsmoker", "pellet smoker", "fumoir", "rookoven"),
    "pizza_oven": ("pizzaofen", "pizza oven", "steinofen", "holzbackofen", "four à pizza", "pizzaoven"),
    "fire_pit": ("feuerschale", "dreibein", "fire pit", "tripod", "brasero", "braséro", "vuurschaal"),
    "steamer": ("dampfgarer", "steam oven", "cuiseur vapeur", "stoomoven"),
    "rice_cooker": ("reiskocher", "rice cooker", "cuiseur à riz", "rijstkoker"),
    "waffle_iron": ("waffeleisen", "waffle iron", "waffle maker", "gaufrier", "wafelijzer"),
    "bread_maker": ("brotbackautomat", "brotbackmaschine", "bread maker", "bread machine", "machine à pain", "broodbakmachine"),
    "deep_fryer": ("fritteuse", "deep fryer", "friteuse", "frituurpan"),
    "raclette": ("raclettegrill", "raclettegerät", "raclette grill", "fondue", "fondueset", "appareil à raclette", "gourmetstel"),
    "ice_cream_maker": ("eismaschine", "ice cream maker", "ice cream machine", "sorbetière", "ijsmachine"),
    "dehydrator": ("dörrautomat", "dörrgerät", "déshydrateur", "voedseldroger"),
    "dutch_oven": ("dutch oven", "feuertopf", "cocotte en fonte"),
    "roaster": ("bräter", "roasting tin", "roasting pan", "braadslee"),
    "wok": ("wokpfanne",),
    "grill_pan": ("grillpfanne", "grill pan", "poêle-gril", "grillpan"),
    "cast_iron_pan": ("gusseisenpfanne", "gusseiserne pfanne", "eisenpfanne", "cast iron pan", "cast-iron pan", "poêle en fonte"),
    "baking_dish": ("auflaufform", "baking dish", "plat à gratin", "ovenschaal"),
    "springform": ("springform tin", "moule à charnière", "springvorm"),
    "pizza_stone": ("pizzastein", "pizzastahl", "pizza stone", "pizza steel", "pierre à pizza", "pizzasteen"),
    "tajine": ("tagine",),
}
_BY_NAME = {name: key for key, names in _ALIASES.items() for name in names} | {key: key for key in (*KNOWN, *COOKWARE)}

_NO_SAUCE = r"(?![\s-]*(?:sauce|so(?:ß|ss)e|saus\b|gewürz|rub\b|seasoning|kruiden))"
_PATTERNS: dict[str, re.Pattern[str]] = {
    key: re.compile(pattern, re.IGNORECASE)
    for key, pattern in {
        "airfryer": r"hei(?:ß|ss)luft-?\s?fritteuse|air\s?-?fryer|friteuse\s+(?:à|a|sans)\s+(?:air|huile)|hete\s?lucht-?\s?friteuse",
        "thermomix": r"thermomix|\bvaroma\b|linkslauf|mixtopf|\btm[56]\b",
        "pressure_cooker": r"schnellkochtopf|dampfkochtopf|instant\s?pot|pressure\s+cooker|autocuiseur|cocotte[- ]minute|snelkookpan",
        "microwave": r"mikrowelle|micro\s?-?wave|micro-?ondes|magnetron",
        "grill": rf"(?:\b|gas|kohle|kugel|elektro|kontakt|contact)-?grill(?:en|rost|t)?\b|(?<!sauce )(?:\b|gas|kool|kohle)-?barbecue\b{_NO_SAUCE}|"
        rf"\bbbq\b{_NO_SAUCE}|\bbarbecu(?!e)|\bgril\s+(?:à\s+gaz|à\s+charbon|au\s+charbon)",
        "slow_cooker": r"slow\s?-?cooker|schongarer|crock-?pot|mijoteuse",
        "blender": r"standmixer|p(?:ü|ue)rierstab|stabmixer|blender|mixeur|staafmixer|\bpürieren\b|\bblend\b",
        "food_processor": r"küchenmaschine|food\s+processor|robot\s+(?:culinaire|ménager)|keukenmachine|zerkleinerer",
        "sous_vide": r"sous[- ]?vide",
        "smoker": r"\bsmokers?\b|pellet-?smoker|\bsmoken\b|räucher(?:ofen|tonne|schrank)|\bräuchern\b|\bfumoir\b|\brook(?:oven|ton)\b|\bsmoke\s+the\b",
        "pizza_oven": r"pizza\s?-?(?:ofen|oven)|\bsteinofen\b|holz(?:back)?ofen|four\s+(?:à|a)\s+(?:pizza|bois)|wood[- ](?:fired\s+)?oven|\b(?:steen|hout)oven\b",
        "fire_pit": r"feuerschale|feuerstelle|lagerfeuer|dreibein|schwenkgrill|camp\s?fire|fire\s?pit|\btripod\b|\bbras[ée]ro\b|feu\s+de\s+camp|"
        r"vuurschaal|vuurkorf|kampvuur",
        "steamer": r"dampfgar|dampfbackofen|\bsteamer\b(?!\s+(?:basket|insert))|steam\s+oven|cuiseur\s+vapeur|cuit-vapeur|four\s+(?:à\s+)?vapeur|stoomoven|stoomkoker",
        "rice_cooker": r"reiskocher|rice\s?-?cooker|cuiseur\s+(?:à|de)\s+riz|rijstkoker",
        "waffle_iron": r"waffeleisen|waffelautomat|waffle\s?-?(?:iron|maker)|gaufrier|wafelijzer",
        "bread_maker": r"brotback(?:automat|maschine)|bread\s?-?(?:maker|machine)|machine\s+à\s+pain|broodbakmachine",
        "deep_fryer": r"\bfritteuse\b|\bfriteuse\b|deep\s?-?fryer|frituurpan",
        "raclette": r"raclette-?\s?(?:grill|gerät|ofen|pfännchen|machine|maker|apparaat)|appareil\s+à\s+raclette|gourmetstel|"
        r"fondue-?\s?(?:topf|set|gerät|pan\b|pot|stel)|caquelon|(?:service|appareil)\s+à\s+fondue",
        "ice_cream_maker": r"\beismaschine|ice\s?-?cream\s+(?:maker|machine)|sorbetière|turbine\s+à\s+glace|ijsmachine",
        "dehydrator": r"d(?:ö|oe)rr(?:automat|gerät|apparat)|dehydrator|déshydrateur|droogautomaat|voedseldroger",
        "dutch_oven": r"dutch\s?-?oven|feuertopf|cocotte\s+en\s+fonte|gusseisern\w*\s+(?:topf|bräter)",
        "roaster": r"\bbräter\b|roasting\s+(?:tin|pan)|plat\s+à\s+rôtir|braadslee",
        "wok": r"\bwok(?:pfanne)?\b",
        "grill_pan": r"grill-?\s?pfanne|grill\s?-?pan\b|griddle\s+pan|poêle[- ](?:à\s+)?gril",
        "cast_iron_pan": r"(?:guss)?eisen-?pfanne|gusseisern\w*\s+pfanne|pfanne\s+aus\s+gusseisen|cast[- ]iron\s+(?:pan|skillet)|poêle\s+en\s+fonte|"
        r"gietijzeren\s+(?:koeken)?pan\b",
        "baking_dish": r"auflaufform|gratinform|ofenform|baking\s+dish|casserole\s+dish|plat\s+à\s+gratin|ovenschaal",
        "springform": r"spring-?form|moule\s+à\s+charnière|springvorm",
        "pizza_stone": r"(?:pizza|back)-?(?:stein|stahl)|pizza\s?-?(?:stone|steel|steen)|pierre\s+à\s+pizza",
        "tajine": r"\bta[jg]ine(?:topf|form)?\b",
    }.items()
}
# the oven: named, or meant ("bake", "preheat") while the same step names nothing else that gets hot
_OVEN_NAMED = re.compile(r"\b(?:back)?ofens?\b|\boven\b|\bfour\b|backofen", re.IGNORECASE)
_OVEN_AIR = re.compile(r"\bumluft\b|ober-?\s*(?:und|/)\s*unterhitze", re.IGNORECASE)
_OVEN_MEANT = re.compile(r"\bpreheat\b|\bvorheizen\b|\bvorgeheizt|\bpréchauff|\bvoorverwarm|\bbake\b|\bbaked\b|\bbacken\b", re.IGNORECASE)
_NO_OVEN = ("dutch_oven", "pizza_oven", "steamer")  # their names hold the word
_HOT = ("airfryer", "grill", "smoker", "pizza_oven", "fire_pit", "waffle_iron", "bread_maker", "deep_fryer", "raclette", "microwave", "steamer")
# the grill inside the oven, a grill pan and a raclette grill are no grill
_NO_GRILL = re.compile(
    r"ofen-?\s?grill|oven\s?-?grill|grill-?\s?(?:funktion|stufe|function|mode|setting|stand)|grill\s+(?:des|im)\s+(?:back)?ofens?|raclette-?\s?grill",
    re.IGNORECASE,
)
THERMOMETER = re.compile(
    r"kerntemperatu|(?:braten|fleisch|grill|kern|vlees|kern)-?thermometer|(?:core|internal)\s+temperature|(?:meat|probe|instant-read)\s+thermometer|"
    r"température\s+à\s+c(?:œ|oe)ur|thermomètre",
    re.IGNORECASE,
)


def canonical(name: Any) -> str:
    """The key of a known device or cookware for its name ("Pizzaofen" → pizza_oven), else the name as written."""
    text = " ".join(str(name or "").split())[:30]
    return _BY_NAME.get(text.casefold(), text)


def _clean(values: Any, known: tuple[str, ...], other: tuple[str, ...]) -> list[str]:
    out: list[str] = []
    seen: set[str] = set()
    for value in values or []:
        name = canonical(value)
        if not name or name in other or name.casefold() in seen:
            continue
        seen.add(name.casefold())
        out.append(name)
    return [v for v in out if v in known] + [v for v in out if v not in known][:MAX_OWN]


def clean_equipment(values: Any) -> list[str]:
    """Devices: known keys and own names (short, unique, case-insensitive); cookware does not belong here."""
    return _clean(values, KNOWN, COOKWARE)


def clean_cookware(values: Any) -> list[str]:
    return _clean(values, COOKWARE, KNOWN)


def split_cookware(values: Any) -> list[str]:
    """The cookware in a list of devices (an own "Wok" from before 7.49)."""
    return [k for k in dict.fromkeys(canonical(v) for v in values or []) if k in COOKWARE]


def _segments(recipe: dict[str, Any]) -> list[str]:
    return [str(recipe.get("title") or ""), *[str(s) for s in recipe.get("steps") or []]]


def _in_segment(text: str) -> set[str]:
    found = {key for key in KNOWN if key not in ("oven", "grill", "deep_fryer") and _PATTERNS[key].search(text)}
    if _PATTERNS["grill"].search(_PATTERNS["grill_pan"].sub(" ", _NO_GRILL.sub(" ", text))):
        found.add("grill")
    if _PATTERNS["deep_fryer"].search(_PATTERNS["airfryer"].sub(" ", text)):
        found.add("deep_fryer")
    oven = text
    for key in _NO_OVEN:
        oven = _PATTERNS[key].sub(" ", oven)
    if (
        _OVEN_NAMED.search(oven)
        or ("airfryer" not in found and _OVEN_AIR.search(oven))
        or (not found.intersection(_HOT) and _OVEN_MEANT.search(oven))
    ):
        found.add("oven")
    return found


def _own_in(text: str, own: Iterable[str] | None, known: tuple[str, ...]) -> list[str]:
    low = text.casefold()
    return [name for name in own or [] if name not in known and name.casefold() in low]


def recognise(recipe: dict[str, Any], own: list[str] | None = None) -> list[str]:
    """What the title and the steps name ("Im Backofen bei 180 °C …" → oven); own equipment by its name."""
    parts = _segments(recipe)
    found = set().union(*(_in_segment(p) for p in parts))
    text = " ".join(parts)
    if "airfryer" in found and "oven" in found and not any(_OVEN_NAMED.search(p) for p in parts):
        found.remove("oven")  # "bake in the airfryer"
    return [key for key in KNOWN if key in found] + _own_in(text, own, KNOWN)


def recognise_cookware(recipe: dict[str, Any], own: list[str] | None = None) -> list[str]:
    text = " ".join(_segments(recipe))
    found = {key for key in COOKWARE if _PATTERNS[key].search(text)}
    if "roaster" in found and not _PATTERNS["roaster"].search(_PATTERNS["dutch_oven"].sub(" ", text)):
        found.remove("roaster")  # "gusseiserner Bräter" is the Dutch oven
    return [key for key in COOKWARE if key in found] + _own_in(text, own, COOKWARE)


def needs(recipe: dict[str, Any], own: list[str] | None = None) -> list[str]:
    """What a recipe needs: chosen by hand, else recognised."""
    if isinstance(recipe.get("equipment"), list):
        return clean_equipment(recipe["equipment"])
    return recognise(recipe, own)


def needs_cookware(recipe: dict[str, Any], own: list[str] | None = None) -> list[str]:
    if isinstance(recipe.get("cookware"), list):
        return clean_cookware(recipe["cookware"])
    return clean_cookware([*recognise_cookware(recipe, own), *split_cookware(recipe.get("equipment"))])


def needs_thermometer(recipe: dict[str, Any]) -> bool:
    return THERMOMETER.search(" ".join(_segments(recipe))) is not None


def missing(recipe: dict[str, Any], household: list[str] | None, asked: Iterable[str] | None = None) -> list[str]:
    """What the household lacks for this recipe ([] while the household ticked nothing).

    `asked`: the known devices the household was asked about; others are unknown, not missing (None = all)."""
    if not household:
        return []
    have = {h.casefold() for h in household}
    unknown = set() if asked is None else set(KNOWN) - set(asked)
    return [n for n in needs(recipe, household) if n.casefold() not in have and n not in unknown]


def missing_cookware(recipe: dict[str, Any], household: list[str] | None) -> list[str]:
    """Only a hint, and only once the household ticked cookware."""
    if not household:
        return []
    have = {h.casefold() for h in household}
    return [n for n in needs_cookware(recipe, household) if n.casefold() not in have]


_EN = {
    "oven": "oven", "airfryer": "air fryer", "thermomix": "Thermomix", "pressure_cooker": "pressure cooker",
    "microwave": "microwave", "grill": "grill", "slow_cooker": "slow cooker", "blender": "blender",
    "food_processor": "food processor", "sous_vide": "sous-vide", "fire_pit": "fire pit", "cast_iron_pan": "cast-iron pan",
    "raclette": "raclette / fondue set", "dutch_oven": "Dutch oven", "springform": "springform tin",
}


def equipment_names(household: list[str] | None) -> list[str] | None:
    """For the AI: the household's equipment in English (own names as written); None while nothing is ticked."""
    if not household:
        return None
    return [_EN.get(key) or (key.replace("_", " ") if key in KNOWN or key in COOKWARE else key) for key in household]
