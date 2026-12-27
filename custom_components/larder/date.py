"""Entity 'Best before' (best-before date, writable, kept across restarts)."""

from __future__ import annotations

import asyncio
from datetime import date, datetime, timedelta
from functools import lru_cache
import logging
import time
from typing import Any

import voluptuous as vol

from homeassistant.components.date import DateEntity
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, HomeAssistant, SupportsResponse, callback
from homeassistant.helpers import (
    area_registry as ar,
    config_validation as cv,
    device_registry as dr,
)
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import (
    AddEntitiesCallback,
    async_get_current_platform,
)
from homeassistant.util import dt as dt_util

from . import shelf_life
from .const import (
    DOMAIN,
    KIND_PACK,
    SERVICE_CLEAR_BEST_BEFORE,
    SERVICE_ESTIMATE_BEST_BEFORE,
    SERVICE_MARK_THAWED,
    SIGNAL_SETTINGS_CHANGED,
    SOON_DAYS,
    lang_code,
)
from .devices import entry_of
from .entity import LarderConfigEntry, LarderResettable, kind_of
from .estimate import (
    DATA_ESTIMATOR,
    EstimateError,
    async_get_estimator,
    estimate_best_before,
    storage_context,
)
from .expiry import soon_days
from .keys import product_key
from .shelf_life import format_duration
from .tracking import track_place
from .weights import is_open

_LOGGER = logging.getLogger(__name__)
# 7.14 (#427): an attribute update slower than this is logged once per entity, with the slow part
SLOW_SECONDS = 0.25


@lru_cache(maxsize=512)
def _storage_key(area_name: str | None, label_texts: tuple[str, ...], hint: str | None) -> str | None:
    """7.14 (#427): the storage kind per area name, labels and hint – the same for every container of an area."""
    storage = shelf_life.classify_storage(area_name, None, label_texts, hint)
    return storage.key if storage else None


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LarderConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    best_before = LarderBestBefore(entry)
    entry.runtime_data.resettable[best_before._key] = best_before
    async_add_entities([best_before])

    platform = async_get_current_platform()
    # The date cannot be cleared through date.set_value, that is what this service is for.
    platform.async_register_entity_service(SERVICE_CLEAR_BEST_BEFORE, None, "async_reset")
    # 7.13 (#426): `larder.mark_opened` is a domain action (targets or a product name), see opened_service.py
    platform.async_register_entity_service(
        SERVICE_MARK_THAWED,
        {vol.Optional("days"): vol.All(vol.Coerce(int), vol.Range(min=1, max=365))},
        "async_mark_thawed",
        supports_response=SupportsResponse.OPTIONAL,
    )
    platform.async_register_entity_service(
        SERVICE_ESTIMATE_BEST_BEFORE,
        {
            vol.Optional("apply", default=True): cv.boolean,
            vol.Optional("overwrite", default=False): cv.boolean,
            # 6.2 (#172): language of the person (dashboard), for recognising the contents and the tip
            vol.Optional("language"): vol.All(cv.string, vol.Length(max=10)),
        },
        "async_estimate_best_before",
        supports_response=SupportsResponse.OPTIONAL,
    )


def in_leisure(hass: HomeAssistant, cc: str) -> bool:
    """Is the entry in a "Genuss / Hobby" area?"""
    from .devices import device_of  # noqa: PLC0415
    from .household import leisure_area_ids  # noqa: PLC0415 - avoids an import cycle

    device = device_of(hass, cc)
    return bool(device and device.area_id and device.area_id in leisure_area_ids(hass))


