"""Today's dish and what is due, as entities (7.16, #412), on the main entry "Larder".

* `sensor.larder_meal_today` – the dish (the last meal of the day when several are planned) with recipe, servings,
  missing ingredients and all dishes of the day
* `image.larder_meal_today` – its photo: the own one, else the picture of the recipe page
* `binary_sensor.larder_expires_today` – something has its last day today (attribute `items`)
* `binary_sensor.larder_change_due` – a battery is low, a rechargeable or something to replace is due (attribute `items`)

They share the values of the overview sensors (summary_sensors.py).
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from homeassistant.components.binary_sensor import BinarySensorEntity
from homeassistant.components.image import ImageEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.util import dt as dt_util

from .const import pick
from .summary_sensors import MAX_ITEMS, SummaryData

NAMES = {
    "de": {"meal_today": "Larder Gericht heute", "expires_today": "Larder läuft heute ab", "change_due": "Larder Batterie oder Wechsel fällig"},
    "en": {"meal_today": "Larder meal today", "expires_today": "Larder expires today", "change_due": "Larder battery or change due"},
    "fr": {"meal_today": "Larder plat du jour", "expires_today": "Larder périme aujourd'hui", "change_due": "Larder pile ou remplacement à faire"},
    "nl": {"meal_today": "Larder gerecht vandaag", "expires_today": "Larder verloopt vandaag", "change_due": "Larder batterij of vervanging nodig"},
}
ICONS = {"expires_today": ("mdi:calendar-check", "mdi:calendar-alert"), "change_due": ("mdi:battery-check", "mdi:battery-alert")}


async def async_meal_value(hass: HomeAssistant) -> tuple[str | None, dict[str, Any]]:
    from .plan import async_get_plan, async_meal_today  # noqa: PLC0415

    today = await async_meal_today(hass)
    if not today["plans"]:
        return None, {"count": 0, "dishes": []}
    main = today["plans"][-1]
    entry = (await async_get_plan(hass)).get(main["id"]) or {}
    return main["title"], {
        "plan_id": main["id"],
        "meal": main["meal"],
        "recipe_id": entry.get("recipe_id"),
        "servings": entry.get("servings"),
        "missing": main["missing"],
        "thaw": main["thaw"],
        "count": len(today["plans"]),
        "dishes": [f"{p['meal']}: {p['title']}" for p in today["plans"]],
    }


async def async_due_value(hass: HomeAssistant) -> tuple[bool, dict[str, Any]]:
    from .batteries import async_overview  # noqa: PLC0415

    data = await async_overview(hass)
    names = due_names(data)
    return bool(names), {"count": len(names), "items": names[:MAX_ITEMS]}


def due_names(data: dict[str, Any]) -> list[str]:
    """What is due in the batteries & changes view: low batteries, rechargeables, things to replace."""
    return [
        *(d["name"] for d in data["devices"] if d["low"]),
        *(r["name"] for r in data["rechargeables"] if r["due"]),
        *(c["name"] for c in data["changes"] if c.get("days") is not None and c["days"] <= 0),
    ]


class LarderMealImage(ImageEntity):
    """The photo of today's dish; without one the entity has no picture."""

    _attr_has_entity_name = False
    _attr_should_poll = False
    _attr_content_type = "image/jpeg"

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, data: SummaryData) -> None:
        super().__init__(hass)
        self._data = data
        self._attr_name = pick(NAMES, hass.config.language)["meal_today"]
        self._attr_unique_id = f"{entry.unique_id or entry.entry_id}_meal_today_image"
        self._attr_icon = "mdi:silverware-fork-knife"
        self.entity_id = "image.larder_meal_today"
        self._shown: tuple[Any, ...] | None = None
        self._path: Any = None

    async def async_added_to_hass(self) -> None:
        self._data.add(self, self._async_follow)
        self.async_on_remove(lambda: self._data.remove(self))
        await self._data.async_ensure()
        await self._async_follow()

    async def _async_follow(self) -> None:
        from .recipe_book import async_get_recipe_book  # noqa: PLC0415
        from .recipe_pictures import _file_name, async_get_recipe_pictures  # noqa: PLC0415

        recipe_id = (self._data.values.get("meal_today") or (None, {}))[1].get("recipe_id")
        pictures = await async_get_recipe_pictures(self.hass)
        path = version = url = None
        if recipe_id:
            name = _file_name(recipe_id)
            if (version := pictures.keys.get(name)) is not None:
                path = pictures.folder / name
            else:
                recipe = next((r for r in (await async_get_recipe_book(self.hass)).as_list() if r.get("id") == recipe_id), {})
                url = recipe.get("image_url")
        shown = (recipe_id, version, url)
        if shown == self._shown:
            return
        self._shown, self._path = shown, path
        self._cached_image = None
        self._attr_image_url = url
        self._attr_image_last_updated: datetime | None = dt_util.utcnow() if path or url else None

    async def async_image(self) -> bytes | None:
        if self._path is not None:
            self._attr_content_type = "image/jpeg"
            path = self._path

            def read() -> bytes | None:
                return path.read_bytes() if path.is_file() else None

            return await self.hass.async_add_executor_job(read)
        if not self._attr_image_url:
            return None
        return await super().async_image()


class LarderDueSensor(BinarySensorEntity):
    _attr_has_entity_name = False
    _attr_should_poll = False

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, key: str, data: SummaryData) -> None:
        self._key = key
        self._data = data
        self._attr_name = pick(NAMES, hass.config.language)[key]
        self._attr_unique_id = f"{entry.unique_id or entry.entry_id}_{key}"
        self.entity_id = f"binary_sensor.larder_{key}"

    @property
    def is_on(self) -> bool | None:
        return (self._data.values.get(self._key) or (None, {}))[0]

    @property
    def icon(self) -> str:
        return ICONS[self._key][1 if self.is_on else 0]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return (self._data.values.get(self._key) or (None, {}))[1]

    async def async_added_to_hass(self) -> None:
        self._data.add(self)
        self.async_on_remove(lambda: self._data.remove(self))
        await self._data.async_ensure()


@callback
def meal_images(hass: HomeAssistant, entry: ConfigEntry) -> list[LarderMealImage]:
    from .summary_sensors import summary_data  # noqa: PLC0415

    return [LarderMealImage(hass, entry, summary_data(hass))]


