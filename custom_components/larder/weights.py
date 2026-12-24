"""Weights and fill level (7.15, Block 100).

* **Three weights** (#428): empty weight (*tare*), weight with the content (*gross*) and the content (*net*). Two of
  them are entered, the third is calculated (net = gross − tare). Entered values stay as they are; when a third one is
  entered, the oldest entered one becomes the calculated one. The empty weight is remembered per product (the next pack
  takes it) and per container (a Larder container keeps its own weight).
* **Fill level** (#404): an opened pack keeps what is left of it (`left`, g / ml) – set as a share (¼, ½, ¾), as an
  amount or by weighing it (left = weighed − tare). Containers and packs counted in g / ml already hold their amount:
  weighing them sets that amount.
* **Out to the world**: the attributes `tare_grams`, `gross_grams`, `net_grams`, `weights_source`, `left_grams`,
  `fill_level` on the content entity, the same in `larder.get_stock` and the action `larder.set_weight`.

Only grams: a content in millilitres is weighed as if 1 ml were 1 g (marked as an estimate).
"""

from __future__ import annotations

from typing import Any

from .const import KIND_BAG, KIND_CONTAINER, PACK_KINDS
from .keys import product_key

WEIGHT_KEYS = ("tare", "gross", "net")
MAX_GRAMS = 100000.0
TOLERANCE = 1.0  # grams: three entered values may differ this much (rounding of scales)


class WeightError(ValueError):
    """A combination of weights that cannot be: the translation key of the message is `args[0]`."""


def _num(value: Any) -> float | None:
    try:
        number = float(str(value).replace(",", "."))
    except (TypeError, ValueError):
        return None
    return number if 0 <= number <= MAX_GRAMS else None


def _round(value: float) -> float | int:
    value = round(value, 1)
    return int(value) if float(value).is_integer() else value


def entered_of(attrs: dict[str, Any]) -> tuple[dict[str, float], list[str]]:
    """The weights entered by hand and their order (oldest first)."""
    entered = {k: v for k in WEIGHT_KEYS if (v := _num(attrs.get(k))) is not None}
    order = [k for k in str(attrs.get("weights_entered") or "").split(",") if k in entered]
    order += [k for k in WEIGHT_KEYS if k in entered and k not in order]
    return entered, order


def combine(entered: dict[str, float], order: list[str], defaults: dict[str, tuple[float, str]]) -> dict[str, Any]:
    """All three weights with where each comes from: entered, calculated, or a default (remembered, package …).

    Two entered values decide the third. With one entered value, a remembered empty weight comes before the package
    size (weighing a pack tells what is really in it); without any, the defaults are shown as they are.
    """
    values: dict[str, float] = {}
    source: dict[str, str] = {}
    use = [k for k in order if k in entered][-2:]
    for key in use:
        values[key], source[key] = entered[key], "entered"
    if len(use) < 2:
        for key in ("tare", "net", "gross"):
            if key in values or key not in defaults or len(values) >= 2:
                continue
            values[key], source[key] = defaults[key]
    missing = [k for k in WEIGHT_KEYS if k not in values]
    if len(values) == 2 and len(missing) == 1:
        third = missing[0]
        if third == "net":
            values["net"] = values["gross"] - values["tare"]
        elif third == "tare":
            values["tare"] = values["gross"] - values["net"]
        else:
            values["gross"] = values["tare"] + values["net"]
        source[third] = "calculated"
    return {"values": {k: _round(v) for k, v in values.items()}, "source": source}


def check(values: dict[str, float]) -> None:
    """Raise WeightError for weights that cannot be (negative, empty weight not below the full one …)."""
    if "tare" in values and "gross" in values and values["tare"] >= values["gross"]:
        raise WeightError("weights_tare_too_big")
    if "net" in values and values["net"] <= 0:
        raise WeightError("weights_no_content")
    if any(v < 0 for v in values.values()):
        raise WeightError("weights_negative")


