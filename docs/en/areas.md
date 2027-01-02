<a id="areas-and-compartments"></a>

# Places and compartments

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/areas.md)

A **place** in Larder is what Home Assistant calls an **area**: kitchen, fridge, cellar. Two things matter: the **kind of storage** (fridge, freezer, pantry) and what a place is **for**. Both are under **More → 📍 Edit places**.

<!-- toc -->
- **[Places and labels](#places-and-labels)**
- **[Food, household or pharmacy](#food-household-or-pharmacy)**
- **[Genuss / Hobby](#genuss--hobby)**
- **[Pictures of places and compartments](#pictures-of-places-and-compartments)**
- **[Template for the place label](#template-for-the-place-label)**
<!-- /toc -->

<a id="areas-and-labels"></a>

## Places and labels

Every container belongs to a **place** (the area of its device in Home Assistant). The place tells the estimate where the food is stored and groups the dashboard. Change it right on the container's card in the dashboard.

**Managing places in the dashboard** (administrators): on the **Places** page, **＋** adds a new place and **✏️** switches to editing. While editing, all places of Home Assistant are listed; tap one to rename it, choose its **storage kind** or change its **kind of place**, the label `Larder: …` (other labels of the place are kept). Editing shows per place what Larder **recognised** it as (*❄️ Fridge*, *🥶 Freezer*, *🗄️ Pantry* … or *❓ Kind of storage not recognised*); in the dialog, **Storage kind** is *Automatic* or your choice of fridge, 0 °C compartment, freezer or pantry (not cooled). The choice counts like a label `Storage: …` – only a temperature sensor of the place counts more – and sets the estimated best-before date, what is used first and where **🧊 Freeze** puts things. *Used for* is now **For** (food, household, pharmacy). **Own kind …** creates a label `Larder: <name>` right away; add the limits from the template below to its description in Home Assistant. **Open in Home Assistant** leads to the place's own page (picture, floor, deleting). Places with a Larder label are listed even when they hold no container yet.

**Which places the dashboard offers.** With many places the dropdown gets long. Give the places you use for food storage a **label** whose name is `Larder` or starts with `Larder:` (Settings → Areas, labels & zones → open the area → Labels). The dashboard then offers only these places, in the dropdown and in the add dialog. The current place of a container always stays in its list. If no place has such a label, all places are shown.

**Recommended:** one label per kind of place, named `Larder: Freezer`, `Larder: Fridge`, `Larder: 0 °C`, `Larder: Pantry` …, with the template below in its description. One label per place is enough. Do not put limits into a plain `Larder` label: it is shared by all your storage places.

## Food, household or pharmacy

A place can be used for food, for household items or for both. This is set with an **additional** label next to the storage-kind label:

| Labels of the place | Offered for |
|---|---|
| no Larder label | not offered (as before, once any place has a Larder label) |
| `Larder` or a storage-kind label such as `Larder: Freezer` | everything (food, household, pharmacy) |
| additionally `Larder: Household` (or `Larder: Haushalt`) | household only |
| additionally `Larder: Food` (or `Larder: Lebensmittel`) | food only |
| additionally `Larder: Pharmacy` (or `Larder: Apotheke`) | medicines only |
| additionally `Larder: Leisure` (or `Larder: Genuss`, `Larder: Hobby`), since 7.8.1 | everything, but **hidden** (leisure / hobby) |

## Genuss / Hobby

**Leisure / hobby** (since 7.8.1) is for special stock such as tobacco (shisha, cigars), the wine cellar or spirits (rum, whisky, craft beer). What lies in such a place is **hidden by default**: not in the stock, overviews, *expires soon*, reminders, calendar, cards, recipes and voice answers. Whoever may see it finds it on its own tab **🍷 Leisure** (storage, places, compartments, stock). Who may is set at the place under **Who sees leisure / hobby**: **administrators only** (default) or **everyone in the household** – only then voice control answers about it too (satellites do not know who speaks). Hiding works per place: red wine for cooking in the pantry stays normal and counts for recipes. No best-before date is needed there: data care does not ask for a best-before date or a shelf-life kind in leisure places (since 7.12). Note: Home Assistant has no rights per entity – in the developer tools the entities stay readable for everyone; Larder only hides them in its own views. A shopping list of its own for everything in it: setting **Shopping list for Genuss / Hobby** (since 7.13, [shopping list](shopping.md#setting-up-the-shopping-list)); single products get their list like any product via **Shopping list** on the card. When putting away packs with grams: count × content of one pack, e.g. **2 × 200 grams** – so Larder knows the size per piece and shows the grams in the stock.

The scope labels carry no description; temperature and max. storage time stay in the storage-kind label (template below). Set the use in the dashboard: **Places → ✏️ →** tap a place **→ For**. Larder creates the label when it is needed.

> **Use not assigned?** Then every Larder place is offered for food and household, so household items are offered the freezer, too. **Assign use automatically** (while editing the places, or the repair issue) assigns the obvious ones: freezer, fridge and 0-degree compartment → food; bathroom, utility room, laundry room → household. Labels are only added; existing labels and descriptions stay.

<p align="center">
<img src="../images/dashboard-household-areas-en.png" width="250" alt="Places for household items">
<img src="../images/dashboard-area-scope-en.png" width="250" alt="Editing a place: storage kind and use">
</p>

<a id="pictures-of-areas-and-compartments"></a>

## Pictures of places and compartments

Since 7.8 Larder shows the **picture of a place** from Home Assistant (Settings → Areas → edit the area → picture) on the place tile, in its row and next to the place filter – e.g. your freezer as a photo. Larder keeps nothing of its own for it.

**Compartments** exist only in Larder, so they get an own photo: open the compartment (page **Compartments** or 🏷 at a compartment heading) → **📷 Photo of the compartment** (administrators). The photo is shrunk in the browser and kept in Home Assistant (`larder_place_photos`) – it does not go online and does not depend on the *Product pictures* switch. It shows on the compartment tile, in the compartment dialog and small on the compartment suggestions when putting away, filling and moving – so you see at a glance which drawer is meant. *Remove photo* takes it away again.

<a id="template-for-the-area-label"></a>

## Template for the place label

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
| `Storage` | `fridge`, `0 °C compartment`, `freezer`, `freezer compartment`, `pantry`, `cellar` … | Storage place for the table, wins over the place name (a temperature sensor of the place still comes first). |
| `Temperature` | e.g. `-18 °C`, `4 °C` | Sorts the place by temperature, as before. |
| `Max storage` | a number with `days`, `weeks`, `months` or `years` (`Tage`, `Wochen`, `Monate`, `Jahre`); a plain number means days | Upper limit for table and AI estimates in this place. Remembered shelf lives are capped as well, your own corrections are not. The tip says when a value was capped. With several labels the shortest limit applies. |
| `Notes` | any text | Only a hint for the AI. |

A temperature sensor assigned to the place in its settings is used as well (the table uses it first, the AI gets its value).
