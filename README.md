# Home Assistant Larder

<img src="assets/icon.svg" width="96" align="right" alt="Icon">

[🇩🇪 Deutsch](README.de.md) · 🇬🇧 English

**Larder knows what is in your fridge, freezer, pantry and household.** It reminds you before something expires, keeps the shopping list up to date and helps you throw away less. Things go in by barcode, receipt, photo or by hand – **no special containers needed**. If you have reusable containers (e.g. Zwilling Fresh & Save), give them a QR code or NFC tag and find any of them with a scan.

An integration for Home Assistant with its own dashboard in the sidebar – made for the phone. Formerly *Zwilling Food Storage*.

<p align="center">
<img src="docs/images/dashboard-start-en.png" width="250" alt="Start page (demo data)">
<img src="docs/images/dashboard-containers-en.png" width="250" alt="Larder as tiles">
<img src="docs/images/dashboard-cards-en.png" width="250" alt="Cards with all details">
</p>

### Try it online

<img src="docs/images/demo-qr.png" width="110" align="right" alt="QR code for the online demo">

Undecided yet? **[Try Larder online](https://yan14.github.io/ha-larder/)** (or **[with a short tour](https://yan14.github.io/ha-larder/?tour=1)** in five steps) – no installation and no Home Assistant needed, in the browser or on your phone via the QR code. The demo is the real dashboard with sample data: every page, dialog and entry under *More* opens, and at the top you switch the language (German, English, French, Dutch) and the design (light, dark and three popular themes). Nothing is saved; **↺ Reset** starts over. Whatever only works inside Home Assistant (downloading files, settings, the scanner, the AI) shows a note.

## Installation

Larder is in the default catalogue of HACS, which is built into Home Assistant as the **Marketplace** since 2026.11.

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=yan14&repository=ha-larder&category=integration)

1. **Settings → Marketplace**, search for **Larder** and download it (or use the button above).
2. Restart Home Assistant if it asks you to.
3. Set it up under **Settings → Devices & services → Add integration → Larder** (see below).

<details>
<summary>Home Assistant before 2026.11 (classic HACS)</summary>

1. **HACS**, search for **Larder** and download it.
2. Restart Home Assistant.

</details>

<details>
<summary>Fallback: add it as a custom repository</summary>

Only needed if Larder does not show up in the search yet (for example right after it was added to the catalogue).

1. **Settings → Marketplace** → **Add from link** (classic HACS: three-dot menu → **Custom repositories**)
2. URL: `https://github.com/yan14/ha-larder`, category **Integration**
3. Download "Larder" (a custom repository needs a GitHub connection; Home Assistant shows a code to enter on GitHub).

</details>

> **Coming from the old "Zwilling Food Storage" (up to 0.10)?** Larder is a new integration (domain `larder`). Remove the old one, add Larder and add your containers again.

## Getting started

