"""Setting weights, taking an amount, scales (7.15, Block 100).

* `async_set_weights` – the three weights (#428), what is left of an opened pack (#404: as an amount, a share or by
  weighing it), the scale of a pack or container (#406). Used by the card (WS `larder/pack_weight`) and the action
  `larder.set_weight`.
* `async_take_amount` – take an amount in g / ml (#405 cooking, #420 `larder.take` with `grams`): from the opened pack
  first, then the next one is opened; a pack at 0 is used up as usual.
* Scales (#406): any `sensor` with a weight unit linked to a pack or container. Its value minus the empty weight is
  what is left; below the minimum by amount the product goes onto the shopping list and `larder_running_low` fires.
* Minimum by amount (#404): *below 200 g → shopping list*, next to the minimum by packs.
"""

from __future__ import annotations

import logging
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.const import STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, ServiceCall, SupportsResponse, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv, entity_registry as er
from homeassistant.helpers.dispatcher import async_dispatcher_connect, async_dispatcher_send
from homeassistant.helpers.event import async_track_state_change_event
from homeassistant.util import dt as dt_util

from .const import DATA_STOCK, DOMAIN, SIGNAL_STOCK_CHANGED
from .devices import device_of, entry_of
from .entity import kind_of
from .journal import journal_user
from .weights import WeightError, amount_text, entry_amount, is_container, summary, update_entered

_LOGGER = logging.getLogger(__name__)
SERVICE_SET_WEIGHT = "set_weight"
DATA_SCALES = "scales"
# grams per unit of a weight sensor
WEIGHT_UNITS = {"g": 1.0, "kg": 1000.0, "mg": 0.001, "lb": 453.592, "lbs": 453.592, "oz": 28.3495}
SCALE_STEP = 1.0  # grams: smaller changes of a scale are ignored
CONVERSION_UNITS = ("tbsp", "tsp", "cup", "pcs")


def _error(key: str, **placeholders: str) -> ServiceValidationError:
    return ServiceValidationError(translation_domain=DOMAIN, translation_key=key, translation_placeholders=placeholders or None)


def _stock(hass: HomeAssistant) -> Any:
    return hass.data.get(DOMAIN, {}).get(DATA_STOCK)


def _state(hass: HomeAssistant, platform: str, cc: str, key: str) -> Any:
    entity_id = er.async_get(hass).async_get_entity_id(platform, DOMAIN, f"{cc}_{key}")
    st = hass.states.get(entity_id) if entity_id else None
    return None if st is None or st.state in (STATE_UNKNOWN, STATE_UNAVAILABLE) else st


def _amount(hass: HomeAssistant, cc: str) -> tuple[float, str] | None:
    """What a container or a pack counted in g / ml holds now."""
    unit, count = _state(hass, "select", cc, "unit"), _state(hass, "number", cc, "portions")
    if unit is None or count is None or unit.state not in ("grams", "milliliters"):
        return None
    try:
        return (float(count.state), "g" if unit.state == "grams" else "ml")
    except ValueError:
        return None


class Target:
    """One pack or container: its entry, content entity and current weights."""

    def __init__(self, hass: HomeAssistant, cc: str) -> None:
        self.hass = hass
        self.cc = cc
        self.entry = entry_of(hass, cc)
        if self.entry is None or getattr(self.entry, "runtime_data", None) is None:
            raise _error("move_invalid")
        self.kind = kind_of(self.entry)
        self.content = self.entry.runtime_data.resettable["content"]
        self.name = (self.content.native_value or "").strip()
        if not self.name:
            raise _error("not_in_stock", product=self.entry.title)
        self.amount = _amount(hass, cc)

    @property
    def product(self) -> dict[str, Any]:
        return self.content.product

    def weights(self) -> dict[str, Any]:
        return summary(self.product, stock=_stock(self.hass), content=self.name, kind=self.kind, cc=self.cc, amount=self.amount)

    def info(self) -> dict[str, Any]:
        device = device_of(self.hass, self.cc)
        return {"product": self.name, "device_id": device.id if device else None, "kind": self.kind, **self.weights()}

    async def set_amount(self, value: float) -> None:
        """Containers and g / ml packs: the amount is the number of the entry."""
        unit = self.amount[1] if self.amount else "g"
        if self.amount is None:
            select = self.entry.runtime_data.resettable.get("unit")
            if select is not None:
                await select.async_select_option("grams")
        await self.entry.runtime_data.resettable["portions"].async_set_native_value(float(round(value, 1)))
        self.amount = (round(value, 1), unit)

    async def mark_opened(self) -> None:
        if self.product.get("opened") or self.weights().get("opened_rest"):
            return  # 7.24.2: open for longer already – today would be the wrong day
        from .opened_service import best_before_entity  # noqa: PLC0415

        date_id = er.async_get(self.hass).async_get_entity_id("date", DOMAIN, f"{self.cc}_best_before")
        entity = best_before_entity(self.hass, date_id) if date_id else None
        if entity is not None:
            await entity.async_mark_opened(None)
        if not self.content.product.get("opened"):
            await self.content.async_set_product({"opened": dt_util.now().date().isoformat()}, replace=False)


