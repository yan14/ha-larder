"""CO₂ of thrown-away food (7.4, #355) – an estimate, clearly marked as such.

kg CO₂ equivalents per kg of food, rounded, after ifeu (2020): *Ökologische Fußabdrücke von Lebensmitteln und
Gerichten in Deutschland* (Reinhardt, Gärtner, Wagner; Institut für Energie- und Umweltforschung Heidelberg), from
the farm to the shop. A row of the shelf-life table gets its own value where the study has one, everything else
the average of its group. The weight comes from the pack size (e.g. "500 g" × packs) or the amount in a container;
without either a typical weight per group is assumed (and counted as such).
"""

from __future__ import annotations

from typing import Any

SOURCE = "ifeu 2020"

# kg CO₂e per kg, rows of the shelf-life table (shelf_life.ENTRIES ids)
BY_ROW: dict[str, float] = {
    "meat": 9.0,  # beef 13.6, pork 4.6 – mixed
    "ground_meat": 9.0,
    "poultry": 5.5,
    "game": 11.5,
    "marinated_meat": 4.6,
    "sausage_raw": 4.6,
    "deli": 4.6,
    "bacon": 4.6,
    "fish": 5.1,
    "smoked_fish": 5.1,
    "canned_fish": 5.1,
    "hard_cheese": 5.7,
    "soft_cheese": 5.7,
    "butter": 9.0,
    "cream": 4.2,
    "milk": 1.4,
    "yogurt": 1.7,
    "juice": 0.7,
    "fresh_juice": 0.7,
    "plant_drink": 1.0,  # 7.33: as plant-based food
    "egg": 3.0,
    "egg_boiled": 3.0,
    "egg_cooked": 3.0,
    "egg_separated": 3.0,
    "tofu": 1.0,
    "falafel_hummus": 1.0,
    "dry_protein": 1.0,
    "rice_raw": 3.1,
    "rice": 3.1,
    "brown_rice": 3.1,
    "pasta": 0.9,
    "soup_pasta": 0.9,
    "flour": 0.6,
    "legumes": 1.0,
    "bread": 0.7,
    "yeast": 0.7,
    "cake": 1.5,
    "chocolate": 4.1,
    "root": 0.2,
    "vegetables": 0.2,
    "leafy": 0.3,
    "mushroom": 0.5,
    "herbs": 0.3,
    "berries": 0.6,
    "apple": 0.3,
    "citrus": 0.3,
    "fruit": 0.4,
    "oil": 2.5,
    # 7.29: as the food in them
    "acid_vegetables": 0.2,
    "canned_vegetables": 0.2,
    "canned_fruit": 0.4,
    "canned_meat": 4.6,
    "uht_milk": 1.4,
    "dried_vegetables": 0.5,
    "crispbread": 0.7,
}

# average per group of the table (shelf_life categories), also for food Larder cannot place
BY_GROUP: dict[str, float] = {
    "raw_meat": 7.0,
    "deli": 4.6,
    "fish": 5.1,
    "dairy": 2.5,
    "egg": 3.0,
    "plant": 1.0,
    "dry": 1.2,
    "produce": 0.3,
    "bread": 0.8,
    "sweet": 2.0,
    "coffee": 4.0,
    "condiment": 1.5,
    "drink": 0.7,  # 7.33: as juice
    "dish": 2.0,
}
DEFAULT = 2.0

# typical weight of one thrown-away pack or container (kg), when nothing else is known
TYPICAL_KG: dict[str, float] = {"produce": 0.3, "bread": 0.3, "raw_meat": 0.4, "dish": 0.4, "fish": 0.25, "dairy": 0.25}
TYPICAL_DEFAULT = 0.25


def _weight(record: dict[str, Any]) -> tuple[float | None, int]:
    """kg of a record and how many packs it was; None if nothing says it."""
    from .product_units import container_amount, parse_size  # noqa: PLC0415

    product = record.get("product") or {}
    packs = 1
    if record.get("kind") == "pack" and record.get("unit") in ("pieces", "portions") and record.get("quantity"):
        try:
            packs = max(1, int(float(record["quantity"])))
        except (TypeError, ValueError):
            packs = 1
    size = parse_size(product.get("package"))
    if size and size[1] in ("g", "ml"):  # 1 ml counted as 1 g
        return size[0] / 1000 * packs, packs
    amount = container_amount(record.get("quantity"), record.get("unit"))
    if amount:
        return amount[0] / 1000, 1
    return None, packs


def footprint(content: str, row: str | None = None) -> tuple[float, str | None]:
    """kg CO₂e per kg and the group, from the shelf-life table."""
    from . import shelf_life  # noqa: PLC0415

    entry = shelf_life.entry_by_id(row) or next((e for e in (shelf_life.find_entry(p) for p in shelf_life.split_items(content)) if e), None)
    if entry is None:
        return DEFAULT, None
    return BY_ROW.get(entry.id, BY_GROUP.get(entry.cat, DEFAULT)), entry.cat


def record_co2(record: dict[str, Any]) -> tuple[float, bool]:
    """kg CO₂e of one thrown-away record and whether its weight was assumed."""
    per_kg, group = footprint(record.get("content") or "", (record.get("product") or {}).get("table"))
    kg, packs = _weight(record)
    assumed = kg is None
    if kg is None:
        kg = TYPICAL_KG.get(group or "", TYPICAL_DEFAULT) * packs
    return per_kg * kg, assumed


def co2_of(records: list[dict[str, Any]]) -> dict[str, Any] | None:
    """Sum for the statistics: kg CO₂e, how many records, how many with an assumed weight; None without records."""
    if not records:
        return None
    total, assumed = 0.0, 0
    for record in records:
        kg, guessed = record_co2(record)
        total += kg
        assumed += guessed
    return {"kg": round(total, 1), "count": len(records), "assumed": assumed, "source": SOURCE, "estimate": True}