class LarderBestBefore(DateEntity, LarderResettable):
    """Best-before date of the content."""

    _key = "best_before"
    _attr_native_value: date | None = None

    def __init__(self, entry: LarderConfigEntry) -> None:
        super().__init__(entry)
        self._lock = asyncio.Lock()
        # (key, fill date, applied date) of the last estimate; if the user corrects the
        # estimate later, the estimator remembers the new value.
        self._pending: tuple[str, date, date] | None = None
        self._thawed: str | None = None  # 6.25 (#189): the day it was thawed
        self._slow_logged = False

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        self.async_on_remove(
            async_dispatcher_connect(
                self.hass, SIGNAL_SETTINGS_CHANGED, self.async_write_ha_state
            )
        )

        @callback
        def _place_changed(event: Event) -> None:
            # moved into or out of the freezer, or an area renamed/relabelled: the attribute `storage` follows
            # 7.14 (#427): an area change only for the containers in that area (not every container at once)
            # (without an own device area – area of an entity – every change still counts)
            if (
                event.event_type == ar.EVENT_AREA_REGISTRY_UPDATED
                and (own := self._area_id()) is not None
                and event.data.get("area_id") != own
            ):
                return
            if self._thawed and self._storage_kind() == shelf_life.FREEZER:
                self._thawed = None  # back in the freezer (cooked first): not "thawed" any more
            self.async_write_ha_state()

        self.async_on_remove(track_place(self.hass, self._cc, _place_changed))
        if (last := await self._async_last_state()) is None:
            return
        self._thawed = last.attributes.get("thawed") if isinstance(last.attributes.get("thawed"), str) else None
        try:
            self._attr_native_value = date.fromisoformat(last.state)
        except ValueError:
            return

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        start = time.perf_counter()
        attrs = self._attributes()
        if (took := time.perf_counter() - start) > SLOW_SECONDS and not self._slow_logged:
            # 7.14 (#427): say which part was slow, so a report can point at it
            self._slow_logged = True
            parts = {}
            for name, part in (("storage", self._storage_kind), ("use_by", self._use_by)):
                begin = time.perf_counter()
                part()
                parts[name] = round((time.perf_counter() - begin) * 1000, 1)
            _LOGGER.warning(
                "Attributes of %s took %.2f s (now: storage %s ms, use_by %s ms) – please add this line to issue #427",
                self.entity_id, took, parts["storage"], parts["use_by"],
            )
        return attrs

    def _attributes(self) -> dict[str, Any]:
        estimator = self.hass.data.get(DOMAIN, {}).get(DATA_ESTIMATOR)
        attrs = {
            "estimates": bool(estimator and estimator.enabled),
            # for the dashboards: medicines and household items warn earlier
            "soon_days": soon_days(self.hass, self._kind) if estimator else SOON_DAYS,
        }
        # 5.8 (#156): in the freezer the date is the end of the best quality, not of safety
        frozen = self._storage_kind() == shelf_life.FREEZER
        if frozen:
            attrs["storage"] = shelf_life.FREEZER
        # 6.25 (#250): raw meat, poultry and fish – a use-by date (not in the freezer)
        if not frozen and self._use_by():
            attrs["use_by"] = True
        elif (hint := self._past_ok()) is not None:
            attrs["past_ok"] = hint  # 7.33 (#486): closed, often still good after the date
        # 6.25 (#189, #190): thawed on this day
        if self._thawed:
            attrs["thawed"] = self._thawed
        return attrs

    def _use_by(self) -> bool:
        content = self._sibling_state("text", "content")
        if content is None or content.state in (STATE_UNKNOWN, STATE_UNAVAILABLE) or not content.state.strip():
            return False
        own = content.attributes.get("use_by")
        if isinstance(own, bool):
            return own
        return shelf_life.is_use_by(content.state, self.hass.config.language or "de", content.attributes.get("table"))

    def _past_ok(self) -> str | None:
        content = self._sibling_state("text", "content")
        if self._kind != KIND_PACK or content is None or content.state in (STATE_UNKNOWN, STATE_UNAVAILABLE) or self._thawed:
            return None
        if not self._sealed(content):
            return None
        return shelf_life.past_ok(content.state.strip(), self._storage_kind(), self.hass.config.language or "de", content.attributes.get("table"))

    def device_entry_id(self) -> str | None:
        return self.registry_entry.device_id if self.registry_entry else None

    def _area_id(self) -> str | None:
        device = dr.async_get(self.hass).async_get(self.device_entry_id()) if self.device_entry_id() else None
        return device.area_id if device else None

    def _storage_kind(self) -> str | None:
        try:
            context = storage_context(self.hass, self._cc)
        except Exception:  # noqa: BLE001 - never break the state because of the area
            return None
        return _storage_key(context.area_name, tuple(context.label_texts), context.storage_hint)

    async def async_set_value(self, value: date) -> None:
        if self._pending is not None:
            key, base, applied = self._pending
            self._pending = None
            if value != applied:
                estimator = await async_get_estimator(self.hass)
                estimator.learn(key, (value - base).days)
        self._attr_native_value = value
        self.async_write_ha_state()

    async def async_reset(self) -> None:
        self._pending = None
        self._thawed = None
        self._attr_native_value = None
        self.async_write_ha_state()

    def _filled_date(self) -> date:
        state = self._sibling_state("datetime", "filled_at")
        if state is not None and state.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE):
            try:
                return dt_util.as_local(datetime.fromisoformat(state.state)).date()
            except ValueError:
                pass
        return dt_util.now().date()

    async def async_mark_opened(self, days: int | None = None) -> dict[str, Any]:
        """The container was opened: the date is shortened to at most `days` days from today.

        Without `days` (5.5): the shelf life after opening of what is inside (table from USDA FoodKeeper,
        else AI), only then the setting "shelf life after opening". Never longer than the date so far.
        """
        info: dict[str, Any] = {}
        if days is None and in_leisure(self.hass, self._cc):
            # 7.25 (#471): Genuss / Hobby needs no date, so none is made up; only the day is noted
            await self._remember_opened()
            current = self._attr_native_value
            return {"best_before": current.isoformat() if current else None, "days": None, "shortened": False}
        if days is None:
            days, info = await self.async_opened_days()
        await self._remember_opened()
        return {**self._shorten(days), **info}

    async def _remember_opened(self) -> None:
        """5.6 (#152): note the day of opening on the contents (as opening a pack does), once."""
        entry = self.hass.config_entries.async_get_entry(self._entry_id)
        content = getattr(getattr(entry, "runtime_data", None), "resettable", {}).get("content") if entry else None
        if content is None or not (content.native_value or "").strip() or content.product.get("opened"):
            return
        await content.async_set_product({"opened": dt_util.now().date().isoformat()}, replace=False)

    async def _own_storage(self, content_state: Any, filled: date, apply: bool) -> dict[str, Any] | None:
        """5.8 (#158): the own storage time of exactly this product at this place kind comes first."""
        from .stock_data import async_get_stock  # noqa: PLC0415

        content = (
            content_state.state
            if content_state is not None and content_state.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE)
            else ""
        ).strip()
        place = self._storage_kind() if content else None
        if not place:
            return None
        days = (await async_get_stock(self.hass)).own_storage_days(content, place)
        if not days:
            return None
        lang = lang_code(self.hass.config.language)
        where = shelf_life.STORAGE_LABELS[lang][place]
        when = format_duration(days, lang)
        tip = {
            "de": f"Eigene Lagerdauer für {content}: {when} ({where}).",
            "en": f"Own storage time for {content}: {when} ({where}).",
            "fr": f"Durée de conservation propre pour {content} : {when} ({where}).",
            "nl": f"Eigen bewaartijd voor {content}: {when} ({where}).",
        }[lang]
        best = estimate_best_before(filled, days)
        if apply:
            self._pending = None  # an own value is not learned again
            self._attr_native_value = best
            self.async_write_ha_state()
        return {
            "status": "estimated",
            "best_before": best.isoformat(),
            "days": days,
            "tip": tip,
            "cached": False,
            "source": "product",
            "origin": None,
            "basis": f"{content} · {where}",
            "applied": apply,
        }

    async def async_opened_days(self) -> tuple[int, dict[str, Any]]:
        """Days after opening for the content of this container and where they come from."""
        estimator = await async_get_estimator(self.hass)
        content_state = self._sibling_state("text", "content")
        content = (
            content_state.state
            if content_state is not None and content_state.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE)
            else ""
        )
        # 5.7 (#154): what the pack itself says comes first – for exactly this product
        from .stock_data import async_get_stock  # noqa: PLC0415

        stock = await async_get_stock(self.hass)
        if content.strip() and (own := stock.opened_after.get(product_key(content))):
            lang = lang_code(self.hass.config.language)
            days = int(own["days"])
            when = format_duration(days, lang)
            label = own.get("source") == "label"
            origin = {
                "de": "laut Packung" if label else "eigene Angabe",
                "en": "from the pack" if label else "your own value",
                "fr": "selon l'emballage" if label else "valeur personnelle",
                "nl": "volgens de verpakking" if label else "eigen waarde",
            }[lang]
            tip = {"de": f"Nach dem Öffnen: {when} ({origin}).", "en": f"After opening: {when} ({origin}).",
                   "fr": f"Après ouverture : {when} ({origin}).", "nl": f"Na openen: {when} ({origin})."}[lang]
            return days, {"source": "product", "tip": tip, "basis": own.get("name", content)}
        from .pet_food import async_opened_days as pet_days  # noqa: PLC0415 - 7.42 (#496)

        if content.strip() and (days := await pet_days(self.hass, content)):
            return days, {"source": "table", "basis": content}
        content_state = self._sibling_state("text", "content")
        row, _ = stock.table_row(content, dict(content_state.attributes) if content_state else None)
        try:
            estimate = await estimator.async_estimate_opened(
                content=content, context=storage_context(self.hass, self._cc), entry_id=row
            )
        except EstimateError as err:
            return estimator.opened_days, {"source": "setting", "reason": err.translation_key}
        return estimate.days, {"source": estimate.source, "tip": estimate.tip, "basis": estimate.basis}

    async def async_mark_thawed(self, days: int | None = None) -> dict[str, Any]:
        """The content was thawed: the date is shortened to at most `days` days from today."""
        if days is None:
            days = (await async_get_estimator(self.hass)).thawed_days
        self._thawed = dt_util.now().date().isoformat()
        result = self._shorten(days)
        self.async_write_ha_state()
        return result | {"thawed": self._thawed}

    def _shorten(self, days: int) -> dict[str, Any]:
        limit = dt_util.now().date() + timedelta(days=days)
        current = self._attr_native_value
        new = limit if current is None else min(current, limit)
        if new != current:
            self._pending = None
            self._attr_native_value = new
            self.async_write_ha_state()
        return {"best_before": new.isoformat(), "days": days, "shortened": new != current}

    def _sealed(self, content_state: Any) -> bool:
        """7.29 (#473): a bought pack that is still closed."""
        entry = entry_of(self.hass, self._cc)
        return entry is not None and kind_of(entry) == KIND_PACK and not is_open(content_state.attributes if content_state else {})

    async def async_estimate_best_before(
        self, apply: bool = True, overwrite: bool = False, language: str | None = None
    ) -> dict[str, Any]:
        """Estimate the best-before date by table/AI (service `larder.estimate_best_before`)."""
        async with self._lock:
            if self._attr_native_value is not None and not overwrite:
                return {
                    "status": "already_set",
                    "best_before": self._attr_native_value.isoformat(),
                    "applied": False,
                }

            estimator = await async_get_estimator(self.hass)
            content_state = self._sibling_state("text", "content")
            vacuum_state = self._sibling_state("switch", "vacuum")
            filled = self._filled_date()
            own = await self._own_storage(content_state, filled, apply)
            if own is not None:
                return own
            content = (
                content_state.state
                if content_state is not None and content_state.state not in (STATE_UNKNOWN, STATE_UNAVAILABLE)
                else ""
            )
            from .stock_data import async_get_stock  # noqa: PLC0415

            # 6.3 (#173/#174): the row chosen for the product, by you or from Open Food Facts
            row, _ = (await async_get_stock(self.hass)).table_row(content, dict(content_state.attributes) if content_state else None)
            estimate = await estimator.async_estimate(
                content=content,
                context=storage_context(self.hass, self._cc),
                vacuum=vacuum_state is None or vacuum_state.state != "off",
                filled=filled,
                language=language,
                entry_id=row,
                sealed=self._sealed(content_state),
                closed=self._sealed(content_state),
            )
            best = estimate_best_before(filled, estimate.days)
            if apply:
                self._attr_native_value = best
                self._pending = (estimate.key, filled, best)
                self.async_write_ha_state()
            return {
                "status": "estimated",
                "best_before": best.isoformat(),
                "days": estimate.days,
                "tip": estimate.tip,
                "cached": estimate.cached,
                "source": estimate.source,
                "origin": estimate.origin,
                "basis": estimate.basis,
                "applied": apply,
            }
