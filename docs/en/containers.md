# Containers

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/containers.md)

Containers and jars you fill again and again: adding, filling, leftovers and batch cooking.

<!-- toc -->
- **[Adding a container](#adding-a-container)**: [New container in one step](#new-container-in-one-step) · [From the dashboard (recommended)](#from-the-dashboard-recommended) · [Through the integration](#through-the-integration) · [Renaming a container](#renaming-a-container)
- **[Filling containers](#filling-containers)**: [Several contents in one container](#several-contents-in-one-container) · [Batch cooking](#batch-cooking) · [Container sizes](#container-sizes) · [Nutrition](#nutrition) · [Allergens in the household](#allergens-in-the-household) · [Own mixes](#own-mixes)
- **[Lending](#lending)**
- **[Moved](#moved)**
<!-- /toc -->

## Adding a container

### New container in one step

<p align="center"><img src="../images/dashboard-vessel-en.png" width="250" alt="New container dialog"></p>

Since 7.48 everything happens in one dialog: add, link the tag or code, fill. Only **what goes in** is needed. Containers are added by administrators, bags by everybody.

1. **Open it:** scan a tag or QR code Larder does not know yet and choose **🥡 New container**. Or **＋** on the **Larder** page **→ Container**. Or **🥡 Store leftovers → New container**.
2. **Enter:** the content (also by barcode or 📷 photo), amount, best-before date (empty = Larder estimates), place and compartment. The compartments in use in this place are below to tap.
3. **More:** name, **empty weight** (for [weighing](stock.md) later), vacuum, *Moves between places* (flexible storage place), shopping list and the code on the container, e.g. from Zwilling.
4. **Create.** If the page reloads before that, what you entered is kept.

| Label | How |
|---|---|
| Written NFC sticker | hold it to the phone while the dialog is open |
| Blank NFC sticker | **✍ Write a blank sticker** (only in the app on a phone that can write tags); it is written after creating |
| Zwilling QR code | scan it with 📷 or enter the content of the code under **More** |
| Own QR code | nothing to do; tap **🖨 Label** after creating |

### From the dashboard (recommended)

- **Create empty** adds a container without content, e.g. when you take in many new ones.
- Name and place can be changed later (the place right on the card), as can vacuum, shopping list and flexible storage place.
- Several bags at once: **＋ → Bag** ([bags and packs](stock.md)); the sticker can be linked right there as well.

### Through the integration

Adding the integration (Settings → Devices & services → **Add integration** → "Larder") only creates the main entry **Larder**: no container, no questions, the dashboard is there right away. The main entry holds the settings (**Configure**); installations from before get it automatically. Adding the integration again offers the two QR ways for a container; everything else, and NFC tags, is easier in the dashboard.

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

## Filling containers

<p align="center"><img src="../images/fill-dialog-en.png" width="560" alt="Fill container dialog"></p>

An empty container shows a **Fill** button. It opens a small dialog: **contents** (with suggestions from what you entered before, newest first, then your remembered shelf lives), **quantity and unit** (optional), **vacuum**, **stored on** (the date only, preset to today), optionally a **best-before date**, and **Estimate best before automatically** (only if estimating is on and the date is empty; a hint says: *leave it empty – Larder estimates*). The dialog asks once **Do you have a vacuum sealer?** – *No* turns the preset off and removes the tick from empty containers; the **Barcode** button scans bought food. While Larder does not know the **empty weight** of the container, it asks for it (optional, since 7.48). **Save** sets everything and estimates the date.

**Bought food:** in the Home Assistant app the button **Barcode** next to the contents scans the barcode on the package and fills in the product name from [Open Food Facts](https://world.openfoodfacts.org) (free product database, needs internet). Brand, package size, EAN and the [nutrition](#nutrition) are taken over too. The best-before date is printed on the package; enter it in the dialog. Nothing found or offline: type the contents as usual.

**Contents from a photo:** with an [AI](best-before.md#ai-optional) set up, **📷** next to the contents takes a photo of the food (or picks one) and fills in what the AI recognises, e.g. "Goulash with potatoes". Check it and correct if needed.

### Several contents in one container

A container can hold several things, for example different cold cuts. Separate them with commas: `Salami, Kochschinken, Leberwurst` (a semicolon works too; `1,5 kg` stays one item).

- The **estimate** looks up each item on its own and takes the **shortest** best-before date; the tip says which item decides it ("Lachs" decides the best-before date). If the table does not know one of the items, it counts as no match (in *table, else AI* mode the AI then answers for the item that spoils first).
- The **shopping list** gets each item as its own entry.
- The **category** stays if all items are of the same kind (cold cuts), otherwise it is **Mixed**.

There is one best-before date per container: everything in it is used up or thrown away together.

### Batch cooking

<p align="center"><img src="../images/dashboard-batch-en.png" width="250" alt="Batch cooking"></p>

**More → 🍲 Batch cooking** (administrators) splits one dish into several empty containers: enter the **dish** and the **total amount** (portions, ml, g or pieces) and tick the containers. With millilitres, **Suggest fitting ones** picks the fewest containers that hold the amount, by their size; variable lids get a size from the free loose boxes. The amount is split (in millilitres as much as each container holds, otherwise evenly), then the usual fill dialog opens for all of them with the amount per container. Afterwards Larder offers to print the labels. Since 7.62 this also works with **portions** (counted with 400 ml each) and grams, and the larger container gets more.

### Container sizes

<p align="center"><img src="../images/dashboard-sizes-en.png" width="250" alt="Container sizes"></p>

A container can have a **size** (field **Size** on its card, free text like `1 l` or `500 ml`). It is shown on the tile and card.

- **Fixed size** (default): the size belongs to the container.
- **variable**: for lids that fit boxes of different sizes (e.g. Zwilling, where the code sits on the lid). The size is chosen in the fill dialog at every filling; the last size of this lid is suggested.
- **Loose boxes:** **More → 📏 Container sizes** takes how many boxes of each size you own for the variable lids, e.g. 4 × 1 l, 2 × 2 l.
- **Free containers:** the **Larder** page shows *Empty containers: 3 × 1 l, 1 × 0.5 l* (up to 6.7 *Free: …*): empty containers with a fixed size plus the loose boxes not filled with a variable lid. Tap it to open the sizes.

### Nutrition

<p align="center"><img src="../images/dashboard-nutrition-en.png" width="250" alt="Nutrition on the card"></p>

The card of a filled container has a fold-out **Nutrition** section: **brand**, **package**, **kcal per 100 g**, **kcal per portion**, **Nutri-Score** (A–E), **EAN**, **allergens** and **nutrients** as free text (fat, carbohydrates, sugar, protein, salt …). After a barcode scan they come from Open Food Facts (shown as source, data under the ODbL); otherwise enter them by hand, e.g. for home-cooked food. Every field can be changed.

- The **kcal** also appear on the tile and in the list (per portion if known, otherwise per 100 g).
- The data belong to the contents: **Empty container** clears them, filling with other contents without a scan as well. They go into the [history](dashboard.md#export-and-import) and the inventory CSV.
- For automations they are attributes of the **Contents** entity: `brand`, `package`, `ean`, `kcal_100g`, `kcal_portion`, `nutri_score`, `allergens`, `nutrients`, `source` (and `allergen_warning`, see below).

### Allergens in the household

In the [settings](reference.md#settings) choose the allergens your household watches out for (the 14 main allergens, e.g. gluten, milk, nuts). Containers whose **allergens** (from Open Food Facts or entered by hand) or whose **contents** match ("Hazelnut spread" → nuts, "Rice pudding" → milk) get a **⚠** with the allergen on the tile, in the list, on the card and in the [Lovelace card](dashboard.md#card-for-your-dashboards). [Recipe ideas](recipes.md#recipe-ideas) leave such containers out (unless you picked them yourself) and the AI is told to avoid these allergens in extra ingredients. The matched allergens are in the attribute `allergen_warning` of the **Contents** entity.

> Only a hint, no guarantee: recognition depends on what is entered.

After saving, a short notice offers **🖨 Label** for exactly the container(s) just filled (handy for freezer bags and bags); it opens the [label sheet](scanning.md#label-sheet) with your last format and design.

A new container is filled right when you [add it](#new-container-in-one-step). The dialog opens by itself after a scan (📷 in the app, own QR code, NFC tag, Shortcut) when the container is empty; a container that already has contents opens its card.

**Containers that move around:** some containers always stand in the same place, others (for example vacuum boxes) are in the fridge one day and in the 0 °C drawer the next. Switch on **Flexible storage place** on the card of such a container. The fill dialog asks for **place** (administrators) and **compartment**, since 7.48 for every container, so the estimate uses the right place. **Empty container** puts a container with the switch back into the place chosen under **After emptying, back to** (for example the pantry where the empty boxes are kept). Containers without the switch stay where they are. When the container goes back after emptying, the compartment is cleared.

**Several containers at once:** select the empty containers (or scan them one after another) and press **Fill (n)**: the same dialog fills all of them, see [Selecting several containers](dashboard.md#selecting-several-containers).

### Own mixes

Since 7.22: muesli, spice or baking mixes from the stock into one container. Under **Recipes → 🥣 Mixes** administrators create a mix with ingredients in percent or grams (only the proportion counts); everyone in the household may mix.

- **Mix:** type the amount (*800 g*), Larder shows what is needed and what is there for every ingredient. Then choose the container: an empty one, or one with the rest of the same mix to top up. Opened packs are used first, then the earliest best-before date.
- **If something is missing,** nothing is taken. **As much as possible** mixes the amount the stock allows, in the same proportions.
- **The container gets** the earliest best-before date of the ingredients (and of the old rest), their allergens, the nutrition per 100 g and the price. Nutrition and price are only there when they are known for the ingredients. Allergens come from what the packs say – what is missing there is missing in the mix, too.
- **↩ Undo** takes the whole mix back, as long as nothing has changed at the entries since.
- **Mix again:** when less than a fifth of the last amount is left, the start page reminds you.

Larder only takes packs with a known size (*500 g*) and containers counted in grams or millilitres; 1 ml counts as 1 g. The ingredients do not count as eaten in the statistics; the journal lists them as *transferred* with the name of the mix. *Genuss / Hobby* is left out.

## Lending

<p align="center"><img src="../images/dashboard-lent-en.png" width="250" alt="A container that is lent out"></p>

Since 7.60 Larder remembers what is with others: *Box 5 is at grandma's.*

- **Lend:** **🤝 Lend** on the card of a container or on the page of an [appliance](appliances.md). **More → 🤝 Lent out** does it for everything, also for empty containers. Enter to whom and since when, and *Back by* if you like. Everyone in the household may do this.
- **See:** the tile says *🤝 with Grandma*, the search finds *grandma*, too, and **More → 🤝 Lent out** shows everything at a glance.
- **Back:** tap it and **✓ It is back**, or scan the container (NFC or QR code). An empty one is back at once. If something was in it, Larder asks: **✓ Back, empty** books the contents as eaten, **✓ Back with contents** keeps them. Filling a lent empty container again also brings it back.
- **No stock:** while it is away, its contents do not count as stock. They are left out of recipe suggestions, date reminders, overviews and stocktakes. [Recall warnings](stock.md#recall-warnings) stay.
- **Reminder:** from the *Back by* day on it is on the start page under *To do*. `calendar.larder` shows the day, and one day later the event [`larder_lent_overdue`](reference.md#services-and-events) comes once, for example for a message on your phone:

```yaml
triggers:
  - trigger: event
    event_type: larder_lent_overdue
actions:
  - action: notify.mobile_app_your_phone
    data:
      title: "{{ trigger.event.data.title }}"
      message: "{{ trigger.event.data.message }}"
```

Packs and bags are not lent: what you give away you simply take out.

## Moved

These topics have a page of their own. Old links lead here.

- <a id="bags-and-packs"></a>[Bags and packs](stock.md#bags-and-packs)
- <a id="stock"></a>[Products](stock.md#stock)
- <a id="opened-packs"></a>[Opened packs](stock.md#opened-packs)
- <a id="fill-level-and-weights"></a>[Fill level and weights](stock.md#fill-level-and-weights)
- <a id="put-away-each-product-to-its-place"></a>[Put away: each product to its place](putting-away.md#put-away-each-product-to-its-place)
- <a id="product-pictures"></a>[Product pictures](stock.md#product-pictures)
- <a id="groups-contents-and-unit-price"></a>[Groups, contents and unit price](stock.md#groups-contents-and-unit-price)
- <a id="recall-warnings"></a>[Recall warnings](stock.md#recall-warnings)
- <a id="stocktake"></a>[Stocktake](stocktake.md#stocktake)
- <a id="household-items"></a>[Household items](household.md#household-items)
- <a id="batteries--rechargeables"></a>[Batteries & rechargeables](household.md#batteries--rechargeables)
- <a id="changes"></a>[Changes](household.md#changes)
- <a id="medicines-pharmacy"></a>[Medicines (pharmacy)](household.md#medicines-pharmacy)
- <a id="vouchers"></a>[Vouchers](household.md#vouchers)
- <a id="areas-and-labels"></a>[Places and labels](areas.md#areas-and-labels)
- <a id="pictures-of-areas-and-compartments"></a>[Pictures of places and compartments](areas.md#pictures-of-areas-and-compartments)
- <a id="food-household-or-pharmacy"></a>[Food, household or pharmacy](areas.md#food-household-or-pharmacy)
- <a id="genuss--hobby"></a>[Genuss / Hobby](areas.md#genuss--hobby)
- <a id="template-for-the-area-label"></a>[Template for the place label](areas.md#template-for-the-area-label)
