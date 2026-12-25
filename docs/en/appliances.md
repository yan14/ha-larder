# Appliances and warranties

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/appliances.md)

Washing machine, drill, phone: since 7.34 Larder remembers when you bought an appliance, how long the warranty runs and where the receipt is – and reminds you before it ends.

**How it works:** **More → 🛡 Appliances & warranties → ＋ Appliance**. Name, purchase date and warranty are enough; everything else is under *More details* and can be added later.

<!-- toc -->
- **[What you can enter](#what-you-can-enter)**
- **[Reminder before the end](#reminder-before-the-end)**
- **[List for the insurance](#list-for-the-insurance)**
- **[For your own automations](#for-your-own-automations)**
- **[Where the data is](#where-the-data-is)**
<!-- /toc -->

## What you can enter

| Detail | Good to know |
|---|---|
| Warranty | 1, 2, 3, 5 or 10 years from purchase, or until a date. What really applies is in your papers: Larder only calculates. |
| Remind | 7 to 90 days before or never, per appliance. 30 days unless changed. |
| Brand, model, serial number, shop, price | handy for a complaint |
| Room | any area of Home Assistant |
| Receipt kept in | e.g. *warranty folder* |
| Link to the manual | opens with one tap. Larder does not store files. |
| 🧾 Receipt, 🏷 name plate | one photo each, large enough to read. Receipts fade, the photo does not. |

Everyone in the household can see, add and delete appliances, also without administrator rights. That includes price, serial number and receipt.

## Reminder before the end

- **Start page:** under *To do* it says, for example, *🛡 Washing machine: warranty ends in 16 days*. A tap opens the appliance.
- **Calendar:** `calendar.larder` shows the day the warranty ends.
- **Message on your phone:** the blueprint sends a push on the chosen weekdays, but only when something ends.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fwarranty_reminder.yaml)

## List for the insurance

**Save as CSV** at the bottom of the page gives you all appliances with purchase date, price and serial number. The photos are not included.

## For your own automations

`larder.get_appliances` returns `count`, `appliances`, `summary` and `speech`. Without options you get the appliances whose warranty ends soon; with `days` those of the next days; with `only_ending: false` all of them. Price, serial number and photos are never included.

## Where the data is

Only in your Home Assistant: `.storage/larder.appliances` and the photos in the folder `larder_appliance_photos` next to `configuration.yaml`. Both are part of the Home Assistant backup. An appliance is no stock, so it creates no entities and does not slow the start down.

Not needed? **Settings → Larder → Configure → Features → Appliances and warranties** hides all of it, the data stays.
