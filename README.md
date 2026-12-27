# Home Assistant Larder

<img src="assets/icon.svg" width="96" align="right" alt="Icon">

[🇩🇪 Deutsch](README.de.md) · 🇬🇧 English

**Larder knows what is in your fridge, freezer, pantry and household.** It reminds you before something expires, keeps the shopping list up to date and helps you throw away less – with its own dashboard in Home Assistant, made for the phone. No special containers needed.

▶ **[Try it online](#try-it-online)** · [Installation](#installation) · [Documentation](#documentation)

<p align="center">
<img src="docs/images/dashboard-start-en.png" width="250" alt="Start page (demo data)">
<img src="docs/images/dashboard-containers-en.png" width="250" alt="Larder as tiles">
<img src="docs/images/dashboard-cards-en.png" width="250" alt="Cards with all details">
</p>

## What Larder does

- 📥 **Putting away** by barcode, receipt, photo or by hand – each product goes to its place
- ⏰ **Seeing what expires soon** – on the start page and as a push on your phone
- 🥫 **Stock at a glance** – how much is left, where it is, how long it lasts
- 🛒 **Shopping** in the order of your store's sections, offline, too; what you tick off is in stock right away
- 🍳 **Cooking and planning** – recipes that fit your stock, cooking mode and meal plan
- 🧻 **Household** – toilet paper, batteries, filter changes, medicines, vouchers, appliances with a warranty
- 🥡 **Finding containers** – with a QR code or NFC tag, e.g. Zwilling Fresh & Save (optional)
- 🗣 **By voice** – ask and book: *Do we have milk?*

**[All features →](docs/en/features.md)**

## Try it online

<img src="docs/images/demo-qr.png" width="110" align="right" alt="QR code for the online demo">

The real dashboard with sample data, no installation and no Home Assistant needed. Nothing is saved.

- ▶ **[Start the demo](https://yan14.github.io/ha-larder/)**
- 🧭 **[Demo with a short tour](https://yan14.github.io/ha-larder/?tour=1)** – shows you the most important things step by step

On a computer? The QR code opens the demo on your phone.

## Installation

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=yan14&repository=ha-larder&category=integration)

1. **Settings → Marketplace** (before Home Assistant 2026.11: **HACS**), search for **Larder** and download it.
2. Restart Home Assistant if it asks you to.
3. **Settings → Devices & services → Add integration → Larder**.

Larder does not show up, or you come from "Zwilling Food Storage"? See [Installation in detail](docs/en/installation.md).

## Getting started

The **Larder** dashboard is in the sidebar right away. **🚀 Get started** on its start page guides you through:

1. **Check the areas** – which one is the fridge, the freezer, the pantry?
2. **Choose the shopping list** if you have one in Home Assistant.
3. **📥 Put the shopping away** – scan barcodes, the best-before date is suggested.
4. **🔔 Notifications** – a push every day with what expires soon.

In detail: [Getting started](docs/en/installation.md#getting-started).

## What's new?

> **7.43:** **🛠 Claims and contacts** – an appliance shows what was reported, when to ask again and how to reach maker and shop.
>
> **7.42:** **🐾 Our animals** – Larder warns when food contains something an animal must not have, and shows how long it lasts.
>
> **7.41:** **💶 Comparing prices** – Larder shows what got dearer, where there is less in the pack and whether a price in the store is good.

All versions: [changelog](CHANGELOG.md).

## Documentation

| Page | What it is about |
|---|---|
| [Installation and first steps](docs/en/installation.md) | special cases, switching, setup in detail |
| [**Good to know**](docs/en/good-to-know.md) | where to find what, quick access, who may do what |
| [All features](docs/en/features.md) | the whole list by topic |
| [Putting away](docs/en/putting-away.md) | barcode, receipt, photo, by hand |
| [Stock: bags and packs](docs/en/stock.md) | overview, taking out, opened packs, weights, groups, recalls, emergency supply |
| [Containers](docs/en/containers.md) | adding, filling, batch cooking, nutrition |
| [Areas and compartments](docs/en/areas.md) | kind of storage, what an area is for, leisure / hobby |
| [Stocktake](docs/en/stocktake.md) | counting, pausing, counting together, printing a contents list |
| [Best-before estimate](docs/en/best-before.md) | where the date comes from, storing safely, throwing away less |
| [Shopping](docs/en/shopping.md) | shopping list, in the shop, offers, buying again |
| [Recipes and cooking](docs/en/recipes.md) | recipe book, cooking mode, ideas from leftovers |
| [Meal plan](docs/en/meal-plan.md) | planning, thawing, seasonal calendar |
| [Household](docs/en/household.md) | toilet paper & co., batteries, changes, medicines, vouchers |
| [Appliances and warranties](docs/en/appliances.md) | purchase date, warranty, receipt, manual, reminder |
| [Notifications](docs/en/notifications.md) | daily summary, reports, all blueprints |
| [By voice](docs/en/voice.md) | Assist, Voice PE, Alexa |
| [Scanning](docs/en/scanning.md) | barcodes, QR codes, labels, NFC tags |
| [Dashboard, statistics and data](docs/en/dashboard.md) | pages, cards, journal, export and import |
| [For automations](docs/en/automations.md) | actions, events, examples |
| [Settings and reference](docs/en/reference.md) | settings, entities, actions, events |
| [Troubleshooting](docs/en/troubleshooting.md) | messages, reporting a bug, where your data is |

## Good to know

- **AI is optional.** Receipts, photos and recipe ideas need an [AI in Home Assistant](docs/en/best-before.md#ai-optional), everything else works without.
- **Languages:** English, German, French, Dutch.
- **How it began:** Larder replaces the Zwilling app, which is discontinued at the end of 2026 ([the story](docs/en/features.md#why-this-project)). It used to be called *Zwilling Food Storage*.
- **Found a bug or have an idea?** Please open an [issue](https://github.com/yan14/ha-larder/issues). Developing: [CONTRIBUTING](CONTRIBUTING.md).

## Similar projects

- [Grocy](https://github.com/iamkarlson/grocy): the Home Assistant integration for the self-hosted Grocy server (stock, best-before dates, shopping lists, chores). Switching over: Larder [imports the stock from Grocy](docs/en/dashboard.md#import-from-grocy).
- [Fridge Assistant](https://github.com/MaxGramser/fridge_assistant): inventory for fridge, freezer and pantry with barcodes, AI shelf life and printed labels.
