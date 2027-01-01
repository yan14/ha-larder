"""Entity 'Content' (writable, kept across restarts)."""

from __future__ import annotations

from typing import Any

from homeassistant.components.text import TextEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .barcodes import learn_pack
from .const import (
    DATA_STOCK,
    DOMAIN,
    KIND_CONTAINER,
    KIND_HOUSEHOLD,
    KIND_MEDICINE,
    KIND_VOUCHER,
    PACK_KINDS,
    SIGNAL_SETTINGS_CHANGED,
    SIGNAL_STOCK_CHANGED,
)
from .entity import LarderConfigEntry, LarderEntity, LarderResettable
from .entries import entity_id_of
from .estimate import DATA_ESTIMATOR, async_get_estimator
from .household import household_category, medicine_category
from .keys import product_key
from .product import watched_allergens
from .sections import section_of
from .shelf_life import category_for, food_for


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LarderConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    content = LarderContent(entry)
    entry.runtime_data.resettable[content._key] = content
    async_add_entities([content, LarderCompartment(entry)])  # compartment also for bags and packs


# product data and nutrition of the content (from the barcode or by hand); belong to the content
PRODUCT_FIELDS: dict[str, type] = {
    "brand": str,
    "package": str,  # package size, e.g. "500 g"
    "ean": str,
    "kcal_100g": float,
    "kcal_portion": float,
    "nutrients": str,  # free text: fat, carbohydrates, sugar, protein, salt …
    "nutri_score": str,  # A–E
    "allergens": str,
    "source": str,  # "openfoodfacts" or empty (by hand)
    "opened": str,  # pack opened on (ISO date)
    "price": float,  # price per pack in euros
    "value": float,  # vouchers (4.8): remaining value
    "value_initial": float,  # vouchers: value at the start
    "price_source": str,  # "receipt", "own" or "openprices" (estimate)
    "store": str,  # 5.9 (#139): where it was bought (with the price)
    "pack_size": float,  # household items: pieces per pack (e.g. 8 rolls)
    "piece": str,  # household items: name of one piece (e.g. "Rollen")
    "pao": float,  # cosmetics and medicines: keeps this many months after opening (the jar symbol "12M")
    "table": str,  # 6.3 (#173): row of the shelf-life table from Open Food Facts (categories, labels)
    "battery": str,  # 6.22 (#307): battery type (AA, AAA, CR2032 …) of a household item
    "image": str,  # 6.24 (#309): address of the front picture at Open Food Facts
    "use_by": bool,  # 6.25 (#250): use-by date (True) or best-before date (False) – unset: by the shelf-life table
    # 7.15 (#428): weights in grams entered by hand (the third is calculated), the order they were entered in
    "tare": float,  # empty pack
    "gross": float,  # pack with its content
    "net": float,  # content
    "start_amount": float,  # 7.23.1: g / ml of a pack counted that way when it was put away
    "weights_entered": str,  # e.g. "tare,gross" – the last two entered count
    "left": float,  # 7.15 (#404): what is left of the opened pack (g / ml)
}
_MAX_TEXT = 500


def clean_product(data: dict[str, Any]) -> dict[str, Any]:
    """Only known fields, numbers as numbers, empty values removed, Nutri-Score A–E."""
    out: dict[str, Any] = {}
    for key, kind in PRODUCT_FIELDS.items():
        value = data.get(key)
        if value is None or value == "":
            continue
        if kind is bool:  # 6.25 (#250): use_by
            if isinstance(value, bool):
                out[key] = value
            elif str(value).lower() in ("true", "false"):
                out[key] = str(value).lower() == "true"
            continue
        if kind is float:
            try:
                number = round(float(str(value).replace(",", ".")), 2 if key in ("price", "value", "value_initial") else 1)
            except ValueError:
                continue
            if 0 <= number <= (100000 if key in ("tare", "gross", "net", "left", "start_amount") else 10000):
                out[key] = int(number) if number.is_integer() else number
        else:
            text = " ".join(str(value).split())[:_MAX_TEXT]
            if key == "nutri_score":
                text = text.upper()
                if text not in ("A", "B", "C", "D", "E"):
                    continue
            if text:
                out[key] = text
    return out


def _paid(product: dict[str, Any]) -> tuple[Any, ...]:
    return tuple(product.get(k) for k in ("price", "price_source", "store", "package", "pack_size"))


