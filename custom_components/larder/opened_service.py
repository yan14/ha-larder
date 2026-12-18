"""`larder.mark_opened` by target or by product name (7.13, #426).

Since 5.x the action took a best-before date entity as target. It now also accepts `product` (like `larder.take`),
optionally narrowed to an area (`area_id`) or a container (`device_id`): Larder opens the pack or container of that
product that is not opened yet and runs out first. When one is already open, nothing changes and the answer says so
(`already_open`). The answer names what was opened (product, area, device, date entity, new best-before date).

"Genuss / Hobby" areas count only for administrators (and for automations without a person), as in `larder.get_stock`.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.service import async_extract_entity_ids

from .const import DOMAIN, SERVICE_MARK_OPENED


def _error(key: str, **placeholders: str) -> ServiceValidationError:
    return ServiceValidationError(translation_domain=DOMAIN, translation_key=key, translation_placeholders=placeholders or None)


def _ids(value: Any) -> set[str]:
    if not value:
        return set()
    return {str(v) for v in (value if isinstance(value, (list, tuple, set)) else [value])}


def best_before_entity(hass: HomeAssistant, entity_id: str) -> Any:
    """The best-before entity object behind an entity id (None for anything else)."""
    for entry in hass.config_entries.async_entries(DOMAIN):
        runtime = getattr(entry, "runtime_data", None)
        entity = getattr(runtime, "resettable", {}).get("best_before") if runtime is not None else None
        if entity is not None and entity.entity_id == entity_id:
            return entity
    return None


async def async_open_product(hass: HomeAssistant, product: str, days: int | None, areas: set[str], devices: set[str], leisure: bool) -> dict[str, Any]:
    from .voice import entries, match  # noqa: PLC0415

    rows = [r for r in entries(hass, include_leisure=leisure) if r["content"]]
    if areas:
        rows = [r for r in rows if r["area_id"] in areas]
    if devices:
        rows = [r for r in rows if r["device_id"] in devices]
    found, names = match(rows, product)
    if names:
        raise _error("ambiguous_product", product=product, names=", ".join(names[:5]))
    if not found:
        raise _error("not_in_stock", product=product)
    opened = [r for r in found if r["opened"]]
    row = sorted(opened or found, key=lambda r: (r["best_before"] or "9999", r["area"].casefold()))[0]
    date_id = er.async_get(hass).async_get_entity_id("date", DOMAIN, f"{row['cc']}_best_before")
    out = {"product": row["content"], "area": row["area"], "area_id": row["area_id"], "device_id": row["device_id"], "date_entity_id": date_id}
    if opened:
        return {**out, "already_open": True, "best_before": row["best_before"]}
    entity = best_before_entity(hass, date_id) if date_id else None
    if entity is None:
        raise _error("not_in_stock", product=product)
    return {**out, "already_open": False, **(await entity.async_mark_opened(days))}


def async_setup_mark_opened(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_MARK_OPENED):
        return

    async def handle(call: ServiceCall) -> dict[str, Any]:
        days = call.data.get("days")
        if product := call.data.get("product"):
            leisure = True
            if call.context.user_id:
                user = await hass.auth.async_get_user(call.context.user_id)
                leisure = bool(user and user.is_admin)
            return await async_open_product(hass, product, days, _ids(call.data.get("area_id")), _ids(call.data.get("device_id")), leisure)
        out: dict[str, Any] = {}
        for entity_id in sorted(await async_extract_entity_ids(hass, call)):
            if (entity := best_before_entity(hass, entity_id)) is not None:
                out[entity_id] = await entity.async_mark_opened(days)
        if not out:
            raise _error("product_or_target")
        return out

    hass.services.async_register(
        DOMAIN,
        SERVICE_MARK_OPENED,
        handle,
        # targets optional: a product name works without one
        schema=vol.Schema(
            {
                **cv.ENTITY_SERVICE_FIELDS,
                vol.Optional("days"): vol.All(vol.Coerce(int), vol.Range(min=1, max=365)),
                vol.Optional("product"): vol.All(cv.string, vol.Length(min=1, max=255)),
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
