"""What Larder remembers about products (7.28: split off from stock.py): minimums, prices, takes, stores, sections …"""

from __future__ import annotations

from datetime import date, timedelta
import logging
import re
from typing import Any
import uuid

from homeassistant.const import EVENT_STATE_CHANGED
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import async_track_time_change
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .barcodes import Barcodes
from .changes import CHANGE_HISTORY, interval_detail, sensor_value
from .const import DATA_STOCK, DOMAIN, KIND_HOUSEHOLD, PACK_KINDS, PANEL_URL_PATH, SIGNAL_STOCK_CHANGED
from .consumption import forecast, forecast_amount
from .estimate import async_get_estimator
from .keys import product_key, store_key
from .price_log import PriceLog
from .product_units import SIZE_UNITS, group_suggestions, parse_size
from .sections import OWN_PREFIX, SECTIONS, is_section
from .shopping import shopping_list_for
from .singleton import async_singleton
from .stock_view import STORAGE_PLACES, pack_entries
from .storage_guard import load_guarded

_LOGGER = logging.getLogger(__name__)

DATA_WS = "stock_ws_registered"
STORAGE_KEY = f"{DOMAIN}.stock"
STORAGE_VERSION = 1
MAX_MIN = 999
TRACK_DAYS = 60  # Larder waits this long for an item on the shopping list to be ticked off
MAX_BOUGHT = 30
MAX_TAKES = 5000
MAX_TAKE_AGE = 400  # days (the longest forecast window is a year)
AGAIN_SNOOZE = 30  # "✕" hides a suggestion for this many days
REORDER_SNOOZE = 7  # "✕" at "Running low" hides a product for this many days
EVENT_REPLACE_DUE = f"{DOMAIN}_replace_due"
PRICE_HISTORY = 12
REPLACE_AHEAD = 7  # "replace soon": due within this many days
RECENT_MAX = 12
RECENT_PRODUCT_KEYS = ("brand", "package", "ean", "price", "pack_size", "piece", "kcal_100g", "kcal_portion", "nutri_score", "allergens", "table")
STRUCK_MAX = 20
PUT_AWAY_KEEP = 30  # 6.1: days the put-away log is kept
PUT_AWAY_MAX = 300
BUY_DAYS = 5  # 6.1: purchases per product used for the best-before suggestion


