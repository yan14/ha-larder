"""7.1 (Block 86, #357/#358): cooking helpers without AI.

* **Units** (#358): recipes from links often use cups, ounces, pounds, sticks and °F. They become g, ml and °C,
  with a density per ingredient (1 cup of flour ≈ 125 g, of sugar ≈ 200 g …); liquids stay volumes. Spoons stay
  spoons. The original stays visible next to the converted line.
* **Rounding** (#358): scaled amounts are rounded like a cook would – 1.33 eggs → 1 egg, 237 ml → 250 ml,
  spoons to halves.
* **Substitutes** (#357): when an ingredient is missing, what in stock can stand in (cream ↔ crème fraîche,
  fresh ↔ dry yeast …), the one that expires first first. A local table; nothing is sent anywhere.
"""

from __future__ import annotations

import math
import re
from typing import Any

# ----- units -----

_NUM = r"(\d+\s+\d+/\d+|\d+(?:[.,]\d+)?\s*[½¼¾⅓⅔]?|\d+/\d+|[½¼¾⅓⅔])"
_FRACTIONS = {"½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3}

# grams per US cup by ingredient (first match of the words in the line wins); liquids are measured in ml
_CUP_GRAMS: tuple[tuple[tuple[str, ...], float], ...] = (
    (("powdered sugar", "icing sugar", "confectioners", "puderzucker"), 120),
    (("brown sugar", "brauner zucker"), 220),
    (("sugar", "zucker", "sucre", "suiker"), 200),
    (("flour", "mehl", "farine", "bloem", "meel"), 125),
    (("cocoa", "kakao", "cacao"), 85),
    (("oats", "haferflocken", "flocons d'avoine", "havermout"), 90),
    (("rice", "reis", "riz", "rijst"), 185),
    (("butter", "beurre", "boter"), 227),
    (("cheese", "käse", "fromage", "kaas", "parmesan"), 100),
    (("nuts", "nüsse", "almonds", "mandeln", "walnuts", "noix", "noten"), 140),
    (("chocolate chips", "schokostückchen", "pépites"), 170),
    (("honey", "honig", "miel", "honing", "syrup", "sirup"), 340),
    (("breadcrumbs", "semmelbrösel", "chapelure", "paneermeel"), 110),
    (("raisins", "rosinen"), 150),
    (("spinach", "spinat"), 30),
)
_LIQUIDS = ("milk", "milch", "water", "wasser", "cream", "sahne", "stock", "broth", "brühe", "juice", "saft", "oil", "öl",
            "wine", "wein", "buttermilk", "lait", "eau", "crème", "bouillon", "melk", "water", "room", "olie", "yogurt", "joghurt")

_ML = {"cup": 240.0, "cups": 240.0, "c": 240.0, "pint": 473.0, "pints": 473.0, "pt": 473.0, "quart": 946.0, "quarts": 946.0,
       "qt": 946.0, "gallon": 3785.0, "gallons": 3785.0, "fl oz": 29.57, "fl. oz": 29.57, "fluid ounce": 29.57, "fluid ounces": 29.57}
_G = {"oz": 28.35, "ounce": 28.35, "ounces": 28.35, "lb": 453.6, "lbs": 453.6, "pound": 453.6, "pounds": 453.6,
      "stick": 113.0, "sticks": 113.0}
_UNIT = re.compile(
    rf"^\s*{_NUM}\s*(fl\.? oz|fluid ounces?|cups?|c\.?(?=\s)|pints?|pt|quarts?|qt|gallons?|oz|ounces?|lbs?|pounds?|sticks?)\.?(?:\s+of)?\s+(.+)$",
    re.IGNORECASE,
)
_FAHRENHEIT = re.compile(r"(\d{3})\s*°?\s*F\b")


def _value(text: str) -> float:
    text = text.strip()
    if mixed := re.match(r"(\d+)\s+(\d+)/(\d+)$", text):
        return int(mixed.group(1)) + int(mixed.group(2)) / max(1, int(mixed.group(3)))
    if "/" in text:
        a, b = text.split("/", 1)
        return float(a) / float(b) if float(b) else 0.0
    if text[-1] in _FRACTIONS:
        head = text[:-1].strip()
        return (float(head.replace(",", ".")) if head else 0.0) + _FRACTIONS[text[-1]]
    return float(text.replace(",", "."))


def nice(value: float, unit: str) -> float:
    """A cook's number: g/ml in sensible steps, spoons to halves, pieces whole (at least one)."""
    unit = unit.casefold()

    def to(step: float) -> float:
        return max(step, math.floor(value / step + 0.5) * step)

    if unit == "g":
        return to(0.5 if value < 10 else 5 if value < 200 else 25)
    if unit == "ml":
        return to(0.5 if value < 10 else 5 if value < 50 else 10 if value < 200 else 50)
    if unit in ("kg", "l"):
        return round(value * 4) / 4 if value < 5 else round(value * 2) / 2
    if unit in ("el", "tl", "tbsp", "tsp", "c. à s.", "c. à c.", "eetlepel", "theelepel", "spoon"):
        return max(0.5, round(value * 2) / 2)
    if unit == "pcs":
        return max(1.0, float(int(value + 0.5)))
    return value


def fmt(value: float, comma: bool) -> str:
    text = f"{round(value, 2):g}"
    return text.replace(".", ",") if comma else text


def to_metric(line: str, comma: bool = True) -> tuple[str, str | None]:
    """'2 cups flour' → ('250 g flour', '2 cups flour'); lines without US units come back unchanged (original None)."""
    match = _UNIT.match(line or "")
    if not match:
        return line, None
    amount = _value(match.group(1))
    unit = re.sub(r"\s+", " ", match.group(2).casefold().rstrip("."))
    rest = match.group(3)
    words = rest.casefold()
    if unit in _G:
        grams = amount * _G[unit]
        return f"{fmt(nice(grams, 'g'), comma)} g {rest}", line
    ml = amount * _ML.get(unit, _ML["cup"])
    if unit in ("cup", "cups", "c") and not any(w in words for w in _LIQUIDS):
        per_cup = next((g for keys, g in _CUP_GRAMS if any(k in words for k in keys)), None)
        if per_cup is not None:
            return f"{fmt(nice(amount * per_cup, 'g'), comma)} g {rest}", line
    return f"{fmt(nice(ml, 'ml'), comma)} ml {rest}", line


def celsius_in(text: str) -> str:
    """'Bake at 350°F' → 'Bake at 175 °C (350 °F)' – rounded to 5 °C like an oven dial."""

    def repl(match: re.Match) -> str:
        f = int(match.group(1))
        if not 200 <= f <= 550:
            return match.group(0)
        c = round((f - 32) * 5 / 9 / 5) * 5
        return f"{c} °C ({f} °F)"

    return _FAHRENHEIT.sub(repl, text or "")


# ----- substitutes -----

# interchangeable for cooking; the first word of a set names it in the note. Order inside a set does not matter.
SUBSTITUTES: tuple[tuple[str, ...], ...] = (
    ("sahne", "schlagsahne", "kochsahne", "crème fraîche", "creme fraiche", "schmand", "saure sahne", "cream",
     "double cream", "sour cream", "crème liquide", "room", "slagroom", "kookroom", "zure room"),
    ("butter", "margarine", "beurre", "boter", "roomboter"),
    ("frische hefe", "hefe", "trockenhefe", "yeast", "dry yeast", "fresh yeast", "levure", "gist"),
    ("milch", "vollmilch", "h-milch", "hafermilch", "sojamilch", "mandelmilch", "milk", "oat milk", "lait", "melk"),
    ("joghurt", "naturjoghurt", "griechischer joghurt", "skyr", "quark", "yoghurt", "yogurt", "yaourt", "kwark"),
    ("zwiebel", "zwiebeln", "schalotte", "schalotten", "lauchzwiebel", "frühlingszwiebel", "onion", "shallot", "oignon",
     "échalote", "ui", "uien", "sjalot"),
    ("parmesan", "grana padano", "pecorino", "bergkäse"),
    ("zitronensaft", "limettensaft", "zitrone", "limette", "lemon juice", "lime juice", "lemon", "lime", "citron", "citroen"),
    ("honig", "ahornsirup", "agavendicksaft", "honey", "maple syrup", "miel", "honing"),
    ("gemüsebrühe", "hühnerbrühe", "rinderbrühe", "brühe", "fond", "stock", "broth", "bouillon"),
    ("speck", "bacon", "schinkenwürfel", "pancetta", "lardons", "spek"),
    ("spinat", "mangold", "blattspinat", "spinach", "épinards", "spinazie"),
    ("crème fraîche", "schmand", "saure sahne", "sour cream", "crème épaisse", "zure room"),
    ("mozzarella", "gouda", "emmentaler", "reibekäse", "cheddar", "gruyère", "kaas"),
    ("tomaten", "passierte tomaten", "stückige tomaten", "dosentomaten", "tomatoes", "tomates", "tomaten in blik"),
    ("nudeln", "spaghetti", "penne", "fusilli", "pasta", "makkaroni", "pâtes"),
    ("reis", "basmati", "jasminreis", "rice", "riz", "rijst"),
    ("weißwein", "weisswein", "white wine", "vin blanc", "witte wijn"),
)

# a note when the amount changes with the substitute (key: (from, to) words, any order of the set)
NOTES: dict[tuple[str, str], dict[str, str]] = {
    ("frische hefe", "trockenhefe"): {
        "de": "1 Würfel frische Hefe (42 g) = 2 Päckchen Trockenhefe", "en": "1 cube of fresh yeast (42 g) = 2 sachets of dry yeast",
        "fr": "1 cube de levure fraîche (42 g) = 2 sachets de levure sèche", "nl": "1 blokje verse gist (42 g) = 2 zakjes gedroogde gist",
    },
    ("butter", "margarine"): {"de": "gleiche Menge", "en": "same amount", "fr": "même quantité", "nl": "zelfde hoeveelheid"},
}


# 7.62 (#516): what usually stands in, also when it is not in stock: names → (what, how) per language. Common kitchen
# rules; amounts per piece or 100 g. Nothing with nuts or honey (allergies, small children).
IDEAS: tuple[tuple[frozenset[str], dict[str, tuple[tuple[str, str], ...]]], ...] = (
    (frozenset({"ei", "eier", "egg", "eggs", "œuf", "œufs", "oeuf", "oeufs", "eieren"}), {
        "de": (("Apfelmus", "zum Backen: 60 g je Ei"), ("reife Banane", "zum Backen: ½ zerdrückte je Ei"), ("geschrotete Leinsamen", "1 EL mit 3 EL Wasser je Ei, 10 Min. quellen")),
        "en": (("apple sauce", "for baking: 60 g per egg"), ("ripe banana", "for baking: ½ mashed per egg"), ("ground flaxseed", "1 tbsp with 3 tbsp water per egg, soak 10 min")),
        "fr": (("compote de pommes", "en pâtisserie : 60 g par œuf"), ("banane mûre", "en pâtisserie : ½ écrasée par œuf"), ("graines de lin moulues", "1 c. à s. avec 3 c. à s. d'eau par œuf, laisser gonfler 10 min")),
        "nl": (("appelmoes", "om te bakken: 60 g per ei"), ("rijpe banaan", "om te bakken: ½ geprakt per ei"), ("gemalen lijnzaad", "1 el met 3 el water per ei, 10 min laten wellen")),
    }),
    (frozenset({"buttermilch", "buttermilk", "babeurre", "lait ribot", "karnemelk"}), {
        "de": (("Milch mit Zitronensaft", "250 ml mit 1 EL, 10 Min. stehen lassen"), ("Naturjoghurt mit Milch", "halb und halb")),
        "en": (("milk with lemon juice", "250 ml with 1 tbsp, leave for 10 min"), ("plain yoghurt with milk", "half and half")),
        "fr": (("lait avec du jus de citron", "250 ml avec 1 c. à s., attendre 10 min"), ("yaourt nature avec du lait", "moitié-moitié")),
        "nl": (("melk met citroensap", "250 ml met 1 el, 10 min laten staan"), ("yoghurt met melk", "half om half")),
    }),
    (frozenset({"backpulver", "baking powder", "levure chimique", "bakpoeder"}), {
        "de": (("Natron mit Zitronensaft", "¼ TL Natron und ½ TL Saft je TL Backpulver"),),
        "en": (("baking soda with lemon juice", "¼ tsp soda and ½ tsp juice per tsp of baking powder"),),
        "fr": (("bicarbonate avec du jus de citron", "¼ c. à c. de bicarbonate et ½ c. à c. de jus par c. à c. de levure"),),
        "nl": (("zuiveringszout met citroensap", "¼ tl zuiveringszout en ½ tl sap per tl bakpoeder"),),
    }),
    (frozenset({"sahne", "schlagsahne", "kochsahne", "cream", "double cream", "heavy cream", "crème liquide", "crème fleurette", "slagroom", "kookroom"}), {
        "de": (("Milch mit Butter", "zum Kochen, nicht zum Schlagen: 180 ml mit 60 g je 250 ml"), ("pflanzliche Kochcreme", "gleiche Menge")),
        "en": (("milk with butter", "for cooking, not for whipping: 180 ml with 60 g per 250 ml"), ("plant-based cooking cream", "same amount")),
        "fr": (("lait avec du beurre", "pour cuisiner, pas pour fouetter : 180 ml avec 60 g pour 250 ml"), ("crème végétale", "même quantité")),
        "nl": (("melk met boter", "om te koken, niet om te kloppen: 180 ml met 60 g per 250 ml"), ("plantaardige kookroom", "zelfde hoeveelheid")),
    }),
    (frozenset({"schmand", "saure sahne", "crème fraîche", "creme fraiche", "sour cream", "crème épaisse", "zure room"}), {
        "de": (("Naturjoghurt", "gleiche Menge, erst am Ende einrühren"),), "en": (("plain yoghurt", "same amount, stir in at the end"),),
        "fr": (("yaourt nature", "même quantité, à ajouter à la fin"),), "nl": (("yoghurt", "zelfde hoeveelheid, pas op het eind erdoor"),),
    }),
    (frozenset({"butter", "beurre", "boter", "roomboter"}), {
        "de": (("Margarine", "gleiche Menge"), ("neutrales Öl", "für Rührteig und zum Braten: 80 g je 100 g")),
        "en": (("margarine", "same amount"), ("neutral oil", "for batter and for frying: 80 g per 100 g")),
        "fr": (("margarine", "même quantité"), ("huile neutre", "pour une pâte à gâteau ou à la poêle : 80 g pour 100 g")),
        "nl": (("margarine", "zelfde hoeveelheid"), ("neutrale olie", "voor beslag en om te bakken: 80 g per 100 g")),
    }),
    (frozenset({"milch", "vollmilch", "milk", "whole milk", "lait", "lait entier", "melk", "volle melk"}), {
        "de": (("Haferdrink", "gleiche Menge"), ("Sahne mit Wasser", "halb und halb")), "en": (("oat drink", "same amount"), ("cream with water", "half and half")),
        "fr": (("boisson à l'avoine", "même quantité"), ("crème avec de l'eau", "moitié-moitié")), "nl": (("haverdrank", "zelfde hoeveelheid"), ("room met water", "half om half")),
    }),
    (frozenset({"speisestärke", "stärke", "maisstärke", "cornstarch", "cornflour", "starch", "maïzena", "fécule", "maizena", "maïszetmeel"}), {
        "de": (("Mehl", "zum Binden: doppelte Menge, kurz mitkochen"),), "en": (("flour", "for thickening: twice the amount, let it boil briefly"),),
        "fr": (("farine", "pour lier : le double, faire bouillir un instant"),), "nl": (("bloem", "om te binden: dubbele hoeveelheid, even laten koken"),),
    }),
    (frozenset({"paniermehl", "semmelbrösel", "breadcrumbs", "chapelure", "paneermeel"}), {
        "de": (("zerbröselter Zwieback", "gleiche Menge"), ("Haferflocken", "gleiche Menge, für Frikadellen")), "en": (("crushed crackers", "same amount"), ("rolled oats", "same amount, for meatballs")),
        "fr": (("biscottes écrasées", "même quantité"), ("flocons d'avoine", "même quantité, pour des boulettes")), "nl": (("verkruimelde beschuit", "zelfde hoeveelheid"), ("havermout", "zelfde hoeveelheid, voor gehaktballen")),
    }),
    (frozenset({"weißwein", "weisswein", "white wine", "vin blanc", "witte wijn"}), {
        "de": (("Gemüsebrühe mit Zitronensaft", "gleiche Menge, ein Spritzer Saft"),), "en": (("vegetable stock with lemon juice", "same amount, a dash of juice"),),
        "fr": (("bouillon de légumes avec du citron", "même quantité, un filet de jus"),), "nl": (("groentebouillon met citroensap", "zelfde hoeveelheid, een scheutje sap"),),
    }),
)
# words that do not change what it is ("2 large eggs", "weiche Butter") – with any other word it is something else ("peanut butter")
_PLAIN = frozenset(
    "große großen grosse kleine kleines mittelgroße frische frisches weiche kalte zimmerwarme flüssige geschmolzene bio large medium small fresh soft softened cold melted "
    "unsalted salted organic gros petits frais mou froid fondu bio grote kleine verse zachte koude gesmolten gr m l s xl".split()
)


def substitute_ideas(name: str, lang: str = "de") -> list[dict[str, str]]:
    """What usually stands in for an ingredient, from the table – whether or not it is in stock."""
    words = re.sub(r"[^\w\s]+", " ", (name or "").casefold()).split()
    plain = " ".join(w for w in words if w not in _PLAIN)
    texts = next((texts for names, texts in IDEAS if plain in names), None)
    return [{"use": use, "note": note} for use, note in (texts.get(lang) or texts["en"])] if texts else []


def _contains(text: str, word: str) -> bool:
    # 7.33.1: nearly always the word is not there at all – that is quick to see
    return word in text and re.search(rf"(?<!\w){re.escape(word)}(?!\w)", text) is not None


def substitute_set(name: str) -> tuple[str, ...] | None:
    """The set of substitutes a (missing) ingredient belongs to – the longest matching word decides."""
    text = (name or "").casefold()
    best: tuple[int, tuple[str, ...]] | None = None
    for group in SUBSTITUTES:
        for word in group:
            if _contains(text, word) and (best is None or len(word) > best[0]):
                best = (len(word), group)
    return best[1] if best else None


def substitutes_for(
    name: str, items: list[dict[str, Any]], exclude: set[str] | None = None, lang: str = "de", own: list[dict[str, Any]] | None = None
) -> list[dict[str, Any]]:
    """Entries in stock that can stand in for a missing ingredient – what expires first first, at most three.

    7.51 (#505): the household's own substitutes (`own`: the rules for this ingredient) come before the table."""
    mine = _own_substitutes(items, exclude, own)
    taken = {id(s["item"]) for s in mine}
    return [*mine, *(s for s in _table_substitutes(name, items, exclude, lang) if id(s["item"]) not in taken)][:3]


def _own_substitutes(items: list[dict[str, Any]], exclude: set[str] | None, rules: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for rule in rules or []:
        for word in rule["use"]:
            fits = [i for i in items if i.get("cc") not in (exclude or set()) and _contains(str(i.get("content") or "").casefold(), word.casefold())]
            fits.sort(key=lambda i: i.get("days_left") if i.get("days_left") is not None else 9999)
            out.extend({"item": i, "note": rule.get("note"), "own": True} for i in fits[:1] if all(i is not o["item"] for o in out))
    return out


def _table_substitutes(name: str, items: list[dict[str, Any]], exclude: set[str] | None, lang: str) -> list[dict[str, Any]]:
    group = substitute_set(name)
    if not group:
        return []
    own = (name or "").casefold()
    found = []
    for item in items:
        content = str(item.get("content") or "").casefold()
        if not content or item.get("cc") in (exclude or set()):
            continue
        word = next((w for w in sorted(group, key=len, reverse=True) if _contains(content, w)), None)
        if word is None or _contains(own, word) and _contains(content, own):
            continue
        note = next(
            (n.get(lang) or n["en"] for (a, b), n in NOTES.items() if {a, b} <= {w for w in group if _contains(own, w) or _contains(content, w)}),
            None,
        )
        found.append((item, note))
    found.sort(key=lambda pair: (pair[0].get("days_left") if pair[0].get("days_left") is not None else 9999, str(pair[0].get("content"))))
    return [{"item": item, "note": note} for item, note in found[:3]]
