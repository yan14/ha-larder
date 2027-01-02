"""Larder: one device per container with fill date, content and an empty button.

Since 4.7 there is also a main entry "Larder" without a device: adding the integration creates it in one step,
so the dashboard is there right away; installations from before get it automatically.
"""

from __future__ import annotations

import asyncio

from homeassistant.config_entries import SOURCE_IMPORT
from homeassistant.core import HomeAssistant
from homeassistant.helpers import area_registry as ar, device_registry as dr

from . import shelf_life
from .appliance_read import async_setup_appliance_read
from .appliances import async_setup_appliances
from .area_storage import async_setup_area_storage_websocket
from .automation import async_setup_automation_services
from .balance import async_setup_balance
from .barcodes_ws import async_setup_barcodes
from .batteries import async_setup_batteries, async_start_batteries, async_stop_batteries
from .calendar_sync import async_get_calendar_sync, async_setup_calendar_service
from .changes import async_setup_changes, async_stop_sensors, async_watch_sensors
from .checkout import async_setup_checkout_websocket
from .community import async_setup_community
from .const import (
    CONF_AREA,
    CONF_CC,
    CONF_INITIAL,
    CONF_SOURCE,
    DOMAIN,
    MAIN_PLATFORMS,
    MAIN_UNIQUE_ID,
    PLATFORMS,
    SOURCE_MAIN,
)
from .content_photo import async_setup_content_photo
from .cooking import async_setup_cooking_websocket
from .cooking_mode import async_setup_cooking_mode, get_cooking
from .daily_reminder import async_setup_daily_reminder, async_stop_daily_reminder
from .datacare import async_setup_datacare_websocket
from .date_photo import async_setup_date_photo
from .devices import async_invalidate_entries, async_note_entry, device_of
from .disposable import async_get_retired, async_setup_disposable_websocket
from .entity import LarderConfigEntry, LarderRuntime, is_main
from .estimate import async_get_estimator
from .expiry import async_setup_services
from .export import async_setup_export
from .freezing import async_setup_freezing_websocket
from .grocy import async_setup_grocy_websocket
from .history import async_get_history, async_setup_history_websocket
from .holiday import async_setup_holiday
from .household import async_setup_household_websocket
from .journal import async_get_journal, async_setup_journal_websocket
from .label_print import async_setup_label_print
from .labels import async_setup_labels
from .learning import async_setup_learning_websocket
from .leisure_log import async_get_leisure_log, async_setup_leisure_api
from .leisure_stock import async_setup_get_stock
from .lending import async_forget, async_setup_lending, async_stop_lending
from .low_alert import async_setup_low_alerts
from .mealie import async_setup_mealie
from .measure import async_get_measure, async_setup_measure
from .mixes import async_setup_mixes_websocket
from .nfc import async_get_nfc
from .notify_actions import async_setup_notify_actions
from .offers import async_setup_offers
from .opened_service import async_setup_mark_opened
from .order import async_setup_order
from .own_fields import async_setup_fields
from .page_settings import async_setup_page_settings
from .panel import async_setup_panel, async_teardown_panel
from .people import async_setup_people
from .pet_food import async_setup_pet_food
from .pet_read import async_setup_pet_read
from .pets import async_setup_pets_websocket
from .photo_check import async_setup_photo_check_websocket
from .pictures import async_get_pictures, async_setup_pictures
from .place_pictures import async_setup_place_pictures
from .place_suggest import async_setup_place_suggest_websocket
from .places import async_get_places, async_setup_place_websocket
from .plan import async_get_plan, async_setup_meal_today_service, async_setup_plan_websocket
from .plan_print import async_setup_week_print
from .plan_rules import async_setup_plan_rules_websocket
from .portion import async_setup_portion
from .price_trends import async_setup_price_trends
from .product import async_setup_product_websocket
from .product_history import async_setup_product_history_websocket
from .put_away_review import async_setup_put_away_websocket
from .reasons import async_setup_reasons_websocket
from .recall import async_get_recalls, async_setup_recall_websocket
from .receipt_photo import async_setup_receipt_photo
from .recipe_book import async_setup_recipe_book_websocket
from .recipe_export import async_setup_recipe_export
from .recipe_import import async_setup_recipe_import
from .recipe_link import async_setup_recipe_link_websocket
from .recipe_photo import async_setup_recipe_photo
from .recipe_print import async_setup_recipe_print
from .recipes import async_setup_recipe_service
from .repair_hints import async_get_repairs
from .rescue import async_setup_rescue_service
from .safety import async_setup_safety
from .scan import async_setup_webhook, async_teardown_webhook
from .season import async_setup_season_websocket
from .shelf import async_setup_shelf
from .shop_service import async_setup_shop_service
from .shopping_mode import async_setup_shopping_mode_websocket
from .shopping_photo import async_setup_shopping_photo
from .simple import async_setup_simple
from .singleton import async_singleton
from .sizes import async_get_sizes, async_setup_sizes_websocket
from .spending import async_setup_spending
from .stats import async_setup_statistics
from .stock_data import async_get_stock
from .stock_ws import async_setup_stock_websocket
from .stocktakes import async_setup_stocktakes
from .supply import async_setup_supply_websocket
from .table_rows import async_setup_table_rows_websocket
from .temperature import async_get_temperature_watch
from .temperature_ws import async_setup_temperature_websocket
from .tidy import async_setup_tidy, async_start_tidy, async_stop_tidy
from .together import async_setup_together
from .vessel import async_setup_vessel_websocket
from .voice import async_setup_voice
from .voucher_photo import async_setup_voucher_photo
from .vouchers import async_get_vouchers, async_setup_voucher_websocket
from .websocket import async_setup_websocket
from .week_nutrition import async_setup_week_nutrition
from .week_plan import async_setup_week_plan_websocket
from .weight_service import async_setup_weight_websocket


