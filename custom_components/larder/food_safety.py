"""7.40 (#188): what to do with food that got too warm – pure rules, no Home Assistant.

From official sources, read on 27 December 2026; where they differ, the stricter one counts:

- foodsafety.gov (USDA, FDA, CDC), "Food Safety During Power Outage": perishable food above 4 °C (40 °F) for more than
  two hours is thrown away; what still has ice crystals or is as cold as in a fridge can be frozen again; vegetables
  that thawed are thrown away after six hours above 4 °C; ice cream always.
- CDC, "Keep Food Safe After a Disaster or Emergency": when in doubt, throw it out; never taste to find out.
- BfR, "Korrektes Kühlen von Lebensmitteln im Privathaushalt": a fridge at 7 °C at most; up to −12 °C frozen food is no
  health risk, most bacteria stop growing at −5 to −8 °C; thawed raw meat, poultry and fish are cooked through before
  they are kept or frozen again; thawed ice cream is thrown away.

This is a hint, never an all-clear: the sensor measures the air and not the food, and nobody knows how it was handled.
A household fridge often runs at 5 to 7 °C, so in the fridge the time counts from 7 °C (0 °C compartment: 5 °C), and only
once Larder has warned at all.
"""

from __future__ import annotations

from dataclasses import dataclass
import re

from . import shelf_life

STAY, TODAY, DISCARD, ASK = "stay", "today", "discard", "ask"
LEVELS = (DISCARD, TODAY, STAY, ASK)
WARM_C = 4.4  # 40 °F
MAX_MINUTES = 120
VEGETABLE_MINUTES = 360
FIRM_C = -5.0  # BfR: up to here nothing grows
THAW_C = 0.0

RAW = frozenset({"raw_meat", "fish"})
RAW_IDS = frozenset({"ground_meat", "poultry", "marinated_meat", "game", "meat", "fish", "sausage_raw"})
# keeps without cooling, or is among what the sources say may be kept
ROBUST_CATS = frozenset({"bread", "sweet", "coffee", "drink"})
ROBUST_IDS = frozenset({
    "hard_cheese", "butter", "ketchup", "mustard", "soy_sauce", "worcester", "bbq_sauce", "hot_sauce", "hoisin", "olives", "pickles", "curry_powder", "curry_paste",
    "oil", "nuts", "nut_butter", "dried_fruit", "flour", "cereal", "dry_mix", "dried_vegetables", "milk_powder", "dry_protein", "tea", "jam", "chocolate",
})
SENSITIVE_IDS = frozenset({"fresh_juice", "yeast"})
WHOLE = frozenset({"root", "mushroom", "herbs", "berries", "apple", "citrus", "fruit", "vegetables", "acid_vegetables"})  # uncut: kept
FRUIT = frozenset({"berries", "apple", "citrus", "fruit", "acid_vegetables"})
_ICE_CREAM = re.compile(
    r"\b(speiseeis|eiscreme|eis|sorbet|gelato|ice cream|icecream|glace|glaces|creme glacee|roomijs|ijs|ijsje)\b"
    r"|\b(vanille|schoko|schokoladen|erdbeer|stracciatella|milch|wasser|stiel|frucht|joghurt|walnuss|zitronen|schep|water|room)(eis|ijs)\b"
)


@dataclass(frozen=True)
class Food:
    """What is known about one thing in there."""

    content: str
    table: str | None = None  # the row chosen for the product
    pack: bool = True  # a bought pack (else a container or bag: what is in it was opened, cut or cooked)
    opened: bool = False


def _one(content: str, food: Food, frozen: bool) -> tuple[str, bool]:
    """(kind, recognised) – kind: ice, raw, vegetable, fruit, robust or perishable."""
    if _ICE_CREAM.search(shelf_life.norm(content)):
        return "ice", True
    entry = shelf_life.entry_by_id(food.table) or shelf_life.find_entry(content)
    if entry is None:
        return "perishable", False
    if entry.id in RAW_IDS:
        return "raw", True
    if entry.id in ROBUST_IDS or (entry.cat in ROBUST_CATS and entry.id not in SENSITIVE_IDS):
        return "robust", True
    if frozen and entry.cat == "produce":
        return ("fruit" if entry.id in FRUIT else "vegetable"), True
    if food.pack and not food.opened:
        # a closed can or carton needs no cooling at all; eggs that were in the fridge do
        if entry.id in WHOLE or (entry.days.get(shelf_life.PANTRY) is not None and entry.cat not in ("egg", "raw_meat")):
            return "robust", True
    return "perishable", True


_ORDER = ("ice", "raw", "perishable", "vegetable", "fruit", "robust")  # the most delicate part decides


def kind_of_food(food: Food, frozen: bool) -> tuple[str, bool]:
    parts = [_one(p, food, frozen) for p in ([food.content] if food.table else shelf_life.split_items(food.content)) or [food.content]]
    return min(parts, key=lambda p: _ORDER.index(p[0]))[0], all(p[1] for p in parts)


def rate(food: Food, storage: str, peak: float, minutes: float, warm_minutes: float) -> dict[str, object]:
    """What to do: `level` and why (`reason`, a text key of the dashboard).

    `peak`: highest temperature; `minutes`: how long above the place's limit; `warm_minutes`: how long above 4 °C.
    """
    frozen = storage == shelf_life.FREEZER
    kind, known = kind_of_food(food, frozen)

    def answer(level: str, reason: str) -> dict[str, object]:
        return {"level": level, "reason": reason, **({} if known else {"unknown": True})}

    if not frozen:
        if kind == "robust":
            return answer(STAY, "robust")
        if minutes > MAX_MINUTES:
            return answer(DISCARD, "fridge_long")
        return answer(TODAY, "fridge_raw" if kind == "raw" else "fridge_short")
    if peak <= FIRM_C:
        return answer(STAY, "firm")
    if kind == "ice":
        return answer(DISCARD, "ice_cream")
    if kind == "robust":
        return answer(STAY, "robust")
    if peak <= THAW_C:
        return answer(STAY, "soft")
    if kind in ("raw", "perishable"):
        if warm_minutes > MAX_MINUTES:
            return answer(DISCARD, "thawed_long")
        return answer(TODAY, "thawed_raw" if kind == "raw" else "thawed")
    if kind == "vegetable" and warm_minutes > VEGETABLE_MINUTES:
        return answer(DISCARD, "vegetable_long")
    return answer(TODAY, "thawed_fruit" if kind == "fruit" else "thawed_vegetable")
