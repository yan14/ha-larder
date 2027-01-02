# Putting away

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/putting-away.md)

**📥 Put the shopping away** (start page, stock, shopping, more) brings the shopping into stock: by barcode, receipt, photo or by hand. Known products go to their usual place, the rest is completed together at the end.

<!-- toc -->
- **[Putting things into stock: the same rules everywhere](#putting-things-into-stock-the-same-rules-everywhere)**
- **[Scanning](#scanning)**
- **[Receipt and invoice](#receipt-and-invoice)**
- **[Put away: each product to its place](#put-away-each-product-to-its-place)**
- **[Finishing it afterwards: recently put away](#finishing-it-afterwards-recently-put-away)**
- **[Unknown products](#unknown-products)**
<!-- /toc -->

## Putting things into stock: the same rules everywhere

No matter how a product comes in – **📥 Put the shopping away** (scan, receipt or invoice, by hand), ticking off in the **shopping mode**, **Bought – into stock?** on the start page, **＋ Add a new pack** in the barcode dialog or a **recently used** chip in ＋ – Larder does the same:

1. A product that is **already known** goes to its **usual place** (where most of it is). It **joins an entry without a best-before date** there; otherwise a new entry is made.
2. **Price and best-before date** can be entered right away (**Price/date**, 📷 reads the date from a photo). A pack with a date of its own gets an **entry of its own**, so the oldest one is still used first.
3. The **price** goes into the price history of the product.
4. The matching item on the **shopping list is ticked off**, and *Bought – into stock?* does not offer it again.
5. **＋1** adds another pack of the same product without scanning again; price and date then apply to all of them.
6. The **best-before date is suggested**: from earlier purchases of exactly this product (*milk kept 9 days when it was put away last time*), else – fresh food only – from the shelf-life table. A suggestion has a dashed frame; check it and change it if needed. Similar products never share their history (*Heinz Ketchup* and *Heinz Ketchup Zero* stay separate).

## Scanning

**📥 Put away** (start page, stock view or More) opens the app's barcode scanner and keeps it open: simply scan the bought products one after another.

- **Known product:** becomes one more pack at its usual place (where most of it is), with brand, barcode and price. The scanner confirms it right away (*Ketchup → Basement · Shelf*). Household items get a whole pack (pieces per pack).
- **＋1** adds another pack without scanning again; price and date then apply to all of them.
- **Price/date** next to it enters the price and the printed date right away. A pack with its own date gets an entry of its own. **📷** there reads the date from a photo (administrators with an AI Task).
- **Unknown barcodes** are collected with the name from the product databases; you add them together at the end (**Add as packs** / **as household items**).
- **Without a barcode** (fruit, bread from the bakery): type the name into **No barcode: name**. Known ones go to their place, new ones are added at the end.
- **Without the app's camera** (e.g. in a browser): type the barcode and press **Add**.
- **Shopping list:** the matching item is ticked off, and under *Bought – add to stock* it is taken care of.

**✍️ By hand** (under **📥 Put the shopping away**) first asks what it is: pack, **bag**, household item or medicine. Vacuum-packed meat from the butcher becomes a bag and gets its **NFC tag** right after adding. A food pack already added becomes a bag on its card under **More → Convert to … → Bag** and can then get a tag.

**Several at once, each to its place (since 7.61).** **＋** adds more rows. Each then shows **📍**: *as for all* means the place at the bottom of the dialog; a tap chooses a place and a compartment of its own. If Larder knows the product and it was somewhere else, that place is filled in already (*as last time*).

<p align="center"><img src="../images/dashboard-putaway-en.png" width="250" alt="Put away after shopping"></p>

**From the shopping list back into the stock.** When you tick off an item on your shopping list that Larder put there (minimum stock or an emptied container), the start page asks **🛒 Bought – add to the stock?**. **Add to stock** puts a product that is already in stock straight at its usual place (one tap); only a new product opens the pack dialog with the contents, brand, count and place. **✕** drops the hint.

**Page reloaded?** Since 7.47.1 what is scanned or typed but not saved yet stays on this device for up to three days. The start page shows *📝 Not saved yet: 3 entries* with **Go on** and **Discard**.

## Receipt and invoice

**📥 Put the shopping away → 🧾 Receipt or invoice** reads a **📷 photo of the receipt** or a **📄 PDF invoice**, with an [AI](best-before.md#ai-optional) set up.

- **What works:** receipts, invoices and order confirmations of online orders or delivery services (e.g. REWE online), as a photo, screenshot or PDF – also long ones over several pages (up to 120 lines) and PDFs an app sends without a file type.
- **What is read:** food with its count, household goods (marked 🧻, new ones become household items) and the price of one pack. Deposits, discounts, delivery fees and totals are left out.
- **Product names:** the AI knows your products. A till abbreviation is mapped only when it is clearly the same one (*🧾 Heinz Toma.Ket → Heinz Ketchup · ✓ known*); lines with different prices stay apart.
- **Place:** every line gets its [own place](#put-away-each-product-to-its-place). Known products go to their usual place and join a pack there, moved ones are created where you put them. **Place** and **compartment** in the dialog apply to new products only.
- **Check and add:** enter the best-before dates or leave them empty, then press **Add**. The matching items on the shopping lists are ticked off, so nothing is added twice.

## Put away: each product to its place

Putting away no longer puts everything in one place:

- **Scan everything first.** Every scan says briefly in the scanner and in the dialog what happened (*✓ Butter → Fridge · 7 scanned*, *✓ New: Mustard – place at the end*, scanned twice = 2 of it) – also on tablets that do not vibrate.
- **At the end: Done.** New products go to their suggested place right away (nothing is lost with *Done* any more) – the frozen food is in the freezer within a minute. Then **one list** follows for everything put away: for new products **name** and **kind** (food, household, medicine), for all **best-before date** (with a 💡 suggestion from the last purchase and 📷 to photograph it), **price**, **place** and **compartment**. No time? **Later** – the start page reminds you with *📝 7 put away without a best-before date – add it now*.
- **Scan the date along**: if a pack carries one of the new **GS1 2D codes** (DataMatrix or a QR code with GS1 Digital Link), Larder takes the best-before date with the scan (*✓ Peas → Freezer · 📅 2027-06-30*). Plain barcodes (EAN) carry no date.
- **📸 Photo of the shopping** (with an AI task that reads pictures): shopping on the table, one or more photos – under **📥 Put the shopping away → 📸 Photo** or in the scan dialog with **📸 Photo of the shopping**. The AI recognises the products with their count, fruit, vegetables and bread without a barcode too, and takes the name of one of your products only when it is clearly the same. After the check (next point) it works like a scan: known products go to their place, already scanned ones are counted instead of added twice; what the AI is not sure about is marked. The photo only goes to your AI service and is not kept. If the digits under a barcode are clearly readable, Larder takes them like a scan – exactly that product (since 7.6.1, only with a valid check digit). If it does not work, the reason is shown (e.g. *only administrators*, *photo too large*, the AI's message). Photos are scaled down before the upload. Since 7.12 the AI also reads the printed **best-before date** when it is clearly readable on the photo – since 7.19.2 as a 📸 suggestion to compare instead of right onto the pack. Nothing unreadable is ever guessed; then the estimate or 📷 at the date field stays.
- **Check the photo first, then put away** (since 7.21): after reading, everything is in a list with ticks; only **📥 Put away …** books, ticks off and learns. **Discard** or closing leaves everything as it was.
  - Name, count and best-before date can be changed in the row. Unsure ones are at the top and not ticked; **Maybe:** names up to three of your products, **📷 Barcode** (Home Assistant app) scans for exactly this row, 🗑 removes what is not a product.
  - The **photo stays visible above**: 🔍 shows the product in the photo, a tap on a mark shows the row, **＋** zooms in. The marks are an estimate of the AI and can be off. The photo only stays in the open dialog.
  - **Shopping list:** every row says whether the product is on the list (or was ticked off lately); below is what is still on the list but not on the photo. The AI gets the list to read labels better.
  - **Remember corrections:** when you change a name, Larder uses it the next time the AI reads exactly the same – for the receipt too (there the printed line counts). What was removed twice is no longer ticked. **More → 📸 Photo recognition** lists everything remembered, to delete.
  - To have it as before: **More → 📸 Photo recognition → Put away right away …** (administrators, applies to everyone).
- **Compartments as suggestions** (since 7.63.1): in *Just put away*, the compartments of the chosen place are below the *Compartment* field, the usual one for this product first. They, too, only count once you tap them.
- **Best-before date only with your tap** (since 7.19.2): 💡 (last purchase or table) and 📸 (read on the photo) are shown next to the date field and only count once you tap **Use …** – **Save** alone never enters a suggested date. A date comes from the photo only when the AI could also copy the print word for word and both agree; still compare it with the pack. Larder learns nothing from accepted estimates. For a product in the fridge an earlier purchase of more than 120 days does not count (*rice pudding*: the dry rice and the ready cup).
- **The place that fits** (since 7.19.2): when adding packs, the place used last time is only a starting value. If Larder knows the product, its group or how it is stored, that counts; toilet paper & co. go where your household items are, never into the fridge or freezer. A place you choose yourself is never changed. **🧻 … add it as a household item** changes the kind with one tap.
- **Correct a row** (since 7.19.1, in this list and under *Recently put away*, for everyone in the household): **−1** takes one pack back, **✏️** changes the name (a product Larder knows goes to its place right away), **🗑** deletes the row. What is deleted does not count as used, thrown away or spent; a shopping list item it had ticked off is open again. **↩ Undo** is right next to it, for about two minutes. Older packs of the same product stay untouched.
- **Where the suggestion comes from** (shown below the line):
  1. **Group first:** where most products of the [group](stock.md#groups-contents-and-unit-price) are – the group beats the product (1× cranberries in the fridge, 4× in the pantry → pantry),
  2. where the product itself mostly is,
  3. where it was last time,
  4. **from the shelf-life table:** butter → the place with the storage kind fridge, flour → pantry, frozen food → freezer, with the compartment used most there.
  **Opened packs do not count** – an opened jar in the fridge says nothing about where a closed one belongs. Known products you scan go to their place the same way.
- **Household items recognised:** deodorant, mouthwash, toilet paper and the like are suggested as household items (also everything from Open Beauty Facts / Open Products Facts). Already added as a pack? **Data care** offers **Convert to a household item**.
- **Compartment field:** **✕** empties it in one tap; when you change the place, the compartment stays only if it is used there already.

## Finishing it afterwards: recently put away

<p align="center"><img src="../images/dashboard-putlist-en.png" width="250" alt="Just put away"></p>

**Done** after putting away and **Add** after a receipt open **📝 Just put away**: one list with name and kind of the new products and **price**, **best-before date**, **place** and **compartment** of every row, all editable, one **Save** – or **Later**. Only what changed is saved; a date entered for the new packs gives them an entry of their own. **More → 📝 Recently put away** shows the same list for the last 7 days (*Only incomplete ones* on by default), so nothing has to be searched one by one. Since 7.23.1 the kind can also be **Leisure / hobby**: only those places are offered then, and no best-before date is asked for.

Only **unknown** products open a dialog (see below). **Every product gets its own place** there – suggested from the group, the product or the shelf-life table (butter → fridge); opened packs do not count ([put away each to its place](#put-away-each-product-to-its-place)). Details: [Products](stock.md#stock), [shopping mode](shopping.md#shopping-mode).

**Recognising leisure / hobby (since 7.29):** when a brand or product is already in a [leisure place](areas.md#genuss--hobby), Larder suggests that place for a new product instead of *household* – when putting away, after scanning and with **＋** (there as the button **🎉 Probably belongs to leisure / hobby**). It stays a suggestion, and only those who may see these places get it. If the brand is in the kitchen, too, Larder does not guess.

## Unknown products

A barcode Larder does not know yet is looked up in Open Food Facts (food), Open Beauty Facts, Open Products Facts and Open Pet Food Facts. Unknown products are **collected** while putting away, shopping or scanning and added **together at the end**: food as **packs**, everything else as **household items**. The receipt marks household goods with 🧻. If a product was renamed, Larder remembers its barcode; packs without a barcode can be linked with **🔗 Link to a product in stock**.
