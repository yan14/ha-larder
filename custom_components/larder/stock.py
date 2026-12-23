"""Stock: packs grouped by product, minimum stock and splitting/moving.

* **Product** = content of a pack (case and spaces do not matter). The same goods can be at
  several places (one pack entry per place); the stock is the sum of all entries.
* **Minimum stock** per product (stays remembered even when the last pack is gone). If the stock falls
  below it, the product (with brand and package size) goes on the shopping list of the settings.
* **Splitting/moving**: bring a part of the packs (or all) to another place; if the same goods
  with the same date are already there, the entries are merged.
"""

from __future__ import annotations

from datetime import date, timedelta
import logging
import math
import re
from typing import Any
import uuid

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.const import EVENT_STATE_CHANGED, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .changes import CHANGE_HISTORY, interval_detail, sensor_value
from .const import (
    CONF_CC,
    CONF_SECTION_ORDER,
    DATA_STOCK,
    DOMAIN,
    KIND_BAG,
    KIND_HOUSEHOLD,
    KIND_PACK,
    NON_FOOD_KINDS,
    PACK_KINDS,
    PANEL_URL_PATH,
    SIGNAL_STOCK_CHANGED,
    larder_id,
)
from .consumption import async_open_prices, forecast, forecast_amount, price_of, suggested_minimum
from .devices import device_of, entry_of
from .entity import kind_of
from .estimate import async_get_estimator, storage_context
from .journal import journal_user
from .product_units import SIZE_UNITS, group_suggestions, parse_size, unit_price
from .request_ids import REQUEST_ID, idempotent
from .sections import OWN_PREFIX, SECTIONS, is_section, section_key, section_of, section_order
from .shopping import any_list, async_add_to_shopping_list, shopping_list_for
from .singleton import async_singleton
from .storage_guard import load_guarded

_LOGGER = logging.getLogger(__name__)

DATA_WS = "stock_ws_registered"
STORAGE_KEY = f"{DOMAIN}.stock"
STORAGE_VERSION = 1
MAX_MIN = 999
DATA_QUIET = "stock_quiet"  # packs whose count is being rearranged right now (does not count as consumption)
TRACK_DAYS = 60  # Larder waits this long for an item on the shopping list to be ticked off
MAX_BOUGHT = 30
MAX_TAKES = 5000
MAX_TAKE_AGE = 400  # days (the longest forecast window is a year)
AGAIN_DAYS = 90  # "eaten often": within the last this many days
AGAIN_MIN = 3  # mindestens so oft
AGAIN_SNOOZE = 30  # "✕" hides a suggestion for this many days
AGAIN_MAX = 3
REORDER_SNOOZE = 7  # "✕" at "Running low" hides a product for this many days
EVENT_RUNNING_LOW = f"{DOMAIN}_running_low"
EVENT_REPLACE_DUE = f"{DOMAIN}_replace_due"
PRICE_HISTORY = 12
REPLACE_AHEAD = 7  # "replace soon": due within this many days


RECENT_MAX = 12
EVENT_AUTO_REORDER = f"{DOMAIN}_auto_reorder"
RECENT_PRODUCT_KEYS = ("brand", "package", "ean", "price", "pack_size", "piece", "kcal_100g", "kcal_portion", "nutri_score", "allergens", "table")


STORAGE_PLACES = ("fridge", "freezer", "pantry")


def store_key(name: str | None) -> str:
    """Stores compare by name without case and extra spaces ("REWE" = "Rewe")."""
    return " ".join(str(name or "").split()).casefold()


def product_key(content: str | None) -> str:
    return " ".join((content or "").split()).casefold()


STRUCK_MAX = 20
PUT_AWAY_KEEP = 30  # 6.1: days the put-away log is kept
PUT_AWAY_MAX = 300
BUY_DAYS = 5  # 6.1: purchases per product used for the best-before suggestion


