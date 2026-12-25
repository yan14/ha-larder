# Home Assistant Larder

<img src="assets/icon.svg" width="96" align="right" alt="Icon">

[🇩🇪 Deutsch](README.de.md) · 🇬🇧 English

**Larder knows what is in your fridge, freezer, pantry and household.** It reminds you before something expires, keeps the shopping list up to date and helps you throw away less – with its own dashboard in Home Assistant, made for the phone. No special containers needed.

<p align="center">
<img src="docs/images/dashboard-start-en.png" width="250" alt="Start page (demo data)">
<img src="docs/images/dashboard-containers-en.png" width="250" alt="Larder as tiles">
<img src="docs/images/dashboard-cards-en.png" width="250" alt="Cards with all details">
</p>

<img src="docs/images/demo-qr.png" width="90" align="right" alt="QR code for the online demo">

▶ **[Try it online](https://yan14.github.io/ha-larder/)** or **[with a short tour](https://yan14.github.io/ha-larder/?tour=1)** – the real dashboard with sample data, no installation and no Home Assistant needed. Nothing is saved.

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

> **7.34:** **🛡 Appliances and warranties** – with a photo of the receipt, the manual and a reminder before the warranty ends.
>
> **7.33:** **⚡ Fast recipe book** – and closed cans, jars and dry goods no longer count as expired after their best-before date.
>
> **7.32:** **📴 Shopping offline** – the list stays visible, ticks wait on the phone and are made up for, nothing twice.

All versions: [changelog](CHANGELOG.md).

## Documentation

| Page | What it is about |
|---|---|
| [Installation and getting started](docs/en/installation.md) | special cases, moving over, setup in detail |
| [All features](docs/en/features.md) | the whole list by topic |
| [Good to know](docs/en/good-to-know.md) | where is what, putting in, taking out, notifications, [troubleshooting](docs/en/good-to-know.md#troubleshooting-and-reporting-a-bug) |
| [Containers, bags, packs and household](docs/en/containers.md) | stock, stocktake, areas, batteries, medicines, vouchers |
| [Appliances and warranties](docs/en/appliances.md) | Purchase date, warranty, receipt, manual, reminder |
| [Recipes, meal plan and shopping](docs/en/kitchen.md) | cooking, planning, shopping, daily summary |
| [Dashboard, statistics and data](docs/en/dashboard.md) | pages, cards, journal, export and import |
| [Best-before estimate](docs/en/best-before.md) | where the date comes from: table, AI, remembered values |
| [Scanning](docs/en/scanning.md) | barcodes, QR codes, labels, NFC tags |
| [Settings and reference](docs/en/reference.md) | settings, entities, actions, events |

## Good to know

- **AI is optional.** Receipts, photos and recipe ideas need an [AI in Home Assistant](docs/en/best-before.md#ai-optional), everything else works without.
- **Languages:** English, German, French, Dutch.
- **How it began:** Larder replaces the Zwilling app, which is discontinued at the end of 2026 ([the story](docs/en/features.md#why-this-project)). It used to be called *Zwilling Food Storage*.
- **Found a bug or have an idea?** Please open an [issue](https://github.com/yan14/ha-larder/issues). Developing: [CONTRIBUTING](CONTRIBUTING.md).

## Similar projects

- [Grocy](https://github.com/iamkarlson/grocy): the Home Assistant integration for the self-hosted Grocy server (stock, best-before dates, shopping lists, chores). Switching over: Larder [imports the stock from Grocy](docs/en/dashboard.md#import-from-grocy).
- [Fridge Assistant](https://github.com/MaxGramser/fridge_assistant): inventory for fridge, freezer and pantry with barcodes, AI shelf life and printed labels.