def _remember_tare(hass: HomeAssistant, target: Target) -> None:
    """The empty weight for the next pack of the product, or for this container."""
    from .stock import product_key  # noqa: PLC0415

    stock = _stock(hass)
    tare = target.weights().get("tare_grams")
    if stock is None or tare is None or (target.weights().get("weights_source") or {}).get("tare") == "remembered":
        return
    if is_container(target.kind):
        stock.container_tares[target.cc] = float(tare)
    else:
        stock.tares[product_key(target.name)] = float(tare)
    stock._save()  # noqa: SLF001


async def async_set_weights(hass: HomeAssistant, cc: str, data: dict[str, Any]) -> dict[str, Any]:
    """Enter weights, what is left (amount, share in %, weighed) or the scale of one pack or container."""
    from .journal import journal_scope  # noqa: PLC0415

    with journal_scope("weighed"):  # 7.16: the reason in `larder_stock_changed` – not a booking in the journal
        return await _async_set_weights(hass, cc, data)


async def _async_set_weights(hass: HomeAssistant, cc: str, data: dict[str, Any]) -> dict[str, Any]:
    target = Target(hass, cc)
    stock = _stock(hass)
    new = {k: data[k] for k in ("tare", "gross", "net") if k in data}
    for key in data.get("clear") or []:
        if key in ("tare", "gross", "net"):
            new[key] = None
    try:
        if is_container(target.kind):
            await _set_container(hass, target, new, data)
        else:
            await _set_pack(hass, target, new, data)
    except WeightError as err:
        raise _error(err.args[0]) from err
    if "sensor" in data and stock is not None:
        if data["sensor"]:
            stock.weight_sensors[cc] = data["sensor"]
        else:
            stock.weight_sensors.pop(cc, None)
        stock._save()  # noqa: SLF001
        async_setup_scales(hass)
    async_dispatcher_send(hass, SIGNAL_STOCK_CHANGED)
    await async_check_min_amount(hass, target.name)
    try:
        return Target(hass, cc).info()
    except ServiceValidationError:
        return {"product": target.name, "used_up": True}


async def _set_container(hass: HomeAssistant, target: Target, new: dict[str, Any], data: dict[str, Any]) -> None:
    stock = _stock(hass)
    if "tare" in new and stock is not None:
        if new["tare"] is None:
            stock.container_tares.pop(target.cc, None)
        else:
            stock.container_tares[target.cc] = float(new["tare"])
        stock._save()  # noqa: SLF001
    tare = target.weights().get("tare_grams")
    content = new.get("net")
    if content is None and data.get("left") is not None:
        content = data["left"]
    for key in ("gross", "weighed"):
        if content is None and (value := new.get(key) if key == "gross" else data.get("weighed")) is not None:
            if tare is None:
                raise WeightError("weights_need_tare")
            content = float(value) - float(tare)
    if data.get("fill") is not None:
        raise WeightError("weights_need_net")
    if content is not None:
        if content <= 0:
            raise WeightError("weights_no_content")
        await target.set_amount(float(content))