class Stock:
    """Minimum stocks per product (key → display name and minimum)."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, STORAGE_KEY)
        self.minimums: dict[str, dict[str, Any]] = {}
        # put on the shopping list by Larder (item → content, product data, place) and already ticked off
        self.tracked: dict[str, dict[str, Any]] = {}
        self.bought: list[dict[str, Any]] = []
        self.snoozed: dict[str, str] = {}  # product → until when "Again …?" is not suggested
        self.takes: list[dict[str, Any]] = []  # takes of packs: {"key", "day", "n"} (for the consumption)
        self._takes_index: tuple[list[dict[str, Any]] | None, int, dict[Any, list[dict[str, Any]]]] = (None, 0, {})
        self.prices: dict[str, dict[str, Any]] = {}  # product → last known price per pack
        self.reorder_snoozed: dict[str, str] = {}  # product → until when "Running low" does not show it
        self.reorder_notified: list[str] = []  # products for which "Running low" was already reported
        self.recalls_read: list[str] = []  # recall warnings that were read
        self.recalls_sent: list[str] = []  # recall warnings already reported (event only once)
        self.ean_names: dict[str, str] = {}  # barcode → own name of the product
        self.lists: dict[str, str] = {}  # product → its own shopping list (to-do entity), else the default
        # product → replacement interval (4.6): {"name", "weeks", "last": ISO date, "notified": due date reported}
        self.intervals: dict[str, dict[str, Any]] = {}
        self.sections: dict[str, str] = {}  # product → store section chosen on the card (4.7), else suggested
        # product → recurring purchase (4.10): {"name", "weekdays": [0-6] | "every_days": n, "list", "last": ISO date}
        self.recurring: dict[str, dict[str, Any]] = {}
        # product → own prices over time (4.11): [{"day", "price"}], oldest first, at most PRICE_HISTORY
        self.price_history: dict[str, list[dict[str, Any]]] = {}
        # recently added products (5.1, #125), newest first: {"content", "kind", "product", "area_id", "compartment"}
        self.recent: list[dict[str, Any]] = []
        self.pet_keys: dict[str, bool] = {}  # 7.24 (#103): said by the household, against the name
        # buy again by consumption (5.2, #128): product → {"name", "last": ISO date put on the list}
        self.auto_reorder: dict[str, dict[str, Any]] = {}
        self.opened_after: dict[str, dict[str, Any]] = {}  # 5.7: product → days after opening (from the pack)
        self.storage_days: dict[str, dict[str, Any]] = {}  # 5.8: product → own storage time per place kind
        self.stores: dict[str, dict[str, Any]] = {}  # 5.9: store key → name and own order of sections
        self.store_prices: dict[str, dict[str, dict[str, Any]]] = {}  # 5.9: product → store key → last price
        # 6.1 (#167): what was put away recently, newest last: {"device_id", "content", "kind", "added", "day"}
        self.put_away_log: list[dict[str, Any]] = []
        # 6.1 (#168): product → days between putting away and the best-before date, last BUY_DAYS purchases
        self.buy_days: dict[str, list[int]] = {}
        self.table_rows: dict[str, dict[str, Any]] = {}  # 6.3 (#174): product → {"name", "entry"} chosen by you
        self.delivery: str | None = None  # 6.6 (#176/#177): delivery day of the next online order (ISO date)
        self.area_storage: dict[str, str] = {}  # 6.7 (#196): area id → storage kind chosen in the dashboard
        self.vacuum_asked = False  # 6.8 (#217): the household was asked whether it has a vacuum sealer
        self.own_sections: dict[str, str] = {}  # 6.9 (#238): own store sections, key → name
        self.shop_locations: dict[str, dict[str, Any]] = {}  # 6.19 (#276): shop name → OpenStreetMap place
        self.shopping_templates: dict[str, dict[str, Any]] = {}  # 6.20 (#247): key → {name, items}
        # 6.22 (Block 70): batteries and rechargeables
        self.battery_minimums: dict[str, int] = {}  # type → minimum pieces
        self.battery_devices: dict[str, dict[str, Any]] = {}  # device_id → {type, count, replaced: [dates]}
        self.battery_threshold: int = 20  # % below which a device needs new batteries
        self.battery_listed: list[str] = []  # types put onto the shopping list (until there is enough again)
        self.rechargeables: dict[str, dict[str, Any]] = {}  # id → {name, interval, last, cycles, notified}
        self.checked: dict[str, str] = {}  # 6.26 (#182): place key → day of the last stocktake (ISO date)
        self.stocktake_week: str = ""  # 6.26 (#182): ISO week the "stocktake due" push was sent in
        self.pack_seen: dict[str, list[str]] = {}  # 6.26 (#184): cc → [product key, first day seen with it]
        self.struck: list[str] = []  # 6.10 (#243): items struck off the shopping list, newest first
        self.groups: dict[str, str] = {}  # 6.11 (#254): product → name of its group (parent product), by hand
        self.group_minimums: dict[str, dict[str, Any]] = {}  # 6.11 (#254): group key → {"name", "min"}
        self.sizes: dict[str, dict[str, Any]] = {}  # 6.11 (#255): product → own size per piece {"amount", "unit"}
        self.steps: dict[str, float] = {}  # 6.11 (#257): product → amount per tap (−1)
        self.group_dismissed: list[str] = []  # 6.12 (#269): group suggestions declined (group keys)
        self._unsub = None
        self._unsub_daily = None

    async def async_load(self) -> None:
        load_guarded(await self._store.async_load(), self._load_data, "stock")  # 6.34 (#334)

    def _load_data(self, data: dict[str, Any]) -> None:
        """Read the stored data (also old or broken data, see storage_guard)."""
        self.minimums = {k: v for k, v in (data.get("minimums") or {}).items() if isinstance(v, dict)}
        self.tracked = {k: v for k, v in (data.get("tracked") or {}).items() if isinstance(v, dict)}
        self.bought = [b for b in data.get("bought") or [] if isinstance(b, dict)]
        self.snoozed = {str(k): str(v) for k, v in (data.get("snoozed") or {}).items()}
        self.takes = [t for t in data.get("takes") or [] if isinstance(t, dict)]
        self.prices = {k: v for k, v in (data.get("prices") or {}).items() if isinstance(v, dict)}
        self.reorder_snoozed = {str(k): str(v) for k, v in (data.get("reorder_snoozed") or {}).items()}
        self.reorder_notified = [str(k) for k in data.get("reorder_notified") or []]
        self.recalls_read = [str(k) for k in data.get("recalls_read") or []]
        self.recalls_sent = [str(k) for k in data.get("recalls_sent") or []]
        self.ean_names = {str(k): str(v) for k, v in (data.get("ean_names") or {}).items()}
        self.lists = {str(k): str(v) for k, v in (data.get("lists") or {}).items() if str(v).startswith("todo.")}
        # 7.13 (#425): products last seen in a "Genuss / Hobby" area (they keep going to its list once used up)
        self.leisure_keys = [str(k) for k in data.get("leisure_keys") or [] if k][-500:]
        self.pet_keys = {str(k): v for k, v in (data.get("pet_keys") or {}).items() if isinstance(v, bool)}
        # 6.31 (#317/#319): weeks, months or a sensor
        self.intervals = {
            k: v for k, v in (data.get("intervals") or {}).items() if isinstance(v, dict) and (v.get("weeks") or v.get("months") or v.get("sensor"))
        }
        self.own_sections = {str(k): str(v) for k, v in (data.get("own_sections") or {}).items() if is_section(k) and v}
        self.struck = [str(s) for s in data.get("struck") or [] if s][:STRUCK_MAX]
        self.groups = {str(k): " ".join(str(v).split()) for k, v in (data.get("groups") or {}).items() if str(v).strip()}
        self.group_minimums = {str(k): v for k, v in (data.get("group_minimums") or {}).items() if isinstance(v, dict) and v.get("min")}
        self.sizes = {
            str(k): {"amount": float(v["amount"]), "unit": v["unit"]}
            for k, v in (data.get("sizes") or {}).items()
            if isinstance(v, dict) and v.get("unit") in SIZE_UNITS and isinstance(v.get("amount"), int | float) and v["amount"] > 0
        }
        self.steps = {str(k): float(v) for k, v in (data.get("steps") or {}).items() if isinstance(v, int | float) and v > 0}
        # 7.15 (#428, #404, #405, #406): empty weights per product and per container, minimum by amount,
        # own spoon / piece weights, products reported low by a scale
        self.tares = {str(k): float(v) for k, v in (data.get("tares") or {}).items() if isinstance(v, int | float) and v >= 0}
        self.container_tares = {str(k): float(v) for k, v in (data.get("container_tares") or {}).items() if isinstance(v, int | float) and v >= 0}
        self.min_amounts = {str(k): v for k, v in (data.get("min_amounts") or {}).items() if isinstance(v, dict) and v.get("amount")}
        self.conversions = {str(k): {str(u): float(g) for u, g in v.items() if isinstance(g, int | float) and g > 0} for k, v in (data.get("conversions") or {}).items() if isinstance(v, dict)}
        self.weight_low = [str(k) for k in data.get("weight_low") or [] if k]
        self.weight_sensors = {str(k): str(v) for k, v in (data.get("weight_sensors") or {}).items() if str(v).startswith("sensor.")}
        self.group_dismissed = [str(k) for k in data.get("group_dismissed") or [] if k]
        self.shop_locations = {
            str(k): v for k, v in (data.get("shop_locations") or {}).items() if isinstance(v, dict) and v.get("osm_id") and v.get("osm_type")
        }
        self.battery_minimums = {str(k): int(v) for k, v in (data.get("battery_minimums") or {}).items() if isinstance(v, int)}
        self.battery_devices = {str(k): v for k, v in (data.get("battery_devices") or {}).items() if isinstance(v, dict)}
        self.battery_threshold = int(data.get("battery_threshold") or 20)
        self.battery_listed = [str(x) for x in data.get("battery_listed") or []]
        self.rechargeables = {str(k): v for k, v in (data.get("rechargeables") or {}).items() if isinstance(v, dict) and v.get("name")}
        self.checked = {str(k): str(v) for k, v in (data.get("checked") or {}).items() if isinstance(v, str)}
        self.stocktake_week = str(data.get("stocktake_week") or "")
        self.pack_seen = {
            str(k): [str(v[0]), str(v[1])] for k, v in (data.get("pack_seen") or {}).items() if isinstance(v, list) and len(v) == 2
        }
        self.shopping_templates = {
            str(k): {"name": str(v["name"]), "items": [str(x) for x in v.get("items") or [] if isinstance(x, str)]}
            for k, v in (data.get("shopping_templates") or {}).items()
            if isinstance(v, dict) and v.get("name")
        }
        self.sections = {
            str(k): str(v) for k, v in (data.get("sections") or {}).items() if v in SECTIONS or v in self.own_sections
        }
        self.recurring = {k: v for k, v in (data.get("recurring") or {}).items() if isinstance(v, dict) and v.get("name")}
        self.price_history = {k: [p for p in v if isinstance(p, dict)] for k, v in (data.get("price_history") or {}).items() if isinstance(v, list)}
        self.recent = [r for r in data.get("recent") or [] if isinstance(r, dict) and r.get("content")]
        self.auto_reorder = {str(k): v for k, v in (data.get("auto_reorder") or {}).items() if isinstance(v, dict)}
        self.opened_after = {str(k): v for k, v in (data.get("opened_after") or {}).items() if isinstance(v, dict) and v.get("days")}
        self.storage_days = {str(k): v for k, v in (data.get("storage_days") or {}).items() if isinstance(v, dict)}
        self.stores = {str(k): v for k, v in (data.get("stores") or {}).items() if isinstance(v, dict) and v.get("name")}
        self.store_prices = {
            str(k): {str(s): p for s, p in v.items() if isinstance(p, dict) and p.get("price")}
            for k, v in (data.get("store_prices") or {}).items()
            if isinstance(v, dict)
        }
        self.put_away_log = [r for r in data.get("put_away_log") or [] if isinstance(r, dict) and r.get("device_id")]
        self.table_rows = {str(k): v for k, v in (data.get("table_rows") or {}).items() if isinstance(v, dict) and v.get("entry")}
        self.delivery = str(data["delivery"]) if data.get("delivery") else None
        self.area_storage = {str(k): str(v) for k, v in (data.get("area_storage") or {}).items() if v}
        self.vacuum_asked = bool(data.get("vacuum_asked"))
        self.buy_days = {
            str(k): [int(d) for d in v if isinstance(d, int | float)]
            for k, v in (data.get("buy_days") or {}).items()
            if isinstance(v, list)
        }

    def _data(self) -> dict[str, Any]:
        return {
            "minimums": self.minimums,
            "tracked": self.tracked,
            "bought": self.bought,
            "snoozed": self.snoozed,
            "takes": self.takes,
            "prices": self.prices,
            "reorder_snoozed": self.reorder_snoozed,
            "reorder_notified": self.reorder_notified,
            "recalls_read": self.recalls_read,
            "recalls_sent": self.recalls_sent,
            "ean_names": self.ean_names,
            "lists": self.lists,
            "leisure_keys": self.leisure_keys,
            **({"pet_keys": self.pet_keys} if self.pet_keys else {}),  # 7.24 (#103)
            "intervals": self.intervals,
            "sections": self.sections,
            "recurring": self.recurring,
            "price_history": self.price_history,
            "recent": self.recent,
            "auto_reorder": self.auto_reorder,
            "opened_after": self.opened_after,
            "storage_days": self.storage_days,
            "stores": self.stores,
            "store_prices": self.store_prices,
            "put_away_log": self.put_away_log,
            "buy_days": self.buy_days,
            "table_rows": self.table_rows,
            "delivery": self.delivery,
            "area_storage": self.area_storage,
            "vacuum_asked": self.vacuum_asked,
            "own_sections": self.own_sections,
            "shop_locations": self.shop_locations,
            "shopping_templates": self.shopping_templates,
            "battery_minimums": self.battery_minimums,
            "battery_devices": self.battery_devices,
            "battery_threshold": self.battery_threshold,
            "battery_listed": self.battery_listed,
            "rechargeables": self.rechargeables,
            "checked": self.checked,
            "stocktake_week": self.stocktake_week,
            "pack_seen": self.pack_seen,
            "struck": self.struck,
            "groups": self.groups,
            "group_minimums": self.group_minimums,
            "sizes": self.sizes,
            "steps": self.steps,
            "group_dismissed": self.group_dismissed,
            "tares": self.tares,
            "container_tares": self.container_tares,
            "min_amounts": self.min_amounts,
            "conversions": self.conversions,
            "weight_low": self.weight_low,
            "weight_sensors": self.weight_sensors,
        }

    # ----- 6.11 (Block 60): groups, sizes, amount per tap -----

    def set_group(self, content: str, group: str | None) -> None:
        """#254: put a product into a group chosen by hand (None/empty = out of its group). Never merges."""
        key = product_key(content)
        name = " ".join(str(group or "").split())
        if not key:
            return
        if name and product_key(name) != key:
            self.groups[key] = name
        else:
            self.groups.pop(key, None)
        used = {product_key(g) for g in self.groups.values()}
        self.group_minimums = {k: v for k, v in self.group_minimums.items() if k in used}
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def group_of(self, content: str | None) -> str | None:
        """Name of the group of a product; a product named like a group belongs to it too."""
        key = product_key(content)
        if not key:
            return None
        if key in self.groups:
            return self.groups[key]
        return next((g for g in self.groups.values() if product_key(g) == key), None)

    def set_group_minimum(self, group: str, value: int) -> None:
        key = product_key(group)
        if not key:
            return
        if value > 0:
            self.group_minimums[key] = {"name": " ".join(group.split()), "min": min(int(value), MAX_MIN)}
        else:
            self.group_minimums.pop(key, None)
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def set_size(self, content: str, amount: float | None, unit: str | None) -> None:
        """#255: own size of one piece of a product (None = read from the package size again)."""
        key = product_key(content)
        if not key:
            return
        if amount and amount > 0 and unit in SIZE_UNITS:
            self.sizes[key] = {"amount": round(float(amount), 1), "unit": unit}
        else:
            self.sizes.pop(key, None)
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def size_of(self, content: str | None, package: str | None = None) -> dict[str, Any] | None:
        """{"amount", "unit", "source"}: your own value, else read from the package size."""
        if own := self.sizes.get(product_key(content)):
            return {**own, "source": "own"}
        if parsed := parse_size(package):
            return {"amount": parsed[0], "unit": parsed[1], "source": "package"}
        return None

    def set_step(self, content: str, step: float | None) -> None:
        """#257: how much −1 takes for a product (None = one portion or piece)."""
        key = product_key(content)
        if not key:
            return
        if step and step > 0 and step != 1:
            self.steps[key] = round(float(step), 1)
        else:
            self.steps.pop(key, None)
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def group_suggestions(self, names: list[str], limit: int = 10) -> list[dict[str, Any]]:
        """#269: groups worth suggesting for these products (confirmed by hand)."""
        return group_suggestions(names, self.group_of, list(dict.fromkeys(self.groups.values())), set(self.group_dismissed), limit)

    def dismiss_group_suggestion(self, key: str) -> None:
        if key and key not in self.group_dismissed:
            self.group_dismissed = [key, *self.group_dismissed][:500]
            self._save()

    def step_of(self, content: str | None) -> float | None:
        return self.steps.get(product_key(content))

    def set_delivery(self, day: date | None) -> None:
        """6.6: the delivery day of the next online order (None = none)."""
        self.delivery = day.isoformat() if day else None
        self._save()

    def set_area_storage(self, area_id: str, kind: str | None) -> None:
        """6.7 (#196): the storage kind of an area (None = recognise it from name, labels and sensor)."""
        if kind:
            self.area_storage[area_id] = kind
        else:
            self.area_storage.pop(area_id, None)
        self._save()

    def delivery_day(self) -> date | None:
        try:
            return date.fromisoformat(self.delivery) if self.delivery else None
        except ValueError:
            return None

    # ----- 6.3: the row of the shelf-life table per product (#173, #174) -----

    def set_table_row(self, content: str, entry_id: str | None) -> None:
        """The row chosen for exactly this product (None = recognised again)."""
        key = product_key(content)
        if not key:
            return
        if entry_id:
            self.table_rows[key] = {"name": " ".join(content.split()), "entry": entry_id}
        else:
            self.table_rows.pop(key, None)
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def table_row(self, content: str | None, product: dict[str, Any] | None = None) -> tuple[str | None, str | None]:
        """(row, where from): chosen by you ("own") before Open Food Facts ("off"); (None, None) = by the name."""
        if (own := self.table_rows.get(product_key(content))) is not None:
            return own["entry"], "own"
        if product and product.get("table"):
            return str(product["table"]), "off"
        return None, None

    # ----- 6.1: putting away, then finishing price, date and place (#167, #168) -----

    def log_put_away(self, device_id: str, content: str, kind: str, added: int, read: str | None = None) -> None:
        """Remember what was put away (put away, shopping mode, receipt, ＋), for the list to finish it later."""
        today = dt_util.now().date()
        self.put_away_log.append(
            {"device_id": device_id, "content": " ".join(str(content).split()), "kind": kind, "added": max(1, int(added or 1)), "day": today.isoformat(),
             **({"read": read} if read else {})}  # 7.19.2: a date read on a photo, not confirmed yet
        )
        oldest = (today - timedelta(days=PUT_AWAY_KEEP)).isoformat()
        self.put_away_log = [r for r in self.put_away_log if str(r.get("day")) >= oldest][-PUT_AWAY_MAX:]
        self._save()

    def unlog_put_away(self, device_id: str, added: int) -> None:
        """6.7 (#200): a tick was undone – the last put-away record of it goes (or shrinks)."""
        for index in range(len(self.put_away_log) - 1, -1, -1):
            record = self.put_away_log[index]
            if record.get("device_id") == device_id:
                left = int(record.get("added") or 1) - max(1, int(added or 1))
                if left > 0:
                    record["added"] = left
                else:
                    del self.put_away_log[index]
                self._save()
                return

    def relink_put_away(self, old_device_id: str, new_device_id: str, added: int) -> None:
        """The packs just put away got an entry of their own (date entered): the list follows them."""
        if old_device_id == new_device_id:
            return
        for record in reversed(self.put_away_log):
            if record.get("device_id") == old_device_id:
                record["device_id"] = new_device_id
                record["added"] = max(1, int(added or record.get("added") or 1))
                self._save()
                return

    def put_away_day(self, device_id: str) -> date | None:
        for record in reversed(self.put_away_log):
            if record.get("device_id") == device_id:
                try:
                    return date.fromisoformat(str(record["day"]))
                except ValueError:
                    return None
        return None

    def learn_buy_days(self, content: str, days: int) -> None:
        """#168: how long this product (exactly this one) still kept when it was put away."""
        key = product_key(content)
        if not key or not 0 < int(days) <= 3650:
            return
        self.buy_days[key] = [*self.buy_days.get(key, []), int(days)][-BUY_DAYS:]
        self._save()

    def typical_buy_days(self, content: str) -> int | None:
        """Median of the last purchases of exactly this product (None without history)."""
        days = sorted(self.buy_days.get(product_key(content)) or [])
        if len(days) > 1 and days[-1] > 3 * days[0] + 7:
            return None  # 7.19.2: once a week, once two years – that says nothing about the next one
        return days[len(days) // 2] if days else None

    def set_opened_after(self, content: str, days: int | None, source: str = "manual") -> None:
        """5.7 (#154): "use within … after opening" of exactly this product (never shared with similar ones)."""
        key = product_key(content)
        if days:
            self.opened_after[key] = {"name": content.strip(), "days": int(days), "source": source}
        else:
            self.opened_after.pop(key, None)
        self._save()

    def learn_store(self, name: str | None) -> str:
        """5.9 (#139): a store used with a price becomes known (display name as first written)."""
        skey = store_key(name)
        if not skey:
            return ""
        if skey not in self.stores:
            self.stores[skey] = {"name": " ".join(str(name).split())[:60]}
        return self.stores[skey]["name"]

    def store_name(self, skey: str) -> str:
        return (self.stores.get(skey) or {}).get("name") or skey

    def prices_by_store(self, content: str) -> list[dict[str, Any]]:
        """Last price per store of a product, cheapest first."""
        rows = [
            {"store": self.store_name(skey), "price": p["price"], "day": p.get("day")}
            for skey, p in (self.store_prices.get(product_key(content)) or {}).items()
        ]
        return sorted(rows, key=lambda r: (r["price"], r["store"].casefold()))

    def set_storage_days(self, content: str, days: dict[str, int | None]) -> None:
        """5.8 (#158): own storage time of exactly this product per place kind (fridge, freezer, pantry)."""
        key = product_key(content)
        values = {place: int(n) for place, n in days.items() if place in STORAGE_PLACES and n}
        if values:
            self.storage_days[key] = {"name": content.strip(), **values}
        else:
            self.storage_days.pop(key, None)
        self._save()

    def own_storage_days(self, content: str, place: str) -> int | None:
        """Own storage time for a place kind; the 0 °C compartment uses the fridge value."""
        own = self.storage_days.get(product_key(content)) or {}
        value = own.get("fridge" if place == "zero" else place)
        return int(value) if value else None

    def set_auto_reorder(self, content: str, enabled: bool) -> None:
        key = product_key(content)
        if enabled:
            self.auto_reorder[key] = {"name": content.strip(), **{k: v for k, v in (self.auto_reorder.get(key) or {}).items() if k == "last"}}
        else:
            self.auto_reorder.pop(key, None)
        self._save()

    def remember_recent(
        self, content: str, kind: str, product: dict[str, Any] | None, area_id: str | None, compartment: str | None
    ) -> None:
        """Remember a product that was just added (＋ dialog, put away, receipt …) for "recently used"."""
        key = product_key(content)
        if not key or kind not in PACK_KINDS:
            return
        keep = {k: v for k, v in (product or {}).items() if k in RECENT_PRODUCT_KEYS and v not in (None, "")}
        entry = {"content": content.strip(), "kind": kind, "product": keep, "area_id": area_id, "compartment": compartment or ""}
        self.recent = [entry] + [r for r in self.recent if product_key(r.get("content")) != key]
        del self.recent[RECENT_MAX:]
        self._save()

    # ----- Consumption and prices -----

    def log_take(self, content: str, n: int = 1) -> None:
        """Record the take of a pack (for "lasts another …" and the suggested minimum stock)."""
        key = product_key(content)
        if not key or n <= 0:
            return
        today = dt_util.now().date()
        take: dict[str, Any] = {"key": key, "day": today.isoformat(), "n": int(n)}
        # household items: remember pack size and price per pack now, for use and spending per month
        if (info := self._household_info(key)) is not None:
            take.update(info)
        self.takes.append(take)
        cutoff = (today - timedelta(days=MAX_TAKE_AGE)).isoformat()
        self.takes = [t for t in self.takes if t.get("day", "") >= cutoff][-MAX_TAKES:]
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)
        self.hass.async_create_task(async_check_running_low(self.hass, content), f"{DOMAIN}_running_low")

    def set_shop_location(self, store: str, place: dict[str, Any]) -> None:
        """6.19 (#276): the OpenStreetMap place of a shop (by its name, case ignored)."""
        self.shop_locations[" ".join(store.split()).casefold()] = place
        self._save()

    def unlog_take(self, content: str, n: int, day: str) -> None:
        """6.16 (#262): an undone booking was no consumption – drop its takes of that day (newest first)."""
        key = product_key(content)
        left = int(n)
        for i in range(len(self.takes) - 1, -1, -1):
            take = self.takes[i]
            if left <= 0:
                break
            if take.get("key") != key or take.get("day") != day:
                continue
            got = int(take.get("n") or 1)
            if got <= left:
                self.takes.pop(i)
                left -= got
            else:
                take["n"] = got - left
                left = 0
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def _household_info(self, key: str) -> dict[str, Any] | None:
        """{"hh": True, "size", "price"?} if the product is a household item, else None."""
        entry = next((p for p in pack_entries(self.hass) if product_key(p["content"]) == key), None)
        known = (self.minimums.get(key) or {}).get("product") or {}
        if (entry["kind"] if entry else known.get("kind")) != KIND_HOUSEHOLD:
            return None
        info: dict[str, Any] = {"hh": True, "size": int((entry or {}).get("pack_size") or known.get("pack_size") or 1)}
        price = (entry or {}).get("price") or (self.prices.get(key) or {}).get("price")
        if price:
            info["price"] = round(float(price), 2)
        return info

    def snooze_reorder(self, content: str) -> None:
        today = dt_util.now().date()
        self.reorder_snoozed[product_key(content)] = (today + timedelta(days=REORDER_SNOOZE)).isoformat()
        self.reorder_snoozed = {k: v for k, v in self.reorder_snoozed.items() if v > today.isoformat()}
        self._save()

    def mark_recall_read(self, recall_id: str) -> None:
        if recall_id not in self.recalls_read:
            self.recalls_read = [*self.recalls_read, recall_id][-500:]
            self._save()
            async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def remember_ean(self, ean: str, name: str) -> None:
        digits = "".join(ch for ch in ean if ch.isdigit())
        name = " ".join(name.split())
        if len(digits) >= 8 and name and self.ean_names.get(digits) != name:
            self.ean_names[digits] = name
            if len(self.ean_names) > 2000:
                self.ean_names = dict(list(self.ean_names.items())[-2000:])
            self._save()

    def recalls_notified(self) -> list[str]:
        return self.recalls_sent

    def remember_recall_notified(self, recall_id: str) -> None:
        if recall_id not in self.recalls_sent:
            self.recalls_sent = [*self.recalls_sent, recall_id][-500:]
            self._save()

    def usage(self, content: str | None, package: str | None = None) -> dict[str, Any] | None:
        key = product_key(content)
        return self.usage_of(key, self.takes_of(key), 0, 0, self.size_of(content, package)) if key else None

    def takes_of(self, key: str) -> list[dict[str, Any]]:
        """7.24.1: the takes of a product through an index – asked for by every entry with every state."""
        source, size, index = self._takes_index
        if source is not self.takes or size != len(self.takes):
            index = {}
            for take in self.takes:
                index.setdefault(take.get("key"), []).append(take)
            self._takes_index = (self.takes, len(self.takes), index)
        return index.get(key, [])

    def usage_of(self, key: str, takes: list[dict[str, Any]], count: int, amount: float | None, size: dict[str, Any] | None) -> dict[str, Any] | None:
        """7.19 (#432): by amount from the consumption log when it knows enough, else counted in packs as before."""
        log = self.hass.data.get(DOMAIN, {}).get("leisure_log")
        if size and amount is not None and hasattr(log, "uses") and (by_amount := forecast_amount(log.uses(key), amount, size)):
            return by_amount
        return forecast(takes, count)

    def remember_price(self, content: str, price: float, source: str = "own", store: str | None = None) -> None:
        key = product_key(content)
        if not key or not price:
            return
        current = self.prices.get(key)
        if source == "openprices" and current and current.get("source") != "openprices":
            return  # own prices take precedence over estimates
        entry = {"price": round(float(price), 2), "source": source, "day": dt_util.now().date().isoformat()}
        skey = store_key(store) if source != "openprices" else ""
        if source != "openprices":
            # price history of own prices: one per day and store, the last one counts (5.9: with the store)
            history = [p for p in self.price_history.get(key, []) if (p.get("day"), store_key(p.get("store"))) != (entry["day"], skey)]
            if not history or history[-1].get("price") != entry["price"] or store_key(history[-1].get("store")) != skey:
                history.append({"day": entry["day"], "price": entry["price"], **({"store": self.learn_store(store)} if skey else {})})
            self.price_history[key] = history[-PRICE_HISTORY:]
            if skey:
                self.store_prices.setdefault(key, {})[skey] = {"price": entry["price"], "day": entry["day"]}
            self._save()
        if current and {k: current.get(k) for k in ("price", "source")} == {k: entry[k] for k in ("price", "source")}:
            return
        self.prices[key] = entry
        self._save()

    def set_list(self, content: str, entity_id: str | None) -> None:
        """Own shopping list for a product (None = back to the default list)."""
        key = product_key(content)
        if not key:
            return
        if entity_id:
            self.lists[key] = entity_id
        else:
            self.lists.pop(key, None)
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def set_section(self, content: str, section: str | None) -> None:
        """Store section of a product (None = suggested again)."""
        key = product_key(content)
        if not key:
            return
        if section in SECTIONS or section in self.own_sections:
            self.sections[key] = section
        else:
            self.sections.pop(key, None)
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def save_own_section(self, name: str, key: str | None = None) -> str:
        """6.9 (#238): add an own store section (or rename one); returns its key."""
        name = " ".join(name.split())[:40]
        if key is None:
            base = OWN_PREFIX + (re.sub(r"[^a-z0-9]+", "_", name.casefold()).strip("_")[:30] or "section")
            key, n = base, 2
            while key in self.own_sections:
                key, n = f"{base}_{n}", n + 1
        elif key not in self.own_sections:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
        self.own_sections[key] = name
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)
        return key

    def remember_struck(self, name: str) -> None:
        """6.10 (#243): struck off the shopping list – offered again under "recently"."""
        name = " ".join(str(name).split(" (", 1)[0].split())
        if not name:
            return
        self.struck = [name, *(s for s in self.struck if s.casefold() != name.casefold())][:STRUCK_MAX]
        self._save()

    def item_price(self, content: str, store_key_: str | None = None) -> float | None:
        """6.10 (#245): price of one pack – at this store if known, else the last own price."""
        key = product_key(content)
        if store_key_ and (here := (self.store_prices.get(key) or {}).get(store_key_)):
            return float(here["price"])
        price = (self.prices.get(key) or {}).get("price")
        return float(price) if price else None

    def delete_own_section(self, key: str) -> None:
        """Its products go back to the suggestion; the store orders forget it."""
        if self.own_sections.pop(key, None) is None:
            return
        self.sections = {k: v for k, v in self.sections.items() if v != key}
        for store in self.stores.values():
            if store.get("order"):
                store["order"] = [s for s in store["order"] if s != key]
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    # ----- Replacement interval (water filter, vacuum bags …) -----

    def set_interval(self, content: str, weeks: float | None) -> None:
        """Replace this product every `weeks` weeks (None or 0 = no interval). Starts counting today."""
        key = product_key(content)
        if not key:
            return
        if weeks:
            current = self.intervals.get(key) or {}
            self.intervals[key] = {
                **{k: v for k, v in current.items() if k not in ("months", "notified")},  # 6.31: keeps code, sensor, history
                "name": " ".join(content.split()),
                "weeks": round(float(weeks), 1),
                "last": current.get("last") or dt_util.now().date().isoformat(),
            }
        elif (current := self.intervals.get(key)) and current.get("sensor"):
            current.pop("weeks", None)  # 6.31 (#319): the sensor stays
            current.pop("months", None)
        else:
            self.intervals.pop(key, None)
        self._save()
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def mark_replaced(self, content: str, by: str | None = None) -> None:
        key = product_key(content)
        if key in self.intervals:
            today = dt_util.now().date().isoformat()
            info = {**self.intervals[key], "last": today, "notified": None}
            # 6.31 (#318): every change with date and who did it
            info["history"] = [*(info.get("history") or []), {"date": today, **({"by": by} if by else {})}][-CHANGE_HISTORY:]
            if info.get("sensor") and info.get("sensor_mode") == "every":
                info["sensor_base"] = sensor_value(self.hass, info["sensor"])  # 6.31 (#319): counting starts again
            self.intervals[key] = info
            self._save()
            async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)

    def interval_info(self, content: str | None) -> dict[str, Any] | None:
        """{"weeks"/"months", "last", "due", "days", …} for a product with an interval, else None.

        6.31: `months` instead of weeks (#317), a sensor with a threshold (#319, the interval stays the fallback) and the
        history of the changes (#318). `days` is None when only a sensor decides and it is not reached yet.
        """
        info = self.intervals.get(product_key(content))
        if not info:
            return None
        return interval_detail(self.hass, info)

    def replace_due(self, ahead: int = REPLACE_AHEAD) -> list[dict[str, Any]]:
        """Products to replace within `ahead` days (or overdue), earliest first."""
        out = []
        for key, info in self.intervals.items():
            detail = self.interval_info(key)
            if detail and detail["days"] is not None and detail["days"] <= ahead:
                out.append({"key": key, "name": info.get("name") or key, **detail})
        return sorted(out, key=lambda i: i["days"])

    @callback
    def _check_replace_due(self, _now: Any = None) -> None:
        """Once a day: products due for replacement fire `larder_replace_due` (once per due date).

        Recurring purchases (4.10) are put onto their lists at the same time.
        """
        from .shopping_mode import async_check_recurring  # noqa: PLC0415 - avoids an import cycle

        self.hass.async_create_task(async_check_recurring(self.hass), f"{DOMAIN}_recurring")
        if self.auto_reorder:
            self.hass.async_create_task(async_check_auto_reorder(self.hass), f"{DOMAIN}_auto_reorder")
        self.fire_replace_due()

    @callback
    def fire_replace_due(self) -> None:
        """`larder_replace_due` once per due date – or once per change when a sensor (6.31, #319) decides."""
        de = (self.hass.config.language or "en").lower().startswith("de")
        changed = False
        for item in self.replace_due(0):
            info = self.intervals[item["key"]]
            marker = f"sensor:{item['last']}" if item.get("due_by") == "sensor" else item["due"]
            if info.get("notified") in (marker, item["due"]):
                continue
            info["notified"] = marker
            changed = True
            self.hass.bus.async_fire(
                EVENT_REPLACE_DUE,
                {
                    "key": item["key"],  # 6.31: for the button *Changed* in the push
                    "name": item["name"],
                    "due": item["due"],
                    "weeks": item.get("weeks"),
                    "months": item.get("months"),
                    "due_by": item.get("due_by"),
                    "title": "🔁 Wechseln" if de else "🔁 Replace",
                    "message": (f"{item['name']} sollte gewechselt werden." if de else f"Time to replace {item['name']}."),
                    "url": f"/{PANEL_URL_PATH}?batteries=1",
                },
            )
        if changed:
            self._save()

    def snooze(self, content: str) -> None:
        self.snoozed[product_key(content)] = (dt_util.now().date() + timedelta(days=AGAIN_SNOOZE)).isoformat()
        today = dt_util.now().date().isoformat()
        self.snoozed = {k: v for k, v in self.snoozed.items() if v > today}
        self._save()

    def _save(self) -> None:
        self._store.async_delay_save(self._data, 1)

    def save_now(self) -> None:
        """Save soon (recurring purchases, shopping mode)."""
        self._save()

    # ----- Shopping list → stock -----

    def track(self, summary: str, info: dict[str, Any], todo: str | None = None) -> None:
        """Remember an item Larder put on a shopping list (for "bought → into the stock")."""
        now = dt_util.now()
        todo = todo or info.get("list") or shopping_list_for(self.hass, info.get("content") or summary, info.get("kind"))
        self.tracked[summary.casefold()] = {**info, "list": todo, "summary": summary, "at": now.isoformat(timespec="seconds")}
        cutoff = (now - timedelta(days=TRACK_DAYS)).isoformat()
        self.tracked = {k: v for k, v in self.tracked.items() if v.get("at", "") >= cutoff}
        self._save()

    @callback
    def async_start(self) -> None:
        """Watch the shopping list: ticked-off items of Larder are offered as "bought"."""
        if self._unsub is not None:
            return

        @callback
        def changed(event: Event) -> None:
            # every list Larder wrote to (the item remembers it), not only the default list
            if self.tracked and event.data.get("entity_id") in self._watched_lists():
                self.hass.async_create_task(self.async_poll(), f"{DOMAIN}_bought")

        self._unsub = self.hass.bus.async_listen(EVENT_STATE_CHANGED, changed)
        self._unsub_daily = async_track_time_change(self.hass, self._check_replace_due, hour=8, minute=0, second=0)

    @callback
    def async_stop(self) -> None:
        if self._unsub is not None:
            self._unsub()
            self._unsub = None
        if self._unsub_daily is not None:
            self._unsub_daily()
            self._unsub_daily = None

    def _list_of(self, info: dict[str, Any]) -> str | None:
        # items tracked before 4.1 have no list: they were on the (food) default list
        return info.get("list") or shopping_list_for(self.hass, None)

    def _watched_lists(self) -> set[str]:
        return {todo for info in self.tracked.values() if (todo := self._list_of(info))}

    async def async_poll(self) -> list[dict[str, Any]]:
        """Move ticked-off items that Larder set to "bought" (on every list it wrote to)."""
        await async_get_estimator(self.hass)
        if not self.tracked:
            return []
        done: set[tuple[str, str]] = set()
        for todo in self._watched_lists():
            try:
                response = await self.hass.services.async_call(
                    "todo", "get_items", {"entity_id": todo, "status": "completed"}, blocking=True, return_response=True
                )
            except HomeAssistantError:
                _LOGGER.debug("Einkaufsliste %s nicht lesbar", todo, exc_info=True)
                continue
            items = ((response or {}).get(todo) or {}).get("items") or []
            done |= {(todo, str(i.get("summary", "")).strip().casefold()) for i in items}
        moved: list[dict[str, Any]] = []
        for key in [k for k, info in self.tracked.items() if (self._list_of(info), k) in done]:
            info = self.tracked.pop(key)
            item = {"id": uuid.uuid4().hex[:10], **info, "bought": dt_util.now().isoformat(timespec="seconds")}
            self.bought = [b for b in self.bought if b.get("summary", "").casefold() != key] + [item]
            moved.append(item)
        if moved:
            self.bought = self.bought[-MAX_BOUGHT:]
            self._save()
            async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)
        return moved

    def dismiss(self, item_id: str) -> bool:
        before = len(self.bought)
        self.bought = [b for b in self.bought if b.get("id") != item_id]
        if len(self.bought) != before:
            self._save()
            return True
        return False

    def dismiss_product(self, content: str) -> int:
        """Bought items of this product are taken care of (put away by scanning). Returns how many."""
        key = product_key(content)
        before = len(self.bought)
        self.bought = [b for b in self.bought if product_key(b.get("content")) != key]
        if (gone := before - len(self.bought)):
            self._save()
            async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)
        return gone

    def minimum(self, content: str | None) -> int:
        return int((self.minimums.get(product_key(content)) or {}).get("min") or 0)

    async def async_set_minimum(self, content: str, value: int, kind: str | None = None) -> None:
        key = product_key(content)
        if not key:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="no_content")
        if value > 0:
            known = next((p for p in pack_entries(self.hass) if product_key(p["content"]) == key), None)
            product = {k: known[k] for k in ("brand", "package", "kind", "pack_size", "piece") if known and known.get(k)}
            if not known:
                # 6.28 (#323): nothing in stock yet – keep what was known before (or the chosen kind)
                product = dict((self.minimums.get(key) or {}).get("product") or {})
                if kind:
                    product["kind"] = kind
            self.minimums[key] = {"name": " ".join(content.split()), "min": min(int(value), MAX_MIN), "product": product}
        else:
            self.minimums.pop(key, None)
        await self._store.async_save(self._data())
        async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)
        await async_check_stock(self.hass, content)


