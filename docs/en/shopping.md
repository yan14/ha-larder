# Shopping

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/shopping.md)

One list for everyone: add, tick off in the shop, done. What you tick off goes straight into stock.

<!-- toc -->
- **[Shopping list in short](#shopping-list-in-short)**
- **[Shopping mode](#shopping-mode)**
- **[Shopping together](#shopping-together)**
- **[Without a connection](#without-a-connection)**
- **[At the checkout](#at-the-checkout)**
- **[Buying again: which one when?](#buying-again-which-one-when)**
- **[Recurring purchases](#recurring-purchases)**
- **[Online order](#online-order)**
- **[Offers](#offers)**
- **[Store sections](#store-sections)**
- **[Setting up the shopping list](#setting-up-the-shopping-list)**
<!-- /toc -->

## Shopping list in short

Everything on the **🛒 Shopping** page ([shopping mode](#shopping-mode)):

- **Take over a list from a chat:** copy the list with line breaks (e.g. from WhatsApp or Notes) and paste it into **Onto the list …** (on an iPhone press and hold in the field → *Paste*). With more than one line a preview opens with one item per line; untick what should not go on the list, then **Onto the list**. Dashes, bullets and numbers at the start of a line are dropped, nothing is added twice, at most 50 lines. Typing and pressing Enter always adds just one item.
- **Quick add:** the chips below the field show what you buy often (put away in the last 60 days) and what was struck off or put away lately – never what is on the list already. Typing suggests your products.
- **Amount and note:** tap an item, e.g. **2×** and *lactose-free*. **2×** puts two packs into stock when ticked off. Lists that cannot keep a description get the note in brackets behind the name (*Milk (2× · low-fat)*); Larder still recognises the product.
- **Type several packs** (since 7.61): *2 butter*, *2x butter* or *2 packs of butter* puts two packs on the list, and the message says so. Sizes and containers like *500 g mince*, *2 l milk* or *3 tins of tomatoes* stay as you type them.
- **🛒 Already in the trolley** (since 7.61): for something that is not on the list, without a barcode. Type the name and tap the chip, or tap the chip first. It goes into stock right away, with **Undo**; if it is on the list after all, it is ticked off there. Unknown things are collected as when scanning.
- **Similar stays separate:** *milk* and *low-fat milk*, *Heinz Ketchup* and *Heinz Ketchup Zero* are always items of their own.
- **Tick off or strike off:** **○ Tick off** means bought – it goes into stock (with **Undo** in the notice; since 7.53 a second tap on ✓ takes the tick back too). **✕ Strike off** means not needed any more – it leaves the list, nothing goes into stock (with **Undo** too). A product with a minimum stock comes back onto the list when it runs low.
- **Total:** on top *about €19.24 open · €5.37 in the basket · 1 without a price* – with the chosen store's prices, else the last paid ones.
- **Budget** (since 7.61): with a [monthly budget](dashboard.md#statistics) set, what is left of it is shown next to the total.
- **Store sections:** the list follows your store (pasta & rice, canned food, baking, spices, international food, sweets & snacks …). **More → 🏪 Store sections** changes the order and adds **own sections**; on a product's card you choose its section. **📍 Where are you?** filters by store, **＋ Store** adds one. Choose the section of a single product at the entry of the list (since 7.58) or on its card.
- **Up to date without a button:** the page refreshes itself when someone else adds something. *Prepare the order*, *Recurring*, *Templates* and *Refresh* are under **⋯ More**.
- **The list first** (since 7.54): shop, total and **🏁 Done** are in one line, *quickly add* is a row to swipe. **🛒 What do we lack?** shows everything below its minimum, with **🛒 Onto the list** on every product. **Done** and **Put away** are below the list as well.
- **Shopping together**: **📣 I am going shopping** asks the household whether anything is missing; **📋 Templates** like *Barbecue* put everything onto the list with one tap; at the store a push reminds you of what is open ([how](#shopping-together)).

## Shopping mode

The **🛒 Shopping** page *is* the shopping mode, there is no separate switch. It shows every list Larder writes to, grouped by [store section](#store-sections) in your order, and refreshes itself.

- **Ticking off** completes the item on its to-do list and puts it **into stock right away**: at its usual place, with brand, package and price as known and as many packs as Larder asked for (*→ Pantry · Shelf (+2)*). A short notice says where it went. **Undo** in it opens the item again and takes the pack out of stock.
- **Unknown items** are collected. You add them at home when putting away, not in the shop: **＋ Add n new items** opens the pack dialog with their names, household goods (by the product databases) separately as household items. *Bought – into stock?* does not offer them again.
- **At the top of the page:** the explanation is below the list on the first three visits only, **🏪 Store** (with *I am going shopping* and the templates) is folded. **Onto the list …** puts something on its own list, else on the default list, nothing twice.

Amount and note, striking off, the total and pasting whole lists are explained above under [Shopping list in short](#shopping-list-in-short).

**By store.** **📍 Where are you?** at the top: *Everywhere* or one of your stores (**＋ Store** adds one; the choice is remembered on the device). At a store the page shows what you bought there before and everything without a known store; what you have only bought elsewhere so far is folded at the end (*Bought elsewhere – not at Aldi so far*). **🏪 Sections at …** gives the store its own order of sections (back to the general one with *General order*). *Everywhere* shows the cheapest store under each item (*💶 Aldi*). Where a product was bought comes from its **price**: the store read from a [receipt](putting-away.md#receipt-and-invoice) (the AI reads it from the receipt header, you can correct it before adding), or the price entered in the shopping mode while a store is chosen. The stock view and the product view show **🏪 Prices per store**, cheapest first, and the price history names the store.

**Always buy it at this shop (since 7.61).** Tap the name of an item on the list, or open the page of the product, and choose the shop. The product is then always on the list there, and folded at the end at other shops. *Anywhere* takes it back. With a shop chosen, a line above the list says how many items are not sold there – a tap opens them – or that nothing is hidden.

**Learning the order (since 7.18).** While a store is chosen, Larder notes in which order you tick off the sections (only the sections, the last 8 trips). When at least three trips agree that another order fits better, the page asks: *🧭 At Rewe you tick things off in another order … Use this order?* Nothing changes without your yes, a no forgets the trips. Sorting by hand stays possible under **🏪 Sections at …**; after that Larder learns anew.

**For which dish (since 7.18).** Items from the week plan say what they are for: *🍽 for Lasagne (Wed), Soup (Fri)* – also in the answer of `larder.get_shopping_list` (`for`). When you move a dish, the day is right at once. When you delete it, what was on the list only for it disappears; if other dishes still need it, the amount goes down. What is bought already, items you edited and everything that was on the list before stay untouched. Pressing **🛒 Shopping list for the week** again adjusts the amounts of Larder's own items to new dishes.

**Scanning in the store, price and best-before when ticking off, putting away**:
- **📷 Scan** (Home Assistant app): scan the barcode in the store. The matching item on the list is ticked off and put into stock; a known product that is not on the list goes into stock anyway (*Scanned, not on the list*); an unknown one is collected with its name from Open Food Facts.
- **€ / date** next to a ticked-off item: enter the **price** (goes into the price history) and the **best-before date**. If the pack joined an entry with more packs, it gets an entry of its own, so the others keep their date.
- **📥 Put away** opens the three ways to put things away, among them **🧾 Receipt or invoice**; reads a receipt instead (see [Packs](stock.md#bags-and-packs)).

## Shopping together

All on the **🛒 Shopping** page:

- **📋 Templates** (under **⋯ More**): fixed sets like *Barbecue* or *Pizza night*, one item per line; **Take the open items** fills the template from the current list. The templates then show as chips next to **📣 I am going shopping** – one tap puts all of them onto the list (each item onto its own list), only what is not on it yet.
- **📣 I am going shopping** tells the household: *Yan is at Rewe – anything missing?* (with the chosen store). Everyone the blueprint **Larder – shopping started** asks gets it (one automation per person; whoever goes shopping is not asked). What the others add shows up for you right away. Event `larder_shopping_started` (person, store, number of open items) for your own automations.
- **🏁 Shopping done** (since 7.17) appears once something is ticked off: the list starts afresh, and automations get `larder_shopping_done` with store, count and total ([reference](reference.md#services-and-events)). It counts what was ticked off on this device.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fshopping_started.yaml)

- **Reminder at the store:** the blueprint **Larder – reminder at the store** sends a push as soon as someone enters the **zone** of a store (*Settings → Areas, labels & zones → Zones*): what is still open there, in the store's order of sections; what you have only bought elsewhere is left out. Nothing is sent when nothing is open. The store's name is the zone's or one of your own (as under **📍 Where are you?**). No extra sensors – the location of the Home Assistant app is enough. Action `larder.get_shopping_list`.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstore_reminder.yaml)

## Without a connection

No network in the store? Since 7.32 the shopping list stays visible and you go on ticking off:

- What you ticked shows **⏳**, and the top of the page says how many ticks are waiting. Tap again to untick.
- The ticks are kept on the device, also when you close the page. As soon as the connection is back Larder makes up for them – or tap **Send now**.
- **Nothing is booked twice.** If somebody else ticked the item off meanwhile, nothing more happens.
- What did not work is named under **Noticed while making up for it**: the item was not on the list any more, Larder does not know the product yet, or the list could not be changed. It stays until you confirm it.

**Limit:** Larder has to be open before the network is gone – without a connection Home Assistant itself does not load. So open the shopping list before you enter the store. Everything else (adding, striking off, scanning) still needs a connection.

## At the checkout

**💳 Loyalty cards** (**More → 💳 Loyalty cards** or in the shopping mode under **⋯ More**): name, shop, number and barcode type – **EAN-13** (13 digits; without the check digit Larder adds it), **Code 128** (digits and letters) or **QR code**. Larder draws the barcode itself, no outside service sees the number. Instead of a number you can pick the **picture of another integration**: if e.g. [ha-lidl](https://github.com/FaserF/ha-lidl) or [ha-rewe](https://github.com/FaserF/ha-rewe) provides your loyalty card QR code as an image entity, choose it – the card is then always up to date. Optional: the **zone** of the shop; when you are there, the checkout shows this card. The cards are for the whole household. Online loyalty programmes (Kaufland Card, Lidl Plus, Payback …) have no official interface; Larder therefore only reads what such an integration provides in Home Assistant.

**💳 Checkout** in the bar of the shopping mode opens the **checkout view**: the card of the chosen shop as a large barcode and all **valid vouchers** of this shop, the one expiring first in front – swipe between them. **✓ Used** or a **part of it** books the voucher right there. Only administrators see the code of a voucher (as before), then also as a barcode. Tip: turn the screen brightness up.

**⏭ Didn't get it** next to an item: **On the next trip** keeps it on the list and hides it for today (*Didn't get it – next time*, with **Bring back**); **Get it at another shop** remembers the shop – it is on the list there and under *Elsewhere* anywhere else. Since 7.61 that lasts until it is ticked off; for always, choose the shop [at the item](#shopping-mode). If a product is missing at a shop more often (twice in 90 days), it says *⚠ often missing here (2×) – dm?*.

**Total and receipt:** the total at the top now also names **what has no price** (tap it). Larder remembers the expected total of the shop for the day; when you read the [receipt](putting-away.md#receipt-and-invoice) afterwards, it says *🧾 Receipt: €23.40 · expected about €21.80 (+€1.60)*.

**📤 Share the list** (**⋯ More**): the open items by section, with amount and note, as text – via **📤 Share** to WhatsApp, Messages or mail, or **📋 Copy**. For someone without Home Assistant.

## Buying again: which one when?

| Feature | When it puts something on the list | Set up |
|---|---|---|
| **Add to shopping list when emptied** | when a container is emptied | switch on the card of a container |
| **Minimum stock** | as soon as there are fewer packs than the minimum, if you like as many as reach your target (*fill up to*, since 7.59) | stock view or the card of a pack |
| **⏳ Running low** | when a product with a minimum stock will only last until the next shopping trip (forecast) – shown on the start page, optionally straight onto the list | setting *Running low: add to the shopping list right away* |
| **🔁 Buy again by consumption** | when it will not last until the next shopping trip by its consumption – also without a minimum stock, once per purchase | stock view, per product |
| **Recurring purchases** | on fixed weekdays or every n days (bread, water) | **⋯ More → 🔁 Recurring** in the shopping mode |
| **Prepare the order** | on request: what runs out before the delivery after next, to copy or onto the list | **⋯ More → 📦 Prepare the order** in the shopping mode |
| **Changes** | what is changed or checked regularly (water filter, descaling, smoke detector) – also without stock, by code or sensor | **More → 🔋 Batteries, rechargeables & changes**, card of a household item |

Every list item Larder writes remembers the product, brand, package and place, so ticking it off puts it [into stock](putting-away.md#putting-things-into-stock-the-same-rules-everywhere). Details: [Shopping list](#setting-up-the-shopping-list).

## Recurring purchases

Things you buy regularly but do not count go onto the list on their own: **🔁 Recurring** on the shopping page. Give a name, the **weekdays** (e.g. *Fri* for a crate of water) or **every n days** (milk every 3 days) and optionally a list. Larder adds them in the morning at 8, never twice while one is still open.

<p align="center">
<img src="../images/dashboard-shopping-en.png" width="250" alt="Shopping mode">
<img src="../images/dashboard-recurring-en.png" width="250" alt="Recurring purchases">
</p>

## Online order

**Shopping → 📦 Prepare the order** helps with an online order (REWE, delivery services): enter the **delivery day** and Larder lists what runs out before the delivery after that one (by consumption, delivery day + the lead time of the settings) and what is below its minimum stock, with how many – *8× milk · lasts 2 more days*. **📋 Copy** puts the list on the clipboard for the shop's app, **🛒 Onto the shopping list** puts it there. **Remember the delivery day** keeps the day: the blueprint **Larder – delivery day** then sends a push that morning whose button opens **📥 Put away** – afterwards the list to add price and date. The day is forgotten once it is over. Nothing reads your e-mail or shop account. Service `larder.get_delivery`.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fdelivery_day.yaml)

## Offers

Since 7.11. Larder never fetches leaflets itself. It only reads sensors of other integrations chosen in the settings under **Offers, coupons and receipts** – e.g. the *offers* attribute of ha-rewe or ha-lidl or an own [REST sensor](https://www.home-assistant.io/integrations/sensor.rest/). It reads the first list in the attributes: title, price, regular price, category, valid until, brand (German and English names like `title`, `name`, `price`, `regular_price`, `old_price`, `valid_until`). When a sensor is unavailable there are simply no offers.

- **On the shopping list:** an entry with a matching offer shows *🏷 at Lidl €0.99 instead of €1.49* (the cheapest). Larder compares carefully word by word: *Butter* fits *Kerrygold Süßrahmbutter*, *Milch* not *Milchschokolade*. **✕** next to it says "doesn't fit" – that offer does not come back for the product for 30 days. **🏷 Only offers** shows only the entries with an offer.
- **Is it a good price?** Since 7.41 *👍 Good price* or *👎 More than usual* stands next to it, compared with your [own prices](stock.md#comparing-prices). Without a pack size in the offer there is no verdict. `larder.get_offers` has it per match in `offer.rating`.
- **🏷 Offers for you:** below the list the offers for products below their minimum stock and for things bought often (put away at least twice in 60 days), with **＋ List**.
- **Push:** the blueprint **Larder – offers we need** sends a push once a day when something of it is on offer – each product at most once a week: *Butter: 🏷 at REWE €1.79 instead of €2.49 – only 1 left*. When a product keeps long (best before at least two months away) and is used regularly, it adds *Stocking up is worth it: 7 last about 3 months at your rate*. For own automations: action `larder.get_offers`.
- **By voice:** *What is on offer this week that we need?* and *Is butter on offer?*
- **Coupons** (coupon sensors, e.g. ha-lidl): shown in the checkout view of the shop with *✓ activated* or *not activated – activate it in the app*.
- **New receipt** (receipt sensors, e.g. the last purchase of ha-lidl): when the sensor changes, a notification asks *Lidl purchase €23.40 – put away now?* with a link to **📥 Put away**; automations get the event `larder_receipt_detected` (entity_id, shop, total).

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Foffer_alerts.yaml)

## Store sections

Every product belongs to a **store section**: 🥦 fruit & vegetables, 🥖 bakery, 🥩 meat, sausage & fish, 🧀 chilled, 🫙 oil, sauces & dry goods, 🍝 pasta & rice, 🥫 canned food, 🧁 baking (flour, sugar …), 🧂 spices, 🌏 international food (Asian, Eastern European, Turkish …), ☕ breakfast & coffee, 🍫 sweets & snacks, 🥤 drinks, 🧊 frozen, 🧴 drugstore & household, 💊 pharmacy, 🛒 other. Larder suggests it from the kind, the row of the shelf-life table and keywords (household items → drugstore, medicines → pharmacy, *TK-* → frozen, water and juice → drinks, flour and sugar → baking, coconut milk and pelmeni → international food); **Store section** on the card of a product overrides it, remembered by product name, and **Automatic** goes back to the suggestion.

The [shopping mode](#shopping-mode) shows every list by section in your order, so it follows your way through the store; items you typed yourself are sorted in by their name as well. Set the order once under **More → 🏪 Store sections** (administrators) with ↑ and ↓. You also add **own sections** there (e.g. *organic corner*), rename them with ✏️ or delete them with ✕; they then appear in the order, at the stores and in **Store section** on the card. A deleted one sends its products back to the suggestion. On the to-do list itself new items are simply added at the end.

## Setting up the shopping list

**Create a new list:** in Home Assistant under **To-do lists** tap the name of the list at the top, then **Create list**. After that you can choose it in Larder, also under **⋯ More → ⚙ Shopping lists** (administrators).

Under Settings → Devices & services → **Larder** → **Configure** you can pick a **to-do list** of Home Assistant, for example the built-in *Shopping list*, Todoist or Bring!. Each container then has a checkbox **Add to shopping list when emptied** (the `Shopping list` switch, off by default). When you press **Empty container** on a container with the checkbox on, its contents are added to the list, for example "Basmati".

- **Brand and package:** if they are known (e.g. after a [barcode scan](containers.md#filling-containers)), they go onto the list too: "Oats (Kölln, 500 g)". An open "Oats" counts as the same item and is not added twice. Can be switched off in the settings; with several contents ("Salami, liver sausage") only the names are added.
- Not everything belongs on the list: leftovers like "pizza leftovers" simply stay unchecked and are never added. The setting belongs to the container and is kept when you empty it, so rice is always bought again and pizza never.
- An item that is already open on the list is not added twice. Items that are already checked off do not count, so you can buy the same thing again.
- Without a chosen list nothing happens and the checkbox is hidden. If the list is unavailable, the container is still emptied.

**Several lists.** Everything Larder puts on a list (emptied containers, minimum stock, running low, meal plan ingredients, *Time for … again?*, 🛒) goes to one of these:

| Which list | Set where | Used for |
|---|---|---|
| **Shopping list (food)** | Configure | food, and household items without a list of their own |
| **Shopping list for household items** | Configure (optional) | household items; empty = the food list |
| **Shopping list for medicines** | Configure (optional) | medicines; empty = the food list |
| **Shopping list for Genuss / Hobby** (since 7.13) | Configure (optional) | what lies (or last lay) in a [leisure place](areas.md#genuss--hobby); empty = the list as before. On **🛒 Shopping** only those who may see leisure places see it |
| **A list per product** | the card (**Shopping list**) or the add dialog | this product, e.g. *Butcher* for liver loaf or *Pharmacy* for plasters; remembered by product name, so the next pack goes there too. **Default list** goes back |

*Bought – add to stock* watches every list Larder wrote to, and *Brand and package on the shopping list* applies to all of them. If a chosen list is removed from Home Assistant, the product falls back to the default list.

**Time for … again?** The start page suggests what you ate at least three times in the last 90 days but have in no container or pack right now ("Bolognese, eaten 4× …"). **🛒 Shopping list** puts it on the list, **✕** hides the suggestion for 30 days.
