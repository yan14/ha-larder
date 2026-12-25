# Installation and getting started

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/installation.md)

<!-- toc -->
- **[Install](#install)**: [Home Assistant before 2026.11](#home-assistant-before-202611) · [Custom repository](#custom-repository) · [Moving from "Zwilling Food Storage"](#moving-from-zwilling-food-storage) · [Updating](#updating)
- **[Getting started](#getting-started)**
<!-- /toc -->

## Install

Larder is in the default catalogue of HACS. Since Home Assistant 2026.11 HACS is built in as the **Marketplace**; you need an administrator account for it.

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=yan14&repository=ha-larder&category=integration)

1. **Settings → Marketplace**, search for **Larder** and download it (or use the button above).
2. Restart Home Assistant if it asks you to.
3. Set it up under **Settings → Devices & services → Add integration → Larder**.

### Home Assistant before 2026.11

1. **HACS**, search for **Larder** and download it.
2. Restart Home Assistant.
3. Set it up as above.

### Custom repository

Only needed if Larder does not show up in the search yet (for example right after it was added to the catalogue).

1. **Settings → Marketplace** → **Add from link** (classic HACS: three-dot menu → **Custom repositories**)
2. URL: `https://github.com/yan14/ha-larder`, category **Integration**
3. Download "Larder" (a custom repository needs a GitHub connection; Home Assistant shows a code to enter on GitHub).

### Moving from "Zwilling Food Storage"

Applies up to version 0.10. Larder is a new integration (domain `larder`). Remove the old one, add Larder and add your containers again.

### Updating

New versions appear in Home Assistant under **Settings**. Restart Home Assistant after updating. What has changed is in the [changelog](../../CHANGELOG.md).

## Getting started

1. **Add the integration** ([how](#install)). The **Larder** dashboard appears in the sidebar right away; its start page guides you through the next steps with **🚀 Get started**.
2. **Check the areas.** Larder takes your areas from Home Assistant (kitchen, basement, bathroom …) and recognises fridge, freezer and pantry by their name – the shelf life depends on it. Under **More → 📍 Edit areas** (or **Areas** in *Get started*) you see and change the storage kind and mark areas for household or pharmacy ([Areas](containers.md#areas-and-labels)).
3. **Put the shopping away:** **📥 Put the shopping away** → scan barcodes (Home Assistant app), a receipt or a photo. Known products go to their usual place, the best-before date is suggested ([how](good-to-know.md#putting-things-into-stock-the-same-rules-everywhere)).
4. **A reminder on your phone:** in the dashboard **More → 🔔 Notifications** (or step 4 of *Get started*) – it shows the name of your phone to enter, sends a test message and imports with one tap. Or import the daily summary blueprint directly – then a push arrives every day with what expires soon, with buttons like *Used* or *Freeze*.

   [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fexpiry_notification.yaml)
5. **Later, if you like:** reusable containers with a [QR code](scanning.md#your-own-qr-codes) or [NFC tag](scanning.md#nfc-tags), [compartments](scanning.md#compartments) for drawers and boxes, [more notifications](good-to-know.md#notifications-which-blueprint-for-what), [which codes Larder understands](good-to-know.md#scanning-which-codes-larder-understands) (also the code on a battery), the [settings](reference.md#settings) and [hiding features](good-to-know.md#hiding-features) you do not use.

Questions like *where is what?* or *what happens when I take something out?* are answered in [Good to know](good-to-know.md).