async def async_get_stock(hass: HomeAssistant) -> Stock:
    async def create() -> Stock:
        stock = Stock(hass)
        await stock.async_load()
        return stock

    return await async_singleton(hass, DATA_STOCK, create)


def _state(hass: HomeAssistant, registry: er.EntityRegistry, platform: str, cc: str, key: str):
    entity_id = registry.async_get_entity_id(platform, DOMAIN, f"{cc}_{key}")
    state = hass.states.get(entity_id) if entity_id else None
    if state is None or state.state in (STATE_UNKNOWN, STATE_UNAVAILABLE):
        return None
    return state


def _num(state: Any) -> bool:
    try:
        return state is not None and float(state.state) > 0
    except (TypeError, ValueError):
        return False


def pack_entries(hass: HomeAssistant, exclude: set[str] | None = None) -> list[dict[str, Any]]:
    """All packs with content, count and place (leave out emptied, just removed ones via `exclude`)."""
    registry = er.async_get(hass)
    out: list[dict[str, Any]] = []
    for entry in hass.config_entries.async_entries(DOMAIN):
        cc = entry.data.get(CONF_CC)
        if not cc or kind_of(entry) not in PACK_KINDS or (exclude and cc in exclude):
            continue
        content_state = _state(hass, registry, "text", cc, "content")
        content = (content_state.state if content_state else "").strip()
        if not content:
            continue
        count_state = _state(hass, registry, "number", cc, "portions")
        try:
            count = int(float(count_state.state)) if count_state else 0
        except ValueError:
            count = 0
        unit_state = _state(hass, registry, "select", cc, "unit")
        # quantity in grams/millilitres or not given: counts as one pack
        if count <= 0 or (unit_state and unit_state.state not in ("pieces", "portions")):
            count = 1
        best_state = _state(hass, registry, "date", cc, "best_before")
        comp_state = _state(hass, registry, "text", cc, "compartment")
        filled_state = _state(hass, registry, "datetime", cc, "filled_at")
        device = device_of(hass, cc, entry)
        attrs = dict(content_state.attributes) if content_state else {}
        out.append(
            {
                "cc": cc,
                "device_id": device.id if device else None,
                "content": content,
                "count": count,
                "area_id": device.area_id if device else None,
                "area": storage_context(hass, cc).area_name,
                "compartment": (comp_state.state if comp_state else "").strip(),
                "best_before": best_state.state if best_state else None,
                "brand": attrs.get("brand"),
                "package": attrs.get("package"),
                "ean": attrs.get("ean"),
                "opened": attrs.get("opened") or attrs.get("opened_rest"),  # 7.24.2: True = open, the day is not known
                "price": attrs.get("price"),
                "price_source": attrs.get("price_source"),
                "store": attrs.get("store"),
                "table": attrs.get("table"),
                "kind": kind_of(entry),
                "pack_size": max(1, int(attrs.get("pack_size") or 1)),
                "piece": attrs.get("piece"),
                # 7.9.1: a pack with its amount in g / ml ("250 g" instead of pieces)
                **(
                    {"measured": {"amount": float(count_state.state), "unit": "g" if unit_state.state == "grams" else "ml"}}
                    if unit_state and unit_state.state in ("grams", "milliliters") and _num(count_state)
                    else {}
                ),
                # 7.15 (#428, #404, #406): weights entered by hand, what is left of the opened pack, a linked scale
                **{k: attrs[k] for k in ("tare", "gross", "net", "weights_entered", "left", "start_amount") if attrs.get(k) not in (None, "")},
                "battery": attrs.get("battery"),  # 6.22 (#307)
                "image": attrs.get("image"),  # 6.24 (#309): front picture from Open Food Facts
                "use_by": attrs.get("use_by"),  # 6.25 (#250): set by hand (True/False) or None
                "filled_at": filled_state.state if filled_state and filled_state.state not in (STATE_UNAVAILABLE, STATE_UNKNOWN) else None,
            }
        )
    return out


