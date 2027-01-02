# Dashboard, statistics and data

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/dashboard.md)

<!-- toc -->
- **[Dashboard "Larder"](#dashboard-larder)**: [Selecting several containers](#selecting-several-containers) · [Card for your dashboards](#card-for-your-dashboards) · [A whole dashboard in one click](#a-whole-dashboard-in-one-click) · [Badges and tile buttons](#badges-and-tile-buttons) · [Journal](#journal) · [Data care](#data-care) · [Product history](#product-history) · [Diagnosis](#diagnosis)
- **[Statistics](#statistics)**
- **[Export and import](#export-and-import)**: [Import from Grocy](#import-from-grocy)
<!-- /toc -->

## Dashboard "Larder"

Right after adding the integration a sidebar entry **Larder** appears; as long as nothing is in Larder, its start page shows **🚀 Get started** with three steps (assign places, choose a shopping list, add the first item), done ones ticked. Since 6.8 a sentence on top says what Larder does, **How it works** explains container, bag, pack, household item, medicine and voucher, and the shopping list is chosen right in the second step. It needs no configuration, adapts to your Home Assistant theme and language (English, German, French and Dutch) and updates itself. *The screenshots show demo data.*

<p align="center"><img src="../images/dashboard-getstarted-en.png" width="250" alt="Get started"></p>

A bar at the bottom switches between five pages: **Start · Larder · Shopping · Recipes · More** (since 5.0; *Shopping* shows the number of open items on the shopping lists). At the top of every page are **🔍 Search** and – in the Home Assistant app – **📷 Scan**:

- **🔍 Search**: typing a product shows every match with count, places and best-before date. A product in packs opens the same view as scanning its barcode (−1, open, move, one pack more), a container or voucher its card. The digits of a barcode look it up like a scan. Since 6.29 the search also knows generic terms: *noodles* shows penne and spaghetti, *cheese* Gouda and Emmental (via the shelf-life table and your own groups, marked "fits …"). Without a match it offers **＋ Put away …** and **🛒 … onto the list**.
- **📷 Scan** recognises what was scanned: barcode → the packs of that product, QR code or NFC of a container → its card, compartment label → the [compartment view](scanning.md#compartments) (see [Scanning in the app](scanning.md#scanning-in-the-app)).

- **Start**: a greeting with your Home Assistant name, below it the **quick actions** 📥 Put the shopping away · 📤 Take out (since 7.54) · 🥡 Store leftovers · 🍳 Recipe idea (since 6.7 one button to put things away with three ways inside: **📷 Scan**, **🧾 Receipt or invoice**, **✍️ By hand**; the 📷 at the top stays for looking up and taking out), tiles for everything that should be used up soon (expired first), and a shortcut to the larder. Below, boxes appear only when there is something to do: a [recall warning](stock.md#recall-warnings), **⏳ Running low**, **🛒 Bought – into stock?** (one tap puts known products at their usual place), **💡 Again …?** (eaten often, none left), **🔓 Opened** (what is open, since when and how long it keeps, the shortest first; since 5.6), **🧊 Thaw** for a [planned dish](meal-plan.md#meal-plan), the planned dishes, **🔁 Replace** for household items, once a month **🧹 [Data care](#data-care)** and a small **📊 month tile** (e.g. *November: 2 thrown away, about €4*, since 5.5) that leads to the [statistics](#statistics). Since 6.8 the start page stays short: below the tiles the two most urgent boxes (e.g. *Thaw*, *Running low*) stay open, everything else – quiet sections like *Household* too, the month tile and data care – folds into **n more sections** (naming what is inside; the device remembers whether it is open). Below every *use soon* tile are **😋 Eaten** (for expired ones **🗑 Thrown away**) and, when it keeps in the freezer, **🧊 Freeze**. With [household items](household.md#household-items) the page has sections of their own for them. Hints (warranty, batteries, stocktake, *put away without best-before*, reminder on the phone) sit in one **✅ To do** box.
  - **Everything urgent in one list** (since 7.54): food, household, medicines, vouchers and thawed food, the most urgent first; from eight entries on it shows six and **Show all**.
  - **📤 Take out** (since 7.54): search for a product, scan it or tap it under *Expiring soon*, then **✅ Used up**, **🗑 Thrown away** or, for packs, **⚖ Only a part**. With several places or dates Larder asks which pack.
  - **⚙ Customise the start page** (since 7.54, at the very bottom): sort the boxes with ▲ ▼ and choose for each one *Automatic*, *Always open*, *Folded* or *Off*. It applies to this device. What has to go soon, recalls and temperature warnings are always on top.
- **Larder** (*Storage* in 4.0–4.5, *Containers* before): everything in store with a symbol for the kind of food, the contents, the container name and the days left.
  - **Search** in name, contents and place; **filter** by *expiring soon*, *expired*, *filled*, *empty*, *bags* or *packs*; **sort** by best-before date, place, place and compartment, alphabet or category (place, place and compartment, and category are grouped; *place and compartment* shows exactly what is in each compartment). The number of containers shown is above the list.
  - **⚙ View** (since 7.54): grouping, sorting, filter, tiles or list and **☑ Select** fold into one line that names what is active (*⚙ Best-before date · Tiles*). A tap opens it, so the list starts right below.
  - The button in it switches between **tiles**, a **list** and **cards with all details**. Your choice is remembered on the device.
  - Tap a filled container to open its card, tap an empty one to fill it right away (see [Filling containers](containers.md#filling-containers)).
  - **＋** adds one (see [From the dashboard](containers.md#from-the-dashboard-recommended)), **☑ Select** or a **long press** on a tile (since 5.5) starts the [selection](#selecting-several-containers).
  - **Grouped by** in **⚙ View** switches **List · Places · Compartments · Categories** (separate pages in the bar up to 4.12); all four have the switch **Food | Household | Pharmacy** (see [Household items](household.md#household-items)).
- **Places**: one tile per place with the number of containers and how many expire soon; tapping shows its containers. Administrators add places with **＋** and rename them or set their storage kind with **✏️** (see [Places and labels](areas.md#areas-and-labels)).
- **Compartments** (since 5.5): every compartment with the number of containers and how many expire soon, **🏷** when it has an NFC tag; tapping opens the [compartment view](scanning.md#compartments) (tag, label, stocktake). **🏷 Compartments & tags** manages tags and labels for several at once.
- **Categories**: the same for kinds of food (fish, meat, dairy, plant-based, sauces & spices, dishes and leftovers, dry goods, …). The category comes from the built-in shelf-life table and is the attribute `category` of the **Contents** entity. Containers without a match are listed under "Other", containers with [several contents](containers.md#several-contents-in-one-container) of different kinds under "Mixed", empty ones under "Empty".
- **Shopping**: the [shopping mode](shopping.md#shopping-mode).
- **Recipes**: your [recipe book](recipes.md#recipe-book) with [recipe ideas](recipes.md#recipe-ideas) and recipes read from a photo. The tab **📅 Week** (since 5.5) holds the [meal plan](meal-plan.md#meal-plan) and the week suggestion; under Recipes the next days are one line to unfold.

**The card of a container** (in the card view, or after tapping a container) shows the frequent actions as big buttons at the top – **−1**, **Open** (packs), **Empty / Used up** and **Move** –, below them contents, amount, best-before date and place; everything rarely needed (price, store section, list, minimum stock, nutrition, replacement interval, convert …) is under **More**. For packs **−1** asks *Used up* or *🗑 Thrown away* (like the barcode dialog), so what is thrown away ends up in the history, the statistics and the value. **🏷** next to the compartment opens the [compartment](scanning.md#compartments), **📷** next to the date reads it from a photo, and **📦 …: stock & history** opens the [product view](#product-history). In detail: **−1 on packs** (since 6.29) books *Used* right away; the toast below offers **↩ Undo** and **🗑 It was thrown away**. Undo is also offered after adding and freezing – for your own booking of the last two minutes, for every user.

- place (dropdown; which places are offered can be narrowed down with a label, see [Places and labels](areas.md#areas-and-labels)), **compartment** (optional, e.g. "drawer 2" in the freezer; shown on the tile, searchable, sorted with the place), **contents**, **quantity and unit** (**−1** takes one portion, piece or slice; at the last one it asks whether to empty the container), **best before** (with a hint "expired" or "n days left" once it expires soon; **📷** reads the printed date from a photo, since 5.1), **filled on** ("Now" sets the current time),
- **+1 day** moves the best-before date by a day, **Opened** shortens it to the shelf life after opening of the contents (USDA FoodKeeper values, e.g. ketchup 6 months in the fridge; otherwise the AI, otherwise the setting, default 3 days) and says where the value comes from, **Thawed** does the same for food out of the freezer (default 2 days, do not refreeze). Neither ever extends a date; without a date one is set,
- **Estimate best before** (when [estimating](best-before.md#best-before-estimate) is on, contents are entered and the date is empty),
- **Vacuum**, **Add to shopping list when emptied** (once a [shopping list](shopping.md#setting-up-the-shopping-list) is chosen), **Flexible storage place** with **After emptying, back to** (see [Filling containers](containers.md#filling-containers)), the **NFC tag** of a container (below the date: **Link NFC tag** for a written tag, **✍ Write a new sticker** for a blank one, or unlink; see [NFC tags](scanning.md#nfc-tags)), and under **More** **Open in Home Assistant**. Since 6.7 the card is titled by its **contents** (*Salmon*, below it small *Dose 1*; empty: *Empty · Dose 1*), and at the bottom **Contents gone? 😋 Eaten · 🗑 Thrown away** replace the big *Empty container* button at the top; the answer goes into the container's **History** (fold-out list at the bottom of the card, the last ten fillings).

**More** has a **search** at the top since 7.54 (*warranty* finds *Appliances & warranties*), a short explanation for each entry and a star: tap **☆** and the entry is under **★ Favourites** at the very top (on this device). It collects everything else in sections: *Everyday* (📥 Put the shopping away, 📝 Recently put away, 📋 Stocktake, batch cooking, 💳 loyalty cards, 🌱 seasonal calendar), *Print* (🖨 labels, 📄 contents list, 🗓 meal plan), *Household* (🔋 Batteries, rechargeables & changes), *Overview* (🗃️ Products, 📊 Statistics, 🧊 Freezer (appears once something is frozen) – everything frozen, longest first, with *frozen since* and *best quality until* (since 5.8), ♻️ Rescue this week, 🛟 Emergency supply, 🧹 Data care) *Setup* (for everyone 📲 quick access, 🔔 Notifications, [🗣 By voice](voice.md#larder-by-voice), 🖥 Kitchen view and 🏷 Compartments & tags; for administrators 🏷 Set up label printer, 📍 Edit places, 🏪 Store sections, container sizes, 📦 Export and import, [🔖 Barcode list](scanning.md#barcode-list), [🔌 Equipment](recipes.md#cooked-equipment-and-amounts), [⏱ Diagnosis](#diagnosis), 🧠 Shelf lives (learned) – the [remembered shelf lives](best-before.md#managing-remembered-shelf-lives) – and the integration settings) and *Import* (administrators: 🔄 Import from Grocy, 📚 Import recipes). Old links like `?view=areas` keep working. The ☰ on the left is the Home Assistant sidebar.

<p>
<img src="../images/dashboard-more-en.png" width="250" alt="More">
<img src="../images/dashboard-search-en.png" width="250" alt="Search">
<img src="../images/dashboard-areas-en.png" width="250" alt="Places">
<img src="../images/dashboard-recipes-en.png" width="250" alt="Recipes">
<img src="../images/dashboard-estimates-en.png" width="250" alt="Remembered shelf lives">
</p>

The dashboard is visible to all users; only **administrators** can add containers, change places and see the remembered shelf lives (the same restriction as in the settings). Everyone else gets no buttons there that only fail after a tap (checked automatically since 6.38). Since 7.63 Larder says what is missing: **More** names it at the bottom under **🔒 For administrators only**, so does its search, and **＋** and **＋ Recipe** have a sentence about it. They book, shop, add packs, bags and household items, cook from recipes and watch products; they get the ✨ buttons with [*AI for everyone in the household*](best-before.md#who-may-use-the-ai). It is not a classic Lovelace dashboard and cannot be edited with the card editor.

**Links into the dashboard** (used by scans and notifications, also for your own automations): `/larder?open=<device id>` opens a container (an empty one with the fill dialog), `/larder?cc=<container id>` does the same by container ID and counts as a scan, `/larder?add=<code>` opens the add dialog with the code, `/larder?view=recipes` (or `start`, `containers`, `areas`, `categories`) opens a page.

### Selecting several containers

**☑ Select** in the **⚙** line on the **Larder** page or on the recipe page, or a long press on a tile, switches to selection: tap containers to select them, **All** selects everything shown. The bar at the bottom then offers

- **Fill (n)** (administrators): fills all selected *empty* containers at once with the same contents, vacuum, filled-on date and best-before date, for example after cooking a big batch or after shopping. Quantity counts per container. With the estimate switched on, each container gets its own estimate.
- **📍 Move** (since 6.9.1, since 7.56 for everyone in the household): sets place and compartment of all selected entries – empty containers stay empty, contents and date stay. A single empty container also goes through **📍 Only move (stays empty)** in the fill dialog.
- **✨ Recipe ideas**: asks the AI for recipes that use exactly the selected *filled* containers, whatever their best-before date (expired ones are still left out).
- **🗑 Empty (n)** (administrators): empties the selected filled containers after asking **Eaten** or **Thrown away** (for the history).
- **🖨 Labels**: an [A4 label sheet](scanning.md#label-sheet) with the QR codes of the selected containers.
- **Done** ends the selection.

**Serial scan** (administrators): during the selection **📡 Scan** adds every container you scan. In the Home Assistant app a switch **📷 QR code | 📶 NFC** appears at the top; tap or swipe it to change the method at any time:

- **QR codes** in the Home Assistant app on iOS and Android: the app's own scanner opens and stays open, scan one code after the other; each hit shows the container name and the number selected. Own QR codes and the original Zwilling codes both work; a container that has not been added yet is reported. **Switch to NFC** in the scanner (or closing it) changes to NFC; the serial scan keeps running.
- **NFC tags** linked to a container: choose **NFC** (this closes the QR scanner; while the camera is in use the iPhone does not read NFC tags). Then hold the phone to a tag; the iPhone shows a banner "Open in Home Assistant" at the top, tap it. The container is selected, and you stay on the page. Android reads the tag directly. While a serial scan is running, the phone gets no Larder notification after an NFC scan.
- **⏹ Stop scanning** ends the serial scan. Afterwards an **inventory** box lists the filled containers that were *not* scanned (maybe already eaten but not emptied); **Select these** selects them, for example to empty them with **🗑 Empty**.

Then fill them all at once or ask for recipe ideas, which makes an inventory of a freezer or a shopping trip quick.

<p align="center"><img src="../images/dashboard-select-en.png" width="250" alt="Selecting containers"></p>


### Card for your dashboards

The card **Larder** shows the containers that expire soon on any dashboard, with the most urgent first. It is loaded by the integration itself (no resource to add) and is listed in the card picker; tap a container to open it in the Larder dashboard.

```yaml
type: custom:larder-card
title: Expiring soon   # optional
days: 3                # optional, default: the setting "Expiring soon"
show_expired: true     # optional
limit: 8               # optional
area: kitchen          # optional, area ID
```

The second card, **Larder: Stock**, shows what is below its [minimum stock](stock.md#stock) (with 🛒 to put it on the shopping list), items you bought but have not added to the stock yet, and opened packs. Tapping a line opens the stock view or the pack.

```yaml
type: custom:larder-stock-card
title: Stock          # optional
show_bought: true     # optional
show_opened: true     # optional
```

Since 5.3 two more: **Larder: Shopping** shows the open items per shopping list with a button to the shopping mode, **Larder: Compartment** what is in one place or compartment (expiring first, **−1** for packs) – for example on a tablet at the fridge.

```yaml
type: custom:larder-shopping-card
title: Shopping       # optional
```

```yaml
type: custom:larder-place-card
area: freezer         # area ID
compartment: Drawer 2 # optional
title: Freezer        # optional
```

Since 7.16 there are three more, readable on a wall tablet too: **Larder: Week plan** (seven days with recipe photos, today highlighted, with **✓ Cooked**), **Larder: Today's dish** (large with photo, servings, missing ingredients, **Cooking mode** and **✓ Cooked**) and **Larder: Batteries & changes** (what is due, with **✓**).

```yaml
type: custom:larder-week-card
days: 7               # optional, 1 to 14
```

```yaml
type: custom:larder-today-card
```

```yaml
type: custom:larder-care-card
show_upcoming: 14     # optional: also what is due within 14 days
```

Since 6.0 every card has a **visual editor**: in the card picker or with *Edit* the options appear as a form (title, days, place, compartment …); YAML still works.

For automations there are also [overview sensors](reference.md#overview-sensors) (expired, expiring soon, stock value, open shopping items, emergency supply).


Since 6.37 the cards behave like the dashboard: if the connection drops while you tap 🛒 or −1, the card says *No connection … please tap again in a moment* – tapping again does not book twice. Screen readers name every button and field (*Ketchup onto the shopping list*), the dialogs of the container cards (fill, new, recipes) are real dialogs with Escape. Checked in the light and dark theme and with the themes from [Accessibility](good-to-know.md#accessibility).

### A whole dashboard in one click

Since 7.16 Larder sets up a ready-made dashboard: **Today**, **Expiring soon**, **Shopping**, **Week plan**, **Batteries & changes** and one section per place, with the badges on top. It keeps itself up to date, also when a place is added. *Genuss / Hobby* stays out.

**Home Assistant 2026.5 and later:** Settings → Dashboards → **Add dashboard** → choose **Larder** under *Community dashboards*.

**Older versions, or to leave something out:** create an empty dashboard, ⋮ → *Raw configuration editor* and paste this:

```yaml
strategy:
  type: custom:larder
  # hide: [week, batteries]   # optional: today, expiring, shopping, week, batteries, areas, badges
  # areas: [kitchen, cellar]  # optional: only these areas, in this order
```

### Badges and tile buttons

**Badges** (since 7.16) sit at the top of a view: *⏰ 3 expire soon*, *🍽 Today: lasagne*, *🔋 2 due*. A tap opens the matching page of Larder. In edit mode choose **Add badge** at the top, then **Larder: …**; if you like they disappear when there is nothing to do.

**Buttons on the tile card** (since 7.16): a tile with an entity of a container or pack (e.g. *Contents*) gets the buttons you choose under *Features* → **Larder: Stock**: **−1**, **🍳** (all used up, asks first), **🧊** (freeze) and **＋1**. They book like the dashboard, with the same rights.

```yaml
type: tile
entity: text.pack_12_contents
features:
  - type: custom:larder-stock-feature
    buttons: [take, eaten, freeze, add]
```

### Journal

<p align="center"><img src="../images/dashboard-journal-en.png" width="250" alt="Journal"></p>

**More → 📒 Journal** (since 6.16) shows every booking of the last 30 days, newest first: put away, taken out, eaten or used up, thrown away, cooked, moved, opened and transferred – with the amount, the place (*Cellar · Shelf → Kitchen*), the person and the time. Filter by **person**, **place** and **kind**. Everything is caught, whether through the dashboard, the card, the device page, an automation or an action; without a person it says *Automation*. It is saved at most once a minute and when Home Assistant stops; after a crash the stock is right, only the last minute of the journal can be missing.

**↩ Undo** (administrators) restores the entries of one booking as they were before – an emptied pack comes back, a moved one goes back to its old place. This works only as long as nothing has changed the entry since (undo the later booking first). Consumption and history of the booking are taken back too; the booking stays in the journal, struck through.

**🗒 What for and why** (since 7.22, optional): after **throwing away**, the message offers **mouldy**, **bought too much**, **forgotten** and **did not taste good** – one tap, done. After **taking out** there is only a small **🗒 What for?** with **for baking**, **given away** and your own words; the last own words are suggested. If you tap nothing, you need to do nothing. The journal shows the reason in the line, **🗒** adds or changes it later (your own bookings, administrators all). The statistics show the most common reasons and give a hint when the same product has the same reason three times in four months (*Bread: 4× bought too much – Buy smaller?*); the monthly report names both. Off: **Configure → Features → Purpose and reason**.

Since 7.22 **Cooked** adds the dish: *Flour −250 g · Pancakes*.

### Data care

Once a month, while something is missing, the start page shows **🧹 Data care** (✕ hides it until next month; **More → 🧹 Data care** shows it any time): opened packs without a date, packs without a best-before date, products without a price, entries without a place or compartment, and products used often but without a minimum stock. Since 6.3 also food the [shelf-life table](best-before.md#which-row-counts) does not recognise (tap it and choose the kind, e.g. *Juice / smoothie*) and the **suggestions from your history** (*thrown away before the date* / *eaten long after it*, accept them in Estimates). Since 6.7 each product is listed **once**, with everything that is missing (*missing: best-before · price · place/compartment*); tapping it opens **one dialog** with exactly those fields (price, best-before, place and compartment, minimum stock, kind for the shelf life) and **Open the card**. Anything left empty simply stays open. With complete data, statistics, *lasts about …*, shopping suggestions and the stock value get more accurate. Opened packs show **🫙 opened 12 Nov** on their tile, so it is clear why the date is shorter than printed.

**💤 Long untouched (since 6.26).** Packs stored for at least half a year and never taken from since (e.g. the can of chickpeas that has been in the pantry for over a year) get a group of their own, oldest first: **📅 Plan in** puts them into the meal plan, **✓ Used up/given away** takes the pack out (not as thrown away), the name opens the card. Packs that existed before 6.26 count from the update.

<p align="center"><img src="../images/dashboard-datacare-en.png" width="250" alt="Data care"></p>

### Product history

**Product view (since 5.5).** A product name in the stock view, **📦 Product & history** in the barcode dialog (also reached from the 🔍 search) and **📦 …: stock & history** on a card open everything about a product in one place: how many are where (with **−1** per place, tap for the card), **At least**, **🔁 Buy again by consumption**, price and value, and the history below. It shows what happened to a **product** across all containers, bags and packs – *ham was in container 3 last week and is in container 7 this week*. At the top: how often in the last year, how long it lasted on average, how much was thrown away (with its value, if the price is known), the prices over time and a hint, e.g. *thrown away 2 of 6 times – buy smaller amounts or freeze some?*. Below, every emptied or used-up entry with date, eaten or thrown away, where it was and how long it was stored. Entries with the same contents count as one product (upper/lower case does not matter); a renamed product starts a history of its own. Since 7.22 the top also says what it went into: *🍳 Used in: Pancakes (4×), Pizza (2×)* – counted from 7.22 on.

<p align="center"><img src="../images/dashboard-history-en.png" width="250" alt="Product history"></p>

Since 7.63, values you rarely need are folded under **⚙ Rarely used**: days after opening, own storage time, group and contents per piece. What is set already stands in that line.

**Nothing found?** The 🔍 search then offers **Put away**, **On the list** and, since 7.63, **🏠 Always have it at home**: you enter a minimum, and Larder puts the product on the shopping list as soon as there is less.

**Recently used.** **＋** and the empty 🔍 search show the last products added as chips. One tap adds one pack at its usual place (where it is now, otherwise where it was last), even when none is left; then price and date as after putting away.

### Diagnosis

**More → ⏱ Diagnosis** (administrators, since 7.30) shows how long Larder needs – useful when something feels slow:

- **Start with Home Assistant**: seconds for all entries, and the last ten starts with their version. Measured when Home Assistant restarts, not when an entry is reloaded.
- **Dashboard on this device**: when the files were loaded, when the start page was visible and when everything was there.
- **Slowest requests**: on average the time Larder works, the time it waits for something else meanwhile, and the time on this device (with the connection). *First* is the first request after the start, which usually takes longer. Photos, recipe ideas and new barcodes wait for the AI or the internet, so they are often at the top.
- **Data**: number of entries per kind, extent of history and journal, size of the stored files.

**📋 Copy** puts a short text on the clipboard, e.g. for a report on GitHub – without names of products, places or people. Larder sends none of it anywhere.

## Statistics

<p align="center"><img src="../images/dashboard-stats-en.png" width="250" alt="Statistics"></p>

At the top: the **report of the previous month** (see [Monthly report](notifications.md#monthly-report)).

**More → 📊 Statistics** in the dashboard shows, for the last 30 or 90 days, a year or everything:

- **In stock now**: filled, empty, expiring soon, expired (and filled without a date).
- **Emptied**: how many were eaten and thrown away, the share thrown away, the value thrown away (packs with a price) and the average storage time until eaten.
- **Thrown away most often**, **eaten most often** (with [several contents](containers.md#several-contents-in-one-container) each item counts) and **thrown away by place**.
- **🗑 What you throw away most** (since 6.5): the top 5 products with how often, their value and one tip each – *lower the minimum stock* (if it has one), *freeze half of it right away* (if it keeps in the freezer), else *buy a smaller pack*.
- **Last months** as bars: eaten (green) and thrown away (red).
- **🌍 CO₂** (since 7.4): an **estimate** of how much CO₂ was lost with what was thrown away – *about 2.3 kg CO₂ with 4 thrown-away foods*. It uses average values per food or group after ifeu (2020), *Ökologische Fußabdrücke von Lebensmitteln und Gerichten in Deutschland* (from the farm to the shop, rounded, e.g. butter 9.0, cheese 5.7, chicken 5.5, milk 1.4, vegetables 0.2 kg CO₂ per kg). The weight comes from the pack size × packs or the amount in the container; without either Larder assumes a typical weight and says for how many.
- **🛟 Rescued** (since 6.17): what was eaten, cooked or frozen with **🧊 Freeze** in the last days before its date (setting *expires soon*) – with its value where the price is known.
- **🎯 Goal** (since 6.17): with *Goal: thrown away below … %* (**Settings → Devices & services → Larder → Configure → Hints & notifications**, see [Settings](reference.md#settings)), the current month against it – as soon as something was eaten or thrown away this month (*33 % thrown away – goal: below 5 %*); the same line is on the start page, the monthly report and the weekly review mention it.
- **📈 Trends per category** (since 6.17): per category of the shelf-life table (bread, fruit & veg, dairy …) what was thrown away in the last 3 months compared with the 3 before (↑ more, ↓ less), with a tip (*bread: buy smaller or freeze half*).
- **🛟 Rescue rate** (since 7.12) at the top: how much was used up instead of thrown away this month (*December: 93 % – 13 eaten, 1 thrown away*), the months before, the **streak** *🔥 Nothing thrown away for 12 days* with the record and the household's **🏅 milestones** (10, 25, 50 … things rescued, 7, 14, 30 … days nothing thrown away, a month with at least 90 %) – a new one is marked, below it the next one. No ranking between people; switch off with *Milestones* in the notification settings. The same is in the weekly and monthly review and in the sensor `sensor.larder_rescue_rate`.
- **📅 Year review** (since 6.17) as the period: eaten, rescued and thrown away (count and €), the top products, the share thrown away and the year before; the year can be chosen. See [Year review](notifications.md#year-review).

The numbers come from the [history](#export-and-import), so they grow as you empty containers with **Eaten** or **Thrown away**. Containers emptied without an answer count as thrown away if they had expired.

**Household (since 4.1):** the switch at the top shows the household side: what [household items](household.md#household-items) cost **per month** on average, spending (or, without prices, pieces) per month for the last six months, and per product how much is used and spent per month, e.g. *Toilet paper: 8 rolls · €4.00*. It is worked out from the pieces taken (−1, stocktake, last piece) with the pack size and price per pack at that time; the average counts from the first month with takes. Products without a known price are marked.

<p align="center"><img src="../images/dashboard-household-stats-en.png" width="250" alt="Household statistics"></p>

For your own dashboards and automations the service `larder.get_statistics` returns the same data (`days` optional). A template sensor, for example:

```yaml
template:
  - triggers:
      - trigger: time_pattern
        hours: "/1"
    actions:
      - action: larder.get_statistics
        data:
          days: 30
        response_variable: stats
    sensor:
      - name: Larder thrown away (30 days)
        state: "{{ stats.waste_percent if stats.waste_percent is not none else 0 }}"
        unit_of_measurement: "%"
        attributes:
          filled: "{{ stats.containers.filled }}"
          expired: "{{ stats.containers.expired }}"
```

**💶 Bought in … (since 7.19).** The value of what came into stock: food and household, the food by section with the previous month next to it, plus the last six months as bars and the previous month up to the same day. The price is that of the pack, else the remembered one; if you enter it later, it counts afterwards. Entries without a price are named, not guessed. Genuss / Hobby, medicine and vouchers are not counted. Counting starts with 7.19 (the update adds the last 30 days from the journal); an import or entering your stock for the first time counts as bought, too. The monthly report names the sum as well.

**Monthly budget (since 7.19).** Under **Settings → Hints & notifications → Monthly budget** you enter an amount for food and household (0 = none). The start page then shows *💶 Budget: €312.00 of €450.00 (69 %)*. At 80 % and at 100 % the event `larder_budget` is fired, once per month each; the blueprint **Larder – budget** turns it into a push notification:

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fbudget.yaml)

**🔥 Calories** (since 7.24): how many kilocalories were eaten and thrown away in the chosen period. Larder only calculates where nutrition **and** amount are known (grams or millilitres with kcal per 100 g, portions with kcal per portion), and says on how many takes that rests. Nothing is estimated, so the number is rather too low. Nutrition values come with scanning the barcode. Off: **Configure → Features → Calories in the statistics**.

## Export and import

In the dashboard **More → 📦 Export and import** (administrators):

- **📄 Inventory as a table (CSV)**: all containers with name, ID, place, compartment, contents, quantity, unit, filled on, best before, days left, status, vacuum and the nutrition (brand, package, EAN, kcal, Nutri-Score, allergens, nutrients). [Own fields](stock.md#own-fields) are further columns at the end. In German with semicolons, so Excel opens it directly.
- **🕘 History (CSV)**: every emptied filling with container, contents, quantity, filled on, best before, emptied on, days stored, whether it was expired and whether it was eaten or thrown away. Containers emptied without the question (automation, device page) have no outcome.
- **💾 Remembered shelf lives (backup)**: all [remembered best-before values](best-before.md#managing-remembered-shelf-lives) as a JSON file.
- **Import shelf lives**: reads such a file back, for example after a reinstall or on a second Home Assistant. Your own corrections are kept when the file only has a table or AI value for the same combination; with **Delete existing estimates first** the file replaces everything. Invalid entries are skipped and counted.
- **📤 Export recipes**: see [recipes from other apps](recipes.md#mealie-and-recipes-from-other-apps).

The downloads open via a link that is valid for five minutes, also in the Home Assistant app.

### Import from Grocy

Coming from [Grocy](https://grocy.info)? **More → 🔄 Import from Grocy** (administrators) takes over its stock once: every stock entry becomes a [pack](stock.md#bags-and-packs) with its product name, amount, best-before date, barcodes and *opened*; Grocy's *days after opening* become the product's [own value](best-before.md#best-before-estimate). Grocy has no export file, so Larder reads Grocy's own REST API: enter the address (e.g. `http://192.168.1.20:9283`) and an API key from Grocy (*Settings → Manage API keys*). The key is only used for the request and is not stored. A **preview** shows what was found; Grocy places with the name of a Home Assistant place are matched, the others you choose. Products keep their own names – nothing is merged with similar Larder products. Running it twice adds the packs twice.

For bug reports, **Download diagnostics** (⋮ on a container's entry under Settings → Devices & services → Larder) collects the settings, the container and its entities. The secret webhook ID and the remembered shelf lives themselves are not included.
