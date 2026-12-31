# For automations

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/automations.md)

Actions, events and examples for your own automations and other add-ons. All actions at a glance: [reference](reference.md#services-and-events).

<!-- toc -->
- **[Booking from automations](#booking-from-automations)**
- **[For every place](#for-every-place)**
- **[Meal plan and calendar](#meal-plan-and-calendar)**
- **[For add-ons](#for-add-ons)**
<!-- /toc -->

## Booking from automations

Larder books without the dashboard too – from automations, scripts, an NFC tag, a button or a voice assistant. Everything lands in the [journal](dashboard.md#journal) (as *automation*, with the person when one started it) and can be undone there.

| Action | What it does |
|---|---|
| `larder.take` | Take out a product (`product`, or `device_id` for a certain entry; `amount`, `outcome`: used up/thrown away) – opened ones first, then the earliest date; a group (*milk*) works too. Since 7.15 gram-exact with `grams` (0.1 steps), since 7.23 in every place and from containers too (out of *Genuss / Hobby* only administrators): from the opened pack first, then the next one is opened |
| `larder.set_weight` | Set the empty weight, weight with content, content (two are enough) and what is left of an opened pack (`left`, `fill` in %, `weighed`), see [Fill level and weights](stock.md#fill-level-and-weights) (since 7.15) |
| `larder.add_stock` | Put away by `product` or `code` (barcode, GS1 brings the date), `packs`, optional `best_before`, `area_id`, `compartment`; without a place at the usual one; the shopping list item is ticked off |
| `larder.cooked` | A recipe was cooked (`recipe`: name or part of it, `servings`): takes the ingredients like **Cooked** in the dashboard; *only check* and staple ingredients stay. Since 7.23 with an `undo_id` for the whole dish |
| `larder.add_missing_to_shopping_list` | Everything below its minimum stock onto its shopping list (`kind`: all, food, household); what is already on it stays |

All return a response (e.g. `left`, `added`, `missing`) to use further in the automation. Example – an NFC tag at the milk shelf:

```yaml
triggers:
  - trigger: tag
    tag_id: take-milk
actions:
  - action: larder.take
    data:
      product: Milk
```

<a id="for-every-area"></a>

## For every place

Since 7.23 the interface covers food and household too. If you ask for nothing special, you get exactly what you got before.

- **`larder.get_barcodes`** (since 7.31, in `features`): `{count, barcodes: [{ean, brand, name, pack_grams, aromas: [], in_stock, packs, list}]}` – also products that are not there right now. `list` is `own` or `imported`.
- **`scope`** for `larder.get_stock` and `larder.get_history`: `leisure` (default, *Genuss / Hobby*), `food`, `household` or `all` (everything, the medicine cabinet too; never vouchers). The answers have the same fields, plus `scope` per product or take and `kind` per pack. The history names the [reason](dashboard.md#journal) in `why`, and the dish of *Cooked* in `note`. Administrators and automations only.
- **`empty: true`** for `larder.get_stock` (since 7.40, `features` lists `empty_containers`) adds the list `empty`: the empty containers in the places of the `scope`, each with `device_id`, `name`, `area_id`, `area` and `compartment` – possible targets for `larder.transfer`. A place for food and household counts for both, containers without a place only come with `all`. `product` does not filter this list.
- **`larder.take` with `grams`** takes from every pack with a known size and every container in grams or ml – the cat food from the feeder, 18 g of coffee beans. If a product is in *Genuss / Hobby* and in the kitchen, it comes from *Genuss / Hobby* as before.
- **Event `larder_inventory_changed`** reports every change outside *Genuss / Hobby*, with the same fields as `larder_stock_changed` and `scope`. It is off: **Configure → Advanced → Event for every stock change**. For *one* container or pack the [device trigger](reference.md#device-triggers) is easier.
- **Undo from the push:** `larder.take`, `larder.cooked` and the event `larder_cooked` have a ready-made button in `undo_action`. Put it into `data.actions` of the push, Larder does the rest. The person who booked it or an administrator may take it back; `user_id` in `larder.take` says for whom an automation books. Then `larder_notification_action_done` follows with `what: UNDO`, `undone` and, if it did not work, `reason` (`changed`, `not_allowed`, `already_undone`, `not_found`).

```yaml
# After "Cooked" a push with ↩ Undo
triggers:
  - trigger: event
    event_type: larder_cooked
conditions: "{{ trigger.event.data.undo_action is defined }}"
actions:
  - action: notify.mobile_app_your_phone
    data:
      message: "{{ trigger.event.data.recipe }} booked."
      data:
        actions: "{{ [trigger.event.data.undo_action] }}"
```

**An appliance books itself:** the blueprint **Larder – an appliance takes its share** takes a fixed amount as soon as an appliance is done (coffee machine, pet feeder, dishwasher), with a push and undo if you like.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fappliance_take.yaml)

Examples:

```yaml
# Sensor: how many coffee beans are there? (configuration.yaml)
template:
  - triggers:
      - trigger: time_pattern
        minutes: "/30"
      - trigger: homeassistant
        event: start
    actions:
      - action: larder.get_stock
        data:
          product: Coffee beans
          scope: food
        response_variable: stock
    sensor:
      - name: Coffee beans
        unit_of_measurement: g
        state: "{{ stock.products | map(attribute='grams') | select('number') | sum }}"
```

```yaml
# Once a week: what was used, into a Google spreadsheet
actions:
  - action: larder.get_history
    data:
      scope: all
      since: "{{ (now() - timedelta(days=7)).isoformat() }}"
    response_variable: history
  - repeat:
      for_each: "{{ history.entries }}"
      sequence:
        - action: google_sheets.append_sheet
          data:
            config_entry: YOUR_SHEET
            worksheet: Larder
            data:
              Day: "{{ repeat.item.ts[:10] }}"
              Product: "{{ repeat.item.product }}"
              How: "{{ repeat.item.outcome }}"
              Packs: "{{ repeat.item.packs }}"
              Grams: "{{ repeat.item.grams or '' }}"
              Reason: "{{ repeat.item.why or repeat.item.note or '' }}"
```

```yaml
# For an AI assistant: create a script and expose it to Assist
script:
  larder_stock:
    alias: Look into the stock
    description: Says what is in stock. Without a product everything.
    fields:
      product:
        description: Name of a product
        selector:
          text:
    sequence:
      - action: larder.get_stock
        data: "{{ dict(scope='all', product=product) if product | default('') else dict(scope='all') }}"
        response_variable: stock
      - variables:
          answer: "{{ {'products': stock.products | map(attribute='product') | list, 'packs': stock.products | map(attribute='packs') | list} }}"
      - stop: done
        response_variable: answer
```

## Meal plan and calendar

**📅 Meal plan as a to-do list:** `todo.larder_meal_plan` shows the planned meals from today on (due: their day). **Ticking off = cooked** – the ingredients are taken out; renaming, moving to another day and deleting work too, a new item is a note (*Lunch: leftovers*). So the plan is in the Home Assistant app, in widgets and with Assist.

**🗓 Own calendar:** `calendar.larder` shows best-before dates, thawing and the meal plan – no setup, live from Larder. It is there as long as no calendar is chosen under *Hints & notifications*; the switch **Larder's own calendar** there turns it on or off for good. A chosen calendar keeps getting its entries as before ([best-before dates in your calendar](notifications.md#best-before-dates-in-your-calendar)).

## For add-ons

🍷 `larder.get_stock` returns the stock of the *leisure / hobby* places (e.g. for a shisha mix planner): per product and brand the packs, grams (ml for liquids: packs × size per piece, containers their amount) and under `areas` the amount per place with place name, compartments and device ids. Optional `product` (fuzzy like the search) and `area_id`. Administrators only – automations and other integrations (without a person) may; nothing is booked. Other places only come with `scope`, see [For every place](#for-every-area).

```yaml
actions:
  - action: larder.get_stock
    data:
      product: Al Fakher
    response_variable: stock
  # stock.products[0] → {"product": "Al Fakher Mint", "brand": "Al Fakher", "packs": 3, "grams": 600,
  #   "areas": [{"name": "Bar", "packs": 1, "grams": 200, …}, {"name": "Humidor", "packs": 2, "grams": 400, …}]}
```

Book exactly what a mix used (since 7.15; out of *Genuss / Hobby* only administrators) – from the opened pack first, then the next one is opened:

```yaml
actions:
  - action: larder.take
    data:
      product: Al Fakher Mint
      grams: 12.5
    response_variable: booked
  # booked → {"product": "Al Fakher Mint", "grams": 12.5, "left": 187.5, "unit": "g", "total_left": 587.5}
```

**Since 7.16** the interface is complete enough for a planner that uses Larder as its storage. Existing fields stay as they are; new ones are only added. `api_version` and `features` in the answers tell what this version can do.

- **`larder.get_stock`** also returns per pack `brand`, `ean`, `package`, `pack_grams` (or `pack_ml`: the content of a full pack as a number), `filled_at`, `use_by` (use-by date instead of best before) and `image`; per product `pack_grams`, `min`, `min_amount`, `low`, `usage` (use per week, lasts another … days), `unit_price`, `store_prices`, `price_history`, `group`, `list`, `step`, `pack_size` and `piece` – as far as known. Since 7.23.1 `pack_grams` is always the size of the full pack, also for opened packs counted in grams (the amount when put away); when it is not known, e.g. for packs from before 7.23.1, the field is missing until it is entered under **⚖ Weight**.
- **`larder.take`** accepts a `note` (*Mix: Summer evening*). The answer says in `containers` from which packs how much came, in `emptied` whether a pack was used up, and in `undo_id` which booking it was. With too little in stock the rest is taken as before and `short` says what was missing; with `strict: true` nothing is booked then and the action fails (`not_enough`).
- **`larder.transfer`** (since 7.39.1, `features` lists `transfer`) moves a part into a container: `source` and `target` are device IDs, `amount` is the amount in the unit of the source (g or ml), optionally with `note` and `user_id`. The target is empty or holds the same product in the same unit. Otherwise, or when there is too little, the action fails and nothing changes (`portion_source`, `portion_target`, `not_enough`, `weights_need_net`). Answer: `product`, `amount`, `unit`, `source` (`device_id`, `left`, `emptied`), `target` (`device_id`, `amount`, `new`), `undo_id` and `undo_action`. It does not count as consumption: `larder.get_history` does not have it, and `larder_stock_changed` reports both sides with `reason: moved` and the same `undo_id`.
- **`larder.undo`** takes the booking back by its `undo_id`, as long as nothing has changed the pack since (up to 30 days).
- **`larder.get_history`** returns what was taken out of *Genuss / Hobby*, newest first, up to two years back (the first start with 7.16 brings the last 30 days from the journal): `ts`, `product`, `brand`, `outcome`, `packs`, `grams`, `note`, `area`, `undo_id`. Without `product` all of them; with `since` from a day on. Undone bookings are left out.
- **Since 7.19** Larder keeps the log for every place (two years, at most 20,000 entries) – the base for the forecast and the spending. Without `scope`, `larder.get_history` still only answers with *Genuss / Hobby*.
- **Event `larder_stock_changed`**: one per pack as soon as something changes there – right away after `larder.take`, otherwise after about two seconds. `reason` is `take`, `put_away`, `opened`, `weighed`, `moved`, `removed`, `undo` or `changed`; with `product`, `brand`, `device_id`, `area_id`, `area`, `packs_before`/`packs_after`, `grams_before`/`grams_after`, `outcome`, `note` and `undo_id`.

```yaml
actions:
  - action: larder.take
    data:
      product: Al Fakher Mint
      grams: 12.5
      note: "Mix: Summer evening"
      strict: true
    response_variable: booked
  # Mix discarded? Take it back:
  - action: larder.undo
    data:
      undo_id: "{{ booked.undo_id }}"
  # Everything taken in the last 30 days
  - action: larder.get_history
    data:
      since: "{{ (now() - timedelta(days=30)).isoformat() }}"
    response_variable: history
```

Put it on the shopping list when something runs low (since 7.17):

```yaml
actions:
  - action: larder.add_to_shopping_list
    data:
      product: Al Fakher Mint
      brand: Al Fakher     # optional
      packs: 2             # or grams: 400 – converted with the pack size, rounded up
      note: For Summer evening
    response_variable: result
  # result → {"list": "todo.genuss", "item": "Al Fakher Mint (Al Fakher, 200 g)", "added": true, "already": false, "updated": false, "packs": 2, …}
```

- **Which list:** the product's own list, else the one for *Genuss / Hobby*, else the default list. When Larder does not know the product yet, `leisure: true` puts it on the Genuss list.
- **Nothing twice:** when it is on the list, `already: true` comes back; if more is wanted than it says there, the amount goes up (`updated: true`). The same call again changes nothing. Another `brand` is an entry of its own.
- Products in *Genuss / Hobby* only for administrators; automations and other integrations may. Without a list there is an error. `features` names `add_to_shopping_list`.