def update_entered(attrs: dict[str, Any], new: dict[str, float | None]) -> dict[str, Any]:
    """The product fields after entering `new` (None clears a value): only the last two entered count.

    Raises WeightError when the result cannot be.
    """
    entered, order = entered_of(attrs)
    for key, value in new.items():
        if key not in WEIGHT_KEYS:
            continue
        order = [k for k in order if k != key]
        if value is None:
            entered.pop(key, None)
            continue
        number = _num(value)
        if number is None:
            raise WeightError("weights_negative")
        entered[key] = number
        order.append(key)
    if len(order) == 3 and all(k in new for k in WEIGHT_KEYS):
        # all three at once: they must fit together
        if abs(entered["gross"] - entered["tare"] - entered["net"]) > TOLERANCE:
            raise WeightError("weights_mismatch")
    order = order[-2:]
    entered = {k: entered[k] for k in order}
    check(combine(entered, order, {})["values"])
    return {
        **{k: (_round(entered[k]) if k in entered else None) for k in WEIGHT_KEYS},
        "weights_entered": ",".join(order) or None,
    }


def is_container(kind: str | None) -> bool:
    return kind in (KIND_CONTAINER, KIND_BAG)


def defaults_for(
    stock: Any, content: str | None, kind: str | None, cc: str | None, package: str | None, amount: tuple[float, str] | None, ean: Any = None
) -> dict[str, tuple[float, str]]:
    """Weights known without entering anything: remembered empty weight, package size or the amount itself.

    7.31 (#483): size and empty weight of the barcode come first, 200 g and 1 kg of a product keep their own.
    """
    defaults: dict[str, tuple[float, str]] = {}
    codes = getattr(stock, "barcodes", None) if kind in PACK_KINDS else None
    known = codes.for_product(ean, content) if codes is not None else None
    if stock is not None:
        if is_container(kind) and cc and cc in stock.container_tares:
            defaults["tare"] = (stock.container_tares[cc], "remembered")
        elif known and ean and known.get("tare"):
            defaults["tare"] = (float(known["tare"]), "remembered")
        elif content and (tare := stock.tares.get(product_key(content))) is not None and not (ean and codes is not None and codes.tare_elsewhere(ean, content, tare)):
            defaults["tare"] = (tare, "remembered")
    if amount and amount[1] in ("g", "ml"):
        defaults["net"] = (amount[0], "amount")
    elif known and ean and known.get("net"):
        defaults["net"] = (float(known["net"]), "remembered")
    elif stock is not None and content and (size := stock.size_of(content, package)) and size["unit"] in ("g", "ml"):
        defaults["net"] = (size["amount"], size.get("source") or "package")
    elif known and (net := codes.net_of(ean, content)):
        defaults["net"] = (net[0], "remembered")
    return defaults


# ---------- 7.28 (#472): full, rest and opened of packs counted in g / ml – worked out only here ----------


def held_amount(unit: str | None, count: Any) -> tuple[float, str] | None:
    """What an entry counted in g / ml holds (`unit`, `count`: the values of its two entities); None for pieces."""
    if unit not in ("grams", "milliliters"):
        return None
    try:
        return (float(count), "g" if unit == "grams" else "ml")
    except (TypeError, ValueError):
        return None


def is_open(attrs: dict[str, Any], weights: dict[str, Any] | None = None) -> Any:
    """The day a pack was opened; True when it holds less than a full one and nobody said since when (7.24.2)."""
    return attrs.get("opened") or (attrs if weights is None else weights).get("opened_rest")


def full_weights(attrs: dict[str, Any], *, stock: Any, content: str | None, kind: str | None, cc: str | None = None) -> dict[str, Any]:
    """The weights of the full pack, however much is left: entered or calculated, else of the package, else what it held at first."""
    given, order = entered_of(attrs)
    whole = defaults_for(stock, content, kind, cc, attrs.get("package"), None, attrs.get("ean"))
    start = _num(attrs.get("start_amount"))
    if whole.get("net", (0, ""))[1] == "remembered" and (not attrs.get("ean") or (start and start >= whole["net"][0] - TOLERANCE)):
        # 7.31: this pack knows it itself; by the name alone nobody knows which size this one was
        whole.pop("net")
    if "net" not in whole and start:
        whole["net"] = (start, "start")
    return combine(given, order, whole)


