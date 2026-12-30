"""The WebSocket commands around the stock (7.27: split off from stock.py, which holds the data and the bookings)."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError

from .const import CONF_SECTION_ORDER, DOMAIN, KIND_CONTAINER, KIND_HOUSEHOLD, KIND_PACK
from .devices import cc_of_device, entry_of
from .entity import kind_of
from .errors import send_error
from .estimate import async_get_estimator
from .journal import journal_user
from .keys import product_key, store_key
from .leisure_match import leisure_place
from .product_units import SIZE_UNITS
from .request_ids import REQUEST_ID, idempotent
from .sections import section_key, section_of, section_order
from .shopping import any_list, async_add_to_shopping_list, shopping_list_for
from .stock import (
    _async_fill_open_prices,
    async_check_auto_reorder,
    async_check_group,
    async_cook_again,
    async_find_by_code,
    async_move_packs,
    async_open_pack,
    async_put_away,
    async_shop_product,
    async_take_one,
    groups_overview,
    running_low,
)
from .stock_data import DATA_WS, MAX_MIN, STORAGE_PLACES, Stock, async_get_stock
from .stock_view import pack_entries, stock_overview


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
        send_error(connection, msg["id"], "stock_failed", err)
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


def _hide_leisure_place(hass: HomeAssistant, user: Any, result: dict[str, Any]) -> None:
    """7.31 (#483): a "Genuss / Hobby" area remembered for a barcode only for those who may see it."""
    from .household import leisure_allowed, leisure_area_ids  # noqa: PLC0415 - avoids an import cycle

    remembered = result.get("remembered")
    if remembered and remembered.get("area_id") in leisure_area_ids(hass) and not leisure_allowed(hass, user):
        result["remembered"] = {k: v for k, v in remembered.items() if k not in ("area_id", "area", "compartment")}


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
    result = await async_find_by_code(hass, msg["code"], msg.get("content"))
    _hide_leisure_place(hass, connection.user, result)
    if not result["entries"] and result["name"]:
        food = None if result["product_type"] is None else result["product_type"] == "food"
        if place := leisure_place(hass, connection.user, result["name"], (result["product"] or {}).get("brand"), food):
            result["leisure"] = place  # 7.29 (#474)
    connection.send_result(msg["id"], result)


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
    cc = cc_of_device(hass, msg["device_id"])
    try:
        if not cc:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="open_invalid")
        result = await async_open_pack(hass, cc, msg.get("area_id", None) if "area_id" in msg else None, msg.get("compartment"))
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "open_failed", err)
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
    cc = cc_of_device(hass, msg["device_id"])
    try:
        if not cc:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
        result = await async_take_one(hass, cc, msg["outcome"], msg.get("amount"))
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "take_failed", err)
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
        send_error(connection, msg["id"], "put_away_failed", err)
        return
    _hide_leisure_place(hass, connection.user, result)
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
        send_error(connection, msg["id"], "section_failed", err)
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
    cc = cc_of_device(hass, msg["device_id"])
    if cc and (entry := entry_of(hass, cc)) is not None and kind_of(entry) == KIND_CONTAINER and not connection.user.is_admin:
        connection.send_error(msg["id"], "unauthorized", "only administrators move containers")  # as with ☑ Select
        return
    try:
        if not cc:
            raise HomeAssistantError(translation_domain=DOMAIN, translation_key="move_invalid")
        result = await async_move_packs(hass, cc, msg["count"], msg.get("area_id"), msg["compartment"])
    except HomeAssistantError as err:
        send_error(connection, msg["id"], "move_failed", err)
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
