# Containers, bags, packs and household items

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/containers.md)

<!-- toc -->
- **[Adding a container](#adding-a-container)**: [From the dashboard (recommended)](#from-the-dashboard-recommended) · [Through the integration](#through-the-integration) · [Renaming a container](#renaming-a-container)
- **[Bags and packs](#bags-and-packs)**: [Stock](#stock) · [Put away: each product to its place](#put-away-each-product-to-its-place) · [Product pictures](#product-pictures) · [Groups, contents and unit price](#groups-contents-and-unit-price) · [Recall warnings](#recall-warnings) · [Stocktake](#stocktake)
- **[Household items](#household-items)**: [Batteries & rechargeables](#batteries--rechargeables) · [Changes](#changes)
- **[Medicines (pharmacy)](#medicines-pharmacy)**
- **[Vouchers](#vouchers)**
- **[Areas and labels](#areas-and-labels)**: [Pictures of areas and compartments](#pictures-of-areas-and-compartments) · [Food, household or pharmacy](#food-household-or-pharmacy) · [Template for the area label](#template-for-the-area-label)
- **[Filling containers](#filling-containers)**: [Container sizes](#container-sizes) · [Batch cooking](#batch-cooking) · [Nutrition](#nutrition) · [Allergens in the household](#allergens-in-the-household) · [Several contents in one container](#several-contents-in-one-container) · [Own mixes](#own-mixes)
<!-- /toc -->

## Adding a container

There are four ways. The two NFC ways need the Home Assistant app on a phone with NFC:

| Way | For |
|---|---|
| **Create new QR code** | Containers without a code; Larder creates an ID and a [QR code to print](scanning.md#your-own-qr-codes) |
| **Read Zwilling QR code** | Original Zwilling containers |
| **Write a new NFC tag** | Blank NFC sticker; Larder creates the container and the tag and writes it |
| **Scan NFC tag** | Tag that is already written; Larder creates the container and links it |

### From the dashboard (recommended)

**＋** on the **Larder** page of the dashboard offers all four ways:

<p align="center"><img src="../images/add-dialog-en.png" width="560" alt="Add container dialog"></p>

- **Create new QR code** generates a new unique ID. Afterwards open the card (or the device) and print the QR code.
- **Read Zwilling QR code** needs the content of the original code or just the ID. When you come from [📷 in the app](scanning.md#scanning-in-the-app) or the iOS Shortcut, the field is already filled in.
- **Write a new NFC tag** only appears in the app on a phone that can write tags. For **Scan NFC tag** you hold the phone to the tag. Details in [NFC tags](scanning.md#nfc-tags).
- Name and area are optional. You can change both later (the area right on the card).
- **Vacuum**, **Add to shopping list when emptied** (once a shopping list is chosen) and **Flexible storage place** with **After emptying, back to** can be set right away; you can change them later on the card.

### Through the integration

Since 4.7 adding the integration (Settings → Devices & services → **Add integration** → "Larder") only creates the main entry **Larder**: no container, no questions, the dashboard is there right away. The main entry holds the settings (**Configure**); installations from before get it automatically. Adding the integration again offers the two QR ways for a container; everything else, and NFC tags, is easier in the dashboard.

**Create new QR code**

For containers without a (readable) Zwilling code. The integration generates a new, unique ID in the format `HA-XXXXXXXX` (8 characters, without the easily confused 0/O and 1/I). The `HA-` prefix keeps it clearly apart from Zwilling IDs (e.g. `34OL`), so the two cannot overlap. You can optionally give the container a name. Afterwards you find the QR code as an image on the device (see [Your own QR codes](scanning.md#your-own-qr-codes)).

**Read Zwilling QR code**

For existing Zwilling containers. Paste the content of the QR code, for example

```
zwilling://zwillingapp/food-storage/in/?tc=42ML30&s=m&cc=34OL
```

The ID alone (`cc`, here `34OL`) is enough as well. You can optionally give the container a name. Each container can only be added once.

Home Assistant has no camera in this dialog. Easier: add the first container with **Create new QR code**, then scan the Zwilling codes with [📷 in the app](scanning.md#scanning-in-the-app). On iOS the [Shortcut](scanning.md#ios-shortcut-for-the-original-zwilling-codes) also works.

### Renaming a container

Settings → Devices & services → **Larder** → the container's entry → More → **Reconfigure**. The ID stays, so printed QR codes and NFC tags keep working.

## Bags and packs

Not everything lives in a reusable box. **＋** on the **Larder** page asks what you want to add:

| Kind | Own code (QR/NFC) | After emptying | Typical use |
|---|---|---|---|
| **Container** | QR code or NFC tag | stays and is filled again | boxes, jars |
| **Bag** | NFC sticker or QR code | disappears (stays in the history and statistics) | vacuum bags with minced meat or game, freezer bags |
| **Pack** | none – the barcode of the pack is enough | disappears; with a count it goes down by one | cans, jars and packets in the pantry |

<p align="center">
<img src="../images/dashboard-add-en.png" width="250" alt="What do you want to add?">
<img src="../images/dashboard-bags-en.png" width="250" alt="Add bags">
<img src="../images/dashboard-packs-en.png" width="250" alt="Add packs">
</p>

Bags and packs can be added by everyone in the household, containers only by administrators.

**Bags.** Choose the area (e.g. the freezer) and enter one row per content; **×** makes several bags with the same content (4 × minced meat, 500 g each). **Vacuum sealed** is preset, and the best-before date is [estimated](best-before.md#best-before-estimate) unless you enter one. The bags are named "Bag 1", "Bag 2" … Afterwards mark each bag:

- **📡 NFC stickers** goes through the new bags one after another: **✍ Write sticker** in the Home Assistant app writes a blank sticker, or simply scan a sticker that is already written; **Skip** leaves a bag without one.
- **🖨 Labels** opens the [label sheet](scanning.md#label-sheet) for exactly these bags.

A bag works like a container (scan it, take a portion, **Opened**, **Thawed**, recipes, meal plan). When you empty it, the bag and its entities are removed and its NFC tag is unlinked, so nothing piles up. The tag itself stays under Settings → Tags (that list belongs to Home Assistant); delete it there if you like. If an old sticker or label is scanned by mistake, Larder says when that bag was emptied instead of opening something else. Codes are never used twice; a sticker that survived can be written or scanned again for a new bag.

**Packs.** One row per product with the **count** and the best-before date printed on the package; **📷 Scan barcode** (Home Assistant app) fills in the name, brand and [nutrition](#nutrition) from Open Food Facts. Packs have no code and only a few entities (contents, compartment, quantity, unit, best-before date, days left, empty), so even many of them stay light. They show up everywhere containers do: expiring soon, [daily summary](kitchen.md#daily-summary), [recipes](kitchen.md#recipes), [statistics](dashboard.md#statistics), the filter **Packs** on the containers page (📦 on the tile).

**📷 Receipt** (with an [AI](best-before.md#ai-optional) set up) reads a photo of your shopping receipt – since 6.1 also an **invoice or order confirmation** of an online order or delivery service (e.g. REWE online), as a **PDF** (several pages) or screenshot; delivery fees, deposits and discounts are left out: the food items and their count appear as rows, household goods marked 🧻 (new ones become household items, since 5.0), deposits and totals are left out, and the price of one pack goes into the price field. Check them, add the best-before dates (or leave them empty) and press **Add**. Products that are already in stock go to their **usual place** and join a pack there, like in the shopping mode (since 4.11.1); the **area** and optional **compartment** in the dialog apply to new products only. Since 4.12 the receipt also ticks off the matching items on the shopping lists, so nothing is added twice. Since 6.7 you reach it everywhere with **📥 Put the shopping away → 🧾 Receipt or invoice**: choose **📷 Photo of the receipt** or **📄 PDF invoice** first, then the list opens with the products read from it – no empty row first. **Since 6.13** the AI knows your product names: a till abbreviation is mapped to a product only when it is clearly the same one (*Heinz Toma.Ket* → *Heinz Ketchup*; lines with different prices stay apart). Every line shows what was read and recognised (*🧾 Heinz Toma.Ket → Heinz Ketchup · ✓ known*) and gets its **own place** like [putting away](#put-away-each-product-to-its-place); known products go to their place, moved ones are created where you put them.

**Compartment suggestions:** wherever you enter a compartment (adding bags and packs, moving, the card, the fill dialog), the compartments already used in the chosen area appear as chips below the field, the most used first; tap one instead of typing. Typing filters the chips, and compartments you entered before are remembered on the device even when nothing is left in them.

- **−1** on the card takes one pack; the last one removes the entry.
- **Move / split** brings some or all packs of an entry to another area and compartment (e.g. 2 of 5 ketchup to *Pantry · Cupboard*). If the same food with the same best-before date is already there, the packs are merged; otherwise a new entry with the same data is created.
- **Minimum stock** on the card (e.g. at least 4 ketchup) applies to the product, i.e. to all packs with this contents in every place, and is kept when the last pack is gone. As soon as there are fewer, the product goes onto the [shopping list](kitchen.md#shopping-list) (with brand and package, not twice).
- **Move into a container** opens a pack: choose an empty container – or **＋ New container** (administrators, since 5.3.1), which is created and filled right away –, the contents and nutrition move into it, and the best-before date is estimated again for the opened food (at most the printed date).

<p align="center">
<img src="../images/dashboard-pack-en.png" width="250" alt="Card of a pack">
<img src="../images/dashboard-transfer-en.png" width="250" alt="Move into a container">
</p>

### Stock

<p align="center">
<img src="../images/dashboard-stock-en.png" width="250" alt="Stock">
<img src="../images/dashboard-move-en.png" width="250" alt="Move">
</p>

**More → 🗃️ Stock** (since 6.29 also **🗃️ Stock** at the top of the *Larder* page, back with **📦 Entries**) lists all packs by product, summed over every place, with brand, package and where they are (tap a place to open the pack). Set the **minimum stock** of every product right there; products below it are marked *too few* or *none left*. Products with a minimum stay in the list even when none are left. **👁 Watch a product** (since 6.28) gives a product that is not there at all a minimum (*always at least 2 packs of coffee*) – it goes onto the shopping list right away; on the household side it counts as a household item. **Oldest first:** the places of a product are sorted by best-before date, the earliest one is shown next to the product, and the card of a pack warns when an older pack of the same food lies somewhere else.

**How long it lasts.** Every pack you take (−1, emptying, stocktake) is counted; moving or opening a pack is not. From that, the stock view and the card of a pack show **lasts about 6 weeks · from 4 takes in 6 months**. The forecast looks at the last 90 days and widens to 180 or 365 days when there are fewer than 3 takes; recent takes count more. Below the line, **Suggestion: at least 2** sets the minimum stock to what you use during the *Stock: days until the next shopping trip* (setting, 7 days by default) – with a tap, nothing changes by itself.

**By amount (since 7.19).** When Larder knows the pack size, it counts in grams or millilitres: *about 450 g per week · lasts about 2 weeks*. So 250 g from an opened pack count too, not only the empty pack. This needs three takes with a known amount and is used for *running low*, *buy again by consumption*, the order and the suggested minimum (*at least 2 (about 900 g)*). Products without a size are counted in packs as before.

**Prices and value.** A pack can have a **price** (one pack): in the pack dialog, on the card, or read from the **📷 Receipt**. Larder remembers it per product. Since 6.1 it can also be changed later in the **product view** (💶 *Price per pack*, optionally with the store) – for all packs of exactly this product; data care *Without a price* opens it directly. Without a price of your own, packs with a barcode get an estimate from [Open Prices](https://prices.openfoodfacts.org) (Open Food Facts, ODbL): the median of the last year in euro, marked *(Open Prices)*. The card of a pack and the stock view show the price per pack, the value of each product and the **total value**; the statistics and the monthly report add **about €X thrown away**. Since 4.11 the stock view shows a **price history** once a product has had different prices of your own (*€1.79 → €1.99 → €2.49*).

**Scan a barcode.** Scan the barcode of a pack with **📷** (start page, **Larder** page) or **📷 Barcode** in the stock view (Home Assistant app). Larder shows every place where this product is, with count and best-before date, opened and **oldest first**. Each place offers, for one pack:

- **Used up**: −1 (household items: one piece); the last pack of an entry empties it.
- **Thrown away**: −1, recorded as thrown away in the history and [statistics](dashboard.md#statistics), with its value.
- **Open**: opens the pack, optionally to another place (e.g. into the fridge), see [opened packs](#opened-packs).
- **Move**: puts it in another place without opening it.
- **Into a container** (food packs, since 5.3.1): transfers the pack into an empty container – or **＋ New container** (administrators) creates one and transfers it right away.
- Tapping the **place** (or **Details**) opens the card of that pack with date, price and everything else.

**＋ Add a new pack** adds another pack of the same product, filled in with name, brand, barcode, price and the place where most of it already is. A product that is not in stock can be added as a pack right away. If you renamed the product, the barcode is remembered; packs added without a barcode can be linked with **🔗 Link to a product in stock**.

<p align="center"><img src="../images/dashboard-code-en.png" width="250" alt="Take by barcode"></p>

**Put away after shopping.** **📥 Put away** (start page, stock view or More) opens the app's barcode scanner and keeps it open: scan the bought products one after another. A product that is already in stock becomes one more pack at its usual place (where most of it is), with brand, barcode and price; the scanner confirms it right away (*Ketchup → Basement · Shelf*). It joins an entry there without a best-before date, otherwise a new entry is made; **Price/date** next to it enters the price and the printed date right away (a pack with its own date gets an entry of its own); **📷** there reads the printed date from a photo (administrators with an AI Task, since 5.1). **＋1** adds another pack of the same product without scanning again; price and date then apply to all of them. The matching item on the shopping list is ticked off (since 5.0). Household items get a whole pack (pieces per pack). Unknown barcodes are collected with the name from the product databases and added together at the end (**Add as packs** / **as household items**). Items of these products under *Bought – add to stock* are taken care of. Without the app's camera (e.g. in a browser) type the barcode and press **Add**. Since 6.9.1 **📥 Put the shopping away → ✍️ By hand** first asks what it is (pack, **bag**, household item, medicine): vacuum-packed meat from the butcher becomes a bag and gets its **NFC tag** right after adding. A food pack already added becomes a bag on its card under **More → Convert to … → Bag** and can then get a tag. Since 6.8 goods without a barcode (fruit, bread from the bakery) go through the field **No barcode: name** – known ones go to their place, new ones are added at the end like unknown barcodes.

<p align="center"><img src="../images/dashboard-putaway-en.png" width="250" alt="Put away after shopping"></p>

#### Opened packs

**Open** on the card of a pack (ketchup, jam, UHT milk …) asks where the opened pack goes, e.g. the fridge door. With a count of more than one, one pack is split off as its own entry. It is marked **🔓 opened**, and its best-before date becomes the shelf life **after opening** at the new place – from the built-in table with USDA FoodKeeper values (e.g. ketchup 6 months in the fridge, mayonnaise 2 months, mustard 1 year), otherwise from the AI asked for *after opening*, otherwise *shelf life after opening* from the settings – at most the printed date. The **Opened** button on a container card works the same way and says where the value comes from. Opened packs come first when you scan a barcode and in the stock view. Since 5.6 **Opened** on any card also notes the day of opening (once), the start page lists everything opened under **🔓 Opened**, and the expiry reminder says how long ago an item was opened (*Mayonnaise (fridge, opened 7 weeks ago): in 7 days*; `opened` and `opened_days` in the response of `larder.get_expiring`).

<p align="center"><img src="../images/dashboard-open-en.png" width="250" alt="Open a pack"></p>

#### Fill level and weights

**⚖ Weight** on the card of a pack or container (and in the barcode dialog) shows how much is left and takes three weights (since 7.15):

- **How much is left?** One tap on **full**, **¾**, **½** or **¼** is enough – or enter what is **left** in grams or weigh the opened pack (**Weighed now, with the pack**: left = weighed − empty weight). The pack then counts as opened, the card shows *🔓 Opened on … · about 600 g left (60 %)*. For containers and packs in g/ml the amount itself is what is left. Since 7.23.1 you can enter everything at once, also for packs counted in grams: *Weighed now* decides what is left, *Weight with content* and *Content of a full pack* belong to the full pack. If a new weight of a closed pack is far below its size, Larder asks whether that is what is left.
- **➖ Take an amount** (since 7.25, a button of its own next to it): type *10 g* out of a 200 g pack, Larder works out the rest. Counts as used or thrown away; the first take opens the pack.
- **Three weights:** **empty weight** (pack, container), **weight with content** and **content of a full pack**. Two are enough, the third is calculated (*calculated*). Entering a third value replaces the oldest. Larder remembers the empty weight for the next pack of the product, for Larder containers for exactly that container (*remembered*). Otherwise the content comes from the package size (*package size*). For liquids 1 ml counts as 1 g (an estimate).
- **Scale:** any sensor with a weight (g, kg, lb, oz – e.g. an ESPHome load cell under the flour jar) is linked to the pack or container. The fill level follows it: sensor value − empty weight.
- **Minimum amount:** *below 300 g → shopping list*, next to the minimum stock in packs (also in the product view). Below it the product goes onto its shopping list and `larder_running_low` fires (`reason: amount`, `amount`, `min_amount`) – once, until there is enough again.

The stock counts opened packs with what is left (*≈ 1.6 kg*). **Cooked** takes the amount the recipe needs from the opened pack or container and opens the next one when one is not enough. The cook dialog shows *⚖ takes 250 g, 750 g stays*. Larder converts spoons, cups and pieces per ingredient (*2 tbsp flour ≈ 20 g*, *2 onions ≈ 160 g*): first your value in the product view (**Spoons and pieces in grams**), then a small table. By voice: *How much flour is left?* → *About 1.6 kg of flour is left – one opened pack and one full.*

ESPHome example (load cell with HX711, output in grams):

```yaml
sensor:
  - platform: hx711
    name: "Flour scale"
    dout_pin: GPIO4
    clk_pin: GPIO5
    unit_of_measurement: g
    update_interval: 10s
    filters:
      - calibrate_linear:
          - 120000 -> 0
          - 545000 -> 1000
```

**Running low.** When a product with a minimum stock will only last the *days until the next shopping trip* according to the forecast, the start page lists it under **⏳ Running low** – before it drops below the minimum. **🛒 Shopping list** adds it to the list, **✕** hides it for a week. With the setting *Running low: add to the shopping list right away* it goes onto the list at once. For a push notification there is the blueprint [Running low and recalls](kitchen.md#running-low-and-recalls) (event `larder_running_low`).

**Buy again by consumption** (5.2). **🔁 Buy again by consumption** next to a product in the stock view puts it onto its shopping list as soon as it will not last until the next shopping trip according to its consumption – even without a minimum stock, and before one is reached. Once per purchase: as long as it is on the list (or was added within the lead time), it is not added again. The event `larder_auto_reorder` fires for your own notifications.

**From the shopping list back into the stock.** When you tick off an item on your shopping list that Larder put there (minimum stock or an emptied container), the start page asks **🛒 Bought – add to the stock?**. **Add to stock** puts a product that is already in stock straight at its usual place (one tap, since 5.0); only a new product opens the pack dialog with the contents, brand, count and place. **✕** drops the hint.

### Put away: each product to its place

Since 6.13 putting away no longer puts everything in one place:

- **Scan everything first.** Every scan says briefly in the scanner and in the dialog what happened (*✓ Butter → Fridge · 7 scanned*, *✓ New: Mustard – place at the end*, scanned twice = 2 of it) – also on tablets that do not vibrate.
- **At the end: Done.** Since 6.18 new products go to their suggested place right away (nothing is lost with *Done* any more) – the frozen food is in the freezer within a minute. Then **one list** follows for everything put away: for new products **name** and **kind** (food, household, medicine), for all **best-before date** (with a 💡 suggestion from the last purchase and 📷 to photograph it), **price**, **area** and **compartment**. No time? **Later** – the start page reminds you with *📝 7 put away without a best-before date – add it now*.
- **Scan the date along** (since 6.18): if a pack carries one of the new **GS1 2D codes** (DataMatrix or a QR code with GS1 Digital Link), Larder takes the best-before date with the scan (*✓ Peas → Freezer · 📅 2027-06-30*). Plain barcodes (EAN) carry no date.
- **📸 Photo of the shopping** (since 6.24, with an AI task that reads pictures): shopping on the table, one or more photos – under **📥 Put the shopping away → 📸 Photo** or in the scan dialog with **📸 Photo of the shopping**. The AI recognises the products with their count, fruit, vegetables and bread without a barcode too, and takes the name of one of your products only when it is clearly the same. After the check (next point) it works like a scan: known products go to their place, already scanned ones are counted instead of added twice; what the AI is not sure about is marked. The photo only goes to your AI service and is not kept. If the digits under a barcode are clearly readable, Larder takes them like a scan – exactly that product (since 7.6.1, only with a valid check digit). If it does not work, the reason is shown (e.g. *only administrators*, *photo too large*, the AI's message). Photos are scaled down before the upload. Since 7.12 the AI also reads the printed **best-before date** when it is clearly readable on the photo – since 7.19.2 as a 📸 suggestion to compare instead of right onto the pack. Nothing unreadable is ever guessed; then the estimate or 📷 at the date field stays.
- **Check the photo first, then put away** (since 7.21): after reading, everything is in a list with ticks; only **📥 Put away …** books, ticks off and learns. **Discard** or closing leaves everything as it was.
  - Name, count and best-before date can be changed in the row. Unsure ones are at the top and not ticked; **Maybe:** names up to three of your products, **📷 Barcode** (Home Assistant app) scans for exactly this row, 🗑 removes what is not a product.
  - The **photo stays visible above**: 🔍 shows the product in the photo, a tap on a mark shows the row, **＋** zooms in. The marks are an estimate of the AI and can be off. The photo only stays in the open dialog.
  - **Shopping list:** every row says whether the product is on the list (or was ticked off lately); below is what is still on the list but not on the photo. The AI gets the list to read labels better.
  - **Remember corrections:** when you change a name, Larder uses it the next time the AI reads exactly the same – for the receipt too (there the printed line counts). What was removed twice is no longer ticked. **More → 📸 Photo recognition** lists everything remembered, to delete.
  - To have it as before: **More → 📸 Photo recognition → Put away right away …** (administrators, applies to everyone).
- **Best-before date only with your tap** (since 7.19.2): 💡 (last purchase or table) and 📸 (read on the photo) are shown next to the date field and only count once you tap **Use …** – **Save** alone never enters a suggested date. A date comes from the photo only when the AI could also copy the print word for word and both agree; still compare it with the pack. Larder learns nothing from accepted estimates. For a product in the fridge an earlier purchase of more than 120 days does not count (*rice pudding*: the dry rice and the ready cup).
- **The area that fits** (since 7.19.2): when adding packs, the area used last time is only a starting value. If Larder knows the product, its group or how it is stored, that counts; toilet paper & co. go where your household items are, never into the fridge or freezer. An area you choose yourself is never changed. **🧻 … add it as a household item** changes the kind with one tap.
- **Correct a row** (since 7.19.1, in this list and under *Recently put away*, for everyone in the household): **−1** takes one pack back, **✏️** changes the name (a product Larder knows goes to its place right away), **🗑** deletes the row. What is deleted does not count as used, thrown away or spent; a shopping list item it had ticked off is open again. **↩ Undo** is right next to it, for about two minutes. Older packs of the same product stay untouched.
- **Where the suggestion comes from** (shown below the line):
  1. **Group first:** where most products of the [group](#groups-contents-and-unit-price) are – the group beats the product (1× cranberries in the fridge, 4× in the pantry → pantry),
  2. where the product itself mostly is,
  3. where it was last time,
  4. **from the shelf-life table:** butter → the area with the storage kind fridge, flour → pantry, frozen food → freezer, with the compartment used most there.
  **Opened packs do not count** – an opened jar in the fridge says nothing about where a closed one belongs. Known products you scan go to their place the same way.
- **Household items recognised:** deodorant, mouthwash, toilet paper and the like are suggested as household items (also everything from Open Beauty Facts / Open Products Facts). Already added as a pack? **Data care** offers **Convert to a household item**.
- **Compartment field:** **✕** empties it in one tap; when you change the area, the compartment stays only if it is used there already.

### Product pictures

Since 6.24 the stock, the product view and the shopping list show a small picture of the product: the front picture from Open Food Facts (when a barcode is scanned; only its address is stored) or an **📷 Own photo** in the product view. The dashboard makes own photos small before uploading them (about 320 pixels, a few KB); **Remove photo** deletes it again. No pictures wanted, or space to save: *Settings → Features → Product pictures* off – then there are no pictures, and own photos are deleted.

### Groups, contents and unit price

Since 6.11 in the **product view** (tap a product name in the stock view):

- **📦 Belongs to** (administrators): you put products into a group by hand, e.g. *whole milk* and *low-fat milk* into the group *Milk*. The products stay separate – Larder never merges anything and groups nothing by itself. Since 6.12 the **stock view** sorts the group in by its name (*📦 Cranberries* under C) with the products of the group indented right below it; a group has its **own minimum stock** (*at least 2 milk, any*) and then puts the group name on the shopping list – not when a product of the group is there already. A recipe asking for *milk* takes any product of the group; a line naming a product itself (*whole milk*) takes only that one. A product named exactly like the group belongs to it automatically. **Suggestions:** **🧹 Data care** suggests groups for products sharing their base word (*whole milk* and *low-fat milk* → *milk*?) – **Into group …** groups them, **No** hides the suggestion for good; nothing is grouped by itself.
- **📦 Groups** (since 7.20, button in the **stock** view): all groups with their products on one page. Administrators change them, everyone else sees them.
  - ✏️ renames (to the name of an existing group: the two become one), ✕ takes a product out, **＋ Product** adds one. Products in italics are not in stock right now.
  - 🗑 **dissolves the group** – the products stay. If the group has a minimum stock, Larder asks first, because it goes too. **↩ Undo** brings everything back (until Home Assistant restarts).
  - **✨ Suggestions**: the same base words as in data care, but all of them. **✨ Search with AI** also finds groups the names do not show (*penne*, *fusilli* → *pasta*); the AI only gets product names, those of leisure / hobby only from its own tab. Before **Accept** you can change ticks and name; what you untick is not suggested for this group again.
  - **Declined suggestions** are listed at the bottom and can be suggested again, one or all.
  - **☑ Select** in the stock view: tick several products, then **📦 To a group …** or **Take out of group**.
- **🔍 Search in the stock** (since 6.12): filters by name, brand and group; a hit inside a group shows the group too. Next to it **▦ Columns / ☰ List** (since 6.14.1) switches to several columns on wide screens; a group stays one framed block over the whole width.
- **⚖️ Contents per piece**: what one counted pack holds (500 g, 1 l, 6 pieces). Empty, Larder reads it from the package size (Open Food Facts, e.g. *500 g* or *6 x 0.33 l*). With it the stock view shows **≈ 1 kg** in total, the price shows the **unit price** (*1.99 · 3.98 €/kg*), *Prices per store* too (*Aldi 1.79 = 3.58 €/kg*), and the recipe book warns **⚠ only 300 g there (500 g needed)** when an ingredient line starts with g/kg/ml/l and there is too little.
- **➖ Amount per tap**: this much is taken by **−1** (e.g. 2 slices of toast; for containers in grams also *−100 g*). The button then shows **−2** or **−100 g**. *Cooked* and *Replaced* still take one.
- **Pieces per pack** exists for food packs too since 6.11 (a crate = 6 bottles): Larder then counts pieces (−1 and the minimum stock in pieces), the shopping list counts packs (*Water (2 packs)*), putting away adds a whole pack. Since 6.16 the field is also there when adding (*2 × 5*) and when putting away new products; from Open Food Facts it is only filled in when the package size clearly names pieces (*5 x 21 g*). Examples: [Packs with several pieces](good-to-know.md#packs-with-several-pieces).

### Recall warnings

<p align="center"><img src="../images/dashboard-alerts-en.png" width="250" alt="Recall warning and running low"></p>

Every 6 hours Larder fetches the public recalls of the last 30 days from [lebensmittelwarnung.de](https://www.lebensmittelwarnung.de) (the German states' and BVL's portal) and compares them with your containers, bags and packs. A match needs the **barcode**, or the **brand and a word of the contents**, or – without a brand – **every word** of contents with several words. The warning then sits at the top of the start page: product, reason, where it is in stock and how Larder matched it, with a link to the original warning. **Read** hides it for good. The card of the entry shows the hint too.

**Household items (since 4.1):** once there are household items, Larder also fetches the feed of all product types (cosmetics, consumer goods, baby products, tattoo inks) and compares household items with those warnings. Food is still only compared with food warnings.

A match is a hint, not a certainty: batch and best-before date are in the original warning, please check there. Only the public feed is fetched, Larder sends nothing. Switch it off or limit it to one German state in the [settings](reference.md#settings); as a push with the blueprint [Running low and recalls](kitchen.md#running-low-and-recalls) (event `larder_recall`).

### Stocktake

**More → 📋 Stocktake** (for everyone in the household) goes through one area, or one compartment of it; **📋 Start stocktake** at the top of the [compartment view](scanning.md#compartments) exactly this compartment – at the end you are back there. Since 7.25 both show the same row, so a compartment can be put in order without a stocktake too:

- **− number ＋** – this much is really there; for containers, packs in grams and opened packs what is left in g or ml. Nothing is booked before you say what happened.
- **Less there?** **Used**, **🗑 Thrown away** or **✗ Never there** (counted wrong). Only the first two count as consumption and in the statistics. **What is missing was …** sets that for the whole stocktake.
- **More there?** **✓ Found**, or **📅 Other date / price**: then it becomes a pack of its own. Both count as put away but not as bought today, so the learned shelf life stays right.
- **✓** (stocktake only) – correct. Tapping *✓ correct* takes the tick away again.
- **The best-before date** is in the row, expired ones are marked; a tap changes it, also with **📷**.
- **⋯** – everything else: **➖ Take an amount**, **↔ Elsewhere**, **⚖ Weight**, **Open**, **🗑 Gone**.

Above the list:

- **📷 Scan** (Home Assistant app) counts: three scans are three pieces, the row shows *2 of 3 counted*, and **Only 2 here** takes that over. The scanner stays open; what needs an answer is asked afterwards: when the product is somewhere else according to Larder you can **move it here** or **add it here as well**, unknown ones are added right away. QR codes and NFC tags tick off.
- **☑ Select** moves several entries at once, or only a part of each. Only administrators move containers.
- **＋ Missing here** adds what is there but not in Larder: a known product (brand, size, barcode and price come along) or a new one.

Every booking can be taken back with **↩ Undo** in the message. **🏷 Compartment tag** gives the compartment its own [NFC tag or QR label](scanning.md#compartments): scanning it later opens the compartment to take something or start the stocktake.

**Finishing (since 7.26)**

- **Done** first asks about everything that was not checked – for all at once or one by one: *is there after all*, *used*, *thrown away*, *never there*, *is elsewhere* or *leave open*. What was only half counted (*2 of 3 here*) is booked with that number.
- Then comes the **summary**: every difference with *expected → counted*, who booked it, and its value when the price is known.
- **↩ Undo the whole stocktake** takes all bookings back. What has changed since stays and is named; changed dates stay. This also works later under **Last stocktakes** (the last five, for 30 days), for everyone who counted and for administrators.

**Pause and count together (since 7.26).** Home Assistant keeps the open stocktake: **⏸ Pause**, or just leave the page, and go on later, on another device too. When two people open the same compartment they count together; each sees at once what the other ticked off (*✓ correct · Anna*). While a stocktake is open, the start page reminds you. Untouched it goes away after 30 days.

**All compartments (since 7.26)** are listed under **More → 📋 Stocktake** with the number of entries and the day of the last check, **due** ones first (never checked, or not within four weeks). A tap starts the stocktake. Genuss / Hobby compartments are only shown to those who may see them, and are never suggested as the *stocktake of the week*.

<p align="center"><img src="../images/dashboard-stocktake-en.png" width="250" alt="Stocktake"></p>

**Stocktake in rhythm (since 6.26).** **Done** remembers per compartment when it was checked. Each week one compartment is due: the one checked longest ago (never checked ones first; never one checked within the last four weeks). The start page shows *📋 Stocktake of the week: freezer · drawer 2 (checked 42 days ago)* – tapping it starts exactly this stocktake, **Not this week** hides the line until Monday. On Saturdays at 10:00 the event `larder_stocktake_due` fires; the blueprint **Larder – stocktake of the week** turns it into a push whose button opens the stocktake of the compartment. `larder.get_stocktake_due` returns the due compartment for your own automations.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstocktake_due.yaml)

**Print a contents list (since 6.26).** **📄 Print list** in the compartment dialog or **More → 📄 Print contents list** (one compartment, a whole area or everything) opens an A4 page with contents, amount and best-before date, one table per compartment with a few empty lines and a ✓ column. Printed and hung on the freezer, new things are added by hand until the next print. **🖨 Print** in the browser prints it or saves it as a PDF.

## Household items

Since 4.0 Larder also keeps track of things without a best-before date: toilet paper, kitchen roll, detergent, dishwasher tabs, batteries, toothpaste. **＋ → 🧻 Household item** adds them, by hand or with **📷 Scan barcode** (see below).

- **Categories (extended in 6.13).** Larder sorts by words and brands: 🧻 paper (toilet paper, Hakle, Zewa), 🤧 tissues (Tempo), 🪥 dental care (toothpaste, Listerine, Odol), 🧴 body care (deodorant, Nivea, Rexona), 🧽 cleaning (Fairy, Somat, Finish), 🧺 laundry (Persil, Lenor), 🔋 batteries, 🧰 tools & office supplies (tape, screws, pens); the rest is 🏷️ other. Household items and medicines are **✅ used up**, not eaten.
- **Pieces and packs.** One row per product with the number of **packs**, the **pieces per pack** and a name for the piece (e.g. 2 × 8 *rolls*). Larder counts **pieces**: **−1** takes one roll, the stocktake counts rolls, and the **minimum stock is in pieces** too. The stock view and the card show both, e.g. *12 rolls · 1.5 packs*.
- **Shopping list in packs.** When the stock drops below the minimum, the shopping list gets the number of packs needed, rounded up: *Toilet paper (Zewa, 2 packs)*. Ticked off, it is offered on the start page under **Bought** and opens the household dialog with the pack size filled in.
- **Date optional (since 4.4).** Household items need no date, but can have one (e.g. sunscreen, batteries): **Expiry date (optional)** on the card or in the add dialog. With a date they appear under *expires soon* in the household section of the start page, with the longer warning of [medicines](#medicines-pharmacy). **Keeps after opening (months)** on the card is the jar symbol (*12M*): **Open** then sets the date to at most that period. Household items stay out of the daily summary, recipes and the food statistics; *lasts about …*, *running low*, prices and the value work as for packs.
- **Barcode.** If Open Food Facts does not know a barcode, Larder also asks its sister databases **Open Beauty Facts**, **Open Products Facts** and **Open Pet Food Facts**. A product found there is offered as a household item.
- **Converting.** A pack that should have been a household item (or the other way round) is converted with **→ Household item** / **→ Food pack** at the bottom of its card. Nothing is converted automatically.
- **Replace regularly (since 4.6).** For consumables such as a water filter, vacuum cleaner bags or toothbrush heads, **Replace every (weeks)** on the card sets an interval – since 6.31 also right when adding (**🔁 Replace every**, in weeks or months), and everything else under [Changes](#changes). The card shows when it is due; **🔁 Replaced** takes one piece and starts the interval again. From a week before it is due, the household section of the start page shows it under **🔁 Replace soon**, with the same button. On the due day the event `larder_replace_due` fires once (also in the [stock alerts blueprint](kitchen.md#running-low-and-recalls)).
- **A box with a code, e.g. for sanitary products.** Household items do not go into a container but into a **compartment**: pads and tampons, for example, in the area *Bathroom* with the compartment *Hygiene box*. In the compartment view (**Larder → Areas → Bathroom → Hygiene box**) **🏷 Compartment tag** links an NFC sticker or prints a QR code for the box ([Compartments](scanning.md#compartments)). Scanning the box shows everything in it, **−1** takes one piece; minimum stock and the shopping list work as usual. Several products fit in one box, and the label stays valid when the contents change.
- **Statistics** (since 4.1): use and spending per month, per product and in total, on the household side of [Statistics](dashboard.md#statistics). **Recall warnings** for cosmetics and consumer goods, see [Recall warnings](#recall-warnings). **A shopping list of their own**, see [Shopping list](kitchen.md#shopping-list).

**Food | Household.** The pages **Larder**, **Areas**, **Categories** and the **stock view** have a switch at the top and show one side at a time; the device remembers your choice. The **start page** shows both, in two sections: *Food* (expiring soon, running low, bought, cook again, thawing, meal plan) and *Household* (expires soon, replace soon, running low, bought).

<p align="center">
<img src="../images/dashboard-household-en.png" width="250" alt="Household items in the larder">
<img src="../images/dashboard-household-add-en.png" width="250" alt="Adding household items">
<img src="../images/dashboard-household-stock-en.png" width="250" alt="Stock of household items">
</p>

### Batteries & rechargeables

Since 6.22 under **More → 🔋 Batteries, rechargeables & changes** (when household items are switched on):

- **Stock by type:** batteries are household items. Larder reads the type from the name (*Varta AA 8 pack*, *Mignon*, *CR 2032*, *9V block*); if it is wrong or not in the name, set it on the product. Per type you see how many pieces there are, from which products and in how many devices it is used. **At least** per type: below it *Batteries AA* goes onto the household shopping list once.
- **Devices with batteries:** Larder uses the battery sensors Home Assistant already has (Zigbee, Z-Wave, Bluetooth …). Per device you set the **type and number** once; when another integration knows them (e.g. *Battery Notes*) they are taken over (*detected*). Below **Hint below** (default 20 %) the device moves to the top in red, and the start page shows **🔋 2 devices need batteries**. **🔋 Replaced** takes the batteries out of the stock and remembers the date; if some are missing, they are on the shopping list. For a push there is the blueprint **Larder – batteries & rechargeables** since 6.28 (events `larder_battery_low` and `larder_charge_due` with a ready title, text and link), action `larder.battery_replaced` for automations.
- **Rechargeables:** camera batteries, cordless drill, Eneloops – with **Charge every … days**. When charging is due, the start page shows **🔌 charge 1 battery**; **⚡ Charged** remembers the date and counts the charge cycles. Event `larder_charge_due`, action `larder.charged` (name of the rechargeable) – e.g. for an NFC tag at the charger.
- **Entering the state** (since 6.24): the edit dialog (✏️) of a rechargeable has **Last charged** (date) and **State** (charged/empty) – for rechargeables you enter with their real state.
- **Battery boxes** (since 6.23): a rechargeable can have a **type** and a **number** – *Box 1: 12 × AA*. It is *charged* or *🪫 empty*: **🪫 Empty** after use, **⚡ Charged** after charging. *Stock by type* then shows e.g. *12 rechargeables (8 charged)*.
- **NFC tag for a rechargeable** (since 6.23): scan a new tag – Larder asks what it is for – and under **🔌 As a rechargeable** choose one or create it (*cordless drill*, *box 1*). From then on the phone that scans it gets a push *🔌 Cordless drill – charged?* with **⚡ Charged** and **🪫 Empty**; tapping the push opens *Batteries & rechargeables*. Event `larder_rechargeable_scanned`. **✕ 🏷** at the rechargeable removes the tag.

- **The battery's own code** (since 6.31): in the edit dialog (✏️), **📷 Scan code** reads a code the battery already has – e.g. the small Data Matrix code with the serial number on a power-tool battery (Einhell Power X-Change, Bosch, Makita …). Scanning it in the dashboard then opens *Charged or empty?* right away. Which codes work: [Scanning: which codes Larder understands](good-to-know.md#scanning-which-codes-larder-understands).

### Changes

Since 6.31 in the same dialog, now called **More → 🔋 Batteries, rechargeables & changes**: everything that has to be changed, swapped or checked regularly – **also without stock**.

- **＋ Change**: *water filter*, *descale the coffee machine*, *test the smoke detector*, *air conditioner filter*. **Every … weeks or months** and **Last changed**. If there is a product of the same name in stock, **🔁 Changed** takes one piece of it; otherwise it only remembers the date.
- **History**: every change is kept with the date and who did it; the row shows e.g. *changed 5×, every 49 days on average*.
- **Code or NFC tag** on the device or the filter housing: **📷 Scan code** in the edit dialog takes a QR code, a barcode or the code the device already has. Scanning it in the dashboard then asks **Changed today?** – one tap, done. A new NFC tag is assigned as for rechargeables (scan the tag → **🔌 As a rechargeable or 🔁 change**); the phone then gets a push with **🔁 Changed** (event `larder_change_scanned`).
- **A sensor instead of the calendar**: a Home Assistant sensor makes the change due when a value is reached – **at most** 5 (*filter left in %* of a robot vacuum), **from** a value, or **every** 2000 since the last change (*water meter in l*, *cup counter*). The interval stays as the fallback in case the sensor fails; a change without an interval works too.
- **Reminder**: from a week before, the start page shows it under **🔁 Replace soon**. On the due day (or when the sensor reaches the value) the event `larder_replace_due` fires once – the blueprint **Larder – batteries, rechargeables & changes** turns it into a push with **🔁 Changed** right in the notification.

<p align="center"><img src="../images/dashboard-batteries-en.png" width="250" alt="Batteries, rechargeables & changes"></p>

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fbattery_alerts.yaml)

## Medicines (pharmacy)

Since 4.4 medicines have a side of their own, **Pharmacy** (💊), next to food and household. **＋ → 💊 Medicine** adds them with their **expiry date**, count (packs) and price.

- **Longer warning.** Medicines count as *expires soon* earlier than food: by default **60 days** before the expiry date (setting *“Expires soon” for medicines, household and vouchers*). They then appear on the start page in the section **💊 Pharmacy**, not in the daily summary, recipes or food statistics.
- **Own places and list.** Areas with the label `Larder: Pharmacy` (or `Larder: Apotheke`), e.g. the medicine cabinet or the first-aid kit in the car, are offered only for medicines, see [Food, household or pharmacy](#food-household-or-pharmacy). A default shopping list of its own (*Shopping list for medicines*), e.g. *Pharmacy*.
- **After opening.** **Open** on the card (or in the barcode dialog) marks one pack as opened. With *Keeps after opening (months)* on its card, the expiry date becomes the shorter of the printed date and that period, e.g. eye drops 1 month.
- **Categories:** pain & fever, colds, stomach & digestion, wounds & dressings, allergy, vitamins & minerals, other.
- Minimum stock, *running low*, moving and stocktake work as for packs. Recall warnings on lebensmittelwarnung.de do not cover medicines, so none are matched.

## Vouchers

Since 4.8 Larder keeps **vouchers**, so none expires unused. **＋ → 🎟️ Voucher** adds one with the **shop or name**, **value**, **valid until**, place (area and compartment, e.g. *Study · desk drawer*) and optionally the **code**. With an AI Task set up, **📷 Read from a photo** fills these in from a photo of the voucher (since 4.9; please check them, the code only for administrators).

- **Own page.** As soon as there is a voucher, the switch on the **Larder** page gets **🎟️ Vouchers**; above the tiles: how many there are, the open value, and what expired or was redeemed in the last 12 months.
- **Reminder.** Vouchers warn as early as medicines (60 days by default, setting *“Expires soon” for medicines, household and vouchers*): the start page has a section **🎟️ Vouchers**, and the [medicine reminder](kitchen.md#medicines-expiring) names them too (*“the Waterstones voucher worth 25 euros”*), switchable in the blueprint.
- **Redeem.** Tap a voucher: **Redeem part** lowers the remaining value (*€15 of €25 left*), **Fully redeemed** removes it, **Expired** removes it as lost (its value counts as expired). **Edit** changes value, date and code.
- **The code** is never stored in the entity state (every user could read it there): only administrators enter and see it (**Show code**).
- Vouchers can lie in any area and are not part of shopping lists, stock, recipes, recall warnings, the emergency supply or the statistics.

<p align="center">
<img src="../images/dashboard-vouchers-en.png" width="250" alt="Vouchers">
<img src="../images/dashboard-voucher-en.png" width="250" alt="A voucher">
</p>

## Areas and labels

Every container belongs to an **area** of Home Assistant (the area of its device). The area tells the estimate where the food is stored and groups the dashboard. Change it right on the container's card in the dashboard.

**Managing areas in the dashboard** (administrators): on the **Areas** page, **＋** adds a new area and **✏️** switches to editing. While editing, all areas of Home Assistant are listed; tap one to rename it, choose its **storage kind** or change its **Larder label** `Larder: …` (other labels of the area are kept). Since 6.7 editing shows per area what Larder **recognised** it as (*❄️ Fridge*, *🥶 Freezer*, *🗄️ Pantry* … or *❓ Storage kind not recognised*); in the dialog, **Storage kind** is *Automatic* or your choice of fridge, 0 °C compartment, freezer or pantry (not cooled). The choice counts like a label `Storage: …` – only a temperature sensor of the area counts more – and sets the estimated best-before date, what is used first and where **🧊 Freeze** puts things. *Used for* is now **For** (food, household, pharmacy). **New label …** creates a label `Larder: <name>` right away; add the limits from the template below to its description in Home Assistant. **Open in Home Assistant** leads to the area's own page (picture, floor, deleting). Areas with a Larder label are listed even when they hold no container yet.

**Which areas the dashboard offers.** With many areas the dropdown gets long. Give the areas you use for food storage a **label** whose name is `Larder` or starts with `Larder:` (Settings → Areas, labels & zones → open an area → Labels). The dashboard then offers only these areas, in the dropdown and in the add dialog. The current area of a container always stays in its list. If no area has such a label, all areas are shown.

**Recommended:** one label per kind of storage place, named `Larder: Freezer`, `Larder: Fridge`, `Larder: 0 °C`, `Larder: Pantry` …, with the template below in its description. One label per area is enough. Do not put limits into a plain `Larder` label: it is shared by all your storage areas.

### Pictures of areas and compartments

Since 7.8 Larder shows an **area's picture** from Home Assistant (Settings → Areas → edit the area → picture) on the area tile, in its row and next to the area filter – e.g. your freezer as a photo. Larder keeps nothing of its own for it.

**Compartments** exist only in Larder, so they get an own photo: open the compartment (page **Compartments** or 🏷 at a compartment heading) → **📷 Photo of the compartment** (administrators). The photo is shrunk in the browser and kept in Home Assistant (`larder_place_photos`) – it does not go online and does not depend on the *Product pictures* switch. It shows on the compartment tile, in the compartment dialog and small on the compartment suggestions when putting away, filling and moving – so you see at a glance which drawer is meant. *Remove photo* takes it away again.

### Food, household or pharmacy

An area can be used for food, for household items or for both. This is set with an **additional** label next to the storage-kind label:

| Labels of the area | Offered for |
|---|---|
| no Larder label | not offered (as before, once any area has a Larder label) |
| `Larder` or a storage-kind label such as `Larder: Freezer` | everything (food, household, pharmacy) |
| additionally `Larder: Household` (or `Larder: Haushalt`) | household only |
| additionally `Larder: Food` (or `Larder: Lebensmittel`) | food only |
| additionally `Larder: Pharmacy` (or `Larder: Apotheke`), since 4.4 | medicines only |
| additionally `Larder: Leisure` (or `Larder: Genuss`, `Larder: Hobby`), since 7.8.1 | everything, but **hidden** (leisure / hobby) |

#### Genuss / Hobby

**Leisure / hobby** (since 7.8.1) is for special stock such as tobacco (shisha, cigars), the wine cellar or spirits (rum, whisky, craft beer). What lies in such an area is **hidden by default**: not in the stock, overviews, *expires soon*, reminders, calendar, cards, recipes and voice answers. Whoever may see it finds it on its own tab **🍷 Leisure** (storage, areas, compartments, stock). Who may is set at the area under **Who sees leisure / hobby**: **administrators only** (default) or **everyone in the household** – only then voice control answers about it too (satellites do not know who speaks). Hiding works per area: red wine for cooking in the pantry stays normal and counts for recipes. No best-before date is needed there: data care does not ask for a best-before date or a shelf-life kind in leisure areas (since 7.12). Note: Home Assistant has no rights per entity – in the developer tools the entities stay readable for everyone; Larder only hides them in its own views. A shopping list of its own for everything in it: setting **Shopping list for Genuss / Hobby** (since 7.13, [shopping list](kitchen.md#shopping-list)); single products get their list like any product via **Shopping list** on the card. When putting away packs with grams: count × content of one pack, e.g. **2 × 200 grams** – so Larder knows the size per piece and shows the grams in the stock.

The scope labels carry no description; temperature and max. storage time stay in the storage-kind label (template below). Set the use in the dashboard: **Areas → ✏️ →** tap an area **→ For**. Larder creates the label when it is needed.

> **Upgrading to 4.0 (breaking change).** Until you assign the use, every Larder area is offered for food and household alike, so nothing disappears, but household items would be offered the freezer. After the update a repair hint **Larder 4.0: assign areas to food and household** (and the button **Assign use automatically** while editing areas) suggests the obvious ones: freezer, fridge and 0 °C drawer → food; bathroom, utility room, laundry → household. It **only adds labels**; existing labels and their descriptions are not changed. Everything else stays *food and household* until you change it.

<p align="center">
<img src="../images/dashboard-household-areas-en.png" width="250" alt="Areas for household items">
<img src="../images/dashboard-area-scope-en.png" width="250" alt="Editing an area: storage kind and use">
</p>

### Template for the area label

The description of a `Larder: …` label can follow a fixed template. Larder then reads it exactly (the AI still gets the whole text). The template is in English so that it looks the same in every language:

```text
Storage: freezer
Temperature: -18 °C
Max storage: 18 months
Notes: meat and fish
```

One entry per line is easiest to read; the entries may also follow each other in one line (`Storage: freezer Temperature: -18 °C Max storage: 18 months`) or be separated by `;`. Upper or lower case does not matter, every entry is optional. German keys work as well: `Lagerort`, `Temperatur`, `Max. Lagerzeit`, `Hinweis`.

| Key | Values | Effect |
|---|---|---|
| `Storage` | `fridge`, `0 °C compartment`, `freezer`, `freezer compartment`, `pantry`, `cellar` … | Storage place for the table, wins over the area name (a temperature sensor of the area still comes first). |
| `Temperature` | e.g. `-18 °C`, `4 °C` | Places the area by temperature, as before. |
| `Max storage` | a number with `days`, `weeks`, `months` or `years` (`Tage`, `Wochen`, `Monate`, `Jahre`); a plain number means days | Upper limit for table and AI estimates in this area. Remembered estimates are capped as well, your own corrections are not. The tip says when a value was capped. With several labels the shortest limit applies. |
| `Notes` | any text | Only a hint for the AI. |

A temperature sensor assigned to the area in its settings is used as well (the table uses it first, the AI gets its value).

## Filling containers

<p align="center"><img src="../images/fill-dialog-en.png" width="560" alt="Fill container dialog"></p>

An empty container shows a **Fill** button. It opens a small dialog: **contents** (with suggestions from what you entered before, newest first, then your remembered estimates), **quantity and unit** (optional), **vacuum**, **stored on** (since 6.8 the date only, preset to today), optionally a **best-before date**, and **Estimate best before automatically** (only if estimating is on and the date is empty; a hint says: *leave it empty – Larder estimates*). Since 6.8 the dialog asks once **Do you have a vacuum sealer?** – *No* turns the preset off and removes the tick from empty containers; the **Barcode** button (formerly *EAN*) scans bought food. **Save** sets everything and estimates the date.

**Bought food:** in the Home Assistant app the button **EAN** next to the contents scans the barcode on the package and fills in the product name from [Open Food Facts](https://world.openfoodfacts.org) (free product database, needs internet). Brand, package size, EAN and the [nutrition](#nutrition) are taken over too. The best-before date is printed on the package; enter it in the dialog. Nothing found or offline: type the contents as usual.

**Contents from a photo:** with an [AI](best-before.md#ai-optional) set up, **📷** next to the contents takes a photo of the food (or picks one) and fills in what the AI recognises, e.g. "Goulash with potatoes". Check it and correct if needed.

### Container sizes

<p align="center"><img src="../images/dashboard-sizes-en.png" width="250" alt="Container sizes"></p>

A container can have a **size** (field **Size** on its card, free text like `1 l` or `500 ml`). It is shown on the tile and card.

- **Fixed size** (default): the size belongs to the container.
- **variable**: for lids that fit boxes of different sizes (e.g. Zwilling, where the code sits on the lid). The size is chosen in the fill dialog at every filling; the last size of this lid is suggested.
- **Loose boxes:** **More → 📏 Container sizes** takes how many boxes of each size you own for the variable lids, e.g. 4 × 1 l, 2 × 2 l.
- **Free containers:** the **Larder** page shows *Empty containers: 3 × 1 l, 1 × 0.5 l* (up to 6.7 *Free: …*): empty containers with a fixed size plus the loose boxes not filled with a variable lid. Tap it to open the sizes.

### Batch cooking

<p align="center"><img src="../images/dashboard-batch-en.png" width="250" alt="Batch cooking"></p>

**More → 🍲 Batch cooking** (administrators) splits one dish into several empty containers: enter the **dish** and the **total amount** (portions, ml, g or pieces) and tick the containers. With millilitres, **Suggest fitting ones** picks the fewest containers that hold the amount, by their size; variable lids get a size from the free loose boxes. The amount is split (in millilitres as much as each container holds, otherwise evenly), then the usual fill dialog opens for all of them with the amount per container. Afterwards Larder offers to print the labels.

### Nutrition

<p align="center"><img src="../images/dashboard-nutrition-en.png" width="250" alt="Nutrition on the card"></p>

The card of a filled container has a fold-out **Nutrition** section: **brand**, **package**, **kcal per 100 g**, **kcal per portion**, **Nutri-Score** (A–E), **EAN**, **allergens** and **nutrients** as free text (fat, carbohydrates, sugar, protein, salt …). After a barcode scan they come from Open Food Facts (shown as source, data under the ODbL); otherwise enter them by hand, e.g. for home-cooked food. Every field can be changed.

- The **kcal** also appear on the tile and in the list (per portion if known, otherwise per 100 g).
- The data belong to the contents: **Empty container** clears them, filling with other contents without a scan as well. They go into the [history](dashboard.md#export-and-import) and the inventory CSV.
- For automations they are attributes of the **Contents** entity: `brand`, `package`, `ean`, `kcal_100g`, `kcal_portion`, `nutri_score`, `allergens`, `nutrients`, `source` (and `allergen_warning`, see below).

### Allergens in the household

In the [settings](reference.md#settings) choose the allergens your household watches out for (the 14 main allergens, e.g. gluten, milk, nuts). Containers whose **allergens** (from Open Food Facts or entered by hand) or whose **contents** match ("Hazelnut spread" → nuts, "Rice pudding" → milk) get a **⚠** with the allergen on the tile, in the list, on the card and in the [Lovelace card](dashboard.md#card-for-your-dashboards). [Recipe ideas](kitchen.md#recipe-ideas) leave such containers out (unless you picked them yourself) and the AI is told to avoid these allergens in extra ingredients. The matched allergens are in the attribute `allergen_warning` of the **Contents** entity.

> Only a hint, no guarantee: recognition depends on what is entered.

After saving, a short notice offers **🖨 Label** for exactly the container(s) just filled (handy for freezer bags and bags); it opens the [label sheet](scanning.md#label-sheet) with your last format and design.

The dialog also opens by itself right after you add a new container in the dashboard (including after writing an NFC tag), so you can fill it straight away. It also opens after a scan (📷 in the app, own QR code, NFC tag, Shortcut) when the container is empty; a container that already has contents opens its card.

**Containers that move around:** some containers always stand in the same place, others (for example vacuum boxes) are in the fridge one day and in the 0 °C drawer the next. Switch on **Flexible storage place** on the card of such a container. The fill dialog then also asks for the **area** (administrators), so the estimate uses the right place, and **Empty container** puts the container back into the area chosen under **After emptying, back to** (for example the pantry where the empty boxes are kept). Containers without the switch keep their area and the fill dialog does not ask. For flexible containers the dialog also asks for the **compartment**; when the container goes back after emptying, the compartment is cleared.

**Several containers at once:** select the empty containers (or scan them one after another) and press **Fill (n)**: the same dialog fills all of them, see [Selecting several containers](dashboard.md#selecting-several-containers).

### Several contents in one container

A container can hold several things, for example different cold cuts. Separate them with commas: `Salami, Kochschinken, Leberwurst` (a semicolon works too; `1,5 kg` stays one item).

- The **estimate** looks up each item on its own and takes the **shortest** best-before date; the tip says which item decides it ("Lachs" decides the best-before date). If the table does not know one of the items, it counts as no match (in *table, else AI* mode the AI then answers for the item that spoils first).
- The **shopping list** gets each item as its own entry.
- The **category** stays if all items are of the same kind (cold cuts), otherwise it is **Mixed**.

There is one best-before date per container: everything in it is used up or thrown away together.

### Own mixes

Since 7.22: muesli, spice or baking mixes from the stock into one container. Under **Recipes → 🥣 Mixes** administrators create a mix with ingredients in percent or grams (only the proportion counts); everyone in the household may mix.

- **Mix:** type the amount (*800 g*), Larder shows what is needed and what is there for every ingredient. Then choose the container: an empty one, or one with the rest of the same mix to top up. Opened packs are used first, then the earliest best-before date.
- **If something is missing,** nothing is taken. **As much as possible** mixes the amount the stock allows, in the same proportions.
- **The container gets** the earliest best-before date of the ingredients (and of the old rest), their allergens, the nutrition per 100 g and the price. Nutrition and price are only there when they are known for the ingredients. Allergens come from what the packs say – what is missing there is missing in the mix, too.
- **↩ Undo** takes the whole mix back, as long as nothing has changed at the entries since.
- **Mix again:** when less than a fifth of the last amount is left, the start page reminds you.

Larder only takes packs with a known size (*500 g*) and containers counted in grams or millilitres; 1 ml counts as 1 g. The ingredients do not count as eaten in the statistics; the journal lists them as *transferred* with the name of the mix. *Genuss / Hobby* is left out.
