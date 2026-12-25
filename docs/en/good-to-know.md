# Good to know

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/gut-zu-wissen.md)

Short answers to the questions that come up most, and the rules Larder follows everywhere. The details are on the linked pages.

<!-- toc -->
- **[Where is what?](#where-is-what)**
- **[Putting things into stock: the same rules everywhere](#putting-things-into-stock-the-same-rules-everywhere)**: [Finishing it afterwards: recently put away](#finishing-it-afterwards-recently-put-away)
- **[Taking things out](#taking-things-out)**
- **[Moving](#moving)**
- **[Unknown products](#unknown-products)**
- **[Shopping list in short](#shopping-list-in-short)**
- **[Buying again: which one when?](#buying-again-which-one-when)**
- **[Packs with several pieces](#packs-with-several-pieces)**
- **[Throwing away less](#throwing-away-less)**
- **[Best-before dates](#best-before-dates)**
- **[QR codes and NFC tags](#qr-codes-and-nfc-tags)**
- **[Scanning: which codes Larder understands](#scanning-which-codes-larder-understands)**
- **[Quick access](#quick-access)**
- **[Larder by voice](#larder-by-voice)**
- **[For automations](#for-automations)**: [For add-ons](#for-add-ons) · [For every area](#for-every-area) · [Meal plan and calendar](#meal-plan-and-calendar)
- **[Storing safely: use-by date, thawed, do not refreeze](#storing-safely-use-by-date-thawed-do-not-refreeze)**
- **[Hiding features](#hiding-features)**
- **[Who may do what](#who-may-do-what)**: [Pets](#pets)
- **[Food, household, pharmacy, vouchers](#food-household-pharmacy-vouchers)**
- **[Notifications: which blueprint for what?](#notifications-which-blueprint-for-what)**
- **[Languages](#languages)**
- **[Accessibility](#accessibility)**
- **[Lost connection, restarts, old data](#lost-connection-restarts-old-data)**
- **[Troubleshooting and reporting a bug](#troubleshooting-and-reporting-a-bug)**
- **[Back to the community](#back-to-the-community)**
- **[Your data](#your-data)**
<!-- /toc -->

## Where is what?

✨ needs an [AI](best-before.md#ai-optional) (for non-administrators since 6.38 with [*AI for everyone in the household*](best-before.md#who-may-use-the-ai)), 🔑 administrators only – these buttons are hidden for everyone else (since 6.35).

| I want to … | There |
|---|---|
| see what expires soon | **Start** (tiles at the top), the [daily summary](kitchen.md#daily-summary) or the card [Larder](dashboard.md#card-for-your-dashboards) |
| find a product | **🔍** at the top of every page: every place with count and date |
| scan anything | **📷** at the top of every page (Home Assistant app): barcode, container code or compartment label |
| put the shopping away | **📥 Put the shopping away** (start page, Larder, Shopping, More): **📷 Scan**, **🧾 Receipt or invoice** or **✍️ By hand** – or tick it off in the **🛒 Shopping** mode while shopping |
| read a receipt or invoice | **📥 Put the shopping away → 🧾 Receipt or invoice** (start page, Larder, Shopping, More) – choose photo or PDF first, then check |
| put something on the shopping list | **🛒 Shopping → Onto the list …** or a **Quick add** chip; paste a list from a chat right there ([in short](#shopping-list-in-short)) |
| prepare an online order | **🛒 Shopping → ⋯ More → 📦 Prepare the order** ([online order](kitchen.md#online-order)) |
| see what I can cook | **📖 Recipes**, sorted by **Fits the stock**; **✨ AI ideas from your leftovers** with an AI |
| see what has to go this week | **More → ♻️ Rescue this week** |
| bring containers or packs to another place | **☑ Select → 📍 Move**, an empty container also with **Only move** in the fill dialog ([Moving](#moving)) |
| group products (milk), contents per piece, unit price €/kg, amount per tap | product view (product name in **More → 🗃️ Stock**) ([groups and contents](containers.md#groups-contents-and-unit-price)) |
| see which details are still missing | **More → 🧹 Data care**: per product what is missing, all in one dialog |
| see what a product did over time | **📜 History** – in the stock view, the barcode dialog, or **📜 History of …** on a card |
| see the stock with minimum stock and prices | **More → 🗃️ Stock** |
| count what is really there | **More → 📋 Stocktake**, or **📋 Start stocktake** in a compartment |
| link a tag or print a label for a compartment | scan a new tag right at the compartment, or **More → 🏷 Compartments & tags** |
| see what is opened and how long it still keeps | **Start → 🔓 Opened** (*opened … days ago*), the card shows *keeps … after opening* ([Opened packs](containers.md#opened-packs)); weekly with [Opened items](kitchen.md#opened-items) |
| enter how much is left, or weigh a pack (empty weight, scale, minimum amount in grams) | **⚖ Weight** on the card ([Fill level and weights](containers.md#fill-level-and-weights)) |
| photograph the best-before date instead of typing it | when putting away **Price/date → 📷** ✨ |
| set my own shelf life for a product | **More → 🧠 Shelf lives (learned)** 🔑 or in the product view; all ways: [Remembered estimates](best-before.md#managing-remembered-estimates) |
| know what is thawed and must not be refrozen | card and start page show **thawed** ([Storing safely](#storing-safely-use-by-date-thawed-do-not-refreeze)) |
| store leftovers (also without a recipe) | **Start → 🥡 Store leftovers** or **More → 🥡 Store leftovers**: type what is left, then an empty container, **🛍 Into a bag** or **📦 Into a box (no label)** – contents *goulash (leftover from …)* and the short leftovers date are filled in; after **🍳 Cooked** Larder asks by itself |
| put several things on the list at once | paste a list (one line per product) into **Onto the list …** ([in short](#shopping-list-in-short)) |
| be reminded at the store what is missing | blueprint **Reminder at the store** under **More → 🔔 Notifications → More blueprints** ([Shopping together](kitchen.md#shopping-together)) |
| compare prices in different stores | **🛒 Shopping → 📍 Where are you?** and **🏪 Prices per store** in the product view ([Shopping list](kitchen.md#shopping-list)) |
| milk on the list every week | **🛒 Shopping → ⋯ More → 🔁 Recurring** ([Recurring purchases](kitchen.md#recurring-purchases)) |
| fill the week by rules without AI (Monday vegetarian, Friday fish) | **Recipes → Week plan → 🧩 Fill the week** ([Fill the week by rules](kitchen.md#fill-the-week-by-rules)) |
| see what is in season | **More → 🌱 Seasonal calendar**; 🌱 on the shopping list and in the recipe book ([Seasonal calendar](kitchen.md#seasonal-calendar)) |
| show the loyalty card and vouchers at the checkout | **🛒 Shopping → 💳 Checkout**; cards under **More → 💳 Loyalty cards** ([At the checkout](kitchen.md#at-the-checkout)) |
| didn't get something | in the shopping mode **⏭** next to the item: next time or another shop ([At the checkout](kitchen.md#at-the-checkout)) |
| send the shopping list to someone without Home Assistant | **🛒 Shopping → ⋯ More → 📤 Share the list** ([At the checkout](kitchen.md#at-the-checkout)) |
| scale portions, nutrition per serving, diets and allergens | in the recipe **👥 − 4 people +**; diets when editing, allergens in the settings ([Recipe book](kitchen.md#recipe-book), [Allergens](containers.md#allergens-in-the-household)) |
| be warned about recalls | automatically on the start page; push with **Running low, recalls, changes** ([Recall warnings](containers.md#recall-warnings)) |
| see what has been lying around untouched | **More → 🧹 Data care → Long untouched** ([Data care](dashboard.md#data-care)) |
| put away right away with an NFC tag on the fridge | scan a new tag and assign it as **quick access** ([Quick access](#quick-access)) |
| be warned when the fridge or freezer is too warm | assign a temperature sensor in the area settings; warning on the start page ([Settings](reference.md#settings)) |
| contribute products to Open Food Facts | **More → 🗃️ Stock →** product → **🌍 Send to Open Food Facts** 🔑 (account in the settings) ([Back to the community](#back-to-the-community)) |
| show Larder in your own Home Assistant dashboard (ready-made dashboard, cards, badges, buttons on the tile) | [A whole dashboard in one click](dashboard.md#a-whole-dashboard-in-one-click), [cards](dashboard.md#card-for-your-dashboards) |
| build automations (e.g. a red light when something expires) | Larder's sensors ([Overview sensors](reference.md#overview-sensors)), actions and events ([For automations](#for-automations)) |
| keep wine, tobacco or hobby supplies separate and hidden (without best-before dates) | **More → Edit areas** → area → **For: Genuss / Hobby**; then the **🍷 Genuss** tab ([Genuss / Hobby](containers.md#genuss--hobby)) |
| see how much we rescue (rate, streak *🔥 nothing thrown away*) | **More → 📊 Statistics**, at the top ([Statistics](dashboard.md#statistics)) |
| offers for what we need | Settings → Configure → **Offers, coupons and receipts** (sensors of a leaflet integration); 🏷 on the shopping list ([Offers](kitchen.md#offers)) |
| use recipes from Mealie | **📖 Recipes → 🥘 Mealie** (with the Mealie integration) ([Mealie](kitchen.md#mealie-and-recipes-from-other-apps)) |
| take one piece with a tag or QR code (toilet paper) | blueprint **Take by tag or QR code** under **More → 🔔 Notifications → More blueprints** ([How](scanning.md#take-one-by-tag)) |
| undo a booking | **↩ Undo** in the message right after (2 minutes) or **More → 📒 Journal** 🔑 ([Journal](dashboard.md#journal)) |
| try Larder without installing it | the [online demo](https://yan14.github.io/ha-larder/?tour=1) with a short tour |
| understand an error message or a log warning, report a bug | [Troubleshooting and reporting a bug](#troubleshooting-and-reporting-a-bug) |
| change areas (with their storage kind), store sections (own ones too), sizes, export, import from Grocy, settings | **More → Setup** 🔑 |

Everything that used to be in the ⋮ menu is under **More** since 5.0; on the **Larder** page **Grouped by** sorts by area, compartment or category.

## Putting things into stock: the same rules everywhere

No matter how a product comes in – **📥 Put the shopping away** (scan, receipt or invoice, by hand), ticking off in the **shopping mode**, **Bought – into stock?** on the start page, **＋ Add a new pack** in the barcode dialog or a **recently used** chip in ＋ – Larder does the same:

1. A product that is **already known** goes to its **usual place** (where most of it is). It **joins an entry without a best-before date** there; otherwise a new entry is made.
2. **Price and best-before date** can be entered right away (**Price/date**, 📷 reads the date from a photo). A pack with a date of its own gets an **entry of its own**, so the oldest one is still used first.
3. The **price** goes into the price history of the product.
4. The matching item on the **shopping list is ticked off**, and *Bought – into stock?* does not offer it again.
5. **＋1** adds another pack of the same product without scanning again; price and date then apply to all of them.
6. Since 6.1 the **best-before date is suggested**: from earlier purchases of exactly this product (*milk kept 9 days when it was put away last time*), else – fresh food only – from the shelf-life table. A suggestion has a dashed frame; check it and change it if needed. Similar products never share their history (*Heinz Ketchup* and *Heinz Ketchup Zero* stay separate).

### Finishing it afterwards: recently put away

<p align="center"><img src="../images/dashboard-putlist-en.png" width="250" alt="Just put away"></p>

Since 6.1 (since 6.18 as the only list, with name and kind of the new products and **Later**), **Done** after putting away and **Add** after a receipt open **📝 Just put away**: one list with **price**, **best-before date**, **area** and **compartment** of every row, all editable, one **Save**. Only what changed is saved; a date entered for the new packs gives them an entry of their own. **More → 📝 Recently put away** shows the same list for the last 7 days (*Only incomplete ones* on by default), so nothing has to be searched one by one. Since 7.23.1 the kind can also be **Leisure / hobby**: only those areas are offered then, and no best-before date is asked for.

**Without a barcode** (fruit, bread from the bakery) type the name into **No barcode: name** while scanning. **✍️ By hand** first asks what it is: vacuum-packed meat from the butcher becomes a **bag** and gets its **NFC tag** right away; a food pack added before becomes a bag on its card under **More → Convert to … → Bag**. An **invoice** as PDF (e.g. from an online supermarket) is read by *Receipt or invoice* just like a photo of a receipt – since 6.18 also long invoices over several pages (up to 120 lines) and PDFs an app sends without a file type.

Only **unknown** products open a dialog (see below). Since 6.13 **every product gets its own place** there – suggested from the group, the product or the shelf-life table (butter → fridge); opened packs do not count ([put away each to its place](containers.md#put-away-each-product-to-its-place)). Details: [Stock](containers.md#stock), [shopping mode](kitchen.md#shopping-mode).

**Recognising leisure / hobby (since 7.29):** when a brand or product is already in a [leisure area](containers.md#genuss--hobby), Larder suggests that area for a new product instead of *household* – when putting away, after scanning and with **＋** (there as the button **🎉 Probably belongs to leisure / hobby**). It stays a suggestion, and only those who may see these areas get it. If the brand is in the kitchen, too, Larder does not guess.

## Taking things out

- **−1** takes one pack (household items: one piece). Everywhere – on the card, in the compartment view, in the barcode dialog and in a push – it asks **Used up** or **🗑 Thrown away**.
- **Thrown away** counts in the history, the [statistics](dashboard.md#statistics), the monthly report and *about €X thrown away*; used up counts as consumption (for *lasts about …* and *buy again by consumption*).
- The **last** pack of an entry removes the entry; a container is **emptied** (it keeps its code and can be filled again), a bag disappears.
- **Right on the start page:** below every *use soon* tile are **😋 Eaten** (for expired ones **🗑 Thrown away**) and, when it keeps in the freezer, **🧊 Freeze**. On the card of a container **Eaten** and **Thrown away** sit at the bottom.
- **Cooked:** *🍳 Cooked* on a recipe or in the meal plan takes the ingredients from the stock (the container with the earliest date first) and offers to put **leftovers into an empty container** ([recipe book](kitchen.md#recipe-book)).
- **Open** (packs) marks one pack as opened, optionally at another place (e.g. into the fridge), and shortens its date. **Into a container** transfers a pack into an empty container – or into a **new** one, created right there.

## Moving

Only the place changes – contents, amount and date stay, an empty container stays empty:

- **Several at once:** **Larder → ☑ Select** (or a long press on a tile), tap the entries, **📍 Move**, choose area and compartment. The compartments already used in the area show as chips below.
- **One empty container:** tapping it opens the fill dialog; at the bottom is **📍 Only move (stays empty)**.
- **Splitting packs:** on the card of a pack **Move** can move just a part (e.g. 2 of 6 into the basement).
- Moving is for administrators, because it changes the area in Home Assistant.

## Unknown products

A barcode Larder does not know yet is looked up in Open Food Facts (food), Open Beauty Facts, Open Products Facts and Open Pet Food Facts. Unknown products are **collected** while putting away, shopping or scanning and added **together at the end**: food as **packs**, everything else as **household items**. The receipt marks household goods with 🧻. If a product was renamed, Larder remembers its barcode; packs without a barcode can be linked with **🔗 Link to a product in stock**.

## Shopping list in short

Everything on the **🛒 Shopping** page ([shopping mode](kitchen.md#shopping-mode)):

- **Take over a list from a chat:** copy the list with line breaks (e.g. from WhatsApp or Notes) and paste it into **Onto the list …** (on an iPhone press and hold in the field → *Paste*). With more than one line a preview opens with one item per line; untick what should not go on the list, then **Onto the list**. Dashes, bullets and numbers at the start of a line are dropped, nothing is added twice, at most 50 lines. Typing and pressing Enter always adds just one item.
- **Quick add:** the chips below the field show what you buy often (put away in the last 60 days) and what was struck off or put away lately – never what is on the list already. Typing suggests your products.
- **Amount and note:** tap an item, e.g. **2×** and *lactose-free*. **2×** puts two packs into stock when ticked off. Lists that cannot keep a description get the note in brackets behind the name (*Milk (2× · low-fat)*); Larder still recognises the product.
- **Similar stays separate:** *milk* and *low-fat milk*, *Heinz Ketchup* and *Heinz Ketchup Zero* are always items of their own.
- **Tick off or strike off:** **○ Tick off** means bought – it goes into stock (with **Undo** in the notice). **✕ Strike off** means not needed any more – it leaves the list, nothing goes into stock (with **Undo** too). A product with a minimum stock comes back onto the list when it runs low.
- **Total:** on top *about €19.24 open · €5.37 in the basket · 1 without a price* – with the chosen store's prices, else the last paid ones.
- **Store sections:** the list follows your store (pasta & rice, canned food, baking, spices, international food, sweets & snacks …). **More → 🏪 Store sections** changes the order and adds **own sections**; on a product's card you choose its section. **📍 Where are you?** filters by store, **＋ Store** adds one.
- **Up to date without a button:** the page refreshes itself when someone else adds something. *Prepare the order*, *Recurring*, *Templates* and *Refresh* are under **⋯ More**.
- **Shopping together** (since 6.20): **📣 I am going shopping** asks the household whether anything is missing; **📋 Templates** like *Barbecue* put everything onto the list with one tap; at the store a push reminds you of what is open ([how](kitchen.md#shopping-together)).

## Buying again: which one when?

| Feature | When it puts something on the list | Set up |
|---|---|---|
| **Add to shopping list when emptied** | when a container is emptied | switch on the card of a container |
| **Minimum stock** | as soon as there are fewer packs than the minimum | stock view or the card of a pack |
| **⏳ Running low** | when a product with a minimum stock will only last until the next shopping trip (forecast) – shown on the start page, optionally straight onto the list | setting *Running low: add to the shopping list right away* |
| **🔁 Buy again by consumption** | when it will not last until the next shopping trip by its consumption – also without a minimum stock, once per purchase | stock view, per product |
| **Recurring purchases** | on fixed weekdays or every n days (bread, water) | **⋯ More → 🔁 Recurring** in the shopping mode |
| **Prepare the order** | on request: what runs out before the delivery after next, to copy or onto the list | **⋯ More → 📦 Prepare the order** in the shopping mode |
| **Changes** | what is changed or checked regularly (water filter, descaling, smoke detector) – also without stock, by code or sensor | **More → 🔋 Batteries, rechargeables & changes**, card of a household item |

Every list item Larder writes remembers the product, brand, package and place, so ticking it off puts it [into stock](#putting-things-into-stock-the-same-rules-everywhere). Details: [Shopping list](kitchen.md#shopping-list).

## Packs with several pieces

Kinder bars (5 pieces), toilet paper (8 rolls), water (6 bottles): you buy the pack and use up single pieces. That is what **pieces per pack** is for. Larder then counts **pieces**, the shopping list counts **packs**.

| Example | Set up | Result |
|---|---|---|
| **Toilet paper** (household item) | When adding, enter *2 × 8 rolls* (packs × pieces per pack, name of a piece) | Stock *16 rolls · 2 packs* |
| **Kinder bars** (food pack, since 6.11) | Since 6.16 *2 × 5* when adding (packs × **pieces per pack**); also when putting away new products and from the receipt. Later: card → **Nutrition** → **Pieces per pack** | Stock *10 · 2 packs* |

- **−1 takes one piece** (one bar, one roll) – on the card, when scanning the barcode and in the stocktake, which counts pieces too. For more per tap set **➖ Amount per tap** in the product view.
- **The minimum stock is in pieces.** *At least one pack of Kinder bars* means **minimum 5**, *at least two packs of toilet paper* **16**.
- **Whole packs go on the shopping list**, rounded up: with 3 bars left and a minimum of 5 it says *Kinder bars (1 pack)*.
- **Putting away** by barcode (📥) adds a whole pack, so 5 bars or 8 rolls.
- **Price** is the price of a pack; unit price and value are worked out per piece.

Details: [Household items](containers.md#household-items) · [Groups, contents and unit price](containers.md#groups-contents-and-unit-price).

## Throwing away less

- **🧊 Freeze instead of throwing away:** what in the fridge expires within 2 days and keeps in the freezer gets **🧊 Freeze** – on the start page tile, in the push and in the rescue list. It moves to the freezer and gets the freezer date.
- **♻️ Rescue this week:** **More → ♻️ Rescue this week** (and, if you like, as a push on Sundays) shows what has to go this week and is not planned yet, with **Into the meal plan**.
- **Freezer first:** frozen food near the end of its best quality comes first in the week suggestion and recipe ideas (setting *Freezer first*).
- **What you throw away most:** in the [statistics](dashboard.md#statistics), with a tip per product.

## Best-before dates

- **Printed or estimated:** for packs you enter the printed date (or 📷 reads it from a photo); for containers and bags Larder [estimates](best-before.md#best-before-estimate) it from the contents and the storage place (table, optionally AI) – the estimate never replaces a date you entered.
- **Opened / Thawed** shorten the date (never extend it); an opened pack shows **🫙 opened …**, so it is clear why the date is shorter than printed. Since 7.24.2 every pack counted in grams or millilitres that holds less than its full amount counts as opened too. When Larder does not know the day, it only says **🫙 opened**, and the date stays as it is. In Genuss / Hobby areas opening never sets an estimated date since 7.25, Larder only notes the day.
- **+1 day** moves a date by hand; **Best-before +2 days** in a push does the same from the notification.
- Days are shown in words: **tomorrow**, **in 3 days**, **in 2 months**, **expired yesterday**.
- **Where it is stored counts:** the estimate follows the **storage kind** of the area (fridge, 0 °C compartment, freezer, pantry). **More → 📍 Edit areas** shows what Larder recognised each area as and lets you choose the kind when nothing was recognised.
- **Unknown product:** a product the shelf-life table does not know shows up in **data care**; there (or in the product view under **🧭 Kind for the shelf life**) you choose how Larder treats it.
- **Vacuum:** on the first filling Larder asks whether you have a vacuum sealer; without one, new containers are not preset as vacuum-sealed (the date would be too long).

## QR codes and NFC tags

- **Containers** carry their own QR code (or the original Zwilling code) or an NFC tag; **compartments** (a drawer, a box, a shelf) get a tag or QR label of their own, so a scan shows everything that is there.
- **Blank stickers cannot be scanned** – the phone only reads written tags. Choose **Write a new NFC tag** / **✍ Write a new sticker**: a step of its own opens the app's writer (**Write again** if no window opened).
- **A new tag that is already written** can simply be scanned: Larder asks whether it is for a compartment, a container, a [quick access](#quick-access) or should be ignored.
- **Tags with a name in Settings → Tags** belong to something else and are never touched.
- Details: [Scanning](scanning.md).

## Scanning: which codes Larder understands

A scan with **📷** in the dashboard (the scanner of the Home Assistant app) checks in this order:

| Code | What for | How |
|---|---|---|
| **Larder's own QR code** | container, bag, compartment | print labels under **More → Print** ([Your own QR codes](scanning.md#your-own-qr-codes)) |
| **Code of a rechargeable or a change** | *Charged or empty?* or *Changed today?* | **📷 Scan code** in the edit dialog ([Rechargeables](containers.md#batteries--rechargeables), [Changes](containers.md#changes)) |
| **Barcode (EAN/UPC)** on bought goods | find, take out or put away the product | just scan – Open Food Facts & co. know the name |
| **Zwilling code** on Zwilling containers | the container with type and size | just scan |

- **The code a device already has counts too** – nothing to stick on: the small **Data Matrix code** with the serial number on a power-tool battery (e.g. *Einhell Power X-Change: Art.-Nr. 45.113.99, Ser.-Nr. 4WUMFZX*), a QR code or barcode with the serial number on a device or filter. Larder compares the whole content; a code always belongs to exactly one rechargeable or change.
- **Formats**: the scanner of the Home Assistant app (iPhone and Android) reads QR, **Data Matrix**, Aztec, PDF417 and the usual barcodes (EAN-8/13, UPC, Code 39/93/128, ITF). Very small Data Matrix codes need good light and a little distance until the picture is sharp.
- **NFC tags** are not read with 📷 but held to the phone; Larder assigns a new tag at its first scan – container, compartment, [quick access](#quick-access), rechargeable or change. The QR code of a Home Assistant tag (*…/tag/…*) counts as the same tag.
- **Without the app** (Shortcut, another scanner): the [scan webhook](scanning.md) understands the same codes and opens the rechargeable or change in the dashboard.

## Quick access

Since 6.20 fixed links open Larder right at the step – one tap instead of four. **More → 📲 Quick access** shows them ready to copy:

| Opens | In the app | In the browser |
|---|---|---|
| 📥 Put away, the camera starts | `homeassistant://navigate/larder?scan=putaway` | `https://<your-ha>/larder?scan=putaway` |
| 📷 Scan and take out | `homeassistant://navigate/larder?scan=take` | `…/larder?scan=take` |
| ✍️ Add by hand | `homeassistant://navigate/larder?scan=add` | `…/larder?scan=add` |
| 🛒 Shopping | `homeassistant://navigate/larder?view=shopping` | `…/larder?view=shopping` |

- **iPhone:** in the *Shortcuts* app create a shortcut with the action **Open URL** and the link from the *In the app* column. Put it on the Home Screen as a widget, into Control Centre or on the Action button.
- **Android:** the Home Assistant app has widgets and Quick Settings tiles that open a Home Assistant page (*Settings → Companion app → Widgets* or *Manage tiles*); enter `/larder?scan=putaway` as the path.
- **NFC tag**, e.g. on the fridge: scan a new tag – Larder asks what it is – and under **📲 As a shortcut** choose what it opens. From then on the phone that scans it gets a push that opens exactly that (event `larder_shortcut_scanned` for your own automations). The tags are listed under **More → 📲 Quick access**, where you can remove them.
- A widget that opens the camera **without** Home Assistant does not exist – Larder is not an app of its own. It always opens Home Assistant, but lands right in the scan.

<p align="center"><img src="../images/dashboard-quick-en.png" width="250" alt="Quick access"></p>

## Larder by voice

Since 7.0 you ask and book by voice – with Assist in the Home Assistant app, on the watch, with Voice PE or an AI assistant. Everything you need is in the dashboard under **More → 🗣 By voice**: example sentences, one-tap import and a field to try it out.

| You say | Larder answers |
|---|---|
| *Do we have milk?* | *Yes, Milk: 3 – 2 in Kitchen, Fridge and 1 in Basement. The first one expires in 2 days.* |
| *Where is the ketchup?* | *Ketchup: 2 in Basement, Shelf and 1 in Kitchen, Door (opened).* |
| *What expires soon?* · *What is in box 3?* | the same as the daily summary · contents and best-before date |
| *What shall I cook today?* | today's meal plan, else a recipe that fits the stock, else what has to go soon |
| *How much did we rescue this month?* / *What is our streak?* | rescue rate of the month and how long nothing was thrown away (since 7.12) |
| *How many calories does the lasagne have per portion?* | energy and protein per portion of a recipe from the book (since 7.12) |
| *How much flour is left?* | the amount in g/ml – opened packs with what is left, *one opened pack and one full* (since 7.15, [Fill level and weights](containers.md#fill-level-and-weights)) |
| *What is on offer that we need?* / *Is butter on offer?* | offers of the offer sensors for the list, things running low and bought often (since 7.11) |
| *What can I cook from Mealie?* | the Mealie recipe that uses most of what expires soon (since 7.10, with the Mealie integration) |
| *What is running low?* · *What is on the shopping list?* | below the minimum stock · the open items |
| *I ate the yoghurt.* · *The salad is bad.* | *Okay, Yoghurt is booked out. 2 left.* (used up or thrown away) |
| *I opened the ketchup.* | shortens the date like **Opened** in the dashboard |
| *Put butter on the shopping list.* · *Fill box 3 with chili.* | onto the right list (with the brand) · container filled, date estimated |
| *Next step* · *How much flour do I need?* · *Cooking timer 10 minutes for pasta* | in the [cooking mode](kitchen.md#cooking-mode) (since 7.1) |
| *I ate 2 yoghurts* · *200 grams of flour used up* · *half of the chili* | amounts and number words (*two*, *box three*); half a container stays as it is (since 7.2) |
| *I bought milk* · *Put 2 packs of pasta in the basement* | put away like **📥 Put away** – at the usual place or the one said, ticks off the shopping list; new things are under *Recently put away* (since 7.2) |
| *What do we have in the fridge?* · *What is stored in the basement shelf?* | the contents of an area or compartment, what expires first first (since 7.2) |
| *I froze the chili* · *I took the minced meat out to thaw* | like **🧊 Freeze** or **Thawed** in the dashboard (since 7.2) |
| *How long does opened cream keep?* · *How long does minced meat keep in the fridge?* | from the shelf-life table, without AI (since 7.2) |
| *Undo that* | takes back your last booking by voice of the last 10 minutes – only your own (since 7.2) |
| *What is here?* · *What expires here?* · *Put the butter here* | "here" is the speaker's area (Voice PE or a satellite with an area); bookings prefer what is in that area (since 7.5) |
| *What's for dinner tomorrow?* · *What are we eating on Friday?* · *What is planned this week?* | from the [meal plan](kitchen.md#meal-plan) (since 7.6) |
| *Plan lasagne for Friday* · *Move the curry to tomorrow* | a recipe of the book (or just the name) for the day; if the day is taken it is added and the satellite asks *Drop pizza?* (since 7.6) |
| *We cooked* · *I cooked the lasagne* | like **✓ Cooked** on today's dish (since 7.6) |
| *Fill the week* | like [Fill the week](kitchen.md#fill-the-week-by-rules) with your rules, without the preview (since 7.6) |
| *What do we need at Aldi?* · *What do I need for Friday?* | the shopping list for one shop in its order; what the day's dishes need and is not in stock – onto the shopping list on request (since 7.6) |
| *Milk is in the cart* | like *I bought milk*: ticked off and put away (since 7.6) |
| *Water filter changed* · *Batteries of the remote replaced* · *Drill battery charged* | like the dialog [Batteries, rechargeables & changes](containers.md#batteries--rechargeables) – the batteries come out of the stock (since 7.6) |
| *Which batteries does the smoke detector need?* · *How many AA batteries do we have?* | type, number and stock; which devices need them (since 7.6) |

**Follow-up questions on Voice PE and other satellites** (since 7.5): if the satellite can start a conversation (Voice PE, ESPHome satellites …), Larder asks right after its answer and listens for *yes*/*no* or a name:

- *That was the last one.* → **Onto the shopping list?** – *Yes* puts it there.
- *There are several ketchup.* → **Which one: Curry Ketchup or Heinz Ketchup?** – *Heinz* books it (with the amount said).
- *From the stock, lasagne fits …* → **Plan it for today?** – *Yes* plans it for today.

On the phone, the watch and Alexa it stays one sentence. AI assistants get the question at the end of the answer and simply carry on.

After an update with new sentences, import the blueprint **Larder by voice** again (choose *Overwrite* on import – the automation stays).

**Like the dashboard:** Larder books opened packs first, then the earliest best-before date; a group (*Milk*) counts all its products. If a name fits several products (*Heinz Ketchup*, *Curry Ketchup*), Larder asks back instead of guessing. Every booking is in the [journal](dashboard.md#journal) as *🗣 by voice* with the person and can be undone there.

**Three ways:**

- **Assist** (built-in voice assistant): import the blueprint **Larder by voice** once and create an automation from it (administrators, **More → 🗣 By voice**). It brings the sentences in English, German, French and Dutch.

  [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fvoice.yaml)
- **AI assistant:** an AI conversation agent (OpenAI, Anthropic, Google, Ollama …) with *Assist* control knows Larder without any setup and understands free phrasing too.
- **Alexa and other speakers:** fixed questions (*What expires soon?*, *What shall I cook today?*, *What is running low?*, *What is on the shopping list?*) through the script blueprint **Larder answers on a speaker**: an Alexa routine with your phrase starts the script, the Echo says the answer (via Alexa Media Player or any TTS). An Alexa routine cannot pass product names – *Where is the ketchup?* only works with Assist or a custom Alexa skill.

  [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fscript%2Flarder%2Fspeaker_answer.yaml)

For your own automations: the action `larder.voice` (`intent`, `product`, `container`, `content`, `language`) returns the sentence to say as `speech`.

## For automations

Since 6.21 Larder books without the dashboard too – from automations, scripts, an NFC tag, a button or a voice assistant. Everything lands in the [journal](dashboard.md#journal) (as *automation*, with the person when one started it) and can be undone there.

| Action | What it does |
|---|---|
| `larder.take` | Take out a product (`product`, or `device_id` for a certain entry; `amount`, `outcome`: used up/thrown away) – opened ones first, then the earliest date; a group (*milk*) works too. Since 7.15 gram-exact with `grams` (0.1 steps), since 7.23 in every area and from containers too (out of *Genuss / Hobby* only administrators): from the opened pack first, then the next one is opened |
| `larder.set_weight` | Set the empty weight, weight with content, content (two are enough) and what is left of an opened pack (`left`, `fill` in %, `weighed`), see [Fill level and weights](containers.md#fill-level-and-weights) (since 7.15) |
| `larder.add_stock` | Put away by `product` or `code` (barcode, GS1 brings the date), `packs`, optional `best_before`, `area_id`, `compartment`; without a place at the usual one; the shopping list item is ticked off |
| `larder.cooked` | A recipe was cooked (`recipe`: name or part of it, `servings`): takes the ingredients like **Cooked** in the dashboard; *only check* and staple ingredients stay. Since 7.23 with an `undo_id` for the whole dish |
| `larder.add_missing_to_shopping_list` | Everything below its minimum stock onto its shopping list (`kind`: all, food, household); what is already on it stays |

All return a response (e.g. `left`, `added`, `missing`) to use further in the automation. Example – an NFC tag at the milk shelf:

```yaml
triggers:
  - trigger: tag
    tag_id: take-milk
actions:
  - action: larder.take
    data:
      product: Milk
```


### For add-ons

🍷 `larder.get_stock` returns the stock of the *leisure / hobby* areas (e.g. for a shisha mix planner): per product and brand the packs, grams (ml for liquids: packs × size per piece, containers their amount) and under `areas` the amount per area with area name, compartments and device ids. Optional `product` (fuzzy like the search) and `area_id`. Administrators only – automations and other integrations (without a person) may; nothing is booked. Other areas only come with `scope`, see [For every area](#for-every-area).

```yaml
actions:
  - action: larder.get_stock
    data:
      product: Al Fakher
    response_variable: stock
  # stock.products[0] → {"product": "Al Fakher Mint", "brand": "Al Fakher", "packs": 3, "grams": 600,
  #   "areas": [{"name": "Bar", "packs": 1, "grams": 200, …}, {"name": "Humidor", "packs": 2, "grams": 400, …}]}
```

Book exactly what a mix used (since 7.15; out of *Genuss / Hobby* only administrators) – from the opened pack first, then the next one is opened:

```yaml
actions:
  - action: larder.take
    data:
      product: Al Fakher Mint
      grams: 12.5
    response_variable: booked
  # booked → {"product": "Al Fakher Mint", "grams": 12.5, "left": 187.5, "unit": "g", "total_left": 587.5}
```

**Since 7.16** the interface is complete enough for a planner that uses Larder as its storage. Existing fields stay as they are; new ones are only added. `api_version` and `features` in the answers tell what this version can do.

- **`larder.get_stock`** also returns per pack `brand`, `ean`, `package`, `pack_grams` (or `pack_ml`: the content of a full pack as a number), `filled_at`, `use_by` (use-by date instead of best before) and `image`; per product `pack_grams`, `min`, `min_amount`, `low`, `usage` (use per week, lasts another … days), `unit_price`, `store_prices`, `price_history`, `group`, `list`, `step`, `pack_size` and `piece` – as far as known. Since 7.23.1 `pack_grams` is always the size of the full pack, also for opened packs counted in grams (the amount when put away); when it is not known, e.g. for packs from before 7.23.1, the field is missing until it is entered under **⚖ Weight**.
- **`larder.take`** accepts a `note` (*Mix: Summer evening*). The answer says in `containers` from which packs how much came, in `emptied` whether a pack was used up, and in `undo_id` which booking it was. With too little in stock the rest is taken as before and `short` says what was missing; with `strict: true` nothing is booked then and the action fails (`not_enough`).
- **`larder.undo`** takes the booking back by its `undo_id`, as long as nothing has changed the pack since (up to 30 days).
- **`larder.get_history`** returns what was taken out of *Genuss / Hobby*, newest first, up to two years back (the first start with 7.16 brings the last 30 days from the journal): `ts`, `product`, `brand`, `outcome`, `packs`, `grams`, `note`, `area`, `undo_id`. Without `product` all of them; with `since` from a day on. Undone bookings are left out.
- **Since 7.19** Larder keeps the log for every area (two years, at most 20,000 entries) – the base for the forecast and the spending. Without `scope`, `larder.get_history` still only answers with *Genuss / Hobby*.
- **Event `larder_stock_changed`**: one per pack as soon as something changes there – right away after `larder.take`, otherwise after about two seconds. `reason` is `take`, `put_away`, `opened`, `weighed`, `moved`, `removed`, `undo` or `changed`; with `product`, `brand`, `device_id`, `area_id`, `area`, `packs_before`/`packs_after`, `grams_before`/`grams_after`, `outcome`, `note` and `undo_id`.

```yaml
actions:
  - action: larder.take
    data:
      product: Al Fakher Mint
      grams: 12.5
      note: "Mix: Summer evening"
      strict: true
    response_variable: booked
  # Mix discarded? Take it back:
  - action: larder.undo
    data:
      undo_id: "{{ booked.undo_id }}"
  # Everything taken in the last 30 days
  - action: larder.get_history
    data:
      since: "{{ (now() - timedelta(days=30)).isoformat() }}"
    response_variable: history
```

Put it on the shopping list when something runs low (since 7.17):

```yaml
actions:
  - action: larder.add_to_shopping_list
    data:
      product: Al Fakher Mint
      brand: Al Fakher     # optional
      packs: 2             # or grams: 400 – converted with the pack size, rounded up
      note: For Summer evening
    response_variable: result
  # result → {"list": "todo.genuss", "item": "Al Fakher Mint (Al Fakher, 200 g)", "added": true, "already": false, "updated": false, "packs": 2, …}
```

- **Which list:** the product's own list, else the one for *Genuss / Hobby*, else the default list. When Larder does not know the product yet, `leisure: true` puts it on the Genuss list.
- **Nothing twice:** when it is on the list, `already: true` comes back; if more is wanted than it says there, the amount goes up (`updated: true`). The same call again changes nothing. Another `brand` is an entry of its own.
- Products in *Genuss / Hobby* only for administrators; automations and other integrations may. Without a list there is an error. `features` names `add_to_shopping_list`.

### For every area

Since 7.23 the interface covers food and household too. If you ask for nothing special, you get exactly what you got before.

- **`larder.get_barcodes`** (since 7.31, in `features`): `{count, barcodes: [{ean, brand, name, pack_grams, aromas: [], in_stock, packs, list}]}` – also products that are not there right now. `list` is `own` or `imported`.
- **`scope`** for `larder.get_stock` and `larder.get_history`: `leisure` (default, *Genuss / Hobby*), `food`, `household` or `all` (everything, the medicine cabinet too; never vouchers). The answers have the same fields, plus `scope` per product or take and `kind` per pack. The history names the [reason](dashboard.md#journal) in `why`, and the dish of *Cooked* in `note`. Administrators and automations only.
- **`larder.take` with `grams`** takes from every pack with a known size and every container in grams or ml – the cat food from the feeder, 18 g of coffee beans. If a product is in *Genuss / Hobby* and in the kitchen, it comes from *Genuss / Hobby* as before.
- **Event `larder_inventory_changed`** reports every change outside *Genuss / Hobby*, with the same fields as `larder_stock_changed` and `scope`. It is off: **Configure → Advanced → Event for every stock change**. For *one* container or pack the [device trigger](reference.md#device-triggers) is easier.
- **Undo from the push:** `larder.take`, `larder.cooked` and the event `larder_cooked` have a ready-made button in `undo_action`. Put it into `data.actions` of the push, Larder does the rest. The person who booked it or an administrator may take it back; `user_id` in `larder.take` says for whom an automation books. Then `larder_notification_action_done` follows with `what: UNDO`, `undone` and, if it did not work, `reason` (`changed`, `not_allowed`, `already_undone`, `not_found`).

```yaml
# After "Cooked" a push with ↩ Undo
triggers:
  - trigger: event
    event_type: larder_cooked
conditions: "{{ trigger.event.data.undo_action is defined }}"
actions:
  - action: notify.mobile_app_your_phone
    data:
      message: "{{ trigger.event.data.recipe }} booked."
      data:
        actions: "{{ [trigger.event.data.undo_action] }}"
```

**An appliance books itself:** the blueprint **Larder – an appliance takes its share** takes a fixed amount as soon as an appliance is done (coffee machine, pet feeder, dishwasher), with a push and undo if you like.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fappliance_take.yaml)

Examples:

```yaml
# Sensor: how many coffee beans are there? (configuration.yaml)
template:
  - triggers:
      - trigger: time_pattern
        minutes: "/30"
      - trigger: homeassistant
        event: start
    actions:
      - action: larder.get_stock
        data:
          product: Coffee beans
          scope: food
        response_variable: stock
    sensor:
      - name: Coffee beans
        unit_of_measurement: g
        state: "{{ stock.products | map(attribute='grams') | select('number') | sum }}"
```

```yaml
# Once a week: what was used, into a Google spreadsheet
actions:
  - action: larder.get_history
    data:
      scope: all
      since: "{{ (now() - timedelta(days=7)).isoformat() }}"
    response_variable: history
  - repeat:
      for_each: "{{ history.entries }}"
      sequence:
        - action: google_sheets.append_sheet
          data:
            config_entry: YOUR_SHEET
            worksheet: Larder
            data:
              Day: "{{ repeat.item.ts[:10] }}"
              Product: "{{ repeat.item.product }}"
              How: "{{ repeat.item.outcome }}"
              Packs: "{{ repeat.item.packs }}"
              Grams: "{{ repeat.item.grams or '' }}"
              Reason: "{{ repeat.item.why or repeat.item.note or '' }}"
```

```yaml
# For an AI assistant: create a script and expose it to Assist
script:
  larder_stock:
    alias: Look into the stock
    description: Says what is in stock. Without a product everything.
    fields:
      product:
        description: Name of a product
        selector:
          text:
    sequence:
      - action: larder.get_stock
        data: "{{ dict(scope='all', product=product) if product | default('') else dict(scope='all') }}"
        response_variable: stock
      - variables:
          answer: "{{ {'products': stock.products | map(attribute='product') | list, 'packs': stock.products | map(attribute='packs') | list} }}"
      - stop: done
        response_variable: answer
```

### Meal plan and calendar

**📅 Meal plan as a to-do list:** `todo.larder_meal_plan` shows the planned meals from today on (due: their day). **Ticking off = cooked** – the ingredients are taken out; renaming, moving to another day and deleting work too, a new item is a note (*Lunch: leftovers*). So the plan is in the Home Assistant app, in widgets and with Assist.

**🗓 Own calendar:** `calendar.larder` shows best-before dates, thawing and the meal plan – no setup, live from Larder. It is there as long as no calendar is chosen under *Hints & notifications*; the switch **Larder's own calendar** there turns it on or off for good. A chosen calendar keeps getting its entries as before ([best-before dates in your calendar](kitchen.md#best-before-dates-in-your-calendar)).

## Storing safely: use-by date, thawed, do not refreeze

Since 6.25:

- **Use-by instead of best-before** for raw minced meat, poultry, meat, game, raw sausages and raw fish (by the shelf-life table): the card shows **use by: tomorrow**, after it **⛔ do not eat any more** – no "still good", *do not eat any more* in the daily summary, and the push has no **Best-before +2 days** and no freezing any more, only *Thrown away* and *Used up*. In the freezer the best quality still applies. In the **product view** change it under **Date**: automatic, use-by or best-before (e.g. for cured ham with a best-before date).
- **🧊 Thawed – eat soon:** what you mark as thawed (button *Thawed*, meal plan, push) Larder remembers with the day; the start page lists everything thawed with until when.
- **Do not refreeze:** when thawed raw food is to go back into the freezer (🧊 *Freeze* on the start page or in the rescue list, *Move* into a freezer area), Larder asks first: *cook it first, then freeze it*. Not for cooked food (dishes, leftovers).
- **Leftovers labelled:** after *Cooked* → *Store the leftovers* the contents say *Lasagne (leftover from Dec 5)* – on the label too – and the date is 3 days later (can be changed in the dialog).

## Hiding features

No medicine cabinet, no prices? Under **Settings → Larder → Configure → Features** (since 6.16) you switch **medicine cabinet, vouchers, household items, prices, meal plan, recipes, product pictures**, **reusable containers** and **[purpose and reason](dashboard.md#journal)** (since 7.22) off one by one. **Without special containers** (since 6.28): *Reusable containers* off – also right in *Get started* ("No, only packs") – hides empty containers, *Container* when adding, batch cooking and container sizes; packs and bags stay. They then disappear from the dashboard – the tabs above the storage, the sections of the start page, the kinds when adding, price fields, cost and values, the recipe page (when recipes and meal plan are both off) – and from the reminders (best-before reminder, thawing, *What's for dinner today?*). **Nothing is deleted:** switch it on and everything is back.

## Who may do what

| | Everyone in the household | Administrators only |
|---|---|---|
| Fill, empty, −1, open, move packs | ✓ | |
| Shopping list: add, tick off, strike off, amount and note | ✓ | |
| Add bags, packs, household items, medicines, vouchers | ✓ | |
| Add containers, link a tag to a container | | ✓ |
| Link compartments with tags, print labels | ✓ | |
| Selection and serial scan, moving, remembered estimates, export and import, settings | | ✓ |
| Storage kind of areas, own store sections, choosing the shopping list in the first steps | | ✓ |
| Read the journal / undo a booking | ✓ | ✓ (undo) |
| AI features (recipe ideas, receipt, shopping photo, date, contents and voucher from a photo) | ✓ with [*AI for everyone in the household*](best-before.md#who-may-use-the-ai) (since 6.38) | ✓ (with *AI Task*) |
| Recipes into the recipe book (also from a photo, PDF or link), learned shelf lives | | ✓ |
| Notifications: test message, watch a product / import blueprints | ✓ (📨 *Ask an admin* for the rest) | ✓ |
| Voucher codes | | ✓ |

### Pets

Since 7.24, off by default: switch it on under **Settings → Larder → Configure → Features → Pets**. Then there is the side **🐾 Pets** for food, litter and treats next to household and pharmacy.

- **Nothing to convert:** Larder recognises pet supplies by their name (*cat food*, *dog treats*, *cat litter*, well-known brands). What is there as a household item already moves to the new side by itself.
- **Not recognised, or wrongly?** Tick or untick **🐾 For pets** in the product view. What you add with **＋ → 🐾 For pets** always belongs there.
- **Put away as food?** The data care suggests making it a household item.
- **Consumption and shopping** work as for household items: *lasts another … days*, minimum stock, cost per month in the statistics. The settings have a shopping list of its own under **Shopping**; without it the household list is used.
- **Barcodes** are also looked up at Open Pet Food Facts.

For automations they stay household items. When you switch the feature off, they are back there.

## Food, household, pharmacy, vouchers

The switch at the top of the **Larder** page shows one side at a time. Areas belong to one side (e.g. *Bathroom* → household) or both; see [Food, household or pharmacy](containers.md#food-household-or-pharmacy). Household items and medicines have their own, longer warnings and are not part of the daily summary of food; medicines have their [own reminder](kitchen.md#medicines-expiring). *Vouchers* only appears once there is one.

## Notifications: which blueprint for what?

Quickest: **More → Notifications** – every blueprint is listed there with **Import**.

<p align="center"><img src="../images/dashboard-notify-en.png" width="250" alt="Notifications"></p>

| Blueprint | Sends |
|---|---|
| [Daily summary](kitchen.md#daily-summary) | what expires soon, optionally one push per entry with the buttons **Used up · Thrown away · Best-before +2 days · On the list** (and **🧊 Freeze** for what keeps in the freezer), recipe ideas, voice output |
| [Weekly review](kitchen.md#weekly-review) | last week eaten / thrown away (value), next week's expiring food, a recipe idea |
| [Opened items](kitchen.md#opened-items) | once a week everything opened that runs out soon, with how long ago it was opened |
| [Delivery day](kitchen.md#online-order) | on the delivery day of your online order, with **Put away** |
| [Shopping started](kitchen.md#shopping-together) | *Yan is at Rewe – anything missing?* when someone taps **📣 I am going shopping** (since 6.20) |
| [Reminder at the store](kitchen.md#shopping-together) | on entering the zone of a store, what is still open there (since 6.20) |
| [Rescue list of the week](kitchen.md#rescue-list-of-the-week) | once a week what has to go this week and is not planned, with **Into the meal plan** |
| [What's for dinner today?](kitchen.md#meal-plan) | in the afternoon today's planned dish, what is missing or still has to thaw, with **Cooked** and **Tomorrow** (since 6.14) |
| [Monthly report](kitchen.md#monthly-report) | the previous month compared with the month before |
| [Year review](kitchen.md#year-review) | on 1 January the year before: eaten, rescued, thrown away |
| [Medicines expiring](kitchen.md#medicines-expiring) | medicines, dated household items and vouchers on chosen weekdays |
| [Running low and recalls](kitchen.md#running-low-and-recalls) | running low, recall warnings, replacement due |
| [Batteries & rechargeables](containers.md#batteries--rechargeables) | when a device runs low on batteries or a rechargeable needs charging (since 6.28) |
| [Stocktake of the week](containers.md#stocktake) | on Saturdays the compartment checked longest ago, with **Start stocktake** (since 6.26) |
| [At the fridge and the compartments](kitchen.md#at-the-fridge-and-the-compartments) | an announcement when the fridge door opens and something expires today; what is in a scanned compartment |
| [Cooking timer](kitchen.md#cooking-mode) | an announcement or push when a timer of the cooking mode is done |
| [Offers you need](kitchen.md#offers) | a push when something on the list, running low or bought often is on offer (since 7.11) |
| [Take by tag or QR code](scanning.md#take-one-by-tag) | asks on the phone that scanned *Take 1× toilet paper?* and takes it out (since 7.13) |
| [Appliance books itself](#for-every-area) | books a fixed amount as soon as an appliance is done, with a push and **↩ Undo** if you like (since 7.23) |

Besides that, the scanning phone gets a notification after an NFC scan (setting *NFC: notify the phone*), and the [overview sensors](reference.md#overview-sensors) work in your own automations.

**More → 🔔 Notifications** (since 6.28) imports each of these blueprints with one tap, shows the name of your phone to enter and sends a test message.

## Languages

Larder follows the language of your Home Assistant user: **English**, **German**, **French** and **Dutch** (since 6.0) – the dashboard, the cards, the settings, the notifications and speech, the reports and the shelf-life table (food names and area names like *réfrigérateur* or *koelkast* are recognised). Other languages fall back to English. Since 6.2 the dashboard sends **your own** language (your Home Assistant profile) when it estimates a date: the words of your language come first (*pommes* are apples for a French user, chips for a German one) and the tip is in your language. Notifications, sensors and automations have no user and use the system language. For German and English, French and Dutch words are not used at all.

**One word for one thing** (since 6.35): an opened pack is called **opened** everywhere (*🫙 opened …*, *Opened items*, *Mark as opened*) – in German *angebrochen*, in French *entamé*, in Dutch *aangebroken*. "Open" only means open entries of a list.

French and Dutch are **translations without a native speaker** (made with the help of an AI and checked against Home Assistant's own wording). Some phrases may sound stiff. Corrections are very welcome – as an [issue](https://github.com/yan14/ha-larder/issues) or a pull request on `translations/fr.json` / `nl.json` and the text tables in `frontend/`.

Since 6.33 every text exists in all four languages – also the CSV export, labels (*DDM*, *THT*), emergency-supply purchases and the blueprint list; a test checks this on every change.

## Accessibility

Since 6.33:

- **Screen readers** (VoiceOver, TalkBack): every button and field has a name, dialogs announce their heading, **Escape** closes them (keyboard on a tablet), and the focus returns afterwards. An automatic test (axe-core) checks views and dialogs.
- **Large font**: with the largest system font everything stays readable, nothing sticks out over the edge.
- **Thumbs**: small buttons (tick off, strike, eaten/thrown away, chips) are at least about 36 px, text links have a larger hit area.
- **Contrast**: hints in orange and red are darker or use dark text. The main colour (light blue) comes from your Home Assistant theme; for more contrast pick a theme with a darker primary colour there.
- **Dark theme and themes** (since 6.36): Larder takes the colours of your Home Assistant theme. Checked (contrast with axe-core, every view and every item under *More*) with the light and dark default theme and three popular community themes in the style of iOS Dark, Mushroom and Material You. The badges *soon* (orange) and *expired* (red) have fixed colours so they are readable in every theme; red and orange text is mixed towards the text colour. Only QR codes and product photos stay white.

<p align="center"><img src="../images/dashboard-dark-en.png" width="250" alt="Start page in the dark theme"> <img src="../images/dashboard-dark-stock-en.png" width="250" alt="Stock in the dark theme"></p>

## Lost connection, restarts, old data

Since 6.34:

- **No double bookings**: if the connection drops while you tap *Eaten*, *Put away*, *Tick off* or *Changed*, the dialog stays open and says *No connection to Home Assistant – please tap again in a moment*. Tap again and Larder recognises the same booking: if the first one did arrive, nothing is booked twice.
- **Offline**: when the phone has no network, Larder says so right away instead of silently doing nothing. No answer after 20 seconds counts as *no connection* too. Only on the shopping list ticking goes on: [Without a connection](kitchen.md#without-a-connection).
- **Plain errors**: a sentence instead of error codes – *Only administrators can do this*, *An entry does not fit*, *the details are in the Home Assistant log*.
- **Old or broken data**: an update from an old version reads everything it knows. If a single stored entry is broken, only that one is skipped (with a warning in the log) – Larder starts anyway, everything else stays.
- **Speed**: a measuring test with 120 packs and 150 containers runs on every change and fails when Larder would get noticeably slower.

## Troubleshooting and reporting a bug

**Messages in the dashboard.** *No connection to Home Assistant – please tap again in a moment*: just tap again, Larder never books twice ([Lost connection](#lost-connection-restarts-old-data)). *Only administrators can do this*: the action is locked for your account ([Who may do what?](#who-may-do-what)). *The details are in the Home Assistant log*: search for *larder* under Settings → System → Logs.

**Warnings in the Home Assistant log.** *Updating state for date.… (…LarderBestBefore) took 2.4 seconds. Please create a bug report* means: Home Assistant measured updating an entity as slow. Your data is not affected, Home Assistant only paused for a moment. If it happens once (e.g. right after a restart while the system is busy), you can ignore it; if it happens often, open an issue. Since 7.14 Larder also writes a line of its own for a slow best-before entity (*Attributes of date.… took … s (now: storage … ms, use_by … ms)*) – please include it.

**Download diagnostics.** ⋮ on the entry of a container or pack under Settings → Devices & services → Larder → **Download diagnostics** collects the settings, the entry and its entities (without the secret webhook ID and without remembered estimates).

**Reporting a bug.** On [GitHub → Issues](https://github.com/yan14/ha-larder/issues): the Larder version, what you did, what happened, the lines from the log and – for a single entry – the diagnostics.

## Back to the community

Larder lives on [Open Food Facts](https://world.openfoodfacts.org) and [Open Prices](https://prices.openfoodfacts.org). Since 6.19 you can give something back – never on its own, always with one tap and only as an administrator:

- **Set up:** Settings → Larder → Configure → **Community**: user name and password of your (free) Open Food Facts account; the same account works for Open Prices. **Test server** is on – everything first goes to the test servers (`world.openfoodfacts.net`, `prices.openfoodfacts.net`). Switch it off once you have tried it there.
- **Send a product:** the product view (Stock → product) shows **🌍 Send to Open Food Facts** when it has a barcode. Name, brand, quantity and category are filled in and can be changed, a photo of the front is optional. What is already in the database is only added to. Household items and medicines go to Open Products Facts.
- **Share prices:** after a **photo of a receipt**, **📝 Just put away** shows **🌍 Share prices**. Larder shows the photo large – check it for personal data (card number, name, address) and confirm with the tick. Search the shop once on the map (OpenStreetMap); Larder remembers it for the next receipt. Only products with a barcode and a price are sent, the photo as proof.
- **Never sent:** invoices as PDF (e.g. online shops) – they contain your address. Larder blacks out nothing automatically; what is on the photo becomes public (free licence).

## Your data

Everything is stored locally in Home Assistant (`.storage/larder.*` and the entities). Larder only goes online for: barcodes (Open Food Facts and its sister databases), price estimates ([Open Prices](https://prices.openfoodfacts.org)) and recall warnings (lebensmittelwarnung.de); only what you give [back to the community](#back-to-the-community) yourself is sent. The **AI** is optional and goes through Home Assistant's *AI Task* integration with the provider you chose: recipe ideas get contents, quantities, days left and storage places; photos (recipe, receipt, date, voucher) are sent once and deleted right away. **More → 📦 Export and import** exports the inventory and the history as CSV and backs up the remembered estimates.