def stock_overview(hass: HomeAssistant, minimums: dict[str, dict[str, Any]], stock: Stock | None = None) -> list[dict[str, Any]]:
    """Products with stock (sum of all places), minimum stock and places, alphabetically.

    With `stock` also consumption ("lasts another …"), suggested minimum stock, price and value.
    """
    products: dict[str, dict[str, Any]] = {}
    value_parts: dict[str, list[tuple[float, dict[str, Any] | None]]] = {}
    for item in pack_entries(hass):
        key = product_key(item["content"])
        product = products.setdefault(
            key, {"key": key, "name": item["content"], "count": 0, "places": [], "brand": None, "package": None}
        )
        product["count"] += item["count"]
        # 7.15 (#404): what each pack holds (an opened one: what is left) – None when one is not known
        if stock is not None:
            from .weights import entry_amount  # noqa: PLC0415

            held = entry_amount(item, stock)
            amounts = product.setdefault("_amounts", [])
            amounts.append(held)
            if item.get("left") is not None and item.get("opened"):
                product["_left"] = True
        if measured := item.get("measured"):  # 7.9.1: packs with their own g / ml
            sums = product.setdefault("measured", {})
            sums[measured["unit"]] = round(sums.get(measured["unit"], 0) + measured["amount"], 1)
        if item["kind"] in NON_FOOD_KINDS:
            product["kind"] = item["kind"]
        if item["pack_size"] > 1:
            product["pack_size"] = item["pack_size"]
        product["piece"] = product.get("piece") or item["piece"]
        # the price is per pack: household items count pieces, so the value uses packs
        value_parts.setdefault(key, []).append(
            (
                item["count"] / item["pack_size"],
                {"price": item["price"], "price_source": item.get("price_source")} if item["price"] else None,
            )
        )
        product["ean"] = product.get("ean") or item.get("ean")
        product["brand"] = product["brand"] or item["brand"]
        product["package"] = product["package"] or item["package"]
        product["image"] = product.get("image") or item.get("image")
        if product.get("use_by") is None and isinstance(item.get("use_by"), bool):
            product["use_by"] = item["use_by"]  # 6.25 (#250)
        product["places"].append(
            {
                "device_id": item["device_id"],
                "area_id": item["area_id"],
                "area": item["area"],
                "compartment": item["compartment"],
                "count": item["count"],
                "best_before": item["best_before"],
                "opened": item["opened"],
                **({"left": item["left"]} if item.get("opened") and item.get("left") is not None else {}),  # 7.15 (#404)
            }
        )
    for key, info in minimums.items():
        products.setdefault(key, {"key": key, "name": info.get("name") or key, "count": 0, "places": [], "brand": None, "package": None})
    for key, info in (stock.auto_reorder if stock is not None else {}).items():
        products.setdefault(key, {"key": key, "name": info.get("name") or key, "count": 0, "places": [], "brand": None, "package": None})
    rows = []
    # 5.4: the takes grouped by product once (instead of going through all takes for every product)
    takes_by_key: dict[str, list[dict[str, Any]]] = {}
    lead = int(getattr(hass.data.get(DOMAIN, {}).get("estimator"), "stock_lead_days", 7) or 7)
    if stock is not None:
        for take in stock.takes:
            takes_by_key.setdefault(take.get("key"), []).append(take)
    for product in products.values():
        known = (minimums.get(product["key"]) or {}).get("product") or {}
        product.setdefault("kind", known.get("kind") or KIND_PACK)
        product.setdefault("pack_size", max(1, int(known.get("pack_size") or 1)))
        product["piece"] = product.get("piece") or known.get("piece")
        product["packs"] = round(product["count"] / product["pack_size"], 1)
        product["min"] = int((minimums.get(product["key"]) or {}).get("min") or 0)
        if stock is not None:
            product["auto"] = product["key"] in stock.auto_reorder
            if (after := stock.opened_after.get(product["key"])) is not None:
                product["opened_after"] = int(after["days"])
            if len(by_store := stock.prices_by_store(product["name"])) >= 1:
                product["store_prices"] = by_store  # 5.9 (#139): cheapest first
            if own := stock.storage_days.get(product["key"]):
                product["storage_days"] = {k: own[k] for k in STORAGE_PLACES if own.get(k)}
        if stock is not None and stock.lists.get(product["key"]):
            product["list"] = stock.lists[product["key"]]  # own shopping list of the product
        product["low"] = product["min"] > 0 and product["count"] < product["min"]
        # oldest first: earliest date on top, without a date last
        product["places"].sort(key=lambda p: (not p["opened"], p["best_before"] or "9999", str(p["area"] or "￿").casefold(), p["compartment"].casefold()))
        product["opened"] = sum(p["count"] for p in product["places"] if p["opened"])
        product["earliest"] = next((p["best_before"] for p in product["places"] if p["best_before"]), None)
        if stock is not None and len(history := stock.price_history.get(product["key"]) or []) > 1:
            product["price_history"] = history[-5:]  # 4.11: e.g. 1.99 → 2.49
        if stock is not None:
            remembered = stock.prices.get(product["key"])
            own = next((p for _, p in value_parts.get(product["key"], []) if p), None)
            product["price"] = price_of(own or {}, remembered)
            if product["price"] and product["price"]["source"] == "openprices" and remembered:
                product["price"]["count"] = remembered.get("count")
            total: float | None = 0.0 if product["count"] else None
            for count, pack_price in value_parts.get(product["key"], []):
                price = price_of(pack_price or {}, remembered)
                if price is None:
                    total = None
                    break
                total += count * price["price"]
            product["value"] = round(total, 2) if total is not None else None
            # 6.11 (Block 60): group, size per piece, total amount, unit price, amount per tap
            if group := stock.group_of(product["name"]):
                product["group"] = group
            measured = product.pop("measured", None)
            if measured and len(measured) == 1 and not stock.size_of(product["name"], product.get("package")):
                # 7.9.1: only packs with their own amount – that is the total
                unit, amount = next(iter(measured.items()))
                product["amount"] = amount
                product["size"] = {"amount": round(amount / max(1, product["count"]), 1), "unit": unit, "source": "packs"}
            if size := stock.size_of(product["name"], product.get("package")):
                product["size"] = size
                product["amount"] = round(product["count"] * size["amount"], 1)
                if product.get("price") and (per := unit_price(product["price"]["price"], size, product["pack_size"])):
                    product["unit_price"] = per
                for row in product.get("store_prices") or []:
                    if per := unit_price(row.get("price"), size, product["pack_size"]):
                        row["unit_price"] = per
            if step := stock.step_of(product["name"]):
                product["step"] = step
            # 7.15 (#404): the total with what is left of opened packs; the minimum by amount
            amounts = product.pop("_amounts", None) or []
            if amounts and all(amounts) and len({a[1] for a in amounts}) == 1:
                product["amount"] = round(sum(a[0] for a in amounts), 1)
                if product.pop("_left", False):
                    product["amount_left"] = True  # an opened pack counts with what is left (≈)
            product.pop("_left", None)
            size = product.get("size")
            product["usage"] = usage = stock.usage_of(
                product["key"], takes_by_key.get(product["key"], []), product["count"],
                product.get("amount") if product["count"] else 0, size if size and size.get("source") != "packs" else None,
            )
            product["suggested_min"] = suggested_minimum(usage["per_week"] if usage else None, lead)
            if usage and usage.get("amount_per_week"):  # 7.19 (#432): also as a minimum by amount
                product["suggested_min_amount"] = math.ceil(usage["amount_per_week"] / 7 * lead / 10) * 10
            if limit := stock.min_amounts.get(product["key"]):
                product["min_amount"] = limit["amount"]
                if product.get("amount") is not None or not product["count"]:
                    product["low"] = product["low"] or float(product.get("amount") or 0) < float(limit["amount"])
            if conversions := stock.conversions.get(product["key"]):
                product["conversions"] = conversions
        product.pop("_amounts", None)
        product.pop("_left", None)
        rows.append(product)
    rows.sort(key=lambda p: p["name"].casefold())
    from .pictures import apply_pictures  # noqa: PLC0415 - 6.24 (#309)
    from .shelf_life import is_use_by  # noqa: PLC0415

    for product in rows:  # 6.25 (#250): use-by date by the shelf-life table (the product view can change it)
        if product.get("kind", KIND_PACK) not in (KIND_HOUSEHOLD, "medicine", "voucher"):
            product["use_by_table"] = is_use_by(product["name"], hass.config.language or "de")

    return apply_pictures(hass, rows)


