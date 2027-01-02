# All features

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/features.md)

<!-- toc -->
- **[📥 Putting away](#-putting-away)**
- **[⏰ Seeing what expires soon](#-seeing-what-expires-soon)**
- **[🥫 Stock at a glance](#-stock-at-a-glance)**
- **[🛒 Shopping](#-shopping)**
- **[🍳 Cooking and planning](#-cooking-and-planning)**
- **[🧻 Household, batteries, pharmacy, vouchers](#-household-batteries-pharmacy-vouchers)**
- **[🥡 Containers, bags and compartments](#-containers-bags-and-compartments)**
- **[🗣 By voice](#-by-voice)**
- **[🔔 Notifications and automations](#-notifications-and-automations)**
- **[📊 Overview and data](#-overview-and-data)**
- **[Languages](#languages)**
- **[Why this project?](#why-this-project)**
<!-- /toc -->

✨ needs an [AI in Home Assistant](best-before.md#ai-optional); without AI these buttons are hidden. Non-administrators see them when [*AI for everyone in the household*](best-before.md#who-may-use-the-ai) is on.
- [best before is no throw-away date](best-before.md#best-before-is-no-throw-away-date): for closed cans, jars and dry goods Larder says what to look at
🔑 administrators only, hidden for others.

What you do not need can be [hidden](good-to-know.md#hiding-features).

## 📥 Putting away

- by barcode, receipt ✨, PDF invoice ✨, a photo of the shopping ✨ or by hand
- each product goes to its usual place, with price and best-before date right away
- the shopping list is ticked off on the way
- your own [barcode list](scanning.md#barcode-list) 🔑: recognises products offline, too, and remembers size, empty weight and place

More: [Putting things into stock](putting-away.md#putting-things-into-stock-the-same-rules-everywhere)

## ⏰ Seeing what expires soon

- **🔔 Tell me when it runs low**: [a push for single products](notifications.md#a-single-product)
- on the start page (boxes in your own order) and in the daily push
- Larder [estimates the date](best-before.md#best-before-estimate) from a shelf-life table (optionally ✨), also from a photo ✨; your own shelf life per product 🔑
- [opened items](stock.md#opened-packs): how long something keeps once opened
- [storing safely](best-before.md#storing-safely-use-by-date-thawed-do-not-refreeze): use-by dates for raw meat and fish, *thawed – do not refreeze*
- *freeze instead of throwing away* and more on [throwing away less](best-before.md#throwing-away-less)
- [recall warnings](stock.md#recall-warnings)

## 🥫 Stock at a glance

- [stock](stock.md#stock) added up across all places, with minimum stock and *fill up to*, *lasts about …*, prices and unit prices
- groups like *milk*
- [own fields](stock.md#own-fields) like *organic* or *origin*, also as a filter
- [stocktake](stocktake.md#stocktake), also in a weekly rhythm, and a printable contents list
- long untouched packs in data care
- report products to Open Food Facts 🔑
- [Genuss / Hobby](areas.md#genuss--hobby): a place of its own, hidden by default, for wine, tobacco or spirits

## 🛒 Shopping

- one [list](shopping.md#setting-up-the-shopping-list) in the order of your store's sections; ticking off puts it straight into stock
- type *2 butter*, 🛒 already in the trolley, and [always buy it at this shop](shopping.md#shopping-mode)
- [ticking off offline](shopping.md#without-a-connection): made up for as soon as the connection is back
- pasting several lines at once, templates like *barbecue*, [recurring purchases](shopping.md#recurring-purchases)
- prices per store and [offers](shopping.md#offers) from leaflet integrations
- a reminder as soon as you are at the store; [shopping together](shopping.md#shopping-together)
- preparing an [online order](shopping.md#online-order), checking the [emergency supply](stock.md#emergency-supply)
- **🧳 [holiday](stock.md#holiday)**: what has to go before, quiet meanwhile, shopping for the first days

## 🍳 Cooking and planning

- [recipe book](recipes.md#recipe-book) with *fits the stock* and substitutes from the stock
- [recipes up to 30 minutes](recipes.md#recipe-book), and what can stand in for a missing ingredient
- [kitchen equipment](recipes.md#cooked-equipment-and-amounts) from the oven to the smoker, plus pots and tins: Larder shows what a recipe needs
- [core temperature with a thermometer, converting baking tins, own substitutes](recipes.md#core-temperature-baking-tin-and-own-versions)
- [share a recipe as a QR code or a link](recipes.md#search-text-share-and-print), also for people without Larder; [export all recipes](recipes.md#mealie-and-recipes-from-other-apps) 🔑
- recipes from a photo ✨, PDF ✨ or link, ideas from leftovers ✨
- [cooking mode](recipes.md#cooking-mode) step by step with timers, also by voice, and a [kitchen view](recipes.md#kitchen-view) for a wall tablet
- [ingredients to choose](recipes.md#recipe-book) like *ham | cheese | salami*
- scaling portions, nutrition per serving, diets and allergens
- [meal plan](meal-plan.md#meal-plan) with shopping list, costs, thawing reminder and [when to start cooking](meal-plan.md#start-in-time)
- *Cooked* takes the ingredients out of stock, leftovers go into a container

## 🧻 Household, batteries, pharmacy, vouchers

- [household items](household.md#household-items) like toilet paper in pieces and packs
- [changes](household.md#changes): water filter, descaling, smoke detector – by calendar, code scan or sensor
- [batteries](household.md#batteries--rechargeables) of your Home Assistant devices, rechargeables with a charging reminder
- medicines and vouchers with expiry dates
- [pets](good-to-know.md#our-animals): intolerances in their food, how long it lasts and what it costs
- [appliances and warranties](appliances.md) with receipt, manual, maintenance and a reminder before the end; the AI reads receipt and name plate; [can be linked with Home Assistant](appliances.md#link-with-home-assistant); [claims and contacts](appliances.md#when-something-breaks)
- [lending](containers.md#lending): which container or appliance is with whom, with a reminder
- [several people](good-to-know.md#several-people): who put something away, and reminders only to the person it concerns

## 🥡 Containers, bags and compartments

- [reusable containers and bags](stock.md#bags-and-packs), also vacuum bags from the butcher
- [new containers and bags with one scan](containers.md#new-container-in-one-step): add, fill and link
- [your own QR codes](scanning.md#your-own-qr-codes) and labels, on request [printed right after putting away](scanning.md#print-a-label-right-away), [NFC tags](scanning.md#nfc-tags), the original Zwilling codes
- compartment tags for drawers
- find everything [with a scan](scanning.md#scanning-in-the-app)

## 🗣 By voice

- *Do we have milk?*, *Where is the ketchup?*, *What expires soon?*
- *I ate the yoghurt*, *Put butter on the shopping list*
- with Assist (English, German, French, Dutch), with any AI assistant without setup and with fixed questions on Alexa
- bookings are in the journal and can be undone

More: [Larder by voice](voice.md#larder-by-voice)

## 🔔 Notifications and automations

- **⏰ [daily reminder without a blueprint](notifications.md#without-a-blueprint)**: choose a phone and a time, done
- [blueprints](notifications.md#notifications-which-blueprint-for-what) for the daily summary, alerts, reviews, what ends soon, a morning announcement, the fridge door and more
- fixed links for widget, shortcut and NFC tag (tag on the fridge → put away)
- [too warm or a power cut](notifications.md#too-warm-and-power-cut): what can stay, what to use today and what to throw away
- an own calendar, sensors and cards
- actions [for your own automations](automations.md#for-automations)

## 📊 Overview and data

- [statistics](dashboard.md#statistics) with a goal for the share thrown away, rescue rate and streak *🔥 nothing thrown away*
- [comparing prices](stock.md#comparing-prices): curve, cheaper or dearer than before, smaller packs, *Good price?*
- [journal](dashboard.md#journal) of all bookings with *Undo*
- data care, export and [import from Grocy](dashboard.md#import-from-grocy) 🔑
- [diagnosis](dashboard.md#diagnosis) 🔑: how fast Larder starts and answers

## Languages

English, German, [French and Dutch](good-to-know.md#languages). French and Dutch are translations without native speakers – corrections are welcome.

## Why this project?

It all started with buying the Zwilling Fresh & Save Family Box. I noticed the QR code on the lids, which links each box to the management system in the Zwilling app. Then I found out that the app and its functions will be discontinued on 31 December 2026.

So I needed a replacement, and since I already run Home Assistant, building an integration there was the obvious choice.

Then came a second idea: why not give ordinary boxes a QR code too? Printing those is tedious, though, and I still had a few NFC stickers lying around. That is how the NFC tag integration was born.
