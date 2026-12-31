# Stocktake

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/stocktake.md)

Count what is really there, place by place. Nothing is booked before the end.

<!-- toc -->
- **[How to count](#how-to-count)**
- **[Finishing](#finishing)**
- **[Pause and count together](#pause-and-count-together)**
- **[All compartments](#all-compartments)**
- **[Stocktake in rhythm](#stocktake-in-rhythm)**
- **[Print a contents list](#print-a-contents-list)**
<!-- /toc -->

## How to count

**More → 📋 Stocktake** (for everyone in the household) goes through one place, or one compartment of it; **📋 Start stocktake** at the top of the [compartment view](scanning.md#compartments) exactly this compartment – at the end you are back there. Since 7.25 both show the same row, so a compartment can be put in order without a stocktake too:

- **− number ＋** – this much is really there; for containers, packs in grams and opened packs what is left in g or ml. Nothing is booked before you say what happened.
- **Less there?** **Used**, **🗑 Thrown away** or **✗ Never there** (counted wrong). Only the first two count as consumption and in the statistics. **What is missing was …** sets that for the whole stocktake.
- **More there?** **✓ Found**, or **📅 Other date / price**: then it becomes a pack of its own. Both count as put away but not as bought today, so the learned shelf life stays right.
- **✓** (stocktake only) – correct. Tapping *✓ correct* takes the tick away again.
- **The best-before date** is in the row, expired ones are marked; a tap changes it, also with **📷**.
- **⋯** – everything else: **➖ Take an amount**, **↔ Elsewhere**, **⚖ Weight**, **Open**, **🗑 Gone**.

Above the list:

- **📷 Scan** (Home Assistant app) counts: three scans are three pieces, the row shows *2 of 3 counted*, and **Only 2 here** takes that over. The scanner stays open; what needs an answer is asked afterwards: when the product is somewhere else according to Larder you can **move it here** or **add it here as well**, unknown ones are added right away. QR codes and NFC tags tick off.
- **☑ Select** moves several entries at once, or only a part of each. Since 7.56 everyone in the household moves containers too.
- **＋ Missing here** adds what is there but not in Larder: a known product (brand, size, barcode and price come along) or a new one.

Every booking can be taken back with **↩ Undo** in the message. **🏷 Compartment tag** gives the compartment its own [NFC tag or QR label](scanning.md#compartments): scanning it later opens the compartment to take something or start the stocktake.

## Finishing

- **Done** first asks about everything that was not checked – for all at once or one by one: *is there after all*, *used*, *thrown away*, *never there*, *is elsewhere* or *leave open*. What was only half counted (*2 of 3 here*) is booked with that number.
- Then comes the **summary**: every difference with *expected → counted*, who booked it, and its value when the price is known.
- **↩ Undo the whole stocktake** takes all bookings back. What has changed since stays and is named; changed dates stay. This also works later under **Last stocktakes** (the last five, for 30 days), for everyone who counted and for administrators.

## Pause and count together

Home Assistant keeps the open stocktake: **⏸ Pause**, or just leave the page, and go on later, on another device too. When two people open the same compartment they count together; each sees at once what the other ticked off (*✓ correct · Anna*). While a stocktake is open, the start page reminds you. Untouched it goes away after 30 days.

## All compartments

All compartments are listed under **More → 📋 Stocktake** with the number of entries and the day of the last check, **due** ones first (never checked, or not within four weeks). A tap starts the stocktake. Genuss / Hobby compartments are only shown to those who may see them, and are never suggested as the *stocktake of the week*.

<p align="center"><img src="../images/dashboard-stocktake-en.png" width="250" alt="Stocktake"></p>

## Stocktake in rhythm

**Done** remembers per compartment when it was checked. Each week one compartment is due: the one checked longest ago (never checked ones first; never one checked within the last four weeks). The start page shows *📋 Stocktake of the week: freezer · drawer 2 (checked 42 days ago)* – tapping it starts exactly this stocktake, **Not this week** hides the line until Monday. On Saturdays at 10:00 the event `larder_stocktake_due` fires; the blueprint **Larder – stocktake of the week** turns it into a push whose button opens the stocktake of the compartment. `larder.get_stocktake_due` returns the due compartment for your own automations.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstocktake_due.yaml)

## Print a contents list

**📄 Print list** in the compartment dialog or **More → 📄 Print contents list** (one compartment, a whole place or everything) opens an A4 page with contents, amount and best-before date, one table per compartment with a few empty lines and a ✓ column. Printed and hung on the freezer, new things are added by hand until the next print. **🖨 Print** in the browser prints it or saves it as a PDF.