1. **Add the integration** (see above). The **Larder** dashboard appears in the sidebar right away; its start page guides you through the next steps with **🚀 Get started**.
2. **Check the areas.** Larder takes your areas from Home Assistant (kitchen, basement, bathroom …) and recognises fridge, freezer and pantry by their name – the shelf life depends on it. Under **More → 📍 Edit areas** (or **Areas** in *Get started*) you see and change the storage kind and mark areas for household or pharmacy ([Areas](docs/en/containers.md#areas-and-labels)).
3. **Put the shopping away:** **📥 Put the shopping away** → scan barcodes (Home Assistant app), a receipt or a photo. Known products go to their usual place, the best-before date is suggested ([how](docs/en/good-to-know.md#putting-things-into-stock-the-same-rules-everywhere)).
4. **A reminder on your phone:** in the dashboard **More → 🔔 Notifications** (or step 4 of *Get started*) – it shows the name of your phone to enter, sends a test message and imports with one tap. Or import the daily summary blueprint directly – then a push arrives every day with what expires soon, with buttons like *Used* or *Freeze*.

   [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fexpiry_notification.yaml)
5. **Later, if you like:** reusable containers with a [QR code](docs/en/scanning.md#your-own-qr-codes) or [NFC tag](docs/en/scanning.md#nfc-tags), [compartments](docs/en/scanning.md#compartments) for drawers and boxes, [more notifications](docs/en/good-to-know.md#notifications-which-blueprint-for-what), [which codes Larder understands](docs/en/good-to-know.md#scanning-which-codes-larder-understands) (also the code on a battery), the [settings](docs/en/reference.md#settings) and [hiding features](docs/en/good-to-know.md#hiding-features) you do not use.

Questions like *where is what?* or *what happens when I take something out?* are answered in [Good to know](docs/en/good-to-know.md).

## What Larder does

- 🗣 **By voice** (since 7.0) – *Do we have milk?*, *Where is the ketchup?*, *What expires soon?*, *I ate the yoghurt*, *Put butter on the shopping list* – with Assist (English, German, French, Dutch), any AI assistant without setup and fixed questions on Alexa; bookings are in the journal and can be undone. [By voice](docs/en/good-to-know.md#larder-by-voice)
- 📥 **Putting away** – by barcode, receipt ✨ or PDF invoice, a photo of the shopping ✨ or by hand; each product goes to its place, price and best-before date right away, the shopping list is ticked off. [More](docs/en/good-to-know.md#putting-things-into-stock-the-same-rules-everywhere)
- ⏰ **Seeing what expires soon** – on the start page and in the daily push; Larder estimates the best-before date from a shelf-life table (optionally ✨), how long something keeps once opened (🔓 opened items), your own shelf life per product 🔑, best-before date from a photo ✨, use-by dates for raw meat and fish, thawed – do not refreeze, *freeze instead of throwing away*, recall warnings. [Estimates](docs/en/best-before.md#best-before-estimate) · [Throwing away less](docs/en/good-to-know.md#throwing-away-less) · [Opened items](docs/en/containers.md#opened-packs) · [Storing safely](docs/en/good-to-know.md#storing-safely-use-by-date-thawed-do-not-refreeze) · [Recalls](docs/en/containers.md#recall-warnings)
- 🥫 **Stock at a glance** – everything added up across all places, minimum stock, *lasts about …*, prices and unit prices, groups like *milk*, stocktake (also in a weekly rhythm), a printable contents list, long untouched packs in data care, products to Open Food Facts 🔑, an area of its own, hidden by default, for **Genuss / Hobby** (wine, tobacco, spirits). [Stock](docs/en/containers.md#stock) · [Genuss / Hobby](docs/en/containers.md#genuss--hobby) · [Stocktake](docs/en/containers.md#stocktake)
- 🛒 **Shopping** – one list in the order of your store's sections, ticking off puts it straight into stock, pasting several lines at once, prices per store, a reminder as soon as you are at the store, recurring purchases (milk every week), templates like *barbecue*, shopping together, preparing an online order, emergency supply check, offers from leaflet integrations for what you need. [Shopping](docs/en/kitchen.md#shopping-list) · [Offers](docs/en/kitchen.md#offers) · [Shopping together](docs/en/kitchen.md#shopping-together) · [Recurring](docs/en/kitchen.md#recurring-purchases)
- 🍳 **Cooking and planning** – a cooking mode step by step with timers (also by voice) and a kitchen view for a wall tablet, recipe book with *fits the stock* and substitutes from the stock, recipes from a photo ✨, PDF ✨ or link, ideas from leftovers ✨, scaling portions, nutrition per serving, diets and allergens, a meal plan with shopping list, costs and thawing reminder, leftovers into a container; *Cooked* takes the ingredients out of stock. [Recipes](docs/en/kitchen.md#recipes) · [Meal plan](docs/en/kitchen.md#meal-plan)
- 🧻 **Household, batteries, pharmacy, vouchers** – toilet paper & co. in pieces and packs, changes (water filter, descaling, smoke detector – by calendar, code scan or sensor), batteries of your Home Assistant devices, rechargeables with a charging reminder, medicines and vouchers with expiry dates. [Household](docs/en/containers.md#household-items) · [Batteries & rechargeables](docs/en/containers.md#batteries--rechargeables) · [Changes](docs/en/containers.md#changes)
- 🥡 **Containers, bags and compartments (optional)** – your own QR codes and labels, NFC tags, the original Zwilling codes, vacuum bags from the butcher, compartment tags for drawers. [Containers and bags](docs/en/containers.md#bags-and-packs) · [Scanning](docs/en/scanning.md#scanning-in-the-app)
- 🔔 **Notifications and automations** – blueprints for the daily summary, weekly and monthly report, medicines, fridge door; actions for your own automations, quick access for widgets and NFC tags (tag on the fridge → put away), a warning when the fridge or freezer is too warm, an own calendar, sensors and cards. [Notifications](docs/en/good-to-know.md#notifications-which-blueprint-for-what) · [For automations](docs/en/good-to-know.md#for-automations)
- 📊 **Overview** – statistics with a goal for the share thrown away, rescue rate and streak *🔥 nothing thrown away*, a journal of all bookings with *Undo*, data care, export and import from Grocy 🔑. [Statistics](docs/en/dashboard.md#statistics) · [Journal](docs/en/dashboard.md#journal)

✨ needs an [AI in Home Assistant](docs/en/best-before.md#ai-optional) (without AI these buttons are hidden; for non-administrators since 6.38 with the setting [*AI for everyone in the household*](docs/en/best-before.md#who-may-use-the-ai)) · 🔑 administrators only (hidden for others).

In English, German, [French and Dutch](docs/en/good-to-know.md#languages) (French and Dutch are translations without native speakers – corrections welcome).

## Documentation

| Page | Read it when you … |
|---|---|
| [Good to know](docs/en/good-to-know.md) | want to know where things are and how putting away, taking out and buying again work – or want to understand an error message or a log warning ([Troubleshooting](docs/en/good-to-know.md#troubleshooting-and-reporting-a-bug)) |
| [Containers, bags, packs and household](docs/en/containers.md) | set up stock, stocktake, household, batteries, medicines, vouchers, areas or containers |
| [Dashboard, statistics and data](docs/en/dashboard.md) | want to know the dashboard, the cards, journal, data care or statistics in detail |
| [Best-before estimate](docs/en/best-before.md) | want to understand where the date comes from (table, AI, remembered values) |
| [Recipes, notifications, meal plan and shopping](docs/en/kitchen.md) | cook, plan, shop or set up notifications |
| [Scanning](docs/en/scanning.md) | use QR codes, labels, NFC tags or compartments |
| [Settings and reference](docs/en/reference.md) | look for settings, repairs, entities, actions and events |

## What's new?

> **7.14:** **Faster and easier to find** – best-before entities update faster, new section *Troubleshooting and reporting a bug*, more rows in *Where is what?*, one word for opened packs in every language ([Troubleshooting](docs/en/good-to-know.md#troubleshooting-and-reporting-a-bug)).
>
> **7.13:** **Getting started** – a short tour in the online demo, the voice follow-up questions with big buttons in the kitchen view, take one by NFC tag or QR code (blueprint with a question on the phone), an own shopping list for Genuss / Hobby and `larder.mark_opened` by product name ([Take one by tag](docs/en/scanning.md#take-one-by-tag)).
>
> **7.12:** **Rescue balance** – monthly rescue rate, the streak "12 days nothing thrown away" and household milestones (also as a sensor), nutrition and hints for the week plan, by voice, plus the best-before date straight from the shopping photo ([Statistics](docs/en/dashboard.md#statistics)).






All versions are in the [changelog](CHANGELOG.md).

## Why this project?

It all started with buying the Zwilling Fresh & Save Family Box. I noticed the QR code on the lids, which links each box to the management system in the Zwilling app. Then I found out that the app and its functions will be discontinued on 31 December 2026.

So I needed a replacement, and since I already run Home Assistant, building an integration there was the obvious choice.

Then came a second idea: why not give ordinary boxes a QR code too? Printing those is tedious, though, and I still had a few NFC stickers lying around. That is how the NFC tag integration was born.

## Similar projects

- [Grocy](https://github.com/iamkarlson/grocy): the Home Assistant integration for the self-hosted Grocy server (stock, best-before dates, shopping lists, chores). Switching over: Larder [imports the stock from Grocy](docs/en/dashboard.md#import-from-grocy).
- [Fridge Assistant](https://github.com/MaxGramser/fridge_assistant): inventory for fridge, freezer and pantry with barcodes, AI shelf life and printed labels.

## Development

Releases are created automatically: when `version` in `manifest.json` is new on `main`, a GitHub workflow creates the tag `v<version>` and a release. Its text is the section `## <version>` of [CHANGELOG.md](CHANGELOG.md) (write it together with the version bump, a test checks that it exists), followed by the automatically generated comparison link.

```
pip install -r requirements_test.txt
pytest
ruff check .    # linter, also runs in CI

npm install
npm test        # tests for the frontend (jsdom)
```

The frontend lives in `custom_components/larder/frontend/`: `larder-dashboard.js` (pages, bar, More, navigation), one module per topic (`larder-dashboard-*.js`, e.g. `-items` for packs and stock, `-putaway` for putting away, `-shopping`, `-batteries`, `-safety`, `-tidy`), the texts in `larder-dashboard-strings.js`, the stylesheet in `larder-dashboard-style.js`, `larder-panel.js` (cards and the add/fill dialogs) and `larder-card.js` (Lovelace cards). The backend in `custom_components/larder/` follows the same split.

The [online demo](https://yan14.github.io/ha-larder/) and the screenshots come from the real code with demo data (published automatically after every release since 6.39, workflow `pages.yml`). Locally: serve the repository (`python -m http.server`) and open `docs/demo/dashboard.html?lang=en&view=containers` (options in the file, e.g. `&theme=dark`, `ios`, `mushroom`, `material`; `&width=390` or `&bar=0` without the demo bar for screenshots) or, for the dialogs, `docs/demo/index.html?lang=en&dialog=scan`.
