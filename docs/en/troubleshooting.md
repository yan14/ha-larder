# Troubleshooting and data

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/troubleshooting.md)

When something does not work, how to report a bug and where your data is.

<!-- toc -->
- **[Troubleshooting and reporting a bug](#troubleshooting-and-reporting-a-bug)**
- **[Lost connection, restarts, old data](#lost-connection-restarts-old-data)**
- **[Your data](#your-data)**
- **[Back to the community](#back-to-the-community)**
<!-- /toc -->

## Troubleshooting and reporting a bug

**Messages in the dashboard.** *No connection to Home Assistant – please tap again in a moment*: just tap again, Larder never books twice ([Lost connection](#lost-connection-restarts-old-data)). *Only administrators can do this*: the action is locked for your account ([Who may do what?](good-to-know.md#who-may-do-what)). *The details are in the Home Assistant log*: search for *larder* under Settings → System → Logs.

**Warnings in the Home Assistant log.** *Updating state for date.… (…LarderBestBefore) took 2.4 seconds. Please create a bug report* means: Home Assistant measured updating an entity as slow. Your data is not affected, Home Assistant only paused for a moment. If it happens once (e.g. right after a restart while the system is busy), you can ignore it; if it happens often, open an issue. Since 7.14 Larder also writes a line of its own for a slow best-before entity (*Attributes of date.… took … s (now: storage … ms, use_by … ms)*) – please include it.

**Download diagnostics.** ⋮ on the entry of a container or pack under Settings → Devices & services → Larder → **Download diagnostics** collects the settings, the entry and its entities (without the secret webhook ID and without remembered estimates).

**Reporting a bug.** On [GitHub → Issues](https://github.com/yan14/ha-larder/issues): the Larder version, what you did, what happened, the lines from the log and – for a single entry – the diagnostics.

## Lost connection, restarts, old data

- **No double bookings**: if the connection drops while you tap *Eaten*, *Put away*, *Tick off* or *Changed*, the dialog stays open and says *No connection to Home Assistant – please tap again in a moment*. Tap again and Larder recognises the same booking: if the first one did arrive, nothing is booked twice.
- **Offline**: when the phone has no network, Larder says so right away instead of silently doing nothing. No answer after 20 seconds counts as *no connection* too. Only on the shopping list ticking goes on: [Without a connection](shopping.md#without-a-connection).
- **Plain errors**: a sentence instead of error codes – *Only administrators can do this*, *An entry does not fit*, *the details are in the Home Assistant log*.
- **Old or broken data**: an update from an old version reads everything it knows. If a single stored entry is broken, only that one is skipped (with a warning in the log) – Larder starts anyway, everything else stays.
- **Speed**: a measuring test with 120 packs and 150 containers runs on every change and fails when Larder would get noticeably slower.

## Your data

Everything is stored locally in Home Assistant (`.storage/larder.*` and the entities). Larder only goes online for: barcodes (Open Food Facts and its sister databases), price estimates ([Open Prices](https://prices.openfoodfacts.org)) and recall warnings (lebensmittelwarnung.de); only what you give [back to the community](#back-to-the-community) yourself is sent. The **AI** is optional and goes through Home Assistant's *AI Task* integration with the provider you chose: recipe ideas get contents, quantities, days left and storage places; photos (recipe, receipt, date, voucher) are sent once and deleted right away. **More → 📦 Export and import** exports the inventory and the history as CSV and backs up the remembered estimates.

## Back to the community

Larder lives on [Open Food Facts](https://world.openfoodfacts.org) and [Open Prices](https://prices.openfoodfacts.org). You can give something back – never on its own, always with one tap and only as an administrator:

- **Set up:** Settings → Larder → Configure → **Community**: user name and password of your (free) Open Food Facts account; the same account works for Open Prices. **Test server** is on – everything first goes to the test servers (`world.openfoodfacts.net`, `prices.openfoodfacts.net`). Switch it off once you have tried it there.
- **Send a product:** the product view (Stock → product) shows **🌍 Send to Open Food Facts** when it has a barcode. Name, brand, quantity and category are filled in and can be changed, a photo of the front is optional. What is already in the database is only added to. Household items and medicines go to Open Products Facts.
- **Share prices:** after a **photo of a receipt**, **📝 Just put away** shows **🌍 Share prices**. Larder shows the photo large – check it for personal data (card number, name, address) and confirm with the tick. Search the shop once on the map (OpenStreetMap); Larder remembers it for the next receipt. Only products with a barcode and a price are sent, the photo as proof.
- **Never sent:** invoices as PDF (e.g. online shops) – they contain your address. Larder blacks out nothing automatically; what is on the photo becomes public (free licence).