def summary(
    attrs: dict[str, Any],
    *,
    stock: Any,
    content: str | None,
    kind: str | None,
    cc: str | None,
    amount: tuple[float, str] | None = None,
) -> dict[str, Any]:
    """The public weight fields of one pack or container (empty when nothing is known).

    `amount`: what a container or a pack counted in g / ml holds now – for those, the content is that amount.
    """
    if not content:
        return {}
    unit = amount[1] if amount else None
    full: dict[str, Any] | None = None
    if is_container(kind):
        # the amount is the content; the empty weight belongs to the container (remembered there)
        entered, order = {}, []
    elif amount:
        # a pack counted in g / ml: the amount is the content now. 7.23.1: the weights of the full pack can be entered
        # as well; the empty weight comes from them
        full = full_weights(attrs, stock=stock, content=content, kind=kind, cc=cc)
        by_hand = full["source"].get("tare") in ("entered", "calculated")
        entered, order = ({"tare": full["values"]["tare"]}, ["tare"]) if by_hand else ({}, [])
    else:
        entered, order = entered_of(attrs)
    defaults = defaults_for(stock, content, kind, cc, attrs.get("package"), amount, attrs.get("ean"))
    if not unit and stock is not None and (size := stock.size_of(content, attrs.get("package"))):
        unit = size["unit"] if size["unit"] in ("g", "ml") else None
    result = combine(entered, order, defaults)
    values, source = result["values"], result["source"]
    if full is not None and entered:
        source["tare"] = full["source"]["tare"]
    out: dict[str, Any] = {}
    for key in WEIGHT_KEYS:
        if key in values:
            out[f"{key}_grams"] = values[key]
    if source:
        out["weights_source"] = dict(source)
    if unit == "ml" and out:
        out["weights_estimate"] = True  # 1 ml counted as 1 g
    left = None
    if amount:
        left = amount[0]
    elif attrs.get("opened") and (number := _num(attrs.get("left"))) is not None:
        left = number
    if left is not None:
        out["left_grams"] = _round(left)
        if amount is None and values.get("net"):
            out["fill_level"] = max(0, min(100, round(100 * left / values["net"])))
    if full is not None and full["values"].get("net"):
        # `net_grams` and `gross_grams` stay what the pack holds and weighs now
        for key, name in (("net", "full_net_grams"), ("gross", "full_gross_grams")):
            if key in full["values"]:
                out[name] = full["values"][key]
        out["full_source"] = {k: v for k, v in full["source"].items() if k != "tare"}
        if (net := full["values"].get("net")) and amount[0] <= net + TOLERANCE:
            out["fill_level"] = max(0, min(100, round(100 * amount[0] / net)))
            if kind in PACK_KINDS and amount[0] < net - TOLERANCE and not attrs.get("opened"):
                out["opened_rest"] = True  # 7.24.2: less than a full pack, so it is open – nobody said since when
    return out


def entry_amount(item: dict[str, Any], stock: Any) -> tuple[float, str] | None:
    """How much a pack entry of `pack_entries` holds in g / ml (opened pack: what is left), None when unknown."""
    if measured := item.get("measured"):
        return (float(measured["amount"]), measured["unit"])
    if stock is None:
        return None
    weights = summary(item, stock=stock, content=item.get("content"), kind=item.get("kind"), cc=item.get("cc"))
    net = weights.get("net_grams")
    size = stock.size_of(item.get("content"), item.get("package"))
    unit = size["unit"] if size and size["unit"] in ("g", "ml") else "g"
    if not net:
        return None
    count = max(1, int(item.get("count") or 1))
    if "left_grams" in weights:
        return (_round((count - 1) * net + weights["left_grams"]), unit)
    return (_round(count * net), unit)


def amount_text(amount: float, unit: str) -> str:
    if unit == "g" and amount >= 1000:
        return f"{_round(amount / 1000)} kg"
    if unit == "ml" and amount >= 1000:
        return f"{_round(amount / 1000)} l"
    return f"{_round(amount)} {unit}"
