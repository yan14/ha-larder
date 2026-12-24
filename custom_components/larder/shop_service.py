"""`larder.add_to_shopping_list` (7.17, #430): put a product on the list Larder would choose for it.

List: the product's own list, else the "Genuss / Hobby" list for such products (or with `leisure: true` for one Larder
does not know), else the default list for its kind. An open entry of the same product is not doubled: when more is
wanted, its amount goes up – calling again with the same amount changes nothing. With a `brand`, an entry that names
another brand is another product. Products of "Genuss / Hobby" only for administrators (calls without a user may).
"""

from __future__ import annotations

import asyncio
import math
import re
from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv

from .checkout import packs_of
from .const import DOMAIN, KIND_PACK
from .keys import product_key
from .leisure_log import api_info, async_require_admin
from .pets import is_pet, pets_list
from .shopping import _base, default_list, is_leisure_product, leisure_list, product_list
from .shopping_mode import TODO_SET_DESCRIPTION, description_text

SERVICE_ADD_TO_LIST = "add_to_shopping_list"
DATA_LOCK = "shop_service_lock"
MAX_PACKS = 99
_AMOUNT = re.compile(r"^\s*\d+(?:[.,]\d+)?\s*(?:[×x]|g|ml)?\s*$", re.IGNORECASE)


def _details(summary: str) -> str:
    return summary.partition(" (")[2].rstrip(")").strip()


def _same(summary: str, name: str, brand: str | None) -> bool:
    if _base(summary) != name.casefold():
        return False
    details = _details(summary)
    named = [p for p in re.split(r"[,·]", details) if p.strip() and not _AMOUNT.match(p)]
    return not brand or not named or brand.casefold() in details.casefold()


async def async_add_product(
    hass: HomeAssistant, product: str, brand: str | None = None, packs: int | None = None, grams: float | None = None,
    note: str | None = None, leisure: bool = False,
) -> dict[str, Any]:
    from .estimate import async_get_estimator  # noqa: PLC0415
    from .stock import _TRACKED_PRODUCT, shopping_text  # noqa: PLC0415
    from .stock_data import async_get_stock  # noqa: PLC0415
    from .stock_view import stock_overview  # noqa: PLC0415

    estimator = await async_get_estimator(hass)
    stock = await async_get_stock(hass)
    name, brand = " ".join(product.split()), " ".join((brand or "").split()) or None
    key = product_key(name)
    known = {
        **((stock.minimums.get(key) or {}).get("product") or {}),
        **{k: v for k, v in (next((p for p in stock_overview(hass, stock.minimums, stock, {key}) if p["key"] == key), None) or {}).items() if v},
    }
    name = known.get("name") or name
    if brand and brand.casefold() != str(known.get("brand") or "").casefold():
        known = {k: v for k, v in known.items() if k != "package"}  # the size belongs to the other brand
        known["brand"] = brand
    for_leisure = leisure or is_leisure_product(hass, name)
    kind = known.get("kind") or KIND_PACK
    todo = product_list(hass, name) or (leisure_list(hass) if for_leisure else None) or (pets_list(hass) if kind == "household" and is_pet(hass, name) else None) or default_list(hass, kind)
    state = hass.states.get(todo) if todo else None
    if state is None:
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key="no_shopping_list")

    size = stock.size_of(name, known.get("package"))
    if grams and not packs and size and size["unit"] in ("g", "ml") and size["amount"]:
        packs = min(MAX_PACKS, max(1, math.ceil(grams / float(size["amount"]) - 1e-6)))
    amount = f"{packs}×" if packs and packs > 1 else f"{grams:g} g" if grams and not packs else ""
    described = bool(int(state.attributes.get("supported_features") or 0) & TODO_SET_DESCRIPTION)
    text = shopping_text({**known, "name": name}, bool(brand) or getattr(estimator, "shopping_details", True))

    def entry(base: str, extra: str) -> dict[str, str]:
        """How name, amount and note go onto this list (a list without descriptions gets them in brackets, amount first)."""
        if described:
            return {"item": base, "description": extra}
        details = " · ".join(p for p in (extra, _details(base)) if p)
        head = base.split(" (", 1)[0]
        return {"item": f"{head} ({details})" if details else head}

    out: dict[str, Any] = {"list": todo, "product": name}
    async with hass.data[DOMAIN].setdefault(DATA_LOCK, asyncio.Lock()):
        listed = await hass.services.async_call(
            "todo", "get_items", {"entity_id": todo, "status": "needs_action"}, blocking=True, return_response=True
        )
        items = ((listed or {}).get(todo) or {}).get("items") or []
        found = next((i for i in items if _same(str(i.get("summary") or ""), name, brand)), None)
        if found is None:
            data = entry(text, description_text(amount, note or ""))
            await hass.services.async_call("todo", "add_item", {"entity_id": todo, **{k: v for k, v in data.items() if v}}, blocking=True)
            places = known.get("places") or []
            stock.track(data["item"], {
                "content": name,
                "product": {k: known[k] for k in _TRACKED_PRODUCT if known.get(k) and known[k] != 1},
                "kind": kind,
                "area_id": places[0].get("area_id") if places else None,
                "compartment": places[0].get("compartment", "") if places else "",
                "count": packs or 1,
                "source": "service",
            }, todo)
            return {**out, "item": data["item"], "added": True, "already": False, "updated": False, "packs": packs or (None if grams else 1), **api_info()}

        summary, have = str(found["summary"]), packs_of(found)
        updated = bool(packs and packs > have)
        if updated:
            old = str(found.get("description") or "") if described else _details(summary)
            rest = [p.strip() for p in re.split(r"·", old) if p.strip() and not _AMOUNT.match(p)]
            if described:
                data = {"description": description_text(f"{packs}×", " · ".join(rest))}
            else:
                data = {"rename": f"{summary.split(' (', 1)[0]} ({' · '.join([f'{packs}×', *rest])})"}
            await hass.services.async_call("todo", "update_item", {"entity_id": todo, "item": found.get("uid") or summary, **data}, blocking=True)
            new = data.get("rename", summary)
            info = stock.tracked.pop(summary.strip().casefold(), None)
            if info is not None:
                stock.track(new, {**info, "count": packs}, todo)
            summary = new
    return {**out, "item": summary, "added": False, "already": True, "updated": updated, "packs": packs if updated else have, **api_info()}


def async_setup_shop_service(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_ADD_TO_LIST):
        return

    async def add(call: ServiceCall) -> dict[str, Any]:
        from .stock_data import async_get_stock  # noqa: PLC0415

        await async_get_stock(hass)
        if call.data["leisure"] or is_leisure_product(hass, call.data["product"]):
            await async_require_admin(hass, call)
        try:
            return await async_add_product(hass, **call.data)
        except ServiceValidationError:
            raise
        except HomeAssistantError as err:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="shopping_list_failed", translation_placeholders={"error": str(err)}) from err

    hass.services.async_register(
        DOMAIN,
        SERVICE_ADD_TO_LIST,
        add,
        schema=vol.Schema(
            {
                vol.Required("product"): vol.All(cv.string, vol.Length(min=1, max=120)),
                vol.Optional("brand"): vol.All(cv.string, vol.Length(max=60)),
                vol.Optional("packs"): vol.All(vol.Coerce(int), vol.Range(min=1, max=MAX_PACKS)),
                vol.Optional("grams"): vol.All(vol.Coerce(float), vol.Range(min=0.1, max=100000)),
                vol.Optional("note"): vol.All(cv.string, vol.Length(max=200)),
                vol.Optional("leisure", default=False): cv.boolean,
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
