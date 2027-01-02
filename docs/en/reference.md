# Settings, repairs and reference

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/reference.md)

<!-- toc -->
- **[Settings](#settings)**
- **[Repairs](#repairs)**
- **[Reference](#reference)**: [Entities](#entities) · [Overview sensors](#overview-sensors) · [Services and events](#services-and-events) · [Device triggers](#device-triggers) · [Webhook interface](#webhook-interface)
<!-- /toc -->

## Settings

**Where you need them** (since 7.55, administrators): **⚙** next to *Use these soon* and in **⚙ View** on the *Larder* page (from when on something expires soon), **⚙ Goal and budget** in the statistics, **⚙ Shopping lists** under *Shopping → ⋯ More*. They are the same settings as here and take effect at once, without a restart.

Settings → Devices & services → **Larder** → **Configure** on the main entry **Larder** (the settings apply to all containers). Since 6.7 the form has sections – **Shelf life**, **Shopping**, **Recipes & meal plan**, **Hints & notifications**, **Emergency supply**, **Features** (since 6.16), **Community** (since 6.19), **Offers, coupons and receipts** (since 7.11) and **Advanced** (the AI task, *AI for everyone in the household*); the last seven start folded:

| Setting | Default | What it does |
|---|---|---|
| Best-before estimate | Table only | Off, table only, table otherwise AI, AI only, see [Best-before estimate](best-before.md#best-before-estimate) |
| AI task | HA default | Which *AI Task* entity to use, only needed if you have several |
| Shelf life after opening | 3 days | Used by **Opened** / **Open** only when neither the table (USDA FoodKeeper values after opening) nor the AI knows the content at that place |
| Time after thawing | 2 days | The same for the **Thawed** button |
| Period for recipe ideas | 3 days | Containers that expire within this many days are used for [recipe ideas](recipes.md#recipe-ideas) (0 = today only) |
| "Expiring soon" from | 3 days | When a container counts as expiring soon: hint and filter in the dashboards, sensor `status`, default of `larder.get_expiring` |
| "Expires soon" for medicines, household and vouchers | 60 days | The same for [medicines](household.md#medicines-pharmacy), household items with a date and [vouchers](household.md#vouchers); they are shown on the start page only |
| Vacuum preset | on | Preset of the **Vacuum** switch for new containers |
| NFC: notify the phone | on | Notification on the scanning phone after an [NFC scan](scanning.md#nfc-tags) |
| Repair hints | on | Hints under Settings → System → Repairs, see [Repairs](#repairs) |
| Temperature warning | on | Warning when a freezer or fridge with a temperature sensor stays too warm, see [Repairs](#repairs) |
| Calendar | none | [Best-before dates in your calendar](notifications.md#best-before-dates-in-your-calendar) |
| Larder's own calendar | on while no calendar is chosen | `calendar.larder` with best-before dates, thawing and the meal plan (since 6.21), see [For automations](automations.md#for-automations) |
| Shopping list (food) | none | Default list for everything Larder puts on a [shopping list](shopping.md#setting-up-the-shopping-list) |
| Shopping list for household items | none | Default list for [household items](household.md#household-items); empty = the food list |
| Shopping list for medicines | none | Default list for [medicines](household.md#medicines-pharmacy); empty = the food list |
| Brand and package on the shopping list | on | "Oats (Kölln, 500 g)" instead of "Oats", see [Shopping list](shopping.md#setting-up-the-shopping-list) |
| Allergens in the household | none | Warning on containers and no such containers in recipe ideas, see [Allergens in the household](containers.md#allergens-in-the-household) |
| Calendar for the meal plan | none | Planned dishes as all-day events, see [Meal plan](meal-plan.md#meal-plan) |
| Meals in the meal plan | Breakfast, Lunch, Dinner | Meals of a day, separated by commas (since 6.14), see [Meal plan](meal-plan.md#meal-plan) |
| Diets in the household | none | Vegan, vegetarian, gluten-free, lactose-free, kosher, halal – AI recipes and the week suggestion keep to them (since 6.15.1), see [Recipe book](recipes.md#recipe-book) |
| Thawing: days ahead | 1 | Thaw reminder for frozen containers of a planned dish, see [Meal plan](meal-plan.md#meal-plan) |
| Start in time | on | Reminds of planned dishes with a long waiting time (since 7.50), see [Start in time](meal-plan.md#start-in-time) |
| Stock: days until the next shopping trip | 7 days | How many days of use the suggested minimum stock covers and when a product is *running low*, see [Products](stock.md#stock) |
| Running low: add to the shopping list right away | off | Products running low go onto the shopping list at once, see [Products](stock.md#stock) |
| Goal: thrown away below … % | 0 (none) | Monthly goal for the share thrown away (since 6.17): start page, statistics, monthly report and weekly review show how it stands, see [Statistics](dashboard.md#statistics) |
| Monthly budget | 0 (none) | Budget per month for food and household (since 7.19), see [Statistics](dashboard.md#statistics) |
| Recall warnings (lebensmittelwarnung.de) | on | Compare public recalls with the stock, see [Recall warnings](stock.md#recall-warnings) |
| Recall warnings: only for this German state | all | Only warnings that concern this state |
| Week plan suggestion: source | Recipe book, otherwise AI | Where the dishes of the [week suggestion](meal-plan.md#week-suggestion) come from |
| Week plan suggestion: days | 5 | How many days the suggestion covers |
| Freezer first: weeks before the end of best quality | 6 | Frozen food this close to the end of its best quality is planned first ([Week suggestion](meal-plan.md#week-suggestion)); 0 = off |
| Emergency supply check | on | **More → 🛟 Emergency supply**, see [Emergency supply](stock.md#emergency-supply) |
| Persons in the household (emergency supply) | 2 | Persons the emergency supply is calculated for |
| Days of emergency supply | 10 | The BBK recommends 10 days |
| Features: medicine cabinet, vouchers, household items, prices, meal plan, recipes, product pictures (since 6.24), purpose and reason (since 7.22), calories in the statistics, pets (since 7.24) and [appliances and warranties](appliances.md) (since 7.34) | all on, only pets off | Since 6.16: what is off disappears from the dashboard (tabs, tiles, adding, More) and from the reminders; the data stays and is back when switched on, see [Hiding features](good-to-know.md#hiding-features) |
| Community: user name, password | empty | Open Food Facts account (also used for Open Prices), since 6.19, see [Back to the community](troubleshooting.md#back-to-the-community) |
| Community: test server | on | Everything goes to the test servers of Open Food Facts and Open Prices, not into the real databases |
| Shopping list for Genuss / Hobby (Shopping) | empty | Products from [leisure places](areas.md#genuss--hobby) go onto this list (since 7.13) |
| Shopping list for pets (Shopping) | empty | Food and litter go onto this list while [pets](good-to-know.md#pets) is on; empty = household list (since 7.24) |
| Mealie meal plan in the week plan (Recipes & meal plan) | off | With the Mealie integration the Mealie meal plan shows in the week plan, see [Mealie](recipes.md#mealie-and-recipes-from-other-apps) (since 7.10) |
| Milestones | on | Milestones for the household in the statistics (*50 things rescued*), see [Statistics](dashboard.md#statistics) (since 7.12) |
| Offer, coupon and receipt sensors (Offers, coupons and receipts) | empty | Sensors of a leaflet or shop integration, see [Offers](shopping.md#offers) (since 7.11) |
| AI for everyone in the household (Advanced) | off | Non-administrators get the ✨ buttons too, see [Who may use the AI](best-before.md#who-may-use-the-ai) (since 6.38) |
| Event for every stock change (Advanced) | off | Fires `larder_inventory_changed` for food, household and medicine cabinet, see [For every place](automations.md#for-every-area) (since 7.23) |

The order of the [store sections](shopping.md#store-sections) is set in the dashboard under **More → 🏪 Store sections**.

The dialog also shows the **webhook URL** for the [iOS Shortcut](scanning.md#ios-shortcut-for-the-original-zwilling-codes).

## Repairs

Larder shows hints under **Settings → System → Repairs** when containers need attention. There is one hint per kind (listing up to ten containers), not one per container:

| Hint | When |
|---|---|
| **Containers without a place** | A container has no place, so the estimate does not know where the food is stored. |
| **Filled containers without a best-before date** | A container has contents but no date. It then appears neither in the daily summary nor in the calendar. |
| **Containers expired more than 7 days ago** | Time to empty them. |
| **Larder 4.0: assign places to food and household** | After the update to 4.0, as long as Larder can suggest a use for at least one place (see [Food or household](areas.md#food-household-or-pharmacy)). **Fix** adds the suggested labels. |

A hint disappears by itself as soon as no container is affected any more (checked on every change and once a day). You can switch the hints off in the [settings](#settings) ("Repair hints").

**Fix** opens a dialog right in the repairs:

- **without a place**: one place field per container, saving assigns them,
- **without a best-before date**: estimates the date for all of them (what the estimate does not know stays in the hint),
- **expired long ago**: tick containers and empty them; they go into the history as thrown away.

**Learn more** opens the Larder dashboard: one container directly, several on the **Larder** page filtered to exactly these (`/larder?problem=noarea`, `nodate` or `longexpired`).

**Temperature warning.** If a place with a **temperature sensor** (Settings → Areas → area → temperature sensor) is a freezer, fridge or 0 °C drawer by its name or label, Larder warns when it stays too warm: freezer above −12 °C for 30 minutes, fridge above 8 °C or 0 °C drawer above 6 °C for 60 minutes. The repair hint lists the filled containers there; the event `larder_temperature_warning` (`area_id`, `area`, `temperature`, `limit`, `containers`) is for your own push or siren, `larder_temperature_ok` follows when it is cold again (1 °C below the limit). Since 7.40 both events also have `language`. When only the sensor fails, `larder_temperature_ok` is no longer fired. Switch it off with the setting **Temperature warning**. What to do with the food then: [Too warm and power cut](notifications.md#too-warm-and-power-cut).

## Reference

### Entities

Every container becomes a device (identified by its ID, the `cc` parameter of a Zwilling QR code) with:

| Entity | Type | Purpose |
| --- | --- | --- |
| **Filled on** | `datetime` | When was the container filled? |
| **Best before** | `date` | Best-before date (MHD) |
| **Contents** | `text` | What is in the container? Attributes: `category` and, if known, the [nutrition](containers.md#nutrition) (`kcal_100g`, `kcal_portion`, `nutri_score`, `allergens`, `nutrients`, `brand`, `package`, `ean`) Since 7.15 also the [weights](stock.md#fill-level-and-weights): `tare_grams`, `gross_grams`, `net_grams`, `weights_source` (per value `entered`, `calculated`, `remembered`, `package` …), `left_grams` and `fill_level` (%). |
| **Compartment** | `text` | Optional spot in the place, e.g. "drawer 2". Kept when emptying; cleared when a flexible container goes back to its place |
| **Empty container** | `button` | Resets the whole container: **Contents** become empty, **Best before** and **Filled on** are cleared. **Vacuum** is deliberately kept, it is a property of the container, not of its contents |
| **Quantity** | `number` | How much is in the container, e.g. 4 (0 = not specified). Reset by **Empty container** |
| **Unit** | `select` | Unit of the quantity: portions (default), pieces, slices, grams or milliliters. Reset to portions by **Empty container**. Both show up in the dashboard, the fill dialog, the `get_expiring` result and the recipe ideas. Tip: use *portions* for finished dishes (chili, soup) and *pieces* or *slices* for countable food (eggs, ham) |
| **Vacuum** | `switch` | Is the container vacuum-sealed? On by default for new containers; change the preset under **Configure** if most of your boxes are not vacuum-sealed. Used for the estimate |
| **Shopping list** | `switch` | Should the contents go onto your shopping list when the container is emptied? Off by default, per container, and kept by **Empty container**. Only has an effect once a list is chosen under **Configure**, see [Shopping list](shopping.md#setting-up-the-shopping-list) |
| **Flexible storage place** | `switch` | For containers that move around (fridge one day, 0 °C drawer the next). Off by default. When on, the fill dialog asks for the place, and **Empty container** puts the container back into the **place after emptying**. Kept by **Empty container** |
| **Storage place after emptying** | `select` | The place a flexible container goes back to when it is emptied (or *stays where it is*). Only used when **Flexible storage place** is on. The place ID is in the attribute `area_id`, so renaming the place does no harm |
| **Days until best before** | `sensor` | Days left until the best-before date (negative = expired). The attribute `status` is `ok`, `soon` (3 days or less, see [Settings](#settings)), `expired` or `none` |
| **QR code** | `image` | The container's QR code as an image: scanning it with the camera app opens the container in the Larder dashboard, see [Your own QR codes](scanning.md#your-own-qr-codes) |

[Bags](stock.md#bags-and-packs) have the same entities except **Shopping list**, **Flexible storage place** and **Storage place after emptying**; [packs](stock.md#bags-and-packs) only have **Contents**, **Compartment**, **Best before**, **Quantity**, **Unit**, **Days until best before** and **Empty container**. [Household items](household.md#household-items) have the entities of a pack (the **Best before** entity stays empty and is hidden in the dashboard), with the attributes `pack_size` (pieces per pack) and `piece` (name of a piece) on **Contents** and categories starting with `hh_`. [Medicines](household.md#medicines-pharmacy) have the entities of a pack, categories starting with `md_`. Household items and medicines can have the attribute `pao` (months after opening). The attribute `kind` of **Contents** is `container`, `bag`, `pack`, `household` or `medicine`. Pressing **Empty container** on a bag, pack or household item removes its device.

The values survive restarts. "Empty container" is a regular button entity, so you can use it on dashboards and in automations via `button.press`.

**Clearing a single field:** the date entities of Home Assistant itself cannot be cleared from the entity dialog (the picker's "Clear" button has no effect there). Use one of these instead: empty the field in the dashboard, press **Empty container** to reset everything, or call the services `larder.clear_best_before` / `larder.clear_filled_at` (for example in Developer tools or an automation).

### Overview sensors

Since 5.3 the main entry **Larder** has seven sensors for your own automations and dashboards (they update shortly after a change and every 10 minutes):

| Sensor | Value |
|---|---|
| `sensor.larder_expired` | Food entries past their best-before date (attribute `items`: their contents) |
| `sensor.larder_expiring_soon` | Food entries expiring soon (attribute `items`) |
| `sensor.larder_stock_value` | Value of the packs in stock, in Home Assistant's currency (attributes: how many products have a price) |
| `sensor.larder_shopping_open` | Open items on the shopping lists Larder uses (attribute `lists`) |
| `sensor.larder_rescue_rate` | Rescue rate of this month in % (used up instead of thrown away), attributes: eaten, thrown away, rescued, streak, record, milestones (since 7.12) |
| `sensor.larder_spending_month` | Value of what came into stock this month (since 7.19), attributes: food, household, previous month, without a price, budget, left and percent |
| `sensor.larder_supply_days` | Days the [emergency supply](stock.md#emergency-supply) lasts (when the check is on) |
| `sensor.larder_meal_today` | Today's dish (the last meal of the day when there are several); attributes: `meal`, `recipe_id`, `servings`, `missing` (ingredients), `thaw`, `dishes` (since 7.16) |
| `image.larder_meal_today` | Its photo, e.g. for a picture card or a wall tablet (since 7.16) |
| `binary_sensor.larder_expires_today` | Something has its last day today (attribute `items`, since 7.16) |
| `binary_sensor.larder_change_due` | A battery is low, a rechargeable is due or something has to be replaced (attribute `items`, since 7.16) |

Example: a red light at the fridge while `sensor.larder_expired` is above 0.

Since 6.21 also: `todo.larder_meal_plan` (the meal plan as a to-do list, ticking off = cooked) and `calendar.larder` (own calendar), see [For automations](automations.md#for-automations).

### Services and events

| Service | What it does |
|---|---|
| `larder.estimate_best_before` | Estimate the best-before date of a container, see [Using it](best-before.md#using-it) |
| `larder.clear_best_before` / `larder.clear_filled_at` | Clear a single date |
| `larder.mark_opened` / `larder.mark_thawed` | Shorten the best-before date after opening or thawing (`days` optional). Since 7.13 `mark_opened` also takes `product` instead of a target (optionally a place or device): it opens the closed pack that runs out first and answers with product, place, device, date entity and new best-before date (`already_open` when one is open already) |
| `larder.get_expiring` | List what expires soon, with a ready-made text, see [Daily summary](notifications.md#daily-summary). During a [holiday](stock.md#holiday) also `away` with `start` and `back` (since 7.64) |
| `larder.get_expiring_medicines` | The same for medicines, household items with a date and vouchers, see [Medicines expiring](notifications.md#medicines-expiring) |
| `larder.suggest_recipes` | [Recipe ideas](recipes.md#recipe-ideas) from what expires soon, from all or from selected containers |
| `larder.get_statistics` | Eaten / thrown away, most frequent contents, storage time and current stock, see [Statistics](dashboard.md#statistics) |
| `larder.get_year_review` | Year review (eaten, rescued, thrown away with value, top products, year before) with text and speech, see [Year review](notifications.md#year-review) |
| `larder.get_stocktake_due` | The compartment checked longest ago, with a link to its stocktake, see [Stocktake](stocktake.md#stocktake) (since 6.26) |
| `larder.get_shopping_list` | Open items (for a store in its order) with title, text and link, see [Shopping together](shopping.md#shopping-together) (since 6.20) |
| `larder.get_monthly_report` | Report of a month (filled, emptied, eaten, thrown away, compared with the month before) with text and speech, see [Monthly report](notifications.md#monthly-report) |
| `larder.get_weekly_review` | The last 7 days and what expires in the next 7, with text and speech, see [Weekly review](notifications.md#weekly-review) |
| `larder.rebuild_calendar` | Clean up the [calendar](notifications.md#best-before-dates-in-your-calendar) |
| `larder.take` / `larder.add_stock` | Take out and put away from automations (since 6.21), see [For automations](automations.md#for-automations) |
| `larder.cooked` | A recipe was cooked – take out the ingredients (since 6.21); since 7.15 the amount from the opened pack or container |
| `larder.set_weight` | Empty weight (`tare`), weight with content (`gross`), content (`net`) – two are enough, the third is calculated – and what is left of an opened pack (`left` in g/ml, `fill` in %, `weighed` = weighed with the pack); by `product` (optionally `area_id`) or `device_id`. Answers with all weights (since 7.15), see [Fill level and weights](stock.md#fill-level-and-weights) |
| `larder.get_offers` | Offers of the offer sensors for products on the list, running low or bought often, with `summary`, `speech` and a stock-up hint; `only_new` for one push a week, `product` for one product (since 7.11), see [Offers](shopping.md#offers) |
| `larder.mealie_ideas` | Mealie recipes that use what expires soon – without AI, with `summary` and `speech` (since 7.10), see [Mealie](recipes.md#mealie-and-recipes-from-other-apps) |
| `larder.get_barcodes` | Own [barcode list](scanning.md#barcode-list) with brand, name, `pack_grams`, `aromas` and `in_stock`, also for what is used up; optionally only one `ean`; administrators only, automations and integrations may (since 7.31) |
| `larder.get_appliances` | Appliances whose warranty ends soon (or all), with a ready text, see [Appliances and warranties](appliances.md) |
| `larder.get_stock` | Stock of the *leisure / hobby* places with brand, grams and the amount per place, administrators only (since 7.9); since 7.13 with `containers` per place (`device_id`, `date_entity_id`, best-before, opened, amount), since 7.15 with `tare_grams`, `gross_grams`, `net_grams`, `weights_source`, `left_grams` and `fill_level`, since 7.15.1 with `opened_on` (the day it was opened) and `price`, `price_source`, `store` (price per pack; the product carries `price` and `price_source`); grams count opened packs with what is left, see [For automations](automations.md#for-automations); since 7.16 with `pack_grams`, barcode, put-away date, minimum stock, use and prices, see [For add-ons](automations.md#for-add-ons); since 7.23 with `scope` food and household too, [For every place](automations.md#for-every-area) |
| `larder.get_history` | What was taken out of *Genuss / Hobby*, with grams, note and `undo_id`; optional `product`, `area_id`, `since`, `limit`; administrators only (since 7.16), see [For add-ons](automations.md#for-add-ons); since 7.23 with `scope` food and household too, [For every place](automations.md#for-every-area) |
| `larder.transfer` | Move a part in g or ml into a container, not as consumption (since 7.39.1) |
| `larder.undo` | Take back a booking by its `undo_id`, administrators only (since 7.16) |
| `larder.voice` | Answer a spoken question or carry out a spoken booking, returns `speech` (since 7.0); with `satellite`/`device_id` follow-up questions on the satellite and "here" (since 7.5, the question also as `ask`); `day` for the week plan (since 7.6), see [Larder by voice](voice.md#larder-by-voice) |
| `larder.add_missing_to_shopping_list` | Everything below its minimum stock onto the shopping list (since 6.21) |
| `larder.add_to_shopping_list` | A product onto its shopping list (since 7.17), see [For add-ons](automations.md#for-add-ons) |
| `larder.battery_replaced` / `larder.charged` | Batteries of a device replaced / rechargeable charged (since 6.22), see [batteries & rechargeables](household.md#batteries--rechargeables) |

Items of `larder.get_expiring` carry `kind` (`container`, `bag`, `pack`). If the sticker of a bag that was already emptied is scanned, `larder_dose_scanned` fires with `retired: true` and a `message` instead of `cc` and `device_id`.

`larder_stock_changed` (since 7.16) reports every change in a *Genuss / Hobby* place, see [For add-ons](automations.md#for-add-ons). `larder_inventory_changed` (since 7.23, off by default) reports the same for all other places, see [For every place](automations.md#for-every-area).

The event `larder_dose_scanned` (`cc`, `device_id`, `name`, `scanned_by`) fires when a linked [NFC tag](scanning.md#nfc-tags) or one of [your own QR codes](scanning.md#your-own-qr-codes) is scanned (then with `source: qr`). `larder_temperature_warning` and `larder_temperature_ok` belong to the [temperature warning](#repairs), `larder_compartment_scanned` to [compartments](scanning.md#compartments), `larder_running_low`, `larder_recall` and `larder_replace_due` to [running low and recalls](notifications.md#running-low-and-recalls); since 7.15 `larder_running_low` also fires below the [minimum amount](stock.md#fill-level-and-weights) (`reason: amount`, `amount`, `unit`, `min_amount`). `larder_auto_reorder` (`name`, `item`, `lasts_days`) fires when a product goes onto the list [by its consumption](stock.md#stock), `larder_notification_action_done` after a button in a [push](notifications.md#daily-summary). Since 6.20: `larder_shopping_started` (`user_id`, `user`, `store`, `open`, `title`, `message`, `url`) on **📣 I am going shopping** ([shopping together](shopping.md#shopping-together)), `larder_shortcut_scanned` (`tag_id`, `action`, `url`, `scanned_by`) when a [quick-access tag](good-to-know.md#quick-access) is scanned. Since 6.22: `larder_battery_low` (`device_id`, `name`, `level`, `type`, `count`, `in_stock`) and `larder_charge_due` (`id`, `name`, `last`, `overdue_days`, `cycles`), see [batteries & rechargeables](household.md#batteries--rechargeables). Since 6.26: `larder_stocktake_due` (`area_id`, `compartment`, `place`, `count`, `last_checked`, `days`, `url`, `title`, `message`, `button`), see [Stocktake](stocktake.md#stocktake). Since 6.28 `larder_battery_low` and `larder_charge_due` also carry `title`, `message` and `url` (for the *batteries & rechargeables* blueprint). Since 6.31: `larder_change_scanned` (`key`, `name`, `last`, `scanned_by`) when the tag of a [change](household.md#changes) is scanned; `larder_replace_due` also carries `key`, `months`, `due_by` (`date` or `sensor`) and `url`.

Since 7.17, for automations with the trigger *Event*:

| Event | When | Data |
|---|---|---|
| `larder_cooked` | after *Cooked* (recipe, week plan, voice, `larder.cooked`) | `recipe`, `recipe_id`, `servings`, `who`, `user_id`, `emptied`, `undo_id`, `undo_action` (since 7.23) |
| `larder_put_away` | something new came into the stock (per entry; not when moving or undoing) | `product`, `brand`, `count`, `kind`, `area`, `area_id`, `compartment`, `best_before`, `device_id`, `name`, `who`, `user_id`, `leisure` (*Genuss / Hobby* place); since 7.47 `best_before` is right for new packs as well, plus `title` and `recent` (everything added since the last pause of two minutes) |
| `larder_label_print` | a label is to be printed after putting away, only with the feature [Print a label right away](scanning.md#print-a-label-right-away) | `print_id`, `image_url`, `width`, `height`, `product`, `best_before_text`, `stored_text`, `place`, `qr`, `reason` … |
| `larder_low_alert` (since 7.55) | a product with **🔔 Tell me** runs low | `name`, `count`, `min`, `lasts_days`, `phones`, `title`, `message` |
| `larder_lent_overdue` (since 7.60) | something [lent out](containers.md#lending) is not back one day after *Back by* (once, at 8 o'clock) | `kind` (`container` or `appliance`), `name`, `content`, `to`, `since`, `until`, `days_late`, `device_id` or `appliance_id`, `title`, `message` |
| `larder_shopping_done` | **🏁 Shopping done** on the Shopping page | `store`, `count`, `total` (as far as prices are known), `open`, `who`, `user_id`; since 7.47 `title`, `message`, `button`, `url` |
| `larder_budget` | 80 % or 100 % of the monthly budget is reached (once per month each, since 7.19) | `level` (80 or 100), `amount`, `spent`, `left`, `percent`, `month`; since 7.47 `title`, `message`, `url` |

### Device triggers

Since 7.17 no templates are needed: in an automation choose **Trigger → Device** and the container, bag or pack.

- **Triggers:** *Expires in the chosen number of days* (checked every day at 8 am; when the date suddenly gets closer, e.g. by opening, the next check counts), *Was emptied or used up*, *Was filled* (containers only), *Was opened*. Moving and undoing do not trigger. *Emptied*, *filled* and *opened* come a few seconds after the booking.
- **Conditions:** *Is empty* (containers only), *Expires within the chosen number of days* (also when expired already), *Is in the freezer*.
- The actions can use `trigger.product`, `trigger.area` and `trigger.compartment`; for expiring `trigger.product`, `trigger.days_left` and `trigger.best_before`.

Bags and packs disappear when they are empty – an automation for one is only for that very pack. For containers it stays.

### Webhook interface

The webhook is a regular Home Assistant webhook and accepts `POST` (and `GET`).

Request, in one of these forms:

```
POST /api/webhook/<ID>   {"code": "zwilling://zwillingapp/food-storage/in/?tc=42ML30&s=m&cc=34OL"}
POST /api/webhook/<ID>   {"cc": "34OL"}
POST /api/webhook/<ID>   zwilling://zwillingapp/food-storage/in/?tc=42ML30&s=m&cc=34OL   (plain text)
GET  /api/webhook/<ID>?code=34OL
```

Response (`200`, JSON):

```json
{
  "known": true,
  "cc": "34OL",
  "name": "Dose 34OL",
  "device_id": "0a1b2c…",
  "path": "/larder?open=0a1b2c…",
  "app_url": "homeassistant://navigate/larder?open=0a1b2c…",
  "device_path": "/config/devices/device/0a1b2c…",
  "device_app_url": "homeassistant://navigate/config/devices/device/0a1b2c…"
}
```

For a known container `path` and `app_url` open the dashboard on that container (an empty one gets the fill dialog straight away); `device_path` and `device_app_url` point to the device page instead. For an unknown container `known` is `false`, and `path` and `app_url` point to the dashboard with the add dialog (`/larder?add=<ID>`). If the request contains no valid ID, the webhook answers with `400` and `{"error": "invalid_code"}`. The webhook only reads and never changes any values.

For the code of a [bag](stock.md#bags-and-packs) that was already emptied the response is `{"known": false, "retired": true, "message": "Bag 3 (Venison goulash) was emptied on …"}` with `path` and `app_url` of the dashboard.