async def async_setup_entry(hass: HomeAssistant, entry: LarderConfigEntry) -> bool:
    """Set up a container (the scan webhook is registered once for all containers)."""
    with async_get_measure(hass).setup():  # 7.30 (#475)
        return await _async_setup_entry(hass, entry)


async def _async_setup_entry(hass: HomeAssistant, entry: LarderConfigEntry) -> bool:
    entry.runtime_data = LarderRuntime()
    async_note_entry(hass, entry)  # 5.4: index ID → entry
    shelf_life.set_default_language(hass.config.language)  # 6.2 (#172): words of the system language first
    # 6.11.1: the shelf-life keyword patterns compiled once outside the event loop (else the first state is slow)
    # 7.27: and everything stored read side by side – one after the other each file waited for a turn of the busy loop
    await async_singleton(hass, "stores_loaded", lambda: _async_load_stores(hass))
    async_setup_websocket(hass)
    async_setup_services(hass)
    async_setup_recipe_service(hass)
    async_setup_calendar_service(hass)
    async_setup_recipe_book_websocket(hass)
    async_setup_recipe_photo(hass)
    async_setup_content_photo(hass)
    async_setup_receipt_photo(hass)
    async_setup_shopping_photo(hass)  # 6.24 (#284)
    async_setup_date_photo(hass)
    async_setup_voucher_photo(hass)
    async_setup_labels(hass)
    async_setup_people(hass)  # 7.45 (#53)
    async_setup_label_print(hass)  # 7.44 (#268)
    async_setup_export(hass)
    async_setup_history_websocket(hass)
    async_setup_journal_websocket(hass)
    await async_get_journal(hass)  # 6.16 (#262): watches the bookings from now on
    async_setup_statistics(hass)
    async_setup_balance(hass)  # 6.17 (Block 67)
    async_setup_week_print(hass)  # 6.17 (#295)
    async_setup_community(hass)  # 6.19 (Block 65)
    async_setup_together(hass)  # 6.20 (Block 59)
    async_setup_automation_services(hass)  # 6.21 (#304)
    async_setup_spending(hass)  # 7.19 (Block 104)
    await async_get_leisure_log(hass)  # 7.19 (#431): loaded before anything asks for the forecast
    async_setup_shop_service(hass)  # 7.17 (#430)
    async_setup_voice(hass)  # 7.0 (#4, #348–#350)
    async_setup_batteries(hass)  # 6.22 (Block 70)
    async_setup_changes(hass)  # 6.31 (Block 74)
    await async_setup_pictures(hass)  # 6.24 (#309)
    async_setup_safety(hass)  # 6.25 (Block 52)
    async_setup_tidy(hass)  # 6.26 (Block 50)
    async_setup_barcodes(hass)  # 7.31 (Block 116)
    async_setup_fields(hass)  # 7.38 (#267)
    async_setup_portion(hass)  # 7.39.1
    async_setup_temperature_websocket(hass)  # 7.40 (#188)
    async_setup_price_trends(hass)  # 7.41 (#495)
    async_setup_measure(hass)  # 7.30 (Block 115)
    async_setup_shelf(hass)  # 7.25 (Block 110)
    async_setup_stocktakes(hass)  # 7.26 (Block 111)
    async_setup_simple(hass)  # 6.28 (Block 75)
    async_setup_plan_websocket(hass)
    async_setup_product_websocket(hass)
    async_setup_disposable_websocket(hass)
    async_setup_vessel_websocket(hass)  # 7.48 (#502)
    await async_get_retired(hass)
    async_setup_stock_websocket(hass)
    async_setup_recall_websocket(hass)
    async_setup_place_websocket(hass)
    await async_get_places(hass)
    async_setup_sizes_websocket(hass)
    async_setup_household_websocket(hass)
    async_setup_week_plan_websocket(hass)
    async_setup_supply_websocket(hass)
    async_setup_datacare_websocket(hass)
    async_setup_shopping_mode_websocket(hass)
    async_setup_product_history_websocket(hass)
    async_setup_grocy_websocket(hass)
    async_setup_put_away_websocket(hass)
    async_setup_place_suggest_websocket(hass)
    async_setup_area_storage_websocket(hass)
    async_setup_table_rows_websocket(hass)
    async_setup_cooking_websocket(hass)
    async_setup_cooking_mode(hass)  # 7.1 (#351)
    await get_cooking(hass).async_load()  # 7.49 (#503)
    async_setup_freezing_websocket(hass)
    async_setup_rescue_service(hass)
    async_setup_low_alerts(hass)  # 7.55 (#509)
    await async_setup_holiday(hass)  # 7.64 (#518)
    await async_setup_daily_reminder(hass)  # 7.63 (#517)
    async_setup_page_settings(hass)  # 7.55 (#509)
    async_setup_meal_today_service(hass)  # 6.14 (#187)
    async_setup_order(hass)
    async_setup_recipe_link_websocket(hass)
    async_setup_voucher_websocket(hass)
    async_setup_appliances(hass)  # 7.34 (Block 119)
    await async_setup_lending(hass)  # 7.60 (#514)
    async_setup_appliance_read(hass)  # 7.37 (#492)
    async_setup_checkout_websocket(hass)  # 7.3 (Block 88)
    async_setup_plan_rules_websocket(hass)  # 7.4 (#353)
    async_setup_season_websocket(hass)  # 7.4 (#354)
    async_setup_photo_check_websocket(hass)  # 7.21 (Block 107)
    async_setup_reasons_websocket(hass)  # 7.22 (#434)
    async_setup_mixes_websocket(hass)  # 7.22 (#436)
    async_setup_pets_websocket(hass)  # 7.24 (#103)
    async_setup_pet_food(hass)  # 7.42 (#496)
    async_setup_pet_read(hass)
    async_setup_place_pictures(hass)  # 7.8 (#403)
    async_setup_get_stock(hass)  # 7.9 (#421)
    async_setup_leisure_api(hass)  # 7.16 (#429)
    async_setup_recipe_print(hass)  # 7.9 (#401)
    async_setup_mealie(hass)  # 7.10 (#374, #375, #377)
    async_setup_recipe_import(hass)  # 7.10 (#376)
    async_setup_recipe_export(hass)  # 7.52 (#506): also sharing by link and QR code
    await async_setup_offers(hass)  # 7.11 (Block 96)
    async_setup_week_nutrition(hass)  # 7.12 (#384)
    async_setup_mark_opened(hass)  # 7.13 (#426): by target or by product name
    async_setup_notify_actions(hass)
    await async_get_sizes(hass)
    async_setup_learning_websocket(hass)
    (await async_get_stock(hass)).async_start()
    async_setup_weight_websocket(hass)  # 7.15 (Block 100): weights, fill level, scales
    (await async_get_recalls(hass)).async_start()
    (await async_get_plan(hass)).async_start()
    (await async_get_calendar_sync(hass)).async_start()
    (await async_get_nfc(hass)).async_start()
    (await async_get_repairs(hass)).async_start()
    (await async_get_temperature_watch(hass)).async_start()
    async_start_batteries(hass)  # 6.22 (Block 70)
    async_watch_sensors(hass, await async_get_stock(hass))  # 6.31 (#319)
    async_start_tidy(hass)  # 6.26 (#182)
    await async_setup_webhook(hass)
    await async_setup_panel(hass)
    if is_main(entry):
        # 5.3 (#131): overview sensors for automations
        await hass.config_entries.async_forward_entry_setups(entry, MAIN_PLATFORMS)
        return True
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    _async_apply_initial_area(hass, entry)
    _async_ensure_main(hass)
    return True


