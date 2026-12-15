"""Kitchen equipment (7.8, #395).

The household ticks what it has (oven, airfryer, Thermomix, pressure cooker … and own ones). A recipe names what it
needs: recognised from its title and steps, or chosen by hand in the editor (`equipment` on the recipe; a list that
equals what is recognised is not kept, so the recognition goes on to work). Recipes needing something the household
lacks get a hint and are left out of *Fill the week* and the ideas; the AI gets the list. As long as the household
has ticked nothing, nothing is left out.
"""

from __future__ import annotations

import re
from typing import Any

KNOWN = (
    "oven", "airfryer", "thermomix", "pressure_cooker", "microwave", "grill", "slow_cooker", "blender",
    "food_processor", "sous_vide",
)
MAX_OWN = 20

_PATTERNS: dict[str, re.Pattern[str]] = {
    key: re.compile(pattern, re.IGNORECASE)
    for key, pattern in {
        "oven": r"\b(?:back)?ofen\b|\bbackofens?\b|\bumluft\b|ober-?\s*(?:und|/)\s*unterhitze|\boven\b|\bfour\b|"
        r"\bpreheat\b|\bvorheizen\b|\bvorgeheizt|\bpréchauff|\bvoorverwarm|\bbake\b|\bbaked\b|\bbacken\b",
        "airfryer": r"hei(?:ß|ss)luftfritteuse|air\s?-?fryer|friteuse\s+(?:à|a|sans)\s+(?:air|huile)|airfryer",
        "thermomix": r"thermomix|\bvaroma\b|linkslauf|mixtopf|\btm[56]\b",
        "pressure_cooker": r"schnellkochtopf|dampfkochtopf|instant\s?pot|pressure\s+cooker|autocuiseur|cocotte[- ]minute|snelkookpan",
        "microwave": r"mikrowelle|micro\s?-?wave|micro-?ondes|magnetron",
        "grill": r"\bgrill(?:en|rost|t)?\b|\bbarbecue\b|\bbbq\b|\bbarbecu",
        "slow_cooker": r"slow\s?-?cooker|schongarer|crock-?pot|mijoteuse",
        "blender": r"standmixer|p(?:ü|ue)rierstab|stabmixer|blender|mixeur|staafmixer|\bpürieren\b|\bblend\b",
        "food_processor": r"küchenmaschine|food\s+processor|robot\s+(?:culinaire|ménager)|keukenmachine|zerkleinerer",
        "sous_vide": r"sous[- ]?vide",
    }.items()
}


def clean_equipment(values: Any) -> list[str]:
    """Known keys and own names (short, unique, case-insensitive)."""
    out: list[str] = []
    seen: set[str] = set()
    for value in values or []:
        text = " ".join(str(value or "").split())[:30]
        key = text.casefold()
        if not text or key in seen:
            continue
        seen.add(key)
        out.append(key if key in KNOWN else text)
    own = [v for v in out if v not in KNOWN]
    return [v for v in out if v in KNOWN] + own[:MAX_OWN]


def recognise(recipe: dict[str, Any], own: list[str] | None = None) -> list[str]:
    """What the title and the steps name ("Im Backofen bei 180 °C …" → oven); own equipment by its name."""
    text = " ".join([str(recipe.get("title") or ""), *[str(s) for s in recipe.get("steps") or []]])
    found = [key for key in KNOWN if _PATTERNS[key].search(text)]
    if "airfryer" in found and "oven" in found and not re.search(r"\b(?:back)?ofen\b|\boven\b|\bfour\b", text, re.IGNORECASE):
        found.remove("oven")  # "bake in the airfryer"
    low = text.casefold()
    found += [name for name in own or [] if name not in KNOWN and name.casefold() in low]
    return found


def needs(recipe: dict[str, Any], own: list[str] | None = None) -> list[str]:
    """What a recipe needs: chosen by hand, else recognised."""
    if isinstance(recipe.get("equipment"), list):
        return list(recipe["equipment"])
    return recognise(recipe, own)


def missing(recipe: dict[str, Any], household: list[str] | None) -> list[str]:
    """What the household lacks for this recipe ([] while the household ticked nothing)."""
    if not household:
        return []
    have = {h.casefold() for h in household}
    return [n for n in needs(recipe, household) if n.casefold() not in have]


_EN = {
    "oven": "oven", "airfryer": "air fryer", "thermomix": "Thermomix", "pressure_cooker": "pressure cooker",
    "microwave": "microwave", "grill": "grill", "slow_cooker": "slow cooker", "blender": "blender",
    "food_processor": "food processor", "sous_vide": "sous-vide",
}


def equipment_names(household: list[str] | None) -> list[str] | None:
    """For the AI: the household's equipment in English (own names as written); None while nothing is ticked."""
    if not household:
        return None
    return [_EN.get(key, key) for key in household]