def shopping_text(product: dict[str, Any], with_details: bool, packs: int | None = None, language: str = "en") -> str:
    """Entry for the shopping list; household items with a pack size name the number of packs."""
    parts = [str(product[k]).strip() for k in ("brand", "package") if str(product.get(k) or "").strip()] if with_details else []
    if packs and int(product.get("pack_size") or 1) > 1:
        de = language.lower().startswith("de")
        parts.append(f"{packs} {('Packung' if packs == 1 else 'Packungen') if de else ('pack' if packs == 1 else 'packs')}")
    return f"{product['name']} ({', '.join(parts)})" if parts else product["name"]


def _shopping_entry(hass: HomeAssistant, product: dict[str, Any], minimum: int, count: int, with_details: bool) -> tuple[str, int]:
    """(text, number to buy): packs for household items with a pack size, otherwise the missing count."""
    from .household import packs_needed  # noqa: PLC0415 - avoids an import cycle

    size = int(product.get("pack_size") or 1)
    if size > 1:  # 6.11 (#255): also food, e.g. a crate of 6 bottles
        packs = packs_needed(minimum, count, size)
        return shopping_text(product, with_details, packs, hass.config.language or "en"), packs
    return shopping_text(product, with_details), max(1, minimum - count)


_TRACKED_PRODUCT = ("brand", "package", "pack_size", "piece")


def running_low(hass: HomeAssistant, stock: Stock, include_snoozed: bool = False) -> list[dict[str, Any]]:
    """Products with a minimum stock that will soon fall below it according to the forecast (not below yet).

    "Soon" = lasts at most the lead time for the minimum stock. Only with enough takes (forecast).
    """
    lead = int(getattr(hass.data.get(DOMAIN, {}).get("estimator"), "stock_lead_days", 7) or 7)
    today = dt_util.now().date().isoformat()
    out = []
    for product in stock_overview(hass, stock.minimums, stock):
        usage = product.get("usage")
        if not product["min"] or product["low"] or not product["count"] or not usage or usage.get("lasts_days") is None:
            continue
        if usage["lasts_days"] > lead:
            continue
        if not include_snoozed and stock.reorder_snoozed.get(product["key"], "") > today:
            continue
        out.append(
            {
                "key": product["key"],
                "name": product["name"],
                "count": product["count"],
                "min": product["min"],
                "lasts_days": usage["lasts_days"],
                "brand": product["brand"],
                "package": product["package"],
                "kind": product.get("kind") or KIND_PACK,
                "piece": product.get("piece"),
            }
        )
    out.sort(key=lambda p: p["lasts_days"])
    return out


async def async_check_running_low(hass: HomeAssistant, content: str | None = None) -> list[dict[str, Any]]:
    """Report products newly "running low" (event `larder_running_low`, once per product) and, if set,
    put them on the shopping list right away. Products that last again are reset."""
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    if stock is None:
        return []
    estimator = await async_get_estimator(hass)
    low = running_low(hass, stock, include_snoozed=True)
    keys = {p["key"] for p in low}
    new = [p for p in low if p["key"] not in stock.reorder_notified and (content is None or p["key"] == product_key(content))]
    notified = [k for k in stock.reorder_notified if k in keys] + [p["key"] for p in new]
    if notified != stock.reorder_notified:
        stock.reorder_notified = notified
        stock._save()  # noqa: SLF001
    de = (hass.config.language or "en").lower().startswith("de")
    for product in new:
        days = product["lasts_days"]
        message = (
            f"{product['name']}: noch {product['count']}, reicht ca. {days} {'Tag' if days == 1 else 'Tage'}."
            if de
            else f"{product['name']}: {product['count']} left, lasts about {days} {'day' if days == 1 else 'days'}."
        )
        hass.bus.async_fire(
            EVENT_RUNNING_LOW,
            {
                **{k: product[k] for k in ("name", "count", "min", "lasts_days", "brand", "package")},
                "title": "🛒 Bald leer" if de else "🛒 Running low",
                "message": message,
            },
        )
        if getattr(estimator, "reorder_shopping", False) and shopping_list_for(hass, product["name"], product.get("kind")):
            await async_shop_product(hass, product["name"])
    return new


async def async_shop_product(hass: HomeAssistant, content: str) -> tuple[bool, str]:
    """Put a product of the stock (with brand and package) on the shopping list and remember it for "bought"."""
    estimator = await async_get_estimator(hass)
    stock = await async_get_stock(hass)
    key = product_key(content)
    product = next((p for p in stock_overview(hass, stock.minimums) if p["key"] == key), None) or {"name": content}
    product = {**(stock.minimums.get(key, {}).get("product") or {}), **{k: v for k, v in product.items() if v}}
    todo = shopping_list_for(hass, product["name"], product.get("kind"))
    if not todo:
        raise HomeAssistantError("no shopping list chosen in the settings")
    text, buy = _shopping_entry(
        hass, product, int(product.get("min") or 1), int(product.get("count") or 0), getattr(estimator, "shopping_details", True)
    )
    added = await async_add_to_shopping_list(hass, todo, text)
    if added:
        places = product.get("places") or []
        stock.track(text, {
            "content": product["name"],
            "product": {k: product[k] for k in _TRACKED_PRODUCT if product.get(k) and product[k] != 1},
            "kind": product.get("kind") or KIND_PACK,
            "area_id": places[0].get("area_id") if places else None,
            "compartment": places[0].get("compartment", "") if places else "",
            "count": buy,
            "source": "minimum",
        }, todo)
    return added, text


async def async_check_auto_reorder(hass: HomeAssistant) -> list[str]:
    """Buy again by consumption (5.2, #128): products switched on that run out within the lead time (forecast)
    go onto their shopping list before the minimum stock is reached – once until they were bought."""
    stock = await async_get_stock(hass)
    lead = int(getattr(hass.data.get(DOMAIN, {}).get("estimator"), "stock_lead_days", 7) or 7)
    today = dt_util.now().date()
    on_list = {product_key(info.get("content")) for info in stock.tracked.values()}
    added: list[str] = []
    for product in stock_overview(hass, stock.minimums, stock):
        info = stock.auto_reorder.get(product["key"])
        usage = product.get("usage")
        if info is None or not usage or usage.get("lasts_days") is None or usage["lasts_days"] > lead:
            continue
        if product["key"] in on_list or product["low"]:
            continue  # already on the list, or the minimum stock takes care of it
        last = info.get("last")
        if last and (today - date.fromisoformat(last)).days < lead:
            continue
        try:
            ok, text = await async_shop_product(hass, product["name"])
        except HomeAssistantError:
            continue
        info["last"] = today.isoformat()
        if ok:
            added.append(text)
            hass.bus.async_fire(EVENT_AUTO_REORDER, {"name": product["name"], "item": text, "lasts_days": usage["lasts_days"]})
    if added:
        stock.save_now()
    return added


def groups_overview(stock: Stock, products: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """#254: every group with its total, members and own minimum stock, alphabetically."""
    rows: dict[str, dict[str, Any]] = {}

    def row(name: str) -> dict[str, Any]:
        key = product_key(name)
        info = stock.group_minimums.get(key) or {}
        return rows.setdefault(key, {"key": key, "name": name, "count": 0, "members": [], "min": int(info.get("min") or 0)})

    for name in stock.groups.values():
        row(name)
    for product in products:
        if group := product.get("group"):
            target = row(group)
            target["count"] += product["count"]
            target["members"].append({"name": product["name"], "count": product["count"]})
    for target in rows.values():
        target["members"].sort(key=lambda m: m["name"].casefold())
        target["low"] = target["min"] > 0 and target["count"] < target["min"]
    return sorted(rows.values(), key=lambda r: r["name"].casefold())


async def async_check_group(hass: HomeAssistant, content: str | None, exclude: set[str] | None = None) -> bool:
    """#254: the group of a product below its own minimum: the group name onto the shopping list.

    Not when a member (or the group) is on the list already; True if added.
    """
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    group = stock.group_of(content) if stock is not None else None
    key = product_key(group)
    if not group or key not in stock.group_minimums:
        return False
    minimum = int(stock.group_minimums[key]["min"])
    count = sum(item["count"] for item in pack_entries(hass, exclude) if product_key(stock.group_of(item["content"])) == key)
    if count >= minimum:
        return False
    if any(product_key(stock.group_of(info.get("content"))) == key for info in stock.tracked.values()):
        return False
    todo = shopping_list_for(hass, group, KIND_PACK)
    if not todo:
        return False
    added = await async_add_to_shopping_list(hass, todo, group)
    if added:
        stock.track(group, {"content": group, "product": {}, "kind": KIND_PACK, "count": max(1, minimum - count), "source": "group_minimum"}, todo)
    return added


async def async_check_stock(hass: HomeAssistant, content: str | None, exclude: set[str] | None = None) -> bool:
    """Stock of a product below the minimum: onto the shopping list (not twice). True if added.

    6.11 (#254): also checks the own minimum of the product's group.
    """
    own = await _async_check_own_minimum(hass, content, exclude)
    group = await async_check_group(hass, content, exclude)
    return own or group


async def _async_check_own_minimum(hass: HomeAssistant, content: str | None, exclude: set[str] | None = None) -> bool:
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    key = product_key(content)
    if stock is None or not key or key not in stock.minimums:
        return False
    estimator = await async_get_estimator(hass)
    count, product = 0, {"name": stock.minimums[key].get("name") or content, "brand": None, "package": None}
    seen = False
    for item in pack_entries(hass, exclude):
        if product_key(item["content"]) == key:
            seen = True
            count += item["count"]
            product["brand"] = product["brand"] or item["brand"]
            product["package"] = product["package"] or item["package"]
            product["kind"] = item["kind"]
            product["pack_size"] = item["pack_size"]
            product["piece"] = item["piece"]
    if not seen:
        # nothing left: last known brand, package, kind and pack size
        product.update({k: v for k, v in (stock.minimums[key].get("product") or {}).items() if v})
    if count >= stock.minimums[key]["min"]:
        return False
    todo = shopping_list_for(hass, product["name"], product.get("kind"))
    if not todo:
        return False
    text, buy = _shopping_entry(hass, product, stock.minimums[key]["min"], count, getattr(estimator, "shopping_details", True))
    added = await async_add_to_shopping_list(hass, todo, text)
    if added:
        place = next((p for p in stock_overview(hass, stock.minimums) if p["key"] == key), {}).get("places") or []
        stock.track(
            text,
            {
                "content": product["name"],
                "product": {k: product[k] for k in _TRACKED_PRODUCT if product.get(k) and product[k] != 1},
                "kind": product.get("kind") or KIND_PACK,
                "area_id": place[0].get("area_id") if place else None,
                "compartment": place[0].get("compartment", "") if place else "",
                "count": buy,
                "source": "minimum",
            },
            todo,
        )
    return added


# ---------- Splitting / moving ----------


async def _async_relocate(hass: HomeAssistant, cc: str, area_id: str | None, compartment: str) -> None:
    """Put an entry into another area and another compartment."""
    registry = dr.async_get(hass)
    device = device_of(hass, cc)
    if device is not None:
        registry.async_update_device(device.id, area_id=area_id or None)
    comp_id = er.async_get(hass).async_get_entity_id("text", DOMAIN, f"{cc}_compartment")
    if comp_id:
        await hass.services.async_call("text", "set_value", {"entity_id": comp_id, "value": (compartment or "").strip()}, blocking=True)


async def async_open_pack(hass: HomeAssistant, cc: str, area_id: str | None = None, compartment: str | None = None) -> dict[str, Any]:
    """6.16 (#262): one booking in the journal; see `_async_open_pack`."""
    from .journal import journal_scope  # noqa: PLC0415 - avoids an import cycle

    with journal_scope("opened"):
        return await _async_open_pack(hass, cc, area_id, compartment)


async def _async_open_pack(hass: HomeAssistant, cc: str, area_id: str | None = None, compartment: str | None = None) -> dict[str, Any]:
    """Open a pack: split one off if there are several, mark as opened, date for opened goods.

    With `area_id` the opened pack goes there (e.g. ketchup into the fridge). The date is estimated for the
    new place (table/AI), else "shelf life after opening" of the settings applies; at most the
    printed date.
    """
    from .disposable import async_create_items  # noqa: PLC0415 - avoids an import cycle

    entries = {e.data.get(CONF_CC): e for e in hass.config_entries.async_loaded_entries(DOMAIN)}
    entry = entries.get(cc)
    source = next((p for p in pack_entries(hass) if p["cc"] == cc), None)
    kind = kind_of(entry) if entry is not None else None
    if kind not in PACK_KINDS or source is None or source["opened"]:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="open_invalid")
    target_area = source["area_id"] if area_id is None else (area_id or None)
    target_comp = source["compartment"] if compartment is None else compartment.strip()
    today = dt_util.now().date().isoformat()
    ents = entry.runtime_data.resettable
    product = {**ents["content"].product, "opened": today}
    if source["count"] > 1:
        item: dict[str, Any] = {"content": source["content"], "quantity": 1, "unit": "pieces", "product": product}
        if source["best_before"]:
            item["best_before"] = date.fromisoformat(source["best_before"])
        created = await async_create_items(hass, kind, [item], target_area, target_comp)
        quiet = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_QUIET, set())
        quiet.add(cc)  # opening is not consumption (yet)
        await ents["portions"].async_set_native_value(float(source["count"] - 1))
        quiet.discard(cc)
        opened_cc = created[0]["cc"]
    else:
        await ents["content"].async_set_product(product)
        if (target_area, target_comp) != (source["area_id"], source["compartment"]):
            await _async_relocate(hass, cc, target_area, target_comp)
        opened_cc = cc
    target = entries.get(opened_cc) or next(e for e in hass.config_entries.async_loaded_entries(DOMAIN) if e.data.get(CONF_CC) == opened_cc)
    best_entity = target.runtime_data.resettable["best_before"]
    printed: date | None = best_entity.native_value
    best: date | None = None
    if kind in NON_FOOD_KINDS:
        # cosmetics and medicines: the period after opening of the product (PAO, months), else the printed date
        months = float(product.get("pao") or 0)
        if months > 0:
            best = dt_util.now().date() + timedelta(days=round(months * 30.44))
            if printed is not None and printed < best:
                best = printed
            await best_entity.async_set_value(best)
        else:
            best = printed
        device = device_of(hass, opened_cc)
        return {"device_id": device.id if device else None, "best_before": best.isoformat() if best else None, "split": opened_cc != cc}
    from .date import in_leisure  # noqa: PLC0415 - avoids an import cycle

    if in_leisure(hass, opened_cc):  # 7.25 (#471): no date is made up in Genuss / Hobby areas
        device = device_of(hass, opened_cc)
        return {"device_id": device.id if device else None, "best_before": printed.isoformat() if printed else None, "split": opened_cc != cc}
    # 5.5: shelf life after opening of the product (table from USDA FoodKeeper → AI → setting)
    days, _info = await best_entity.async_opened_days()
    best = dt_util.now().date() + timedelta(days=days)
    if printed is not None and printed < best:
        best = printed
    await best_entity.async_set_value(best)
    device = device_of(hass, opened_cc)
    return {"device_id": device.id if device else None, "best_before": best.isoformat() if best else None, "split": opened_cc != cc}