async def _set_pack(hass: HomeAssistant, target: Target, new: dict[str, Any], data: dict[str, Any]) -> None:
    measured = target.amount is not None
    if new:
        # 7.23.1: next to what is left (weighed or an amount), the weights are those of the full pack
        full = data.get("full") or data.get("weighed") is not None or data.get("left") is not None
        if measured and not full and set(new) - {"tare"}:
            # a pack counted in g / ml: its amount is the content – gross means weighed
            if new.get("gross") is not None and "weighed" not in data:
                data = {**data, "weighed": new["gross"]}
            if new.get("net") is not None and "left" not in data:
                data = {**data, "left": new["net"]}
            new = {k: v for k, v in new.items() if k == "tare"}
        if new:
            patch = update_entered(target.product, new)
            await target.content.async_set_product(patch, replace=False)
            _remember_tare(hass, target)
    weights = target.weights()
    left = data.get("left")
    if left is None and data.get("weighed") is not None:
        if weights.get("tare_grams") is None:
            raise WeightError("weights_need_tare")
        left = float(data["weighed"]) - float(weights["tare_grams"])
    if left is None and data.get("fill") is not None:
        if not weights.get("net_grams"):
            raise WeightError("weights_need_net")
        left = float(weights["net_grams"]) * float(data["fill"]) / 100
    if left is None:
        return
    left = max(0.0, round(float(left), 1))
    if measured:
        if left <= 0:
            await _use_up_one(hass, target.cc)
        else:
            net = weights.get("full_net_grams")
            if net and left > float(net) + 1 and data.get("weighed") is not None:
                raise WeightError("weights_left_too_big")
            if net and left < float(net) - 1:
                await target.mark_opened()  # before the new amount: was it full until now?
            await target.set_amount(left)
        return
    net = weights.get("net_grams")
    if net and left > float(net) + 1:
        raise WeightError("weights_left_too_big")
    if left <= 0:
        # empty: the opened pack is used up (the next one is not opened yet)
        await target.content.async_set_product({"left": None}, replace=False)
        await _use_up_one(hass, target.cc)
        return
    await target.mark_opened()
    await target.content.async_set_product({"left": left}, replace=False)


async def _use_up_one(hass: HomeAssistant, cc: str, outcome: str = "eaten") -> dict[str, Any]:
    from .stock import async_take_one  # noqa: PLC0415

    return await async_take_one(hass, cc, outcome, 1)


async def async_take_amount(hass: HomeAssistant, cc: str, amount: float, outcome: str = "eaten") -> dict[str, Any]:
    """Take `amount` g / ml: the opened pack first, then the next one is opened. Returns what was taken and is left."""
    target = Target(hass, cc)
    remaining = round(float(amount), 1)
    if remaining <= 0:
        raise _error("weights_no_content")
    if is_container(target.kind) or target.amount is not None:
        if target.amount is None:
            raise _error("weights_need_net")
        have = target.amount[0]
        if remaining >= have - 0.05:
            if is_container(target.kind):
                await _empty_container(hass, cc, outcome)
            else:
                await _use_up_one(hass, cc, outcome)
            return {"taken": round(have, 1), "left": 0, "unit": target.amount[1], "short": round(remaining - have, 1) if remaining > have else 0, "emptied": 1}
        if not is_container(target.kind) and not target.product.get("opened") and not target.weights().get("opened_rest"):
            # 7.24.2: the first take opens it. The best-before date stays: nobody asked to change it
            await target.content.async_set_product({"opened": dt_util.now().date().isoformat()}, replace=False)
        await target.set_amount(have - remaining)
        return {"taken": remaining, "left": round(have - remaining, 1), "unit": target.amount[1], "short": 0, "emptied": 0}
    weights = target.weights()
    net = weights.get("net_grams")
    if not net:
        raise _error("weights_need_net")
    taken, emptied = 0.0, 0
    while remaining > 0:
        try:
            current = Target(hass, cc)
        except ServiceValidationError:
            break  # the entry is used up
        cur_weights = current.weights()
        have = float(cur_weights.get("left_grams", net))
        if remaining < have - 0.05:
            await current.mark_opened()
            await current.content.async_set_product({"left": round(have - remaining, 1)}, replace=False)
            taken += remaining
            remaining = 0
            break
        taken += have
        remaining = round(remaining - have, 1)
        count = _count(hass, cc)
        await current.content.async_set_product({"left": None}, replace=False)
        result = await _use_up_one(hass, cc, outcome)
        emptied += 1
        if not result.get("left") or count <= 1:
            break
        if remaining > 0:
            # the next pack of this entry is opened now
            await Target(hass, cc).content.async_set_product({"left": float(net)}, replace=False)
    left_now = None
    try:
        left_now = Target(hass, cc).weights().get("left_grams")
    except ServiceValidationError:
        left_now = 0
    unit = "g"
    stock = _stock(hass)
    if stock is not None and (size := stock.size_of(target.name, target.product.get("package"))) and size["unit"] in ("g", "ml"):
        unit = size["unit"]
    return {"taken": round(taken, 1), "left": left_now, "unit": unit, "short": round(remaining, 1), "emptied": emptied}