def _fill(known: dict[str, Any] | None, minimum: int, fill: int | None) -> dict[str, int]:
    """7.59 (#513): the target next to a minimum; only one above the minimum means something."""
    target = (known or {}).get("fill") if fill == -1 else fill
    return {"fill": min(int(target), MAX_MIN)} if target and int(target) > minimum else {}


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
        self._touched: set[str] | None = None  # 7.28 (#479): products changed since the last signal (None = any)
        self._announced_day: date | None = None
        self.announced: set[str] | None = None  # only while the signal is sent: the products it is about (None = all)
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
        # 7.55 (#509): "tell me when it runs low": product → {"name", "phones": [notify actions], "told"}
        self.low_alerts: dict[str, dict[str, Any]] = {}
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
        self.barcodes = Barcodes(hass)  # 7.31 (Block 116): a file of its own
        self.price_log = PriceLog(hass)  # 7.36 (#494): a file of its own, too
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
        self.low_alerts = {
            str(k): {"name": str(v["name"]), "phones": [str(p) for p in v["phones"] if isinstance(p, str)], "told": bool(v.get("told"))}
            for k, v in (data.get("low_alerts") or {}).items()
            if isinstance(v, dict) and v.get("name") and isinstance(v.get("phones"), list)
        }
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
            **({"low_alerts": self.low_alerts} if self.low_alerts else {}),  # 7.55 (#509)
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
        self.announce()

    def group_of(self, content: str | None) -> str | None:
        """Name of the group of a product; a product named like a group belongs to it too."""
        key = product_key(content)
        if not key:
            return None
        if key in self.groups:
            return self.groups[key]
        return next((g for g in self.groups.values() if product_key(g) == key), None)

    def set_group_minimum(self, group: str, value: int, fill: int | None = -1) -> None:
        key = product_key(group)
        if not key:
            return
        if value > 0:
            self.group_minimums[key] = {
                "name": " ".join(group.split()), "min": min(int(value), MAX_MIN), **_fill(self.group_minimums.get(key), value, fill),
            }
        else:
            self.group_minimums.pop(key, None)
        self._save()
        self.announce()

    def set_size(self, content: str, amount: float | None, unit: str | None) -> None:
        """#255: own size of one piece of a product (None = read from the package size again)."""
        key = product_key(content)
        if not key:
            return
        if amount and amount > 0 and unit in SIZE_UNITS:
            self.sizes[key] = {"amount": round(float(amount), 1), "unit": unit}
        else:
            self.sizes.pop(key, None)
        self.barcodes.set_net(content, amount, unit)  # 7.31 (#483)
        self._save(key)
        self.announce()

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
        self._save(key)
        self.announce()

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
        self._save(key)
        self.announce()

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
        self._save("")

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
        self._save("")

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
        self._save(key)
        self.announce()
        from .stock import async_check_running_low  # noqa: PLC0415 - the bookings use this module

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
        self._save(key)
        self.announce()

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
        self._save("")

    def mark_recall_read(self, recall_id: str) -> None:
        if recall_id not in self.recalls_read:
            self.recalls_read = [*self.recalls_read, recall_id][-500:]
            self._save()
            self.announce()

    def remember_ean(self, ean: str, name: str) -> None:
        digits = "".join(ch for ch in ean if ch.isdigit())
        name = " ".join(name.split())
        if len(digits) >= 8 and name and self.ean_names.get(digits) != name:
            self.ean_names[digits] = name
            if len(self.ean_names) > 2000:
                self.ean_names = dict(list(self.ean_names.items())[-2000:])
            self._save("")

    def recalls_notified(self) -> list[str]:
        return self.recalls_sent

    def remember_recall_notified(self, recall_id: str) -> None:
        if recall_id not in self.recalls_sent:
            self.recalls_sent = [*self.recalls_sent, recall_id][-500:]
            self._save("")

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
        from .holiday import away_ages  # noqa: PLC0415 - 7.64 (#518): days away do not count

        away = away_ages(self.hass)
        log = self.hass.data.get(DOMAIN, {}).get("leisure_log")
        if size and amount is not None and hasattr(log, "uses") and (by_amount := forecast_amount(log.uses(key), amount, size, away=away)):
            return by_amount
        return forecast(takes, count, away=away)

    def remember_price(
        self, content: str, price: float, source: str = "own", store: str | None = None, package: str | None = None, pieces: int | None = None
    ) -> None:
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
            if not package and (size := self.sizes.get(key)):
                package = f"{size['amount']:g} {size['unit']}"
            self.price_log.add(key, entry["day"], entry["price"], self.learn_store(store) if skey else None, package, pieces)
            if skey:
                self.store_prices.setdefault(key, {})[skey] = {"price": entry["price"], "day": entry["day"]}
            self._save(key)
        if current and {k: current.get(k) for k in ("price", "source")} == {k: entry[k] for k in ("price", "source")}:
            return
        self.prices[key] = entry
        self._save(key)

    def set_list(self, content: str, entity_id: str | None) -> None:
        """Own shopping list for a product (None = back to the default list)."""
        key = product_key(content)
        if not key:
            return
        if entity_id:
            self.lists[key] = entity_id
        else:
            self.lists.pop(key, None)
        self._save(key)
        self.announce()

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
        self.announce()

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
        self.announce()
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
        self.announce()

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
        self._save(key)
        self.announce()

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
            self._save(key)
            self.announce()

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
        from .holiday import async_resume  # noqa: PLC0415 - 7.64 (#518): back from holiday
        from .shopping_mode import async_check_recurring  # noqa: PLC0415 - avoids an import cycle

        self.hass.async_create_task(async_resume(self.hass), f"{DOMAIN}_holiday")
        self.hass.async_create_task(async_check_recurring(self.hass), f"{DOMAIN}_recurring")
        if self.low_alerts:
            from .low_alert import async_check_low_alerts  # noqa: PLC0415 - 7.55 (#509): the forecast moves without a booking

            self.hass.async_create_task(async_check_low_alerts(self.hass), f"{DOMAIN}_low_alerts")
        if self.auto_reorder:
            from .stock import async_check_auto_reorder  # noqa: PLC0415 - the bookings use this module

            self.hass.async_create_task(async_check_auto_reorder(self.hass), f"{DOMAIN}_auto_reorder")
        self.fire_replace_due()

    @callback
    def fire_replace_due(self) -> None:
        """`larder_replace_due` once per due date – or once per change when a sensor (6.31, #319) decides."""
        from .holiday import is_away  # noqa: PLC0415 - 7.64 (#518): on holiday it waits

        if is_away(self.hass):
            return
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

    def _save(self, touched: str | None = None) -> None:
        """`touched`: the only product whose cards show what was saved ("" = none of them); without it, every card may."""
        self.touch(touched)
        self._store.async_delay_save(self._data, 1)

    def touch(self, key: str | None) -> None:
        """7.28 (#479): the cards of this product (None = all) are out of date until the next `announce`."""
        if key is None:
            self._touched = None
        elif key and self._touched is not None:
            self._touched.add(key)

    def announce(self) -> None:
        """Tell the cards; those of other products leave it at that. Once a day all of them, for what depends on the date."""
        today = dt_util.now().date()
        self.announced = self._touched if today == self._announced_day else None
        self._touched, self._announced_day = set(), today
        try:
            async_dispatcher_send(self.hass, SIGNAL_STOCK_CHANGED)
        finally:
            self.announced = None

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
        self._save("")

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
            self.announce()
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
            self._save("")
            self.announce()
        return gone

    def minimum(self, content: str | None) -> int:
        return int((self.minimums.get(product_key(content)) or {}).get("min") or 0)

    def fill_to(self, content: str | None) -> int | None:
        """7.59 (#513): *below 2 → fill up to 6* – None without a target of its own."""
        return (self.minimums.get(product_key(content)) or {}).get("fill")

    async def async_set_minimum(self, content: str, value: int, kind: str | None = None, fill: int | None = -1) -> None:
        """`fill` (7.59, #513): how many there should be after shopping; None takes it away, -1 leaves it as it is."""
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
            self.minimums[key] = {"name": " ".join(content.split()), "min": min(int(value), MAX_MIN), "product": product, **_fill(self.minimums.get(key), value, fill)}
        else:
            self.minimums.pop(key, None)
        self.touch(key)
        await self._store.async_save(self._data())
        self.announce()
        from .stock import async_check_stock  # noqa: PLC0415 - the bookings use this module

        await async_check_stock(self.hass, content)


async def async_get_stock(hass: HomeAssistant) -> Stock:
    async def create() -> Stock:
        stock = Stock(hass)
        await stock.async_load()
        await stock.barcodes.async_load()
        await stock.price_log.async_load(stock.price_history)
        return stock

    return await async_singleton(hass, DATA_STOCK, create)
