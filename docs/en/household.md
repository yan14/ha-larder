# Household, batteries, medicines and vouchers

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/household.md)

Everything besides food. What you do not need, you can [hide](good-to-know.md#hiding-features). Appliances with a warranty have [their own page](appliances.md).

<!-- toc -->
- **[Household items](#household-items)**
- **[Batteries & rechargeables](#batteries--rechargeables)**
- **[Changes](#changes)**
- **[Medicines (pharmacy)](#medicines-pharmacy)**
- **[Vouchers](#vouchers)**
<!-- /toc -->

## Household items

Larder also keeps track of things without a best-before date: toilet paper, kitchen roll, detergent, dishwasher tabs, batteries, toothpaste. **＋ → 🧻 Household item** adds them, by hand or with **📷 Scan barcode** (see below).

- **Categories (extended in 6.13).** Larder sorts by words and brands: 🧻 paper (toilet paper, Hakle, Zewa), 🤧 tissues (Tempo), 🪥 dental care (toothpaste, Listerine, Odol), 🧴 body care (deodorant, Nivea, Rexona), 🧽 cleaning (Fairy, Somat, Finish), 🧺 laundry (Persil, Lenor), 🔋 batteries, 🧰 tools & office supplies (tape, screws, pens); the rest is 🏷️ other. Household items and medicines are **✅ used up**, not eaten.
- **Pieces and packs.** One row per product with the number of **packs**, the **pieces per pack** and a name for the piece (e.g. 2 × 8 *rolls*). Larder counts **pieces**: **−1** takes one roll, the stocktake counts rolls, and the **minimum stock is in pieces** too. The stock view and the card show both, e.g. *12 rolls · 1.5 packs*.
- **Shopping list in packs.** When the stock drops below the minimum, the shopping list gets the number of packs needed, rounded up: *Toilet paper (Zewa, 2 packs)*. Ticked off, it is offered on the start page under **Bought** and opens the household dialog with the pack size filled in.
- **Date optional.** Household items need no date, but can have one (e.g. sunscreen, batteries): **Expiry date (optional)** on the card or in the add dialog. With a date they appear under *expires soon* in the household section of the start page, with the longer warning of [medicines](#medicines-pharmacy). **Keeps after opening (months)** on the card is the jar symbol (*12M*): **Open** then sets the date to at most that period. Household items stay out of the daily summary, recipes and the food statistics; *lasts about …*, *running low*, prices and the value work as for packs.
- **Barcode.** If Open Food Facts does not know a barcode, Larder also asks its sister databases **Open Beauty Facts**, **Open Products Facts** and **Open Pet Food Facts**. A product found there is offered as a household item.
- **Converting.** A pack that should have been a household item (or the other way round) is converted with **→ Household item** / **→ Food pack** at the bottom of its card. Nothing is converted automatically.
- **Replace regularly.** For consumables such as a water filter, vacuum cleaner bags or toothbrush heads, **Replace every (weeks)** on the card sets an interval – also right when adding (**🔁 Replace every**, in weeks or months), and everything else under [Changes](#changes). The card shows when it is due; **🔁 Replaced** takes one piece and starts the interval again. From a week before it is due, the household section of the start page shows it under **🔁 Replace soon**, with the same button. On the due day the event `larder_replace_due` fires once (also in the [stock alerts blueprint](notifications.md#running-low-and-recalls)).
- **A box with a code, e.g. for sanitary products.** Household items do not go into a container but into a **compartment**: pads and tampons, for example, in the place *Bathroom* with the compartment *Hygiene box*. In the compartment view (**Larder → Places → Bathroom → Hygiene box**) **🏷 Compartment tag** links an NFC sticker or prints a QR code for the box ([Compartments](scanning.md#compartments)). Scanning the box shows everything in it, **−1** takes one piece; minimum stock and the shopping list work as usual. Several products fit in one box, and the label stays valid when the contents change.
- **Statistics**: use and spending per month, per product and in total, on the household side of [Statistics](dashboard.md#statistics). **Recall warnings** for cosmetics and consumer goods, see [Recall warnings](stock.md#recall-warnings). **A shopping list of their own**, see [Shopping list](shopping.md#setting-up-the-shopping-list).

**Food | Household.** The pages **Larder**, **Places**, **Categories** and the **stock view** have a switch at the top and show one side at a time; the device remembers your choice. The **start page** shows both, in two sections: *Food* (expiring soon, running low, bought, cook again, thawing, meal plan) and *Household* (expires soon, replace soon, running low, bought).

<p align="center">
<img src="../images/dashboard-household-en.png" width="250" alt="Household items in the larder">
<img src="../images/dashboard-household-add-en.png" width="250" alt="Adding household items">
<img src="../images/dashboard-household-stock-en.png" width="250" alt="Stock of household items">
</p>

## Batteries & rechargeables

Under **More → 🔋 Batteries, rechargeables & changes** (when household items are switched on):

- **Stock by type:** batteries are household items. Larder reads the type from the name (*Varta AA 8 pack*, *Mignon*, *CR 2032*, *9V block*); if it is wrong or not in the name, set it on the product. Per type you see how many pieces there are, from which products and in how many devices it is used. **At least** per type: below it *Batteries AA* goes onto the household shopping list once.
- **Devices with batteries:** Larder uses the battery sensors Home Assistant already has (Zigbee, Z-Wave, Bluetooth …). Per device you set the **type and number** once; when another integration knows them (e.g. *Battery Notes*) they are taken over (*detected*). Below **Hint below** (default 20 %) the device moves to the top in red, and the start page shows **🔋 2 devices need batteries**. **🔋 Replaced** takes the batteries out of the stock and remembers the date; if some are missing, they are on the shopping list. For a push there is the blueprint **Larder – batteries & rechargeables** (events `larder_battery_low` and `larder_charge_due` with a ready title, text and link), action `larder.battery_replaced` for automations.
- **Rechargeables:** camera batteries, cordless drill, Eneloops – with **Charge every … days**. When charging is due, the start page shows **🔌 charge 1 battery**; **⚡ Charged** remembers the date and counts the charge cycles. Event `larder_charge_due`, action `larder.charged` (name of the rechargeable) – e.g. for an NFC tag at the charger.
- **Entering the state**: the edit dialog (✏️) of a rechargeable has **Last charged** (date) and **State** (charged/empty) – for rechargeables you enter with their real state.
- **Battery boxes**: a rechargeable can have a **type** and a **number** – *Box 1: 12 × AA*. It is *charged* or *🪫 empty*: **🪫 Empty** after use, **⚡ Charged** after charging. *Stock by type* then shows e.g. *12 rechargeables (8 charged)*.
- **NFC tag for a rechargeable**: scan a new tag – Larder asks what it is for – and under **🔌 As a rechargeable** choose one or create it (*cordless drill*, *box 1*). From then on the phone that scans it gets a push *🔌 Cordless drill – charged?* with **⚡ Charged** and **🪫 Empty**; tapping the push opens *Batteries & rechargeables*. Event `larder_rechargeable_scanned`. **✕ 🏷** at the rechargeable removes the tag.
- **The battery's own code**: in the edit dialog (✏️), **📷 Scan code** reads a code the battery already has – e.g. the small Data Matrix code with the serial number on a power-tool battery (Einhell Power X-Change, Bosch, Makita …). Scanning it in the dashboard then opens *Charged or empty?* right away. Which codes work: [Scanning: which codes Larder understands](scanning.md#scanning-which-codes-larder-understands).

## Changes

In the same dialog (**More → 🔋 Batteries, rechargeables & changes**): everything that has to be changed, swapped or checked regularly – **also without stock**.

- **＋ Change**: *water filter*, *descale the coffee machine*, *test the smoke detector*, *air conditioner filter*. **Every … weeks or months** and **Last changed**. If there is a product of the same name in stock, **🔁 Changed** takes one piece of it; otherwise it only remembers the date.
- **History**: every change is kept with the date and who did it; the row shows e.g. *changed 5×, every 49 days on average*.
- **Code or NFC tag** on the device or the filter housing: **📷 Scan code** in the edit dialog takes a QR code, a barcode or the code the device already has. Scanning it in the dashboard then asks **Changed today?** – one tap, done. A new NFC tag is assigned as for rechargeables (scan the tag → **🔌 As a rechargeable or 🔁 change**); the phone then gets a push with **🔁 Changed** (event `larder_change_scanned`).
- **A sensor instead of the calendar**: a Home Assistant sensor makes the change due when a value is reached – **at most** 5 (*filter left in %* of a robot vacuum), **from** a value, or **every** 2000 since the last change (*water meter in l*, *cup counter*). The interval stays as the fallback in case the sensor fails; a change without an interval works too.
- **Reminder**: from a week before, the start page shows it under **🔁 Replace soon**. On the due day (or when the sensor reaches the value) the event `larder_replace_due` fires once – the blueprint **Larder – batteries, rechargeables & changes** turns it into a push with **🔁 Changed** right in the notification.

<p align="center"><img src="../images/dashboard-batteries-en.png" width="250" alt="Batteries, rechargeables & changes"></p>

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fbattery_alerts.yaml)

## Medicines (pharmacy)

Medicines have a side of their own, **Pharmacy** (💊), next to food and household. **＋ → 💊 Medicine** adds them with their **expiry date**, count (packs) and price.

- **Longer warning.** Medicines count as *expires soon* earlier than food: by default **60 days** before the expiry date (setting *“Expires soon” for medicines, household and vouchers*). They then appear on the start page in the section **💊 Pharmacy**, not in the daily summary, recipes or food statistics.
- **Own places and list.** Places with the label `Larder: Pharmacy` (or `Larder: Apotheke`), e.g. the medicine cabinet or the first-aid kit in the car, are offered only for medicines, see [Food, household or pharmacy](areas.md#food-household-or-pharmacy). A default shopping list of its own (*Shopping list for medicines*), e.g. *Pharmacy*.
- **After opening.** **Open** on the card (or in the barcode dialog) marks one pack as opened. With *Keeps after opening (months)* on its card, the expiry date becomes the shorter of the printed date and that period, e.g. eye drops 1 month.
- **Categories:** pain & fever, colds, stomach & digestion, wounds & dressings, allergy, vitamins & minerals, other.
- Minimum stock, *running low*, moving and stocktake work as for packs. Recall warnings on lebensmittelwarnung.de do not cover medicines, so none are matched.

## Vouchers

Larder keeps **vouchers**, so none expires unused. **＋ → 🎟️ Voucher** adds one with the **shop or name**, **value**, **valid until**, place (place and compartment, e.g. *Study · desk drawer*) and optionally the **code**. With an AI Task set up, **📷 Read from a photo** fills these in from a photo of the voucher (please check them, the code only for administrators).

- **Own page.** As soon as there is a voucher, the switch on the **Larder** page gets **🎟️ Vouchers**; above the tiles: how many there are, the open value, and what expired or was redeemed in the last 12 months.
- **Reminder.** Vouchers warn as early as medicines (60 days by default, setting *“Expires soon” for medicines, household and vouchers*): the start page has a section **🎟️ Vouchers**, and the [medicine reminder](notifications.md#medicines-expiring) names them too (*“the Waterstones voucher worth 25 euros”*), switchable in the blueprint.
- **Redeem.** Tap a voucher: **Redeem part** lowers the remaining value (*€15 of €25 left*), **Fully redeemed** removes it, **Expired** removes it as lost (its value counts as expired). **Edit** changes value, date and code.
- **The code** is never stored in the entity state (every user could read it there): only administrators enter and see it (**Show code**).
- Vouchers can lie in any place and are not part of shopping lists, stock, recipes, recall warnings, the emergency supply or the statistics.

<p align="center">
<img src="../images/dashboard-vouchers-en.png" width="250" alt="Vouchers">
<img src="../images/dashboard-voucher-en.png" width="250" alt="A voucher">
</p>