def _count(hass: HomeAssistant, cc: str) -> int:
    portions = _state(hass, "number", cc, "portions")
    try:
        return int(float(portions.state)) if portions is not None else 1
    except ValueError:
        return 1


async def _empty_container(hass: HomeAssistant, cc: str, outcome: str) -> None:
    from .history import async_get_history  # noqa: PLC0415

    history = await async_get_history(hass)
    button = er.async_get(hass).async_get_entity_id("button", DOMAIN, f"{cc}_empty_container")
    if not button:
        return
    history.set_pending(cc, outcome)
    try:
        await hass.services.async_call("button", "press", {"entity_id": button}, blocking=True)
    finally:
        history.pop_pending(cc)


# ----- amounts of a product, minimum by amount -----


def product_amount(hass: HomeAssistant, content: str | None) -> dict[str, Any] | None:
    """What all packs of a product hold together (opened ones: what is left); None when not known for every pack."""
    from .stock import pack_entries, product_key  # noqa: PLC0415

    stock = _stock(hass)
    key = product_key(content)
    total, unit, packs, opened = 0.0, None, 0, 0
    for item in pack_entries(hass):
        if product_key(item["content"]) != key:
            continue
        amount = entry_amount(item, stock)
        if amount is None or (unit and amount[1] != unit):
            return None
        unit = amount[1]
        total += amount[0]
        packs += item["count"]
        opened += 1 if item.get("opened") else 0
    if unit is None:
        return None
    return {"amount": round(total, 1), "unit": unit, "packs": packs, "opened": opened}


def how_much(hass: HomeAssistant, rows: list[dict[str, Any]]) -> dict[str, Any]:
    """7.15 (#407): the amount of the entries a spoken name matched – opened packs, full packs, containers."""
    from .stock import pack_entries  # noqa: PLC0415

    stock = _stock(hass)
    packs = {p["cc"]: p for p in pack_entries(hass)}
    total, unit, known = 0.0, None, True
    opened = full = containers = 0
    for row in rows:
        if (pack := packs.get(row["cc"])) is not None:
            amount = entry_amount(pack, stock)
            if pack.get("opened"):
                opened += 1
                full += max(0, pack["count"] - 1)
            else:
                full += pack["count"]
        else:
            amount = _amount(hass, row["cc"])
            containers += 1
        if amount is None or (unit and amount[1] != unit):
            known = False
            continue
        unit = amount[1]
        total += amount[0]
    out: dict[str, Any] = {"opened": opened, "full": full, "containers": containers}
    if known and unit:
        out.update({"amount": round(total, 1), "unit": unit})
    return out