class LarderContent(TextEntity, LarderResettable):
    """Free text: what is in the container? Plus (optional) product data and nutrition as attributes."""

    _key = "content"
    _attr_native_max = 255
    _attr_native_value: str | None = None

    def __init__(self, entry: LarderConfigEntry) -> None:
        super().__init__(entry)
        self._product: dict[str, Any] = {}

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        if (last := await self._async_last_state()) is not None:
            self._attr_native_value = last.state
            self._product = clean_product(dict(last.attributes))
        # allergens in the household changed: recalculate the warning
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_SETTINGS_CHANGED, self.async_write_ha_state))
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAL_STOCK_CHANGED, self._stock_changed))

    @callback
    def _stock_changed(self) -> None:
        """7.28 (#479): only when it concerns this product – before, every booking worked out all entries again."""
        stock = self.hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        if stock is None or stock.announced is None or product_key(self._attr_native_value) in stock.announced:
            self.async_write_ha_state()

    @property
    def product(self) -> dict[str, Any]:
        return dict(self._product)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Category (for categories and icons in the dashboard) and, if present, product data."""
        from .lending import lent_container  # noqa: PLC0415 - avoids an import cycle

        value = self._attr_native_value or ""
        stock = self.hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        # 6.3 (#173/#174): the row chosen for the product (by you or from Open Food Facts) decides the category
        row = stock.table_row(value, self._product)[0] if stock is not None and value else self._product.get("table")
        category = (
            ("voucher" if self._kind == KIND_VOUCHER else household_category(value) if self._kind == KIND_HOUSEHOLD else medicine_category(value) if self._kind == KIND_MEDICINE else category_for(value, row))
            if value
            else None
        )
        attrs: dict[str, Any] = {"category": category, "kind": self._kind, **self._product}
        if value and self._kind not in (KIND_HOUSEHOLD, KIND_MEDICINE, KIND_VOUCHER):
            attrs["food"] = food_for(value, row)  # 6.29.1: a fitting icon (🧈 butter, 🥛 milk, 🫗 sauces …)
        estimator = self.hass.data.get(DOMAIN, {}).get(DATA_ESTIMATOR)
        watched = getattr(estimator, "watch_allergens", None)
        if value and stock is not None and (own := stock.lists.get(product_key(value))):
            attrs["shopping_list"] = own  # own shopping list of the product (else the default list)
        if self._kind == KIND_VOUCHER:
            attrs.pop("code", None)  # the code is never in the state (visible to every user), see vouchers.py
        elif value:
            attrs["section"] = section_of(self.hass, value, self._kind)  # store section (4.7)
            if stock is not None and product_key(value) in stock.sections:
                attrs["section_own"] = True
        if self._kind in PACK_KINDS and stock is not None:
            attrs["min_stock"] = stock.minimum(value)  # minimum stock of the product (for the card)
            if (interval := stock.interval_info(value)) is not None:
                # replacement interval for the card; 6.31: without history and sensor (kept small for the recorder)
                attrs["replace"] = {k: interval[k] for k in ("weeks", "months", "last", "due", "days") if k in interval}
            if (usage := stock.usage(value, self._product.get("package"))) is not None:
                attrs["consumption_per_week"] = usage["per_week"]  # consumption of the product (for "lasts another …")
                attrs["consumption_basis"] = {"takes": usage["takes"], "days": usage["days"]}
            if "price" not in self._product and (price := stock.prices.get(product_key(value))):
                attrs["price_remembered"] = price["price"]
                attrs["price_remembered_source"] = price.get("source")
        if value and stock is not None and self._kind != KIND_VOUCHER:
            if step := stock.step_of(value):
                attrs["take_step"] = step  # 6.11 (#257): how much −1 takes
            if group := stock.group_of(value):
                attrs["group"] = group  # 6.11 (#254): parent product
            attrs.update(self._weights(stock, value))  # 7.15 (#428, #404): tare / gross / net, what is left
        if self._kind == KIND_CONTAINER and (lent := lent_container(self.hass, self._cc)):
            attrs["lent"] = lent  # 7.60 (#514): to, since, until
        sizes = self.hass.data.get(DOMAIN, {}).get("sizes")
        if sizes is not None and self._kind == KIND_CONTAINER and (info := sizes.info(self._cc)):
            # container size: fixed at the container or (variable) that of the current filling
            attrs["size_variable"] = bool(info.get("variable"))
            if info.get("size"):
                attrs["size_fixed"] = info["size"]
            if info.get("last"):
                attrs["size_last"] = info["last"]
            if size := (info.get("current") if info.get("variable") and value.strip() else info.get("size")):
                attrs["size"] = size
        recalls = self.hass.data.get(DOMAIN, {}).get("recalls")
        stock_data = self.hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        if recalls is not None and stock_data is not None and value.strip() and recalls.found:
            if warning := recalls.for_cc(self._cc, stock_data.recalls_read):
                attrs["recall"] = warning  # unread recall warning (hint on the card)
        if value.strip() and watched:
            warning = watched_allergens(value, self._product.get("allergens", ""), watched, self.hass.config.language or "en")
            if warning:
                attrs["allergen_warning"] = warning
        return attrs

    def _weights(self, stock: Any, value: str) -> dict[str, Any]:
        """7.15 (#428): the three weights and the fill level; containers and g / ml packs hold their amount."""
        from .weights import held_amount, summary  # noqa: PLC0415

        unit_id = entity_id_of(self.hass, "select", self._cc, "unit")
        count_id = entity_id_of(self.hass, "number", self._cc, "portions")
        unit = self.hass.states.get(unit_id) if unit_id else None
        count = self.hass.states.get(count_id) if count_id else None
        amount = held_amount(unit.state, count.state) if unit is not None and count is not None else None
        try:
            return summary(self._product, stock=stock, content=value, kind=self._kind, cc=self._cc, amount=amount)
        except Exception:  # noqa: BLE001 - never break the state because of the weights
            return {}

    async def async_set_product(self, data: dict[str, Any], replace: bool = True) -> None:
        """Set product data (replace) or change single fields; empty values delete the field."""
        paid = _paid(self._product)
        if replace:
            self._product = clean_product(data)
        else:
            merged = {**self._product, **data}
            self._product = clean_product({k: v for k, v in merged.items() if v not in (None, "")})
        self.async_write_ha_state()
        self._refresh_date()
        stock = self.hass.data.get(DOMAIN, {}).get(DATA_STOCK)
        self._remember_ean(stock)
        if stock is not None and self._kind in PACK_KINDS and self._product and (self._attr_native_value or "").strip():
            learn_pack(self.hass, self._cc)  # 7.31 (#483): size and weights belong to the barcode
        if stock is not None and self._kind in PACK_KINDS and self._product.get("price") and self._attr_native_value and _paid(self._product) != paid:
            # 7.36 (#494): only a new price – opening an older pack does not bring its price back
            # remember the price for the next purchase of this product (estimates from Open Prices only if there is nothing)
            stock.remember_price(
                self._attr_native_value, self._product["price"], self._product.get("price_source") or "own", self._product.get("store"),
                self._product.get("package"), self._product.get("pack_size"),
            )

    async def async_set_value(self, value: str) -> None:
        self._attr_native_value = value
        self.async_write_ha_state()
        self._refresh_date()
        if value.strip():
            (await async_get_estimator(self.hass)).remember_content(value)
            self._remember_ean(self.hass.data.get(DOMAIN, {}).get(DATA_STOCK))

    def _refresh_date(self) -> None:
        """7.33 (#486): what the date says (use-by, often still good) depends on the contents and on being opened."""
        entry = self.registry_entry and self.hass.config_entries.async_get_entry(self.registry_entry.config_entry_id)
        best = (getattr(getattr(entry, "runtime_data", None), "resettable", None) or {}).get("best_before")
        if best is not None and best.hass is not None:
            best.async_write_ha_state()

    def _remember_ean(self, stock) -> None:
        """Remember barcode → own name (a later scan finds the product even after renaming)."""
        if stock is not None and self._kind in PACK_KINDS and self._product.get("ean") and (self._attr_native_value or "").strip():
            stock.remember_ean(str(self._product["ean"]), self._attr_native_value)
            stock.barcodes.learn(self._product["ean"], self._attr_native_value, {})  # 7.31 (#477)

    async def async_reset(self) -> None:
        self._product = {}
        await self.async_set_value("")


class LarderCompartment(TextEntity, LarderEntity):
    """Compartment within the area, e.g. "Drawer 2" in the freezer (optional).

    Belongs to the place of the container, not to the content: kept when emptying. If a variable container
    returns to its fixed place when emptied, the compartment is cleared.
    """

    _key = "compartment"
    _attr_native_max = 60
    _attr_native_value: str | None = ""

    async def async_added_to_hass(self) -> None:
        await super().async_added_to_hass()
        if (last := await self._async_last_state()) is not None:
            self._attr_native_value = last.state

    async def async_set_value(self, value: str) -> None:
        self._attr_native_value = value.strip()
        self.async_write_ha_state()