async def async_move_packs(
    hass: HomeAssistant, cc: str, count: int, area_id: str | None, compartment: str
) -> dict[str, Any]:
    """6.16 (#262): one booking in the journal; see `_async_move_packs`."""
    from .journal import journal_scope  # noqa: PLC0415 - avoids an import cycle

    with journal_scope("moved"):
        return await _async_move_packs(hass, cc, count, area_id, compartment)


async def _async_move_packs(
    hass: HomeAssistant, cc: str, count: int, area_id: str | None, compartment: str
) -> dict[str, Any]:
    """Bring `count` packs of an entry to another place (area and compartment)."""
    from .disposable import async_create_items, async_dispose  # noqa: PLC0415 - avoids an import cycle

    entries = {e.data.get(CONF_CC): e for e in hass.config_entries.async_loaded_entries(DOMAIN)}
    entry = entries.get(cc)
    if entry is None or kind_of(entry) not in (*PACK_KINDS, KIND_BAG):
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    if area_id and ar.async_get(hass).async_get_area(area_id) is None:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    if kind_of(entry) == KIND_BAG:
        # bags always move as a whole (stocktake: "elsewhere"), nothing is merged
        await _async_relocate(hass, cc, area_id, compartment)
        device = device_of(hass, cc)
        return {"moved": 1, "merged": False, "device_id": device.id if device else None}
    source = next((p for p in pack_entries(hass) if p["cc"] == cc), None)
    if source is None:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    compartment = (compartment or "").strip()
    count = max(1, min(int(count), source["count"]))
    quiet: set[str] = hass.data.setdefault(DOMAIN, {}).setdefault(DATA_QUIET, set())
    if (source["area_id"] or None) == (area_id or None) and source["compartment"] == compartment:
        return {"moved": 0, "merged": False, "device_id": source["device_id"]}
    ents = entry.runtime_data.resettable
    # target: the same goods with the same date already there? Then merge.
    target = next(
        (
            p
            for p in pack_entries(hass, {cc})
            if product_key(p["content"]) == product_key(source["content"])
            and p["best_before"] == source["best_before"]
            and (p["area_id"] or None) == (area_id or None)
            and p["compartment"] == compartment
            # 7.23.2: an amount (counted in g / ml, or the rest of an opened pack) would be lost in "2 pieces"
            and not any(x.get("measured") or x.get("left") for x in (p, source))
        ),
        None,
    )
    all_of_them = count >= source["count"]
    if target is not None:
        target_entry = entries[target["cc"]]
        await target_entry.runtime_data.resettable["portions"].async_set_native_value(float(target["count"] + count))
        await target_entry.runtime_data.resettable["unit"].async_select_option("pieces")
        if all_of_them:
            await async_dispose(hass, entry.entry_id, remember=False)
        else:
            quiet.add(cc)  # rearranging is not consumption
            await ents["portions"].async_set_native_value(float(source["count"] - count))
            quiet.discard(cc)
        return {"moved": count, "merged": True, "device_id": target["device_id"]}
    if all_of_them:
        await _async_relocate(hass, cc, area_id, compartment)
        return {"moved": count, "merged": False, "device_id": source["device_id"]}
    item: dict[str, Any] = {
        "content": source["content"],
        "quantity": count,
        "unit": "pieces",
        "product": ents["content"].product,
    }
    if source["best_before"]:
        item["best_before"] = date.fromisoformat(source["best_before"])
    created = await async_create_items(hass, kind_of(entry), [item], area_id, compartment)
    quiet.add(cc)
    await ents["portions"].async_set_native_value(float(source["count"] - count))
    quiet.discard(cc)
    return {"moved": count, "merged": False, "device_id": created[0]["device_id"]}


# ---------- Again …? ----------


def build_cook_again(
    records: list[dict[str, Any]], present: set[str], snoozed: dict[str, str], today: date | None = None
) -> list[dict[str, Any]]:
    """Eaten often (at least AGAIN_MIN× in AGAIN_DAYS days) but currently in no container and no pack."""
    from .shelf_life import split_items  # noqa: PLC0415

    today = today or dt_util.now().date()
    since = today - timedelta(days=AGAIN_DAYS)
    counts: dict[str, dict[str, Any]] = {}
    for record in records:
        if record.get("outcome") != "eaten" or record.get("kind") in NON_FOOD_KINDS:
            continue
        parsed = dt_util.parse_datetime(record.get("emptied") or "")
        day = dt_util.as_local(parsed).date() if parsed else None
        if day is None or day <= since:
            continue
        for part in split_items(record.get("content") or ""):
            key = product_key(part)
            info = counts.setdefault(key, {"content": part, "count": 0, "last": day})
            info["count"] += 1
            info["last"] = max(info["last"], day)
    out = [
        {"key": k, "content": v["content"], "count": v["count"], "last": v["last"].isoformat()}
        for k, v in counts.items()
        if v["count"] >= AGAIN_MIN and k not in present and snoozed.get(k, "") <= today.isoformat()
    ]
    out.sort(key=lambda s: (-s["count"], s["last"]))
    return out[:AGAIN_MAX]


def present_products(hass: HomeAssistant) -> set[str]:
    from .expiry import collect_expiring  # noqa: PLC0415
    from .shelf_life import split_items  # noqa: PLC0415

    keys: set[str] = set()
    for item in collect_expiring(hass, days=None, include_expired=True, include_undated=True, leisure=True):
        for part in split_items(item.get("content") or ""):
            keys.add(product_key(part))
    return keys


async def async_cook_again(hass: HomeAssistant) -> list[dict[str, Any]]:
    from .history import async_get_history  # noqa: PLC0415

    stock = await async_get_stock(hass)
    history = await async_get_history(hass)
    return build_cook_again(history.records, present_products(hass), stock.snoozed)


async def _async_fill_open_prices(hass: HomeAssistant, stock: Stock, products: list[dict[str, Any]]) -> None:
    changed = False
    for product in products:
        try:
            result = await async_open_prices(hass, product["ean"])
        except Exception:  # noqa: BLE001 - background: a missing estimate must not disturb anything
            _LOGGER.debug("Open Prices für %s fehlgeschlagen", product["ean"], exc_info=True)
            continue
        if result:
            stock.remember_price(product["name"], result["price"], "openprices")
            if product["key"] in stock.prices:
                stock.prices[product["key"]]["count"] = result["count"]
            changed = True
    if changed:
        async_dispatcher_send(hass, SIGNAL_STOCK_CHANGED)


# ---------- Strichcode ----------


async def async_find_by_code(hass: HomeAssistant, code: str, content: str | None = None) -> dict[str, Any]:
    """Packs for a barcode (by the EAN, else by the product name), earliest date first.

    5.0 (search, #118): with `content` the packs of that product, without a barcode.
    """
    from .gs1 import parse_gs1  # noqa: PLC0415
    from .product import async_lookup  # noqa: PLC0415 - avoids an import cycle

    # 6.18 (#301): a GS1 2D code carries the GTIN (and the date) – the product is found by its EAN
    digits = gs1["gtin"] if (gs1 := parse_gs1(code)) else "".join(ch for ch in code if ch.isdigit())
    packs = pack_entries(hass)
    found = [p for p in packs if digits and str(p.get("ean") or "") == digits]
    if content:
        found = [p for p in packs if product_key(p["content"]) == product_key(content)]
        digits = ""
    lookup: dict[str, Any] = {}
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    own = stock.ean_names.get(digits) if stock is not None and digits else None
    if not found and own:
        # created with this barcode before (possibly renamed): by the own name
        found = [p for p in packs if product_key(p["content"]) == product_key(own)]
    if not found and digits:
        lookup = await async_lookup(hass, digits)
        if lookup.get("found"):
            key = product_key(lookup["name"])
            found = [p for p in packs if product_key(p["content"]) == key]
    # opened ones first, then the earliest date
    found.sort(key=lambda p: (not p["opened"], p["best_before"] or "9999", str(p["area"] or "￿").casefold(), p["compartment"].casefold()))
    name = found[0]["content"] if found else own or lookup.get("name") or content
    product = None if found else (lookup.get("product") if lookup.get("found") else None)
    return {
        "code": digits,
        "name": name,
        "entries": [
            {k: p[k] for k in ("device_id", "area", "area_id", "compartment", "count", "best_before", "opened", "kind")}
            for p in found
        ],
        # unknown in the stock: data for "add as a pack"
        "product": product,
        # found: what "＋ New pack" is prefilled with (product data, kind and where it already is)
        "known": _known_product(found, digits) if found else None,
        # food, beauty, product or petfood: anything but food is offered as a household item
        "product_type": lookup.get("product_type") if lookup.get("found") else None,
        "error": lookup.get("error"),
    }


def _known_product(found: list[dict[str, Any]], code: str) -> dict[str, Any]:
    first = found[0]

    def value(key: str) -> Any:
        return next((p[key] for p in found if p.get(key)), None)

    product = {k: v for k in ("brand", "package", "piece", "price", "image") if (v := value(k))}
    if (size := max(p.get("pack_size", 1) for p in found)) > 1:
        product["pack_size"] = size
    ean = next((p["ean"] for p in found if p.get("ean")), None) or (code if len(code) >= 8 else None)
    if ean:
        product["ean"] = ean
    # the place where most of it already is
    place = max(found, key=lambda p: p["count"])
    return {
        "content": first["content"],
        "kind": first["kind"],
        "product": product,
        "area_id": place.get("area_id"),
        "compartment": place.get("compartment", ""),
    }


async def async_take_one(hass: HomeAssistant, cc: str, outcome: str, amount: int | None = None) -> dict[str, Any]:
    """6.16 (#262): one booking in the journal; see `_async_take_one`."""
    from .journal import journal_scope  # noqa: PLC0415 - avoids an import cycle

    with journal_scope(outcome):
        return await _async_take_one(hass, cc, outcome, amount)


async def _async_take_one(hass: HomeAssistant, cc: str, outcome: str, amount: int | None = None) -> dict[str, Any]:
    """Take one pack (or one piece of a household item): used up ("eaten") or thrown away ("thrown").

    6.11 (#257): without `amount` the product's amount per tap (else one).

    Both count as consumption (the stock goes down either way). Thrown away also gets a history entry for this
    one pack, so statistics and the value thrown away include it; the last one empties the entry as usual.
    """
    from .history import async_get_history, build_record  # noqa: PLC0415 - avoids an import cycle

    entry = entry_of(hass, cc)
    source = next((p for p in pack_entries(hass) if p["cc"] == cc), None)
    if entry is None or source is None:
        raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    history = await async_get_history(hass)
    stock = hass.data.get(DOMAIN, {}).get(DATA_STOCK)
    step = amount or (stock.step_of(source["content"]) if stock is not None else None) or 1
    step = max(1, int(round(step)))
    if source["count"] <= step:
        button = er.async_get(hass).async_get_entity_id("button", DOMAIN, f"{cc}_empty_container")
        history.set_pending(cc, outcome)
        try:
            await hass.services.async_call("button", "press", {"entity_id": button}, blocking=True)
        finally:
            history.pop_pending(cc)
        return {"left": 0}
    if outcome == "thrown":
        product = {k: source[k] for k in ("brand", "package", "ean", "price") if source.get(k)}
        history.add(
            build_record(
                cc=cc,
                name=entry.title,
                content=source["content"],
                quantity=step,
                unit="pieces",
                area=source["area"],
                filled_at=None,
                best_before=source["best_before"],
                outcome="thrown",
                compartment=source["compartment"],
                product=product,
                kind=source["kind"],
            )
        )
    await entry.runtime_data.resettable["portions"].async_set_native_value(float(source["count"] - step))
    return {"left": source["count"] - step, **({"taken": step} if step != 1 else {})}