async def async_check_min_amount(hass: HomeAssistant, content: str | None) -> bool:
    """Below the minimum by amount: onto the shopping list and `larder_running_low` (once until it is enough again)."""
    from .stock import EVENT_RUNNING_LOW, async_shop_product, product_key, shopping_list_for  # noqa: PLC0415

    stock = _stock(hass)
    key = product_key(content)
    if stock is None or not key or key not in stock.min_amounts:
        return False
    limit = stock.min_amounts[key]
    have = product_amount(hass, content)
    amount = have["amount"] if have else 0.0
    if amount >= float(limit["amount"]):
        if key in stock.weight_low:
            stock.weight_low.remove(key)
            stock._save()  # noqa: SLF001
        return False
    if key in stock.weight_low:
        return False
    stock.weight_low.append(key)
    stock._save()  # noqa: SLF001
    name = limit.get("name") or content
    unit = (have or {}).get("unit") or limit.get("unit") or "g"
    de = (hass.config.language or "en").lower().startswith("de")
    hass.bus.async_fire(
        EVENT_RUNNING_LOW,
        {
            "name": name,
            "amount": amount,
            "unit": unit,
            "min_amount": limit["amount"],
            "reason": "amount",
            "title": "🛒 Bald leer" if de else "🛒 Running low",
            "message": (
                f"{name}: noch {amount_text(amount, unit)} (Mindestmenge {amount_text(float(limit['amount']), unit)})."
                if de
                else f"{name}: {amount_text(amount, unit)} left (minimum {amount_text(float(limit['amount']), unit)})."
            ),
        },
    )
    if shopping_list_for(hass, name):
        try:
            await async_shop_product(hass, name)
        except HomeAssistantError:
            _LOGGER.debug("No shopping list for %s", name)
    return True


def set_min_amount(hass: HomeAssistant, content: str, amount: float | None, unit: str | None = None) -> None:
    from .stock import product_key  # noqa: PLC0415

    stock = _stock(hass)
    key = product_key(content)
    if stock is None or not key:
        return
    if amount and amount > 0:
        stock.min_amounts[key] = {"name": " ".join(content.split()), "amount": round(float(amount), 1), "unit": unit if unit in ("g", "ml") else "g"}
    else:
        stock.min_amounts.pop(key, None)
        if key in stock.weight_low:
            stock.weight_low.remove(key)
    stock._save()  # noqa: SLF001
    async_dispatcher_send(hass, SIGNAL_STOCK_CHANGED)


def set_conversion(hass: HomeAssistant, content: str, unit: str, grams: float | None) -> None:
    """#405: own weight of a spoon, a cup or a piece of a product (*1 Zwiebel ≈ 80 g*)."""
    from .stock import product_key  # noqa: PLC0415

    stock = _stock(hass)
    key = product_key(content)
    if stock is None or not key or unit not in CONVERSION_UNITS:
        return
    own = dict(stock.conversions.get(key) or {})
    if grams and grams > 0:
        own[unit] = round(float(grams), 1)
    else:
        own.pop(unit, None)
    if own:
        stock.conversions[key] = own
    else:
        stock.conversions.pop(key, None)
    stock._save()  # noqa: SLF001
    async_dispatcher_send(hass, SIGNAL_STOCK_CHANGED)


# ----- scales -----


def grams_of(state: Any) -> float | None:
    """The weight of a sensor state in grams (None for anything that is not a weight)."""
    if state is None or state.state in (STATE_UNKNOWN, STATE_UNAVAILABLE):
        return None
    factor = WEIGHT_UNITS.get(str(state.attributes.get("unit_of_measurement") or "").strip().lower())
    if factor is None:
        return None
    try:
        return round(float(state.state) * factor, 1)
    except ValueError:
        return None


@callback
def async_setup_scales(hass: HomeAssistant) -> None:
    """Follow every linked scale (again after a change of the links)."""
    domain = hass.data.setdefault(DOMAIN, {})
    scales = domain.setdefault(DATA_SCALES, {"unsub": None, "sensors": {}, "last": {}, "signal": None})
    stock = _stock(hass)
    sensors = dict(stock.weight_sensors) if stock is not None else {}
    if scales["signal"] is None:

        @callback
        def _stock_changed(*_: Any) -> None:
            _relink(hass)

        scales["signal"] = async_dispatcher_connect(hass, SIGNAL_STOCK_CHANGED, _stock_changed)
    if sensors == scales["sensors"] and scales["unsub"] is not None:
        return
    if scales["unsub"] is not None:
        scales["unsub"]()
        scales["unsub"] = None
    scales["sensors"] = sensors
    if not sensors:
        return

    @callback
    def _changed(event: Event[EventStateChangedData]) -> None:
        grams = grams_of(event.data.get("new_state"))
        if grams is None:
            return
        for cc, sensor in list(scales["sensors"].items()):
            if sensor != event.data["entity_id"]:
                continue
            last = scales["last"].get(cc)
            if last is not None and abs(last - grams) < SCALE_STEP:
                continue
            scales["last"][cc] = grams
            hass.async_create_task(_async_weighed(hass, cc, grams), eager_start=False)

    scales["unsub"] = async_track_state_change_event(hass, sorted(set(sensors.values())), _changed)