async def _async_load_stores(hass: HomeAssistant) -> bool:
    await asyncio.gather(
        _async_warm_up(hass), async_get_estimator(hass), async_get_journal(hass), async_get_retired(hass), async_get_places(hass),
        async_get_sizes(hass), async_get_stock(hass), async_get_plan(hass), async_get_calendar_sync(hass), async_get_nfc(hass),
        async_get_history(hass), async_get_vouchers(hass), async_setup_webhook(hass), async_setup_panel(hass),
    )
    await asyncio.gather(async_get_leisure_log(hass), async_get_pictures(hass), async_setup_offers(hass))  # build on the ones above
    return True


async def _async_warm_up(hass: HomeAssistant) -> bool:
    await hass.async_add_executor_job(shelf_life.warm_up)
    return True


def _async_ensure_main(hass: HomeAssistant) -> None:
    """Installations from before 4.7: create the main entry once (holds settings, keeps the dashboard)."""
    if any(e.unique_id == MAIN_UNIQUE_ID for e in hass.config_entries.async_entries(DOMAIN)):
        return
    if any(f["context"].get("unique_id") == MAIN_UNIQUE_ID for f in hass.config_entries.flow.async_progress_by_handler(DOMAIN)):
        return
    hass.async_create_task(
        hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_IMPORT}, data={CONF_SOURCE: SOURCE_MAIN}),
        eager_start=False,
    )


