# Stock: bags and packs

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/stock.md)

Everything that is not in a container. In short: **＋** on the **Stock** page adds, **−1** takes one pack out, **More → 🗃️ Products** shows everything by product.

<!-- toc -->
- **[Bags and packs](#bags-and-packs)**
- **[Products](#products)**
- **[Comparing prices](#comparing-prices)**
- **[Taking things out](#taking-things-out)**
- **[Opened packs](#opened-packs)**
- **[Fill level and weights](#fill-level-and-weights)**
- **[Packs with several pieces](#packs-with-several-pieces)**
- **[Groups, contents and unit price](#groups-contents-and-unit-price)**
- **[Own fields](#own-fields)**
- **[Moving](#moving)**
- **[Product pictures](#product-pictures)**
- **[Recall warnings](#recall-warnings)**
- **[Emergency supply](#emergency-supply)**
- **[Holiday](#holiday)**
<!-- /toc -->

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

**Bags.** Choose the place (e.g. the freezer) and enter one row per content; **×** makes several bags with the same content (4 × minced meat, 500 g each). **Vacuum sealed** is preset, and the best-before date is [estimated](best-before.md#best-before-estimate) unless you enter one. The bags are named "Bag 1", "Bag 2" … Afterwards mark each bag:

Since 7.48 the first sticker can be linked or written right in the dialog. Otherwise afterwards:

- **📡 NFC stickers** goes through the new bags one after another: **✍ Write sticker** in the Home Assistant app writes a blank sticker, or simply scan a sticker that is already written; **Skip** leaves a bag without one.
- **🖨 Labels** opens the [label sheet](scanning.md#label-sheet) for exactly these bags.

A bag works like a container (scan it, take a portion, **Opened**, **Thawed**, recipes, meal plan). When you empty it, the bag and its entities are removed and its NFC tag is unlinked, so nothing piles up. The tag itself stays under Settings → Tags (that list belongs to Home Assistant); delete it there if you like. If an old sticker or label is scanned by mistake, Larder says when that bag was emptied instead of opening something else. Codes are never used twice; a sticker that survived can be written or scanned again for a new bag.

**Packs.** One row per product with the **count** and the best-before date printed on the package; **📷 Scan barcode** (Home Assistant app) fills in the name, brand and [nutrition](containers.md#nutrition) from Open Food Facts. Packs have no code and only a few entities (contents, compartment, quantity, unit, best-before date, days left, empty), so even many of them stay light. They show up everywhere containers do: expiring soon, [daily summary](notifications.md#daily-summary), [recipes](recipes.md#recipes), [statistics](dashboard.md#statistics), the filter **Packs** on the containers page (📦 on the tile).

**Compartment suggestions:** wherever you enter a compartment (adding bags and packs, moving, the card, the fill dialog), the compartments already used in the chosen place appear as chips below the field, the most used first; tap one instead of typing. Typing filters the chips, and compartments you entered before are remembered on the device even when nothing is left in them.

- **−1** on the card takes one pack; the last one removes the entry.
- **Move / split** brings some or all packs of an entry to another place and compartment (e.g. 2 of 5 ketchup to *Pantry · Cupboard*). If the same food with the same best-before date is already there, the packs are merged; otherwise a new entry with the same data is created.
- **Minimum stock** on the card (e.g. at least 4 ketchup) applies to the product, i.e. to all packs with this contents in every place, and is kept when the last pack is gone. As soon as there are fewer, the product goes onto the [shopping list](shopping.md#setting-up-the-shopping-list) (with brand and package, not twice).
- **Move into a container** opens a pack: choose an empty container – or **＋ New container** (administrators), which is created and filled right away –, the contents and nutrition move into it, and the best-before date is estimated again for the opened food (at most the printed date).
- **⚖️ Only a part** (since 7.39.1, in the same dialog): moves an amount in g or ml, e.g. 20 g of tobacco into the container in the compartment *travel bag* or 300 g of flour into the jar. This also works out of containers and bags counted in g or ml.
  - The target is an empty container or one with the same product; the amounts are added, and the earlier best-before date counts.
  - The total stays the same, it does not count as consumption. The journal has **one** entry, which you can undo.
  - No button? Then Larder does not know the amount: enter it under [⚖ Weight](#fill-level-and-weights).

<p align="center">
<img src="../images/dashboard-pack-en.png" width="250" alt="Card of a pack">
<img src="../images/dashboard-transfer-en.png" width="250" alt="Move into a container">
</p>

<a id="stock"></a>

## Products

<p align="center">
<img src="../images/dashboard-stock-en.png" width="250" alt="Stock">
<img src="../images/dashboard-move-en.png" width="250" alt="Move">
</p>

**More → 🗃️ Products** (also **🗃️ Products** at the top of the *Larder* page, back with **📦 Entries**) lists all packs by product, summed over every place, with brand, package and where they are (tap a place to open the pack). Set the **minimum stock** of every product right there; products below it are marked *too few* or *none left*. Products with a minimum stay in the list even when none are left. **👁 Watch a product** gives a product that is not there at all a minimum (*always at least 2 packs of coffee*) – it goes onto the shopping list right away; on the household side it counts as a household item. **Oldest first:** the places of a product are sorted by best-before date, the earliest one is shown next to the product, and the card of a pack warns when an older pack of the same food lies somewhere else.

**How long it lasts.** Every pack you take (−1, emptying, stocktake) is counted; moving or opening a pack is not. From that, the stock view and the card of a pack show **lasts about 6 weeks · from 4 takes in 6 months**. The forecast looks at the last 90 days and widens to 180 or 365 days when there are fewer than 3 takes; recent takes count more. Below the line, **Suggestion: at least 2** sets the minimum stock to what you use during the *Stock: days until the next shopping trip* (setting, 7 days by default) – with a tap, nothing changes by itself.

**By amount (since 7.19).** When Larder knows the pack size, it counts in grams or millilitres: *about 450 g per week · lasts about 2 weeks*. So 250 g from an opened pack count too, not only the empty pack. This needs three takes with a known amount and is used for *running low*, *buy again by consumption*, the order and the suggested minimum (*at least 2 (about 900 g)*). Products without a size are counted in packs as before.

**Setting a minimum stock:** in the stock view, on the card of a pack and since 7.55 with **🎯 Minimum stock** after searching or scanning and on an item of the shopping list (tap its name).

**Fill up to (since 7.59).** Next to the minimum stock you can enter a target: *at least 2, fill up to 6*. When only one milk is left, *Milk (5×)* goes onto the shopping list. For packs with several pieces Larder counts packs, and groups have a target of their own. Without a target only what is missing up to the minimum is bought, as before.

**Running low.** When a product with a minimum stock will only last the *days until the next shopping trip* according to the forecast, the start page lists it under **⏳ Running low** – before it drops below the minimum. **🛒 Shopping list** adds it to the list, **✕** hides it for a week. With the setting *Running low: add to the shopping list right away* it goes onto the list at once. For a push notification there is **🔔 Tell me** [on a single product](notifications.md#a-single-product) and the blueprint [Running low and recalls](notifications.md#running-low-and-recalls) (event `larder_running_low`).

**Buy again by consumption**. **🔁 Buy again by consumption** next to a product in the stock view puts it onto its shopping list as soon as it will not last until the next shopping trip according to its consumption – even without a minimum stock, and before one is reached. Once per purchase: as long as it is on the list (or was added within the lead time), it is not added again. The event `larder_auto_reorder` fires for your own notifications.

**Prices and value.** A pack can have a **price** (one pack): in the pack dialog, on the card, or read from the **📷 Receipt**. Larder remembers it per product. It can also be changed later in the **product view** (💶 *Price per pack*, optionally with the store) – for all packs of exactly this product; data care *Without a price* opens it directly. Without a price of your own, packs with a barcode get an estimate from [Open Prices](https://prices.openfoodfacts.org) (Open Food Facts, ODbL): the median of the last year in euro, marked *(Open Prices)*. The card of a pack and the stock view show the price per pack, the value of each product and the **total value**; the statistics and the monthly report add **about €X thrown away**. The stock view shows a **price history** once a product has had different prices of your own (*€1.79 → €1.99 → €2.49*). Since 7.36 every price you paid is kept for years with the store and the size of the pack, see [comparing prices](#comparing-prices).

**Scan a barcode.** Scan the barcode of a pack with **📷** (start page, **Larder** page) or **📷 Barcode** in the stock view (Home Assistant app). Larder shows every place where this product is, with count and best-before date, opened and **oldest first**. Each place offers, for one pack:

- **Used up**: −1 (household items: one piece); the last pack of an entry empties it.
- **Thrown away**: −1, recorded as thrown away in the history and [statistics](dashboard.md#statistics), with its value.
- **Open**: opens the pack, optionally to another place (e.g. into the fridge), see [opened packs](#opened-packs).
- **Move**: puts it in another place without opening it.
- **Into a container** (food packs): transfers the pack into an empty container – or **＋ New container** (administrators) creates one and transfers it right away.
- Tapping the **place** (or **Details**) opens the card of that pack with date, price and everything else.

**＋ Add a new pack** adds another pack of the same product, filled in with name, brand, barcode, price and the place where most of it already is. A product that is not in stock can be added as a pack right away. If you renamed the product, the barcode is remembered; packs added without a barcode can be linked with **🔗 Link to a product in stock**.

<p align="center"><img src="../images/dashboard-code-en.png" width="250" alt="Take by barcode"></p>

## Comparing prices

Since 7.41, while the feature *Prices* is on. Larder only compares your own prices; the estimates from Open Prices never count.

- **Product view:** a curve of the prices, below it all of them with day, store and pack. And the comparison with earlier, such as *📉 12% cheaper than a year ago*, with both prices and the day. Without a price from a year ago, Larder names the day of the oldest one.
- **🔍 Less in it:** the pack got smaller while the price stayed about the same or went up, in the same store and within the last year. More than a third less counts as another size.
- **💶 Good price?** in the product view and on the shopping list (tap an entry): type the price, and the size if it is another pack. The answer is *best price so far*, *good price*, *usual price* or *more than usual*. Matching [offers](shopping.md#offers) get the same verdict.
- **💶 Prices compared** in the [statistics](dashboard.md#statistics): what went up and down the most, smaller packs, and your **usual month of shopping** today and earlier, also by store. It consists of what you bought on at least three days of the last year.

**How Larder calculates**

- Prices are compared per kg, litre or piece when both pack sizes are known, else per pack. Prices from before 7.36 have no size; Larder says so.
- *Good price* means at least 5% below your usual price (the median of the last two years), *more than usual* over 5% above it. A verdict needs three prices or three purchases.
- Two prices are compared when they are at least four weeks apart, from the same store if possible.
- Stores are only compared by products whose price you also know from another store (at least three).
- Missing prices are named and never estimated. *Genuss / Hobby*, medicine and vouchers do not appear in the statistics.

## Taking things out

- **−1** takes one pack (household items: one piece). Everywhere – on the card, in the compartment view, in the barcode dialog and in a push – it asks **Used up** or **🗑 Thrown away**.
- **Thrown away** counts in the history, the [statistics](dashboard.md#statistics), the monthly report and *about €X thrown away*; used up counts as consumption (for *lasts about …* and *buy again by consumption*).
- The **last** pack of an entry removes the entry; a container is **emptied** (it keeps its code and can be filled again), a bag disappears.
- **Right on the start page:** below every *use soon* tile are **😋 Eaten** (for expired ones **🗑 Thrown away**) and, when it keeps in the freezer, **🧊 Freeze**. On the card of a container **Eaten** and **Thrown away** sit at the bottom.
- **Cooked:** *🍳 Cooked* on a recipe or in the meal plan takes the ingredients from the stock (the container with the earliest date first) and offers to put **leftovers into an empty container** ([recipe book](recipes.md#recipe-book)).
- **Open** (packs) marks one pack as opened, optionally at another place (e.g. into the fridge), and shortens its date. **Into a container** transfers a pack into an empty container – or into a **new** one, created right there.

## Opened packs

**Open** on the card of a pack (ketchup, jam, UHT milk …) asks where the opened pack goes, e.g. the fridge door. With a count of more than one, one pack is split off as its own entry. It is marked **🔓 opened**, and its best-before date becomes the shelf life **after opening** at the new place – from the built-in table with USDA FoodKeeper values (e.g. ketchup 6 months in the fridge, mayonnaise 2 months, mustard 1 year), otherwise from the AI asked for *after opening*, otherwise *shelf life after opening* from the settings – at most the printed date. The **Opened** button on a container card works the same way and says where the value comes from. Opened packs come first when you scan a barcode and in the stock view. **Opened** on any card also notes the day of opening (once), the start page lists everything opened under **🔓 Opened**, and the expiry reminder says how long ago an item was opened (*Mayonnaise (fridge, opened 7 weeks ago): in 7 days*; `opened` and `opened_days` in the response of `larder.get_expiring`).

<p align="center"><img src="../images/dashboard-open-en.png" width="250" alt="Open a pack"></p>

## Fill level and weights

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

## Packs with several pieces

Kinder bars (5 pieces), toilet paper (8 rolls), water (6 bottles): you buy the pack and use up single pieces. That is what **pieces per pack** is for. Larder then counts **pieces**, the shopping list counts **packs**.

| Example | Set up | Result |
|---|---|---|
| **Toilet paper** (household item) | When adding, enter *2 × 8 rolls* (packs × pieces per pack, name of a piece) | Stock *16 rolls · 2 packs* |
| **Kinder bars** (food pack) | *2 × 5* when adding (packs × **pieces per pack**); also when putting away new products and from the receipt. Later: card → **Nutrition** → **Pieces per pack** | Stock *10 · 2 packs* |

- **−1 takes one piece** (one bar, one roll) – on the card, when scanning the barcode and in the stocktake, which counts pieces too. For more per tap set **➖ Amount per tap** in the product view.
- **The minimum stock is in pieces.** *At least one pack of Kinder bars* means **minimum 5**, *at least two packs of toilet paper* **16**.
- **Whole packs go on the shopping list**, rounded up: with 3 bars left and a minimum of 5 it says *Kinder bars (1 pack)*.
- **Putting away** by barcode (📥) adds a whole pack, so 5 bars or 8 rolls.
- **Price** is the price of a pack; unit price and value are worked out per piece.

Details: [Household items](household.md#household-items) · [Groups, contents and unit price](#groups-contents-and-unit-price).

## Groups, contents and unit price

In the **product view** (tap a product name in the stock view):

- **📦 Belongs to** (administrators): you put products into a group by hand, e.g. *whole milk* and *low-fat milk* into the group *Milk*. The products stay separate – Larder never merges anything and groups nothing by itself. The **stock view** sorts the group in by its name (*📦 Cranberries* under C) with the products of the group indented right below it; a group has its **own minimum stock** (*at least 2 milk, any*) and then puts the group name on the shopping list – not when a product of the group is there already. A recipe asking for *milk* takes any product of the group; a line naming a product itself (*whole milk*) takes only that one. A product named exactly like the group belongs to it automatically. **Suggestions:** **🧹 Data care** suggests groups for products sharing their base word (*whole milk* and *low-fat milk* → *milk*?) – **Into group …** groups them, **No** hides the suggestion for good; nothing is grouped by itself.
- **📦 Groups** (since 7.20, button in the **stock** view): all groups with their products on one page. Administrators change them, everyone else sees them.
  - ✏️ renames (to the name of an existing group: the two become one), ✕ takes a product out, **＋ Product** adds one. Products in italics are not in stock right now.
  - 🗑 **dissolves the group** – the products stay. If the group has a minimum stock, Larder asks first, because it goes too. **↩ Undo** brings everything back (until Home Assistant restarts).
  - **✨ Suggestions**: the same base words as in data care, but all of them. **✨ Search with AI** also finds groups the names do not show (*penne*, *fusilli* → *pasta*); the AI only gets product names, those of leisure / hobby only from its own tab. Before **Accept** you can change ticks and name; what you untick is not suggested for this group again.
  - **Declined suggestions** are listed at the bottom and can be suggested again, one or all.
  - **☑ Select** in the stock view: tick several products, then **📦 To a group …** or **Take out of group**.
- **🔍 Search in the stock**: filters by name, brand and group; a hit inside a group shows the group too. Next to it **▦ Columns / ☰ List** switches to several columns on wide screens; a group stays one framed block over the whole width.
- **⚖️ Contents per piece**: what one counted pack holds (500 g, 1 l, 6 pieces). Empty, Larder reads it from the package size (Open Food Facts, e.g. *500 g* or *6 x 0.33 l*). With it the stock view shows **≈ 1 kg** in total, the price shows the **unit price** (*1.99 · 3.98 €/kg*), *Prices per store* too (*Aldi 1.79 = 3.58 €/kg*), and the recipe book warns **⚠ only 300 g there (500 g needed)** when an ingredient line starts with g/kg/ml/l and there is too little.
- **➖ Amount per tap**: this much is taken by **−1** (e.g. 2 slices of toast; for containers in grams also *−100 g*). The button then shows **−2** or **−100 g**. *Cooked* and *Replaced* still take one.
- **Pieces per pack** exists for food packs too (a crate = 6 bottles): Larder then counts pieces (−1 and the minimum stock in pieces), the shopping list counts packs (*Water (2 packs)*), putting away adds a whole pack. The field is also there when adding (*2 × 5*) and when putting away new products; from Open Food Facts it is only filled in when the package size clearly names pieces (*5 x 21 g*). Examples: [Packs with several pieces](#packs-with-several-pieces).

## Own fields

Since 7.38: your own details about products, e.g. *organic*, *origin* or *for guests*. Without own fields there is nothing to be seen of this.

1. **Define** (administrators): **More → 🏷️ Own fields → ＋ New field**. There is *yes / no*, *choice* (with the options you name) and *text*. The kind is fixed afterwards; name, order and options can be changed.
2. **Fill in** (everyone in the household): tap a product, further down under **Own fields**. Every detail is saved right away and shown at the top of the card.
3. **Find**: the **stock view** gets one filter per field below the search, also for *not filled in*. Several filters apply together. The search fields find products by them as well: *organic*, *Italy*.

- The details belong to the **product**, not to a single pack: buy it again and they are still there. A product with another name is another product.
- Rename an option and the products move along. Before deleting a field or an option that is still in use, Larder asks.
- The [inventory as a table](dashboard.md#export-and-import) gets one column per field at the end.
- **Back up and import** (on the same page) saves fields and details as a file and reads it back, also on another Home Assistant. The same names belong together; your details stay unless you tick the box to overwrite them.
- At most 20 fields. Actions, events and answers for other integrations do not contain them.

## Moving

Only the place changes – contents, amount and date stay, an empty container stays empty:

- **Several at once:** **Larder → ☑ Select** (or a long press on a tile), tap the entries, **📍 Move**, choose place and compartment. The compartments already used in the place show as chips below.
- **One empty container:** tapping it opens the fill dialog; at the bottom is **📍 Only move (stays empty)**.
- **Splitting packs:** on the card of a pack **Move** can move just a part (e.g. 2 of 6 into the basement).
- Everyone in the household can move things (containers since 7.56); only administrators move vouchers.

## Product pictures

The stock, the product view and the shopping list show a small picture of the product: the front picture from Open Food Facts (when a barcode is scanned; only its address is stored) or an **📷 Own photo** in the product view. The dashboard makes own photos small before uploading them (about 320 pixels, a few KB); **Remove photo** deletes it again. No pictures wanted, or space to save: *Settings → Features → Product pictures* off – then there are no pictures, and own photos are deleted.

## Recall warnings

<p align="center"><img src="../images/dashboard-alerts-en.png" width="250" alt="Recall warning and running low"></p>

Every 6 hours Larder fetches the public recalls of the last 30 days from [lebensmittelwarnung.de](https://www.lebensmittelwarnung.de) (the German states' and BVL's portal) and compares them with your containers, bags and packs. A match needs the **barcode**, or the **brand and a word of the contents**, or – without a brand – **every word** of contents with several words. The warning then sits at the top of the start page: product, reason, where it is in stock and how Larder matched it, with a link to the original warning. **Read** hides it for good. The card of the entry shows the hint too.

**Household items:** once there are household items, Larder also fetches the feed of all product types (cosmetics, consumer goods, baby products, tattoo inks) and compares household items with those warnings. Food is still only compared with food warnings.

A match is a hint, not a certainty: batch and best-before date are in the original warning, please check there. Only the public feed is fetched, Larder sends nothing. Switch it off or limit it to one German state in the [settings](reference.md#settings); as a push with the blueprint [Running low and recalls](notifications.md#running-low-and-recalls) (event `larder_recall`).

## Emergency supply

**More → 🛟 Emergency supply** compares the stock with the example supply of the German Federal Office of Civil Protection (BBK) for 10 days: per person 20 l of drinks, 3.5 kg of grain, bread, potatoes, pasta and rice, 4 kg of vegetables and pulses, 2.5 kg of fruit and nuts, 2.6 kg of milk and dairy, 1.5 kg of fish, meat and eggs, and 0.36 kg of fats and oils. Below that it checks candles or a torch, batteries, a radio, toilet paper, soap, a first aid kit, pain relief, a thermometer and disinfectant by name.

**🔄 Rotate (since 7.24):** at the top you see what of the emergency supply expires in the next three months – *Tuna, until January 10*. **🍳** makes recipe ideas with it, **🛒** puts it onto the shopping list again. *Then missing in the supply* means: without this pack the group is below the recommendation. When something expires within a month, the start page reminds you too. Only what keeps counts: nothing from the fridge or freezer, nothing opened, nothing fresh. For automations the same is in the attribute `rotate` of `sensor.larder_supply_days`.

- **Persons** and **days** are settings (default 2 persons, 10 days); the amounts scale with them. The check can be switched off.
- Counted is what has an amount: a package size such as *500 g* or *6 x 1.5 l* (times the number of packs), containers in grams or millilitres, portions as 300 g. Entries without an amount are shown as *+ n without an amount*, so the result is a lower bound.
- The page says for how many days the supply lasts (the weakest group decides) and offers **🛒** for every gap: *Mineral water*, *Canned vegetables*, *Candles* … go onto the food, household or pharmacy list.

<p align="center">
<img src="../images/dashboard-supply-en.png" width="250" alt="Emergency supply">
<img src="../images/dashboard-sections-en.png" width="250" alt="Store sections">
</p>

## Holiday

<p align="center"><img src="../images/dashboard-holiday-en.png" width="250" alt="What has to go before the holiday"></p>

Since 7.64 Larder adapts when nobody is at home. Under **More → 🧳 Holiday** you enter **Away from** and **Back on**. Everyone in the household can do this. Without a period nothing changes.

- **Before:** the list shows what expires before you are back, each with **😋 Used up**, **🧊 Freeze** (where it suits) and **🧳 Take along**. Below it are recipes of your recipe book that use up most of it. From seven days before, the start page says so, too, under *To do*.
- **Meanwhile** these wait: the daily reminder, *Running low*, recurring purchases, *buy again automatically*, *Replace* and the stocktake reminder. Larder still reports [recall warnings](#recall-warnings) and [“too warm”](notifications.md#too-warm-and-power-cut).
- **Afterwards:** **Expired** shows what has to go. **For the first days** names what you always need (entered with the dates, for example *milk, bread*), what has expired and is used regularly, and what runs low. One tap puts everything ticked onto the shopping list. This also works on the way, shortly before you are back.
- **Consumption:** the days do not count, so that *lasts … more days* is right afterwards. You can also enter a past holiday for this.

Back earlier? **🏠 We are back** ends the holiday, and what has waited comes right away.

**With a blueprint:** the blueprints for expiring food, medicines, opened items, *ending soon* and the morning briefing wait, too. Import them once again for this (**Settings → Automations & scenes → Blueprints → ⋮ → Re-import blueprint**). In your own automations the field `away` in the answer of `larder.get_expiring` helps: it is only there while you are away.