@callback
def _relink(hass: HomeAssistant) -> None:
    stock = _stock(hass)
    scales = hass.data.get(DOMAIN, {}).get(DATA_SCALES)
    if stock is not None and scales is not None and dict(stock.weight_sensors) != scales["sensors"]:
        async_setup_scales(hass)


async def _async_weighed(hass: HomeAssistant, cc: str, grams: float) -> None:
    from .journal import journal_scope  # noqa: PLC0415

    try:
        with journal_scope("weighed", None, via="scale"):
            await async_set_weights(hass, cc, {"weighed": grams})
    except (HomeAssistantError, ValueError):
        _LOGGER.debug("Scale for %s: %s g not applied", cc, grams, exc_info=True)


# ----- action and WebSocket -----

WEIGHT_FIELDS = {
    vol.Optional("tare"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
    vol.Optional("gross"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
    vol.Optional("net"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
    vol.Optional("weighed"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
    vol.Optional("left"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
    vol.Optional("fill"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100)),
}


def _cc_of_device(hass: HomeAssistant, device_id: str) -> str | None:
    from homeassistant.helpers import device_registry as dr  # noqa: PLC0415

    from .const import larder_id  # noqa: PLC0415

    device = dr.async_get(hass).async_get(device_id)
    return larder_id(device) if device else None


async def _find(hass: HomeAssistant, product: str, area_id: str | None, device_id: str | None, leisure: bool) -> str:
    from .voice import entries, match  # noqa: PLC0415

    rows = [r for r in entries(hass, include_leisure=leisure) if r["content"]]
    if area_id:
        rows = [r for r in rows if r["area_id"] == area_id]
    if device_id:
        rows = [r for r in rows if r["device_id"] == device_id]
    found, names = match(rows, product)
    if names:
        raise _error("ambiguous_product", product=product, names=", ".join(names[:5]))
    if not found:
        raise _error("not_in_stock", product=product)
    # the opened one first, then the earliest date
    return sorted(found, key=lambda r: (not r["opened"], r["best_before"] or "9999"))[0]["cc"]


def async_setup_weight_service(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_SET_WEIGHT):
        return

    async def handle(call: ServiceCall) -> dict[str, Any]:
        data = {k: v for k, v in call.data.items() if k in ("tare", "gross", "net", "weighed", "left", "fill")}
        if not data:
            raise _error("weights_nothing")
        if call.data.get("product"):
            leisure = True
            if call.context.user_id:
                user = await hass.auth.async_get_user(call.context.user_id)
                leisure = bool(user and user.is_admin)
            cc = await _find(hass, call.data["product"], call.data.get("area_id"), call.data.get("device_id"), leisure)
        elif call.data.get("device_id"):
            cc = _cc_of_device(hass, call.data["device_id"])
            if not cc:
                raise _error("not_in_stock", product=call.data["device_id"])
        else:
            raise _error("product_or_entry")
        return await async_set_weights(hass, cc, data)

    hass.services.async_register(
        DOMAIN,
        SERVICE_SET_WEIGHT,
        handle,
        schema=vol.Schema(
            {
                vol.Optional("product"): vol.All(cv.string, vol.Length(min=1, max=255)),
                vol.Optional("device_id"): cv.string,
                vol.Optional("area_id"): cv.string,
                **WEIGHT_FIELDS,
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pack_weight",
        vol.Required("device_id"): str,
        **WEIGHT_FIELDS,
        vol.Optional("clear"): [vol.In(("tare", "gross", "net"))],
        vol.Optional("full"): bool,  # 7.23.1: gross and net are those of the full pack
        vol.Optional("sensor"): vol.Any("", vol.All(str, vol.Match(r"^sensor\.[a-z0-9_]+$"))),
    }
)
@websocket_api.async_response
@journal_user
async def ws_pack_weight(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    cc = _cc_of_device(hass, msg["device_id"])
    if not cc:
        connection.send_error(msg["id"], "not_found", "unknown device")
        return
    data = {k: v for k, v in msg.items() if k not in ("id", "type", "device_id")}
    try:
        result = await async_set_weights(hass, cc, data)
    except ServiceValidationError as err:
        connection.send_error(msg["id"], err.translation_key or "invalid", str(err))
        return
    stock = _stock(hass)
    result["sensor"] = (stock.weight_sensors.get(cc) if stock is not None else None) or ""
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/pack_weight_info", vol.Required("device_id"): str})
@websocket_api.async_response
async def ws_pack_weight_info(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """The weights of one entry, its scale and the sensors that can be one."""
    cc = _cc_of_device(hass, msg["device_id"])
    try:
        result = Target(hass, cc).info() if cc else None
    except ServiceValidationError:
        result = None
    if result is None:
        connection.send_error(msg["id"], "not_found", "unknown device")
        return
    stock = _stock(hass)
    result["sensor"] = (stock.weight_sensors.get(cc) if stock is not None else None) or ""
    result["sensors"] = sorted(
        ({"entity_id": s.entity_id, "name": s.attributes.get("friendly_name") or s.entity_id, "grams": grams_of(s)} for s in hass.states.async_all("sensor") if grams_of(s) is not None),
        key=lambda s: s["name"].casefold(),
    )[:100]
    # 7.23.1: to ask "is that the rest?" when a new weight is far below the size of the pack
    target = Target(hass, cc)
    result["opened"] = bool(target.product.get("opened"))
    size = stock.size_of(target.name, target.product.get("package")) if stock is not None else None
    if size and size["unit"] in ("g", "ml"):
        result["size_grams"] = size["amount"]
    elif start := result.get("full_net_grams"):
        result["size_grams"] = start
    if (amount := product_amount(hass, result["product"])) is not None:
        result["product_amount"] = amount
    if stock is not None:
        from .stock import product_key  # noqa: PLC0415

        if limit := stock.min_amounts.get(product_key(result["product"])):
            result["min_amount"] = limit["amount"]
    connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/min_amount",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("amount"): vol.All(vol.Coerce(float), vol.Range(min=0, max=100000)),
        vol.Optional("unit"): vol.In(("g", "ml")),
    }
)
@websocket_api.async_response
@journal_user
async def ws_min_amount(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    set_min_amount(hass, msg["content"], msg["amount"], msg.get("unit"))
    added = await async_check_min_amount(hass, msg["content"])
    connection.send_result(msg["id"], {"amount": msg["amount"], "added": added})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/conversion_set",
        vol.Required("content"): vol.All(str, vol.Length(min=1, max=255)),
        vol.Required("unit"): vol.In(CONVERSION_UNITS),
        vol.Required("grams"): vol.All(vol.Coerce(float), vol.Range(min=0, max=5000)),
    }
)
@websocket_api.async_response
@journal_user
async def ws_conversion_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    set_conversion(hass, msg["content"], msg["unit"], msg["grams"])
    from .stock import product_key  # noqa: PLC0415

    stock = _stock(hass)
    connection.send_result(msg["id"], {"conversions": (stock.conversions.get(product_key(msg["content"])) if stock is not None else None) or {}})


def async_setup_weight_websocket(hass: HomeAssistant) -> None:
    domain = hass.data.setdefault(DOMAIN, {})
    if domain.get("weight_ws"):
        async_setup_scales(hass)
        return
    domain["weight_ws"] = True
    for command in (ws_pack_weight, ws_pack_weight_info, ws_min_amount, ws_conversion_set):
        websocket_api.async_register_command(hass, command)
    async_setup_weight_service(hass)
    async_setup_scales(hass)