def _async_apply_initial_area(hass: HomeAssistant, entry: LarderConfigEntry) -> None:
    """Apply the area chosen on creation to the device once.

    After that the value is removed from the entry, so an area changed or cleared later
    on the device is not overwritten on every reload.
    """
    area_id = entry.data.get(CONF_AREA)
    if CONF_AREA not in entry.data and CONF_INITIAL not in entry.data:
        return
    if area_id and ar.async_get(hass).async_get_area(area_id) is not None:
        device = device_of(hass, entry.data[CONF_CC])
        if device is not None and device.area_id is None:
            dr.async_get(hass).async_update_device(device.id, area_id=area_id)
    data = {key: value for key, value in entry.data.items() if key not in (CONF_AREA, CONF_INITIAL)}
    hass.config_entries.async_update_entry(entry, data=data)


async def async_unload_entry(hass: HomeAssistant, entry: LarderConfigEntry) -> bool:
    """Unload a container; with the last one the webhook and the panel are removed."""
    async_invalidate_entries(hass)
    unloaded = await hass.config_entries.async_unload_platforms(entry, MAIN_PLATFORMS if is_main(entry) else PLATFORMS)
    if unloaded and not any(
        other.entry_id != entry.entry_id
        for other in hass.config_entries.async_loaded_entries(DOMAIN)
    ):
        async_teardown_webhook(hass)
        async_teardown_panel(hass)
        (await async_get_calendar_sync(hass)).async_stop()
        (await async_get_nfc(hass)).async_stop()
        (await async_get_repairs(hass)).async_stop()
        (await async_get_temperature_watch(hass)).async_stop()
        (await async_get_plan(hass)).async_stop()
        (await async_get_stock(hass)).async_stop()
        (await async_get_recalls(hass)).async_stop()
        async_stop_batteries(hass)
        async_stop_sensors(hass)
        async_stop_tidy(hass)
        async_stop_lending(hass)
        async_stop_daily_reminder(hass)
    return unloaded


async def async_remove_entry(hass: HomeAssistant, entry: LarderConfigEntry) -> None:
    """A container was deleted: remove its calendar event."""
    async_invalidate_entries(hass)
    if cc := entry.data.get(CONF_CC):
        await (await async_get_vouchers(hass)).async_forget(cc)
        await async_forget(hass, f"cc:{cc}")
        await (await async_get_calendar_sync(hass)).async_remove_dose(cc)
        await (await async_get_nfc(hass)).async_unlink(cc)
