"""7.29 (#474): does a new product belong to "Genuss / Hobby"? Its brand or its name is known from there.

Tobacco with a barcode is no food for Open Food Facts, so it was offered as a household item. Only a suggestion, and only
for those who may see these areas: for anyone else the answer is the same as without them.
"""

from __future__ import annotations

from collections import Counter
import re
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar

from .household import leisure_allowed, leisure_area_ids
from .keys import product_key
from .stock_view import pack_entries

MIN_BRAND = 3  # letters of a brand looked for in the name
MIN_NAME = 5  # letters of a product looked for in the name


def _has(text: str, words: str) -> bool:
    return bool(re.search(rf"(?<!\w){re.escape(words)}(?!\w)", text))


def leisure_place(hass: HomeAssistant, user: Any, name: str | None, brand: str | None = None, food: bool | None = None) -> dict[str, Any] | None:
    """{"area_id", "area", "compartment"} of the leisure area this product fits, or None.

    1. the brand of the product, or a brand in its name – unless the same brand is in the kitchen, too
    2. the name of a product from there within its name, unless the barcode says it is food ("Basil" tobacco and herbs)
    """
    text = product_key(name)
    if not text or not leisure_allowed(hass, user) or not (leisure := leisure_area_ids(hass)):
        return None
    packs = pack_entries(hass)
    if any(product_key(p["content"]) == text for p in packs):
        return None  # a known product goes where it is
    elsewhere = {product_key(p.get("brand")) for p in packs if p["area_id"] not in leisure}
    own = product_key(brand)
    by_brand: Counter[tuple[str, str]] = Counter()
    by_name: Counter[tuple[str, str]] = Counter()
    for pack in packs:
        if pack["area_id"] not in leisure:
            continue
        place = (pack["area_id"], pack["compartment"])
        known, content = product_key(pack.get("brand")), product_key(pack["content"])
        if known and known not in elsewhere and (known == own or (len(known) >= MIN_BRAND and _has(text, known))):
            by_brand[place] += pack["count"] or 1
        elif food is not True and len(content) >= MIN_NAME and _has(text, content):
            by_name[place] += pack["count"] or 1
    if not (found := by_brand or by_name):
        return None
    area_id, compartment = found.most_common(1)[0][0]
    area = ar.async_get(hass).async_get_area(area_id)
    return {"area_id": area_id, "area": area.name if area else None, "compartment": compartment}
