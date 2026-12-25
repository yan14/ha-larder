# Areas and compartments

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/areas.md)

Larder uses the areas of Home Assistant. Two things matter: the **kind of storage** (fridge, freezer, pantry) and what an area is **for**. Both are under **More → 📍 Edit areas**.

<!-- toc -->
- **[Areas and labels](#areas-and-labels)**
- **[Food, household or pharmacy](#food-household-or-pharmacy)**
- **[Genuss / Hobby](#genuss--hobby)**
- **[Pictures of areas and compartments](#pictures-of-areas-and-compartments)**
- **[Template for the area label](#template-for-the-area-label)**
<!-- /toc -->

## Areas and labels

Every container belongs to an **area** of Home Assistant (the area of its device). The area tells the estimate where the food is stored and groups the dashboard. Change it right on the container's card in the dashboard.

**Managing areas in the dashboard** (administrators): on the **Areas** page, **＋** adds a new area and **✏️** switches to editing. While editing, all areas of Home Assistant are listed; tap one to rename it, choose its **storage kind** or change its **Larder label** `Larder: …` (other labels of the area are kept). Editing shows per area what Larder **recognised** it as (*❄️ Fridge*, *🥶 Freezer*, *🗄️ Pantry* … or *❓ Storage kind not recognised*); in the dialog, **Storage kind** is *Automatic* or your choice of fridge, 0 °C compartment, freezer or pantry (not cooled). The choice counts like a label `Storage: …` – only a temperature sensor of the area counts more – and sets the estimated best-before date, what is used first and where **🧊 Freeze** puts things. *Used for* is now **For** (food, household, pharmacy). **New label …** creates a label `Larder: <name>` right away; add the limits from the template below to its description in Home Assistant. **Open in Home Assistant** leads to the area's own page (picture, floor, deleting). Areas with a Larder label are listed even when they hold no container yet.

**Which areas the dashboard offers.** With many areas the dropdown gets long. Give the areas you use for food storage a **label** whose name is `Larder` or starts with `Larder:` (Settings → Areas, labels & zones → open an area → Labels). The dashboard then offers only these areas, in the dropdown and in the add dialog. The current area of a container always stays in its list. If no area has such a label, all areas are shown.

**Recommended:** one label per kind of storage place, named `Larder: Freezer`, `Larder: Fridge`, `Larder: 0 °C`, `Larder: Pantry` …, with the template below in its description. One label per area is enough. Do not put limits into a plain `Larder` label: it is shared by all your storage areas.

## Food, household or pharmacy

An area can be used for food, for household items or for both. This is set with an **additional** label next to the storage-kind label:

| Labels of the area | Offered for |
|---|---|
| no Larder label | not offered (as before, once any area has a Larder label) |
| `Larder` or a storage-kind label such as `Larder: Freezer` | everything (food, household, pharmacy) |
| additionally `Larder: Household` (or `Larder: Haushalt`) | household only |
| additionally `Larder: Food` (or `Larder: Lebensmittel`) | food only |
| additionally `Larder: Pharmacy` (or `Larder: Apotheke`) | medicines only |
| additionally `Larder: Leisure` (or `Larder: Genuss`, `Larder: Hobby`), since 7.8.1 | everything, but **hidden** (leisure / hobby) |

## Genuss / Hobby

**Leisure / hobby** (since 7.8.1) is for special stock such as tobacco (shisha, cigars), the wine cellar or spirits (rum, whisky, craft beer). What lies in such an area is **hidden by default**: not in the stock, overviews, *expires soon*, reminders, calendar, cards, recipes and voice answers. Whoever may see it finds it on its own tab **🍷 Leisure** (storage, areas, compartments, stock). Who may is set at the area under **Who sees leisure / hobby**: **administrators only** (default) or **everyone in the household** – only then voice control answers about it too (satellites do not know who speaks). Hiding works per area: red wine for cooking in the pantry stays normal and counts for recipes. No best-before date is needed there: data care does not ask for a best-before date or a shelf-life kind in leisure areas (since 7.12). Note: Home Assistant has no rights per entity – in the developer tools the entities stay readable for everyone; Larder only hides them in its own views. A shopping list of its own for everything in it: setting **Shopping list for Genuss / Hobby** (since 7.13, [shopping list](shopping.md#setting-up-the-shopping-list)); single products get their list like any product via **Shopping list** on the card. When putting away packs with grams: count × content of one pack, e.g. **2 × 200 grams** – so Larder knows the size per piece and shows the grams in the stock.

The scope labels carry no description; temperature and max. storage time stay in the storage-kind label (template below). Set the use in the dashboard: **Areas → ✏️ →** tap an area **→ For**. Larder creates the label when it is needed.

> **Use not assigned?** Then every Larder area is offered for food and household, so household items are offered the freezer, too. **Assign use automatically** (while editing the areas, or the repair issue) assigns the obvious ones: freezer, fridge and 0-degree compartment → food; bathroom, utility room, laundry room → household. Labels are only added; existing labels and descriptions stay.

<p align="center">
<img src="../images/dashboard-household-areas-en.png" width="250" alt="Areas for household items">
<img src="../images/dashboard-area-scope-en.png" width="250" alt="Editing an area: storage kind and use">
</p>

## Pictures of areas and compartments

Since 7.8 Larder shows an **area's picture** from Home Assistant (Settings → Areas → edit the area → picture) on the area tile, in its row and next to the area filter – e.g. your freezer as a photo. Larder keeps nothing of its own for it.

**Compartments** exist only in Larder, so they get an own photo: open the compartment (page **Compartments** or 🏷 at a compartment heading) → **📷 Photo of the compartment** (administrators). The photo is shrunk in the browser and kept in Home Assistant (`larder_place_photos`) – it does not go online and does not depend on the *Product pictures* switch. It shows on the compartment tile, in the compartment dialog and small on the compartment suggestions when putting away, filling and moving – so you see at a glance which drawer is meant. *Remove photo* takes it away again.

## Template for the area label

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
