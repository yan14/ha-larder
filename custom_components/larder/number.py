"""Entity 'Portions': how many portions are in the container? (0 = not given)"""

from __future__ import annotations

from homeassistant.components.number import NumberEntity, NumberMode
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import DOMAIN, PACK_KINDS
from .entity import LarderConfigEntry, LarderResettable


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LarderConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    portions = LarderPortions(entry)
    entry.runtime_data.resettable[portions._key] = portions
    async_add_entities([portions])


class LarderPortions(NumberEntity, LarderResettable):
    """Number of portions of the content. 0 means: not given. 'Empty container' resets to 0."""

    _key = "portions"
    _attr_native_min_value = 0
    _attr_native_max_value = 9999
    _attr_native_step = 1
    _attr_mode = NumberMode.BOX
    _attr_native_value: float = 0

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        if (last := await self._async_last_state()) is None:
            return
        try:
            self._attr_native_value = float(last.state)
        except ValueError:
            return

    async def async_set_native_value(self, value: float) -> None:
        before = self._attr_native_value
        if self._kind in PACK_KINDS and 0 < value < (before or 0):
            await self._async_remember_start(before)
        self._attr_native_value = value
        self.async_write_ha_state()
        if self._kind in PACK_KINDS and 0 < value < (before or 0):
            # pack taken: check the minimum stock (shopping list)
            from .stock import async_check_stock  # noqa: PLC0415 - avoids an import cycle

            content = self._sibling_state("text", "content")
            if content is not None:
                domain_data = self.hass.data.get(DOMAIN, {})
                if self._cc not in domain_data.get("stock_quiet", set()) and (stock := domain_data.get("stock")):
                    stock.log_take(content.state, int(round((before or 0) - value)))
                self.hass.async_create_task(async_check_stock(self.hass, content.state), f"{DOMAIN}_stock_{self._cc}")

    async def _async_remember_start(self, amount: float) -> None:
        """7.23.1: a pack counted in g / ml gets less – what it held at first is the size of the full pack."""
        unit = self._sibling_state("select", "unit")
        if unit is None or unit.state not in ("grams", "milliliters"):
            return
        from .devices import entry_of  # noqa: PLC0415 - avoids an import cycle

        entry = entry_of(self.hass, self._cc)
        content = entry.runtime_data.resettable.get("content") if entry is not None and getattr(entry, "runtime_data", None) else None
        if content is not None and content.native_value and not content.product.get("start_amount"):
            await content.async_set_product({"start_amount": float(amount)}, replace=False)

    async def async_reset(self) -> None:
        await self.async_set_native_value(0)