async def async_put_away(
    hass: HomeAssistant, code: str, content: str | None = None, packs: int = 1, best_before: str | None = None, read: str | None = None
) -> dict[str, Any]:
    """Put one bought product away by its barcode (#96).

    Known product: one pack more at its usual place (where most of it is). It joins an entry there without a
    best-before date, else a new entry is made (price and date can be added right away, 5.0). The matching
    shopping list item is ticked off. Household items
    get a whole pack (pieces per pack). Bought items of the product on the start page are taken care of.
    Unknown: nothing is made, the dashboard collects it (with the name from the product databases).
    """

    from .gs1 import parse_gs1  # noqa: PLC0415

    # 6.18 (#301): a GS1 2D code (DataMatrix, Digital Link) brings the best-before date along
    gs1 = parse_gs1(code) if code and not content else None
    if best_before and not (gs1 and gs1.get("best_before")):
        # 7.12 (#422): the printed date read on the photo of the shopping
        gs1 = {**(gs1 or {"gtin": code}), "best_before": best_before}
    found = await async_find_by_code(hass, code, content)
    known = found.get("known")
    if not known:
        unknown = {"status": "unknown", **{k: found.get(k) for k in ("code", "name", "product", "product_type")}}
        if gs1:
            if gs1.get("gtin"):
                unknown["code"] = gs1["gtin"]
            if gs1.get("best_before"):
                unknown["best_before"] = gs1["best_before"]
        if read:
            unknown["best_before_read"] = read
        return unknown
    from .shopping_mode import async_shopping_details, async_tick_off  # noqa: PLC0415 - avoids an import cycle

    result = await async_add_known(hass, known, packs, read=read)
    if gs1 and gs1.get("best_before") and known["kind"] != KIND_HOUSEHOLD:
        details = await async_shopping_details(hass, result["device_id"], result.get("added") or 1, None, date.fromisoformat(gs1["best_before"]))
        result.update({"device_id": details.get("device_id", result["device_id"]), "best_before": gs1["best_before"], "date_scanned": True})
        result.pop("suggest", None)
    # 5.0 (#120): like the shopping mode and the receipt, the shopping list item is ticked off
    result["ticked"] = await async_tick_off(hass, [known["content"]])
    return result


def _measured_size(hass: HomeAssistant, key: str, kind: str) -> tuple[int, str] | None:
    """7.23.2: the size of a full pack of a product counted in g / ml, when one in stock knows it."""
    from .weights import summary  # noqa: PLC0415 - avoids an import cycle

    stock = hass.data.get(DOMAIN, {}).get("stock")
    for pack in pack_entries(hass):
        if product_key(pack["content"]) != key or pack["kind"] != kind or not (measured := pack.get("measured")):
            continue
        weights = summary(pack, stock=stock, content=pack["content"], kind=kind, cc=pack["cc"], amount=(measured["amount"], measured["unit"]))
        if full := weights.get("full_net_grams"):
            return max(1, round(full)), "grams" if measured["unit"] == "g" else "milliliters"
    return None


async def async_add_known(hass: HomeAssistant, known: dict[str, Any], packs: int = 1, fixed_place: bool = False, read: str | None = None) -> dict[str, Any]:
    """`packs` packs of a known product more, at its usual place (put away, shopping mode).

    6.21 (#304): `fixed_place` keeps the area and compartment of `known` (an action that names the place).
    """
    from .disposable import async_create_items  # noqa: PLC0415 - avoids an import cycle
    from .place_suggest import async_suggest_place  # noqa: PLC0415 - avoids an import cycle

    key = product_key(known["content"])
    area_id, compartment = known.get("area_id"), known.get("compartment") or ""
    # 6.13 (#273): the group first, then where most closed packs of it are (an opened jar elsewhere does not count)
    suggestion = None if fixed_place else await async_suggest_place(hass, known["content"])
    if suggestion and suggestion.get("reason") in ("group", "same") and suggestion.get("area_id"):
        area_id, compartment = suggestion["area_id"], suggestion.get("compartment") or ""
    packs = max(1, int(packs or 1))
    size = int(known["product"].get("pack_size") or 1) * packs  # 6.11 (#255): pieces per pack for every kind
    target = next(
        (
            p for p in pack_entries(hass)
            if product_key(p["content"]) == key and p["kind"] == known["kind"] and not p["best_before"] and not p["opened"] and not p.get("measured")
            and (p["area_id"] or None) == (area_id or None) and p["compartment"] == compartment
        ),
        None,
    )
    if target is not None:
        entry = entry_of(hass, target["cc"])
        count = target["count"] + size
        await entry.runtime_data.resettable["portions"].async_set_native_value(float(count))
        device_id = target["device_id"]
    else:
        product = {k: v for k, v in known["product"].items() if k not in ("left", "start_amount", "opened")}
        item = {"content": known["content"], "quantity": size, "unit": "pieces", "product": product}
        items = [item]
        if full := _measured_size(hass, key, known["kind"]):
            # 7.23.2: the product is counted in g / ml – every new pack is one of its own with its full size
            items = [{**item, "quantity": full[0], "unit": full[1], "product": dict(product)} for _ in range(packs)]
            size = packs
        created = await async_create_items(hass, known["kind"], items, area_id, compartment)
        count, device_id = size, created[0]["device_id"]
    stock = await async_get_stock(hass)
    stock.dismiss_product(known["content"])
    stock.remember_recent(known["content"], known["kind"], known.get("product"), area_id, compartment)
    stock.log_put_away(device_id, known["content"], known["kind"], size, read)
    area = ar.async_get(hass).async_get_area(area_id) if area_id else None
    from .put_away_review import suggest_best_before  # noqa: PLC0415 - avoids an import cycle

    suggestion = suggest_best_before(hass, stock, known["content"], known["kind"], device_id)
    return {
        **({"suggest": suggestion} if suggestion else {}),
        "status": "added",
        "content": known["content"],
        "kind": known["kind"],
        "device_id": device_id,
        "area": area.name if area else None,
        "compartment": compartment,
        "count": count,
        "added": size,
        "new_entry": target is None,
    }


# ---------- WebSocket ----------


def _cc_of(hass: HomeAssistant, device_id: str) -> str | None:
    device = dr.async_get(hass).async_get(device_id)
    return larder_id(device)


