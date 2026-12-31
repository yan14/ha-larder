# Appliances and warranties

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/appliances.md)

Washing machine, drill, phone: since 7.34 Larder remembers when you bought an appliance, how long the warranty runs and where the receipt is – and reminds you before it ends.

**How it works:** **More → 🛡 Appliances & warranties → ＋ Appliance**. Name, purchase date and warranty are enough; everything else is under *More details* and can be added later.

<!-- toc -->
- **[What you can enter](#what-you-can-enter)**
- **[Have the receipt and the name plate read](#have-the-receipt-and-the-name-plate-read)**
- **[Link with Home Assistant](#link-with-home-assistant)**
- **[When something breaks](#when-something-breaks)**: [Contacts of makers and shops](#contacts-of-makers-and-shops) · [One receipt for several appliances](#one-receipt-for-several-appliances)
- **[Maintenance at the appliance](#maintenance-at-the-appliance)**
- **[Finding appliances](#finding-appliances)**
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
| Room | any place of Home Assistant |
| Receipt kept in | e.g. *warranty folder* |
| Link to the manual | opens with one tap. Larder does not store files. |
| 🧾 Receipt, 🏷 name plate | one photo each, large enough to read. Receipts fade, the photo does not. |

Everyone in the household can see, add and delete appliances, also without administrator rights. That includes price, serial number and receipt.

## Have the receipt and the name plate read

With an AI in Home Assistant (**AI Task**), adding and editing offers **🧾 Read the receipt** and **🏷 Read the name plate** at the top:

- The receipt gives the purchase date, the shop and the price, often the brand and model, too. An invoice as PDF works as well.
- The name plate gives the brand, the model and the serial number.
- Only empty fields are filled. If the AI reads something else than what is already there, Larder says so but changes nothing.
- **Please check:** nothing is saved before *Save*. Long serial numbers in particular are not always read correctly by an AI.
- A new photo is saved with the appliance, a PDF is not. If there is a photo already, that one is read.

The photo goes to the AI you set up in Home Assistant, and only when you press the button. Without an AI the buttons are missing. Who in the household may use them is decided by the setting *AI for everyone in the household*.

## Link with Home Assistant

NAS, camera, robot vacuum: Home Assistant already knows some appliances. Since 7.39 you can connect the two – optional, and the link can be removed at any time.

- **Add a new one:** **🔎 Add from Home Assistant** shows devices that are still missing here. A tap fills in the form; purchase date and warranty are up to you. Services, add-ons and Larder's own devices are not in the list.
- **Link an existing one:** when editing, **🔗 Link with Home Assistant**. Larder only fills empty fields: name, brand, model and room, the serial number only if Home Assistant knows it.
- **Several devices, one purchase:** e.g. a NAS and its volumes with **🔗 Link another device**. Hard drives often have a warranty of their own; then add them separately.
- **Jump there:** at the appliance, the name leads to the device page in Home Assistant (administrators only). There is no way back: Larder may not add to device pages of others.
- **Device gone?** Warranty and photos stay. The list says **🔗 Check the link**, and at the appliance you choose the new device.

The device in Home Assistant is never changed.

## When something breaks

Since 7.43, at every appliance:

- **🛠 Claim:** what is broken, whom you told and when, the case number. Then *sent in* and *done* with the result (repaired, replaced, refunded, refused). Finished claims stay as history.
- **Ask again on** is optional. On that day it is on the start page, not before.
- **Replaced?** Enter the new serial number, the old one stays with the claim. Whether a new warranty starts is in your papers: Larder only asks for the date.
- **📋 Text for the claim** has the appliance, serial number, purchase date and what does not work. You can change it, copy it or open it as an e-mail. Nothing is sent by itself.

### Contacts of makers and shops

Support page, phone, e-mail, address, opening hours: enter them once per brand or shop, and they are at all its appliances. A tap calls, writes, opens the page or the map (OpenStreetMap, which then gets the address).

- **🧾 Read from the receipt** ✨ takes over what the saved receipt says about the shop. Please compare; nothing is saved before *Save*.
- Emptying all fields removes the contact.

> **Larder brings no numbers along** and does not let the AI name any: they go out of date, and wrong support numbers are a common fraud. Take them from the invoice, the manual or the maker's own page.

### One receipt for several appliances

Two appliances on one invoice? **🧾 Use the receipt of another appliance** shows the same photo here, too. It is stored only once and deleted when no appliance uses it any more. A missing purchase date or shop comes along.

## Maintenance at the appliance

Changing the filter, descaling, cleaning the drum: **🔁 Maintenance** at the appliance shows what is due when.

- **＋ Maintenance** adds something new or assigns a change that is already there.
- **✓ Done** starts the interval again and takes one piece out of the stock if there is one (e.g. the filter).
- **✕** no longer shows it here, the change itself stays.

They are the same entries as in **More → 🔋 Batteries, rechargeables & changes**, with the same [reminders](household.md#changes). Sensor, code and interval are set there, too. If you delete the appliance, its changes stay.

## Finding appliances

The 🔍 search at the top finds appliances by name, brand, model, serial number, room, shop, note and the linked device.

## Reminder before the end

- **Start page:** under *To do* it says, for example, *🛡 Washing machine: warranty ends in 16 days*. A tap opens the appliance.
- **Calendar:** `calendar.larder` shows the day the warranty ends.
- **Message on your phone:** the blueprint sends a push on the chosen weekdays, but only when something ends.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fwarranty_reminder.yaml)

## List for the insurance

**Save as CSV** at the bottom of the page gives you all appliances with purchase date, price and serial number. The photos are not included.

## For your own automations

`larder.get_appliances` returns `count`, `appliances`, `summary` and `speech`. Without options you get the appliances whose warranty ends soon; with `days` those of the next days; with `only_ending: false` all of them. Price, serial number, photos, links, contacts and claims are never included.

## Where the data is

Only in your Home Assistant: `.storage/larder.appliances` and the photos in the folder `larder_appliance_photos` next to `configuration.yaml`. Both are part of the Home Assistant backup. An appliance is no stock, so it creates no entities and does not slow the start down.

Not needed? **Settings → Larder → Configure → Features → Appliances and warranties** hides all of it, the data stays.