def _without_areas(products: list[dict[str, Any]], hidden: set[str]) -> list[dict[str, Any]]:
    """The products without their places in these areas; a product that lay only there is left out."""
    out = []
    for product in products:
        places = product.get("places") or []
        kept = [p for p in places if p.get("area_id") not in hidden]
        if places and not kept:
            continue
        if len(kept) != len(places):
            product = {**product, "places": kept, "count": sum(int(p.get("count") or 0) for p in kept)}
            product.pop("value", None)
        out.append(product)
    return out


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/stock", vol.Optional("leisure"): bool})
@websocket_api.async_response
@journal_user
async def ws_stock(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    from .household import hidden_areas  # noqa: PLC0415

    stock = await async_get_stock(hass)
    estimator = await async_get_estimator(hass)
    products = stock_overview(hass, stock.minimums, stock)
    # 7.8.1 (#419): "Genuss / Hobby" only for those allowed and when asked for
    if hidden := hidden_areas(hass, connection.user, bool(msg.get("leisure"))):
        products = _without_areas(products, hidden)
    valued = [p["value"] for p in products if p.get("value")]
    connection.send_result(
        msg["id"],
        {
            "products": products,
            "shopping_list": any_list(hass),
            "value": round(sum(valued), 2) if valued else None,
            "valued": len(valued),
            "lead_days": estimator.stock_lead_days,
            "groups": groups_overview(stock, products),  # 6.11 (#254)
        },
    )
    # packs with a barcode but without a price: look them up in Open Prices in the background (at most 5 per call)
    missing = [p for p in products if p.get("ean") and p["count"] and not p.get("price") and p["key"] not in stock.prices][:5]
    if missing:
        hass.async_create_task(_async_fill_open_prices(hass, stock, missing), f"{DOMAIN}_open_prices")


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/stock_min",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("min"): vol.All(vol.Coerce(int), vol.Range(min=0, max=MAX_MIN)),
        # 6.28 (#323): watch a product that is not in stock yet (household items go onto their own list)
        vol.Optional("kind"): vol.In((KIND_PACK, KIND_HOUSEHOLD)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_stock_min(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    stock = await async_get_stock(hass)
    try:
        await stock.async_set_minimum(msg["content"], msg["min"], msg.get("kind"))
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "stock_failed", str(err))
        return
    connection.send_result(msg["id"], {"products": stock_overview(hass, stock.minimums, stock)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/auto_reorder",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("enabled"): bool,
    }
)
@websocket_api.async_response
@journal_user
async def ws_auto_reorder(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Switch "buy again by consumption" for a product on or off (5.2)."""
    stock = await async_get_stock(hass)
    stock.set_auto_reorder(msg["content"], msg["enabled"])
    added = await async_check_auto_reorder(hass) if msg["enabled"] else []
    connection.send_result(msg["id"], {"products": stock_overview(hass, stock.minimums, stock), "added": added})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/opened_after",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("days"): vol.Any(None, vol.All(int, vol.Range(min=0, max=1095))),
        vol.Optional("source", default="manual"): vol.In(("manual", "label")),
    }
)
@websocket_api.async_response
@journal_user
async def ws_opened_after(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Set or clear "use within … after opening" of one product (5.7, #154); 0/None clears it."""
    stock = await async_get_stock(hass)
    stock.set_opened_after(msg["content"], msg["days"] or None, msg["source"])
    connection.send_result(msg["id"], {"products": stock_overview(hass, stock.minimums, stock)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/storage_days",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        **{vol.Optional(place): vol.Any(None, vol.All(int, vol.Range(min=0, max=3650))) for place in STORAGE_PLACES},
    }
)
@websocket_api.async_response
@journal_user
async def ws_storage_days(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Own storage time of one product per place kind (5.8, #158); 0/None clears a place."""
    stock = await async_get_stock(hass)
    current = dict(stock.storage_days.get(product_key(msg["content"])) or {})
    current.update({place: msg[place] for place in STORAGE_PLACES if place in msg})
    stock.set_storage_days(msg["content"], {place: current.get(place) for place in STORAGE_PLACES})
    connection.send_result(msg["id"], {"products": stock_overview(hass, stock.minimums, stock)})


def stores_overview(stock: Stock) -> list[dict[str, Any]]:
    """Known stores (5.9) with the number of products priced there and their own order of sections."""
    counts: dict[str, int] = {}
    for prices in stock.store_prices.values():
        for skey in prices:
            counts[skey] = counts.get(skey, 0) + 1
    rows = [
        {"name": info["name"], "products": counts.get(skey, 0), **({"order": info["order"]} if info.get("order") else {})}
        for skey, info in stock.stores.items()
    ]
    return sorted(rows, key=lambda r: (-r["products"], r["name"].casefold()))


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/stores"})
@websocket_api.async_response
@journal_user
async def ws_stores(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], {"stores": stores_overview(await async_get_stock(hass))})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/store_save",
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=60)),
        vol.Optional("order"): vol.Any(None, [section_key]),
        vol.Optional("delete", default=False): bool,
    }
)
@websocket_api.async_response
@journal_user
async def ws_store_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Add a store, give it its own order of sections (None = the general order) or delete it (5.9, #140)."""
    stock = await async_get_stock(hass)
    skey = store_key(msg["name"])
    if msg["delete"]:
        stock.stores.pop(skey, None)
        for prices in stock.store_prices.values():
            prices.pop(skey, None)
    else:
        stock.learn_store(msg["name"])
        if "order" in msg:
            stock.stores[skey].pop("trips", None)  # 7.18 (#418): set by hand – learning starts anew
            if msg["order"]:
                stock.stores[skey]["order"] = list(dict.fromkeys(msg["order"]))
            else:
                stock.stores[skey].pop("order", None)
    stock._save()
    connection.send_result(msg["id"], {"stores": stores_overview(stock)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/stock_code",
        vol.Optional("code", default=""): str,
        vol.Optional("content"): vol.All(str, vol.Length(min=1, max=255)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_stock_code(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    connection.send_result(msg["id"], await async_find_by_code(hass, msg["code"], msg.get("content")))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/stock_code_link",
        vol.Required("code"): str,
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_stock_code_link(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Assign a barcode to a product in the stock (packs without EAN, e.g. created under another name)."""
    from .product import _content_entity  # noqa: PLC0415 - avoids an import cycle

    digits = "".join(ch for ch in msg["code"] if ch.isdigit())
    if len(digits) < 8:
        connection.send_error(msg["id"], "invalid_code", "not a barcode")
        return
    key = product_key(msg["content"])
    linked = 0
    for pack in pack_entries(hass):
        if product_key(pack["content"]) == key and pack.get("device_id"):
            entity = _content_entity(hass, pack["device_id"])
            if entity is not None:
                await entity.async_set_product({"ean": digits}, replace=False)
                linked += 1
    stock = await async_get_stock(hass)
    stock.remember_ean(digits, msg["content"])
    connection.send_result(msg["id"], {"linked": linked, **await async_find_by_code(hass, digits)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/bought"})
@websocket_api.async_response
@journal_user
async def ws_bought(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    stock = await async_get_stock(hass)
    await stock.async_poll()
    connection.send_result(msg["id"], {"items": list(reversed(stock.bought))})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/bought_dismiss", vol.Required("item_id"): str}
)
@websocket_api.async_response
@journal_user
async def ws_bought_dismiss(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    stock = await async_get_stock(hass)
    stock.dismiss(msg["item_id"])
    connection.send_result(msg["id"], {"items": list(reversed(stock.bought))})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pack_open", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("device_id"): str,
        vol.Optional("area_id"): vol.Any(str, None),
        vol.Optional("compartment"): vol.All(str, vol.Length(max=60)),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_pack_open(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    cc = _cc_of(hass, msg["device_id"])
    try:
        if not cc:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="open_invalid")
        result = await async_open_pack(hass, cc, msg.get("area_id", None) if "area_id" in msg else None, msg.get("compartment"))
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "open_failed", str(err))
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/stock_shop", vol.Optional("request_id"): REQUEST_ID, vol.Required("content"): vol.All(str, vol.Length(min=1, max=255))}
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_stock_shop(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Put a product of the stock (with brand and package) on the shopping list, e.g. from the stock card."""
    try:
        added, text = await async_shop_product(hass, msg["content"])
    except HomeAssistantError:
        connection.send_error(msg["id"], "no_shopping_list", "no shopping list chosen in the settings")
        return
    connection.send_result(msg["id"], {"added": added, "item": text})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/product_list",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("list"): vol.Any(None, vol.All(str, vol.Match(r"^todo\."))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_product_list(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Own shopping list for a product (from its card); without `list` back to the default list."""
    stock = await async_get_stock(hass)
    stock.set_list(msg["content"], msg.get("list"))
    connection.send_result(msg["id"], {"list": stock.lists.get(product_key(msg["content"]))})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pack_take", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("device_id"): str,
        vol.Optional("outcome", default="eaten"): vol.In(("eaten", "thrown")),
        vol.Optional("amount"): vol.All(vol.Coerce(int), vol.Range(min=1, max=999)),  # 6.11: else the amount per tap
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_pack_take(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """One pack used up or thrown away (barcode dialog, compartment view)."""
    cc = _cc_of(hass, msg["device_id"])
    try:
        if not cc:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
        result = await async_take_one(hass, cc, msg["outcome"], msg.get("amount"))
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "take_failed", str(err))
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/put_away",
        # 6.18 (#301): long enough for a GS1 Digital Link
        vol.Exclusive("code", "what"): vol.All(str, vol.Length(min=1, max=300)),
        vol.Exclusive("content", "what"): vol.All(str, vol.Length(min=1, max=255)),
        # 5.1 (#124): several packs of the product at once
        vol.Optional("packs", default=1): vol.All(int, vol.Range(min=1, max=50)),
        # 7.12 (#422): a best-before date read on the photo of the shopping
        vol.Optional("best_before"): vol.All(str, vol.Match(r"^\d{4}-\d{2}-\d{2}$")),
        # 7.19.2: read on a photo, not confirmed – offered as a suggestion instead of being entered
        vol.Optional("best_before_read"): vol.All(str, vol.Match(r"^\d{4}-\d{2}-\d{2}$")),
    }
)
@websocket_api.async_response
@journal_user
async def ws_put_away(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Put away after shopping: one scanned product (for everyone in the household, like adding packs)."""
    try:
        if not msg.get("code") and not msg.get("content"):
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
        result = await async_put_away(hass, msg.get("code", ""), msg.get("content"), msg["packs"], msg.get("best_before"), msg.get("best_before_read"))
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "put_away_failed", str(err))
        return
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/replace_interval",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("weeks"): vol.All(vol.Coerce(float), vol.Range(min=0, max=520)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_replace_interval(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Replacement interval of a product in weeks (0 = none)."""
    stock = await async_get_stock(hass)
    stock.set_interval(msg["content"], msg["weeks"] or None)
    connection.send_result(msg["id"], {"interval": stock.interval_info(msg["content"])})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/replaced", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("device_id"): str,
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_replaced(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Replaced: one piece is taken (from this entry, else the oldest of the product) and the interval starts again."""
    from .changes import async_replaced  # noqa: PLC0415

    user = connection.user
    res = await async_replaced(hass, msg["content"], by=user.name if user is not None else None, device_id=msg.get("device_id"))
    connection.send_result(msg["id"], res)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/product_section",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("section"): vol.Any(None, section_key),
    }
)
@websocket_api.async_response
@journal_user
async def ws_product_section(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Store section of a product (from its card); without `section` back to the suggestion."""
    stock = await async_get_stock(hass)
    stock.set_section(msg["content"], msg.get("section"))
    connection.send_result(msg["id"], {"section": section_of(hass, msg["content"])})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/sections"})
@websocket_api.async_response
@journal_user
async def ws_sections(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Order of the store sections (settings) and the own sections with their names (6.9)."""
    stock = await async_get_stock(hass)
    connection.send_result(msg["id"], {"order": section_order(hass), "own": dict(stock.own_sections)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/section_own",
        vol.Optional("key"): section_key,
        vol.Optional("name"): vol.All(str, vol.Length(min=1, max=40)),
        vol.Optional("delete", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_section_own(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """6.9 (#238): add, rename or delete an own store section (administrators)."""
    stock = await async_get_stock(hass)
    key = msg.get("key")
    try:
        if msg["delete"]:
            if key:
                stock.delete_own_section(key)
        elif msg.get("name") and msg["name"].strip():
            key = stock.save_own_section(msg["name"], key)
        else:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "section_failed", str(err))
        return
    connection.send_result(msg["id"], {"key": key, "order": section_order(hass), "own": dict(stock.own_sections)})


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/section_order", vol.Required("order"): [section_key]}
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_section_order(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Change the order of the store sections (administrators)."""
    estimator = await async_get_estimator(hass)
    await estimator.async_update_settings({CONF_SECTION_ORDER: msg["order"]})
    connection.send_result(msg["id"], {"order": section_order(hass)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/replace_due"})
@websocket_api.async_response
@journal_user
async def ws_replace_due(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    stock = await async_get_stock(hass)
    connection.send_result(msg["id"], {"items": stock.replace_due()})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/running_low"})
@websocket_api.async_response
@journal_user
async def ws_running_low(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    stock = await async_get_stock(hass)
    await async_get_estimator(hass)
    connection.send_result(msg["id"], {"items": running_low(hass, stock), "shopping_list": any_list(hass)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/running_low_action", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("action"): vol.In(("shop", "dismiss")),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_running_low_action(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """"Running low": put on the shopping list or hide (both hide it for a week)."""
    stock = await async_get_stock(hass)
    added = False
    if msg["action"] == "shop":
        try:
            added, _text = await async_shop_product(hass, msg["content"])
        except HomeAssistantError:
            connection.send_error(msg["id"], "no_shopping_list", "no shopping list chosen in the settings")
            return
    stock.snooze_reorder(msg["content"])
    connection.send_result(msg["id"], {"added": added, "items": running_low(hass, stock)})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/cook_again"})
@websocket_api.async_response
@journal_user
async def ws_cook_again(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    await async_get_estimator(hass)
    connection.send_result(msg["id"], {"items": await async_cook_again(hass), "shopping_list": any_list(hass)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/cook_again_action", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("action"): vol.In(("shop", "dismiss")),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_cook_again_action(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Put a suggestion on the shopping list or hide it (both hide it for a while)."""
    stock = await async_get_stock(hass)
    added = False
    if msg["action"] == "shop":
        await async_get_estimator(hass)
        todo = shopping_list_for(hass, msg["content"])
        if not todo:
            connection.send_error(msg["id"], "no_shopping_list", "no shopping list chosen in the settings")
            return
        added = await async_add_to_shopping_list(hass, todo, msg["content"])
    stock.snooze(msg["content"])
    connection.send_result(msg["id"], {"added": added, "items": await async_cook_again(hass)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pack_move", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("device_id"): str,
        vol.Required("count"): vol.All(vol.Coerce(int), vol.Range(min=1, max=9999)),
        vol.Optional("area_id"): vol.Any(str, None),
        vol.Optional("compartment", default=""): vol.All(str, vol.Length(max=60)),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_pack_move(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    cc = _cc_of(hass, msg["device_id"])
    try:
        if not cc:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
        result = await async_move_packs(hass, cc, msg["count"], msg.get("area_id"), msg["compartment"])
    except HomeAssistantError as err:
        connection.send_error(msg["id"], "move_failed", str(err))
        return
    connection.send_result(msg["id"], result)


@callback
# ---------- 6.11 (Block 60): groups, sizes, amount per tap ----------


def _stock_result(hass: HomeAssistant, stock: Stock) -> dict[str, Any]:
    products = stock_overview(hass, stock.minimums, stock)
    return {"products": products, "groups": groups_overview(stock, products)}


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/product_group",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("group"): vol.Any(None, vol.All(str, vol.Length(max=80))),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_product_group(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#254: put a product into a group by hand (without `group` out of it). Products stay separate."""
    stock = await async_get_stock(hass)
    stock.set_group(msg["content"], msg.get("group"))
    await async_check_group(hass, msg["content"])
    connection.send_result(msg["id"], _stock_result(hass, stock))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/group_min",
        vol.Required("group"): vol.All(str, vol.Length(min=1, max=80)),
        vol.Required("min"): vol.All(vol.Coerce(int), vol.Range(min=0, max=MAX_MIN)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_group_min(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#254: own minimum stock of a group (*at least 2 milk, any*)."""
    stock = await async_get_stock(hass)
    stock.set_group_minimum(msg["group"], msg["min"])
    await async_check_group(hass, msg["group"])
    connection.send_result(msg["id"], _stock_result(hass, stock))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/product_size",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("amount"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=100000))),
        vol.Optional("unit"): vol.Any(None, vol.In(SIZE_UNITS)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_product_size(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#255: own size of one piece (500 g, 1000 ml, 6 pcs); without `amount` read from the package size."""
    stock = await async_get_stock(hass)
    stock.set_size(msg["content"], msg.get("amount"), msg.get("unit"))
    connection.send_result(msg["id"], _stock_result(hass, stock))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/take_step", vol.Optional("request_id"): REQUEST_ID,
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Optional("step"): vol.Any(None, vol.All(vol.Coerce(float), vol.Range(min=0, max=10000))),
    }
)
@idempotent
@websocket_api.async_response
@journal_user
async def ws_take_step(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#257: how much −1 takes for a product; without `step` one portion or piece."""
    stock = await async_get_stock(hass)
    stock.set_step(msg["content"], msg.get("step"))
    connection.send_result(msg["id"], _stock_result(hass, stock))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/group_suggestion",
        vol.Required("key"): vol.All(str, vol.Length(min=1, max=80)),
        vol.Required("accept"): bool,
        vol.Optional("group"): vol.All(str, vol.Length(min=1, max=80)),
        vol.Optional("members", default=list): [vol.All(str, vol.Length(min=1, max=255))],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@journal_user
async def ws_group_suggestion(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """#269: a group suggestion confirmed (members into the group) or declined (never suggested again)."""
    stock = await async_get_stock(hass)
    if msg["accept"] and msg.get("group"):
        for name in msg["members"]:
            stock.set_group(name, msg["group"])
    else:
        stock.dismiss_group_suggestion(msg["key"])
    products = stock_overview(hass, stock.minimums, stock)
    connection.send_result(
        msg["id"], {"suggestions": stock.group_suggestions([p["name"] for p in products]), "groups": groups_overview(stock, products)}
    )


def async_setup_stock_websocket(hass: HomeAssistant) -> None:
    domain_data = hass.data.setdefault(DOMAIN, {})
    if domain_data.get(DATA_WS):
        return
    from .product_groups import async_setup_product_groups  # noqa: PLC0415 - avoids an import cycle

    async_setup_product_groups(hass)  # 7.20 (Block 108)
    websocket_api.async_register_command(hass, ws_stock)
    websocket_api.async_register_command(hass, ws_stock_min)
    websocket_api.async_register_command(hass, ws_auto_reorder)
    websocket_api.async_register_command(hass, ws_opened_after)
    websocket_api.async_register_command(hass, ws_storage_days)
    websocket_api.async_register_command(hass, ws_stores)
    websocket_api.async_register_command(hass, ws_store_save)
    websocket_api.async_register_command(hass, ws_pack_move)
    websocket_api.async_register_command(hass, ws_stock_code)
    websocket_api.async_register_command(hass, ws_stock_code_link)
    websocket_api.async_register_command(hass, ws_bought)
    websocket_api.async_register_command(hass, ws_bought_dismiss)
    websocket_api.async_register_command(hass, ws_cook_again)
    websocket_api.async_register_command(hass, ws_pack_open)
    websocket_api.async_register_command(hass, ws_stock_shop)
    websocket_api.async_register_command(hass, ws_cook_again_action)
    websocket_api.async_register_command(hass, ws_product_list)
    websocket_api.async_register_command(hass, ws_pack_take)
    websocket_api.async_register_command(hass, ws_put_away)
    websocket_api.async_register_command(hass, ws_replace_interval)
    websocket_api.async_register_command(hass, ws_replaced)
    websocket_api.async_register_command(hass, ws_replace_due)
    websocket_api.async_register_command(hass, ws_product_section)
    websocket_api.async_register_command(hass, ws_sections)
    websocket_api.async_register_command(hass, ws_section_order)
    websocket_api.async_register_command(hass, ws_section_own)
    websocket_api.async_register_command(hass, ws_running_low)
    websocket_api.async_register_command(hass, ws_running_low_action)
    for command in (ws_product_group, ws_group_min, ws_product_size, ws_take_step, ws_group_suggestion):
        websocket_api.async_register_command(hass, command)
    domain_data[DATA_WS] = True
