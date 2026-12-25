# Recipes, daily summary, meal plan and shopping

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/kitchen.md)

<!-- toc -->
- **[Recipes](#recipes)**: [Recipe ideas](#recipe-ideas) · [Recipe book](#recipe-book) · [Photos, stars and order](#photos-stars-and-order) · [Search, text, share and print](#search-text-share-and-print) · [Mealie and recipes from other apps](#mealie-and-recipes-from-other-apps) · [Cooked, equipment and amounts](#cooked-equipment-and-amounts) · [Cooking mode](#cooking-mode) · [Kitchen view](#kitchen-view)
- **[Daily summary](#daily-summary)**: [Monthly report](#monthly-report) · [Year review](#year-review) · [Weekly review](#weekly-review) · [Opened items](#opened-items) · [Rescue list of the week](#rescue-list-of-the-week) · [Medicines expiring](#medicines-expiring) · [At the fridge and the compartments](#at-the-fridge-and-the-compartments) · [Running low and recalls](#running-low-and-recalls)
- **[Meal plan](#meal-plan)**: [Week suggestion](#week-suggestion) · [Fill the week by rules](#fill-the-week-by-rules) · [Seasonal calendar](#seasonal-calendar)
- **[Shopping list](#shopping-list)**: [Store sections](#store-sections) · [Shopping mode](#shopping-mode) · [Without a connection](#without-a-connection) · [At the checkout](#at-the-checkout) · [Offers](#offers) · [Online order](#online-order) · [Shopping together](#shopping-together) · [Recurring purchases](#recurring-purchases)
- **[Emergency supply](#emergency-supply)**
- **[Best-before dates in your calendar](#best-before-dates-in-your-calendar)**
<!-- /toc -->

## Recipes

All recipe features use the Home Assistant **AI Task** integration (the same one as for the [AI estimate](best-before.md#ai-optional)); the estimate mode does not matter. Depending on the provider each request may cost a small amount, and nothing is sent without you pressing a button or running an automation.

### Recipe ideas

The AI suggests dishes that use up what expires soon.

**In the dashboard** (administrators; everyone with [*AI for everyone in the household*](best-before.md#who-may-use-the-ai)): on the **Recipes** page press **✨ From leftovers**. Next to it choose the period (the default comes from **Configure** → *Period for recipe ideas*, 3 days out of the box; a fixed number of days; or **All containers**, which also includes containers without a best-before date) and optionally the number of people. You get up to three recipes with the containers they use, extra ingredients (only common staples), time and short steps, and you can **save** the ones you like to the [recipe book](#recipe-book). Expired containers and containers without contents are never used.

**In automations:** the service `larder.suggest_recipes` returns the same.

```yaml
action: larder.suggest_recipes
data:
  days: 3        # containers expiring within 3 days (omit to use the period from the settings)
  # all_containers: true   # no period: every filled container
  # containers: [device_id, …]   # exactly these containers
  servings: 2    # optional, default 2 people
  max_recipes: 3 # 1 to 5
response_variable: ideas
# ideas.recipes (title, minutes, uses, extra_ingredients, steps), ideas.summary (text),
# ideas.ingredients (the containers used), ideas.count
```

**In the daily notification:** the [blueprint](#daily-summary) has the switch **Add recipe ideas**. The recipes are appended to the message; if the AI fails, the normal message is still sent. Re-import the blueprint to get the new switch.

Only the contents, quantity with unit, remaining days and storage place (area name) are sent to the AI service you chose, never container names, IDs or anything else. The suggestions are ideas from a language model, not tested recipes: check that food is safe to eat, especially thawed or older food.

**From selected containers:** select containers and press **✨ Recipe ideas**, see [Selecting several containers](dashboard.md#selecting-several-containers). In automations use `containers` with the device IDs.

### Recipe book

The **Recipes** page is your own recipe book (stored in Home Assistant, `.storage/larder.recipes`). Everyone can read it; administrators add (**＋**), edit and delete recipes. Sort by newest or by name; tap a recipe to see ingredients and steps.

**Recipe from a photo or file** (📷 *Photo / PDF*, administrators; since 6.17 with the choice **📷 Photo** or **📄 PDF**): take a photo of a recipe from a cookbook or a card, pick up to four photos (for example two pages) or a PDF. The AI reads the recipe, translates it into your language if needed and opens it for you to **check**; nothing is saved until you tap *Save*. The selected AI task must support attachments (for example Anthropic, OpenAI, Google). Photos are shrunk before uploading, are kept in Home Assistant's media folder (`media/larder/recipe_photos`) only while they are read and are deleted afterwards. Only the photo or file is sent, to the AI service you chose.

**Cooking with the stock** (since 6.4):

- **🍳 Cooked** on a recipe of the book shows what Larder takes from the stock – per ingredient the container or pack with the earliest date (salt, pepper, water and oil count as always there). Change a pick or choose *not from the stock*, then **Take from the stock**: a pack less, a portion of a container with several, else the container is emptied as eaten. *Cooked* in the meal plan does the same.
- Afterwards **🥡 Store the leftovers?** offers the empty containers; one tap opens the fill dialog with the dish as contents and the date estimated. Since 6.35 this works without a recipe too – **🥡 Store leftovers** on the start page and under **More**, into a container, a bag or a box without a label.
- Sort **Fits the stock** puts the recipes first whose ingredients are there – without AI – with *✓ 3/4 there · 1 expiring soon · missing: cream*.

**Servings and cost** (since 6.14): when a recipe has **servings** (add them when editing; photo and link recipes bring them along) it shows **👥 − 4 persons ＋**. The ingredients are scaled (500 g mince for 4 → 250 g for 2), *Cooked* checks the scaled amounts (*⚠ only 500 g there (1000 g needed)*) and takes as many packs (1000 g with 500 g packs = 2). Next to it **💶 about €1.40 per serving · €5.60 in total** from the prices in the stock: proportional when amount and [contents per piece](containers.md#groups-contents-and-unit-price) are known, else by the piece or one pack; *n without a price* counts what has no price.

**Recipes in recipes, checks, nutrition** (since 6.15):

- **Recipe in a recipe:** when an ingredient line names another recipe of the book (*pizza dough*, *2 pizza dough*), its ingredients count – for the stock check, the missing list, *Cooked*, the cost and the week's shopping list, scaled by the count and the portions. The recipe shows them under **📖 pizza dough**.
- **🔍 Only check:** in the *Cooked* dialog administrators mark an ingredient as *only check* (oil, spices): it counts for *Fits the stock* and the missing list but is not taken out. The mark stays when the recipe is edited.
- **🍎 Nutrition per serving:** when the ingredients in stock have nutrition data (Open Food Facts), the recipe shows energy, protein, fat and carbohydrates per serving – from the amount (g/ml) or the count × contents per piece; *(incomplete)* when ingredients without nutrition data or amount are part of it.

**Diets** (since 6.15.1): when editing, recipes get ticks for **🌱 vegan, 🥕 vegetarian, 🌾 gluten-free, 🥛 lactose-free, ✡️ kosher, ☪️ halal**; chips above the recipe book filter by them (vegan also counts as vegetarian and lactose-free). With **Diets in the household** in the [settings](reference.md#settings) the AI's recipe ideas and week suggestion keep to them; recipes of the book are then only suggested when they are tagged accordingly.

**Recipe from a link** (🔗, administrators, since 6.0): paste the address of a recipe page. Most recipe sites embed the recipe in a machine-readable form (schema.org *Recipe*); Larder reads title, servings, time, ingredients and steps from it – no AI needed – and opens it to check, with the source link kept. Ingredients you have in stock get a ✓. Since 6.16.1 Larder also reads recipe data as *microdata* and recipe data written with small errors. When a page has no recipe data at all and an [AI task](best-before.md#ai-optional) is set up, the AI reads the recipe from the visible text of the page (*Read by the AI – please check*); without AI nothing is guessed. Some sites do not let automatic visitors in (bot protection) – Larder then says so; use 📷 with a screenshot in that case.

**🌐 Translate to …** (administrators, since 7.20, with *AI Task*): the AI translates a recipe in another language into the **system language** of Home Assistant – in the open recipe, or already in the check dialog after an import. When the recipe clearly is in that language there is no button. Amounts, temperatures and units like *cup* or *°F* stay; if the numbers of a line do not match afterwards, Larder keeps the original line and says so. Photo, stars, notes, tags and history stay. **Show the original** opens the old text, **↩ Bring back the original** restores it. Recipes from a photo came in the system language before already.

### Photos, stars and order

Since 7.7 the recipe book has more order:

- **📷 Photo on a recipe** (administrators, under *Edit*): an own photo is shrunk in the browser and kept in Home Assistant (`larder_recipe_photos`) – it does not go online. A recipe from a link brings the picture of the recipe page (only its address; your browser loads it from there without telling from where). With a photo import the first photo becomes the recipe photo. The photo shows in the recipe book, the cooking mode and the kitchen view; *Remove photo* takes both away. The *Product pictures* switch does not touch recipe photos.
- **⭐ Rating and ♥ favourite:** in an open recipe everyone in the household gives 1–5 stars (tapping the same star again takes them back) and ♥. Sort **Best first** shows favourites, then the most stars.
- **📚 Cookbooks:** chips above the recipe book – *All*, *♥ Favourites* and your cookbooks. **＋ Cookbook** (administrators) adds one: **Pick them myself** (ticks on recipes) or **By a filter** that fills itself (tags, an ingredient, at least n stars, favourites only, diet). *✎ Edit cookbook* appears when one is chosen. Deleted recipes leave the cookbooks; deleting a cookbook keeps the recipes.
- **🏷 Manage tags** (administrators): all tags with their count; **Rename** (an existing name merges both, e.g. *noodles* → *pasta*), **Delete** and **Give several recipes a tag**. Cookbooks with the tag in their filter follow.
- **Sections in the ingredients:** a short line with a colon and no number (*For the dough:*, *Topping:*) is a heading – bold in the recipe, not in the stock check, not on the shopping list, not in cost and nutrition; when the servings are scaled it stays in its place. Link and photo imports keep such sections.

### Search, text, share and print

Since 7.9:

- **🔍 Search recipes:** the field above the recipe book filters by title, ingredients, tags and method – tolerant of typos and endings (*Lasange* finds *Lasagne*, *potato* finds *potatoes*) and together with cookbook, diet and sort order. The 🔍 search at the top finds recipes too (under **📖 Recipes**); a tap opens the recipe.
- **📋 Recipe from text** (administrators): paste text from WhatsApp, a mail or a web page → **Split**. Larder recognises the title (first line), *Ingredients* / *Method*, bullets, numbered steps, *Serves 4* and *30 min*, also without headings; sections like *For the dough:* stay. Then the recipe opens to check. With an AI set up, **✨ Tidy up with AI** sorts out messy text.
- **📤 Share:** in an open recipe – title, servings (as scaled right now), ingredients, steps and source as text, via the share sheet or to copy; for everyone, also without Home Assistant.
- **🖨 Print:** in an open recipe a clean print page (photo, ingredients for the chosen servings, steps) – there **Print** or **Save as PDF**; optionally a **QR code** that opens the recipe in Larder. With a cookbook chosen, **🖨 Print "name"** prints the whole cookbook, one recipe per page.

### Mealie and recipes from other apps

Since 7.10. Larder never talks to Mealie itself, only through Home Assistant's official [Mealie integration](https://www.home-assistant.io/integrations/mealie/). Without it, everything here stays hidden.

- **🥘 Mealie** in the recipe book (administrators): searches Mealie (empty = all) and shows the stock check for every hit: *✓ 3/5 in stock*, *⚠ missing: cream*, *⏳ expiring: rice*. **Take over** puts the recipe with ingredients, steps, servings, time, tags and a link to the original page into the recipe book (source *Mealie*). A second time it opens the recipe already taken over.
- **🥘 Ideas from Mealie** (everyone, on the recipes page): **Load ideas** shows Mealie recipes that use what expires soon – the one that saves the most first, without AI. By voice: *What can I cook from Mealie?* In the [daily summary](#daily-summary), *Add recipe ideas from Mealie* adds them (action `larder.mealie_ideas`).
- **Mealie meal plan in the week plan** (setting under *Recipes & week plan*, off by default): the Mealie meal plan of the next two weeks shows in the [week plan](#meal-plan) with the mark *Mealie*, with missing ingredients, thaw reminder and **✓ Cooked** like any dish. What you plan in Larder also goes to the Mealie meal plan (a recipe from Mealie as the recipe, anything else as a note). Deleting an entry in Larder deletes it in Mealie too, and it does not come back. An entry deleted in Mealie disappears from Larder while it is not cooked.
- **📚 Import recipes** (**More → Setup**, administrators): export files from **Paprika** (`.paprikarecipes`), **Mealie** and **Tandoor** (export `.zip` or `.json`) and **Cooklang** (`.cook`, also several in a `.zip`). The preview shows how many recipes are in it and which are already there (same title). **Skip recipes that are already there** is on. Once, like the Grocy import: nothing goes online, nothing is merged, pictures stay out. Paprika stars come along.

### Cooked, equipment and amounts

Since 7.8:

- **How often cooked:** the recipe shows *🍳 cooked 7× · last 3 weeks ago*, and when open the list **Cooked** with date, who and servings. Every *🍳 Cooked* in the recipe book counts (also with nothing taken), *✓ Cooked* in the week plan, *We cooked* by voice and the action `larder.cooked`. Afterwards the leftovers dialog asks **How was it?** – stars, ♥ and **📷 Photo of the plate** (everyone in the household); the plate photos show in the list. Sorting **Most cooked** and **Not cooked for long**.
- **💶 What it really cost** (since 7.19): after *Cooked* the **Cooked** list shows what the booked amounts cost, in total and per serving, and the average of all times above it. *At least …* means: an ingredient had no price or was not booked. *About* means: a price is only an average from Open Prices.
- **📝 Notes** (since 7.18, everyone in the household): a note on the recipe (*with rice instead of pasta*), always at the top of the open recipe, and one per cooking (*less salt next time*) – asked in **How was it?**, can be changed later in the **Cooked** list. The cooking mode shows the note of the recipe and the last one of a cooking at the first step; the recipe search finds both.
- **🔌 Equipment** (administrators, above the recipe book): tick oven, air fryer, Thermomix, pressure cooker, microwave, grill, slow cooker, blender, food processor, sous-vide and own ones. What a recipe needs Larder recognises from its steps (*bake in the oven at 180 °C* → oven); the edit dialog can change it. When something is missing, the recipe shows *⚠ Missing: Thermomix* and is left out of **Fill the week** and the ideas from the recipe book; the AI gets the list. As long as nothing is ticked, nothing is left out.
- **Ingredients in the step:** the cooking mode shows below each step the ingredients it names, with the scaled amount (*mix flour and eggs* → *200 g flour*, *2 eggs*).
- **Fractions:** pieces, spoons and cups as *½*, *¼*, *1½*, grams and millilitres as decimals – also after scaling and in the cooking mode. The button **½ fractions / 0.5 decimals** above the recipe book switches (remembered per device).
- **Fill the week and the ideas** take favourites and well-rated recipes first, recipes not cooked for a long time get a bonus, those rated 1–2 stars come last. New rule per weekday: **♥ Favourite** (♥ or 4 stars and more).

### Cooking mode

Since 7.1 you cook a recipe of the book step by step: **👩‍🍳 Start cooking** on the recipe (with the chosen persons).

- **Large and awake:** one step at a time in large type, **‹ Back** / **Next ›** (or the arrow keys), the screen stays on while the cooking mode is open. The ingredients for your servings fold out below.
- **Timers from the steps:** *Cook the pasta for 10 minutes* gets **⏱ 10 minutes**; **＋ Timer** sets your own (*4 minutes · sauce*). Several run at once, with names and the time left at the top. When one is done, the device rings and vibrates; the blueprint **Cooking timer** says it on a speaker or sends a push (under **More → 🔔 Notifications → More blueprints**).
- **🔥 Preheat** (since 7.17): When a step names a device and a temperature (*Preheat the oven to 180 °C fan*), it shows **🔥 Preheat 180 °C · fan**. An administrator chooses a script per device under **Recipes → 🔌 Equipment → 🔥 Preheat from the cooking mode**; it gets `temperature` (°C), `mode` (`fan`, `top_bottom`, `grill` or empty), `equipment`, `recipe` and `step`. Without a script there is no button, and only your tap starts it. Example below the list.
- **After cooking** (since 7.17): The blueprint **Larder – after cooking** reminds some time after *Cooked*, e.g. of the dishwasher, or runs an action of your own.
- **The same everywhere:** the cooking mode and its timers run in Home Assistant, not in the browser. Phone, kitchen tablet and voice assistant show and move the same step; **Hide** keeps it running (*👩‍🍳 Continue cooking* on the start page), **⏹ Stop** ends it with its timers.
- **By voice** (with the blueprint [Larder by voice](good-to-know.md#larder-by-voice)): *Next step*, *Go back a step*, *Read the step again*, *How much flour do I need?* (the amount for your servings), *Cooking timer 10 minutes for pasta*, *How long are the cooking timers?*. Home Assistant's own timers ("timer 10 minutes") are not affected.
- **✓ Cooked** on the last step opens the usual *Cooked* dialog.

```yaml
# Example – the action depends on the integration of your oven
script:
  backofen_vorheizen:
    sequence:
      - action: climate.set_temperature
        target:
          entity_id: climate.backofen
        data:
          temperature: "{{ temperature }}"
      - action: notify.notify
        data:
          message: "🔥 {{ recipe }}: oven heats to {{ temperature }} °C"
```

Blueprint **Larder – after cooking**:

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fafter_cooking.yaml)

**Substitutes from the stock** (since 7.1): if an ingredient is missing in the *Cooked* dialog, Larder offers what is there instead – what expires first first: *Missing – there instead: crème fraîche*. It uses its own table (cream ↔ crème fraîche, sour cream · butter ↔ margarine · fresh ↔ dry yeast with *1 cube = 2 sachets* · onion ↔ shallot · parmesan ↔ grana padano · stocks · pasta, rice …), without AI. Only what you choose is booked.

**Units** (since 7.1): recipes with cups, ounces, pounds, sticks or °F (often from English recipe links) are shown in g, ml and °C – flour, sugar, butter and co. with their weight per cup, liquids in ml; the original stays next to it in brackets (*125 g flour (1 cup flour)*, *175 °C (350 °F)*). Scaling the persons rounds like a cook: 1.33 eggs → 1 egg, 237 ml → 250 ml, spoons to halves.

### Kitchen view

For a tablet on the wall (since 7.1): **More → 🖥 Kitchen view** or the dashboard's address with `?view=kitchen&kiosk=1` (without header and bar – e.g. in Fully Kiosk Browser). Large tiles: **Today** and **Tomorrow** from the meal plan (with *👩‍🍳 Start cooking* and what is missing), **Expires soon**, **Thaw**, the running **cooking mode** with its timers and the open items of the **shopping list**. The view refreshes itself (data live, the meal plan every 5 minutes, the new day after midnight). When the voice control asks a **follow-up question** (*Onto the shopping list?*, *Heinz or Curry?*), it shows at the top with big buttons since 7.13 – tapping works like the spoken answer, a satellite then says the result. The tile goes away with the question (after about 90 seconds).

## Daily summary

The included blueprint sends a **daily summary** of what expires soon. Nothing is sent when nothing expires. Expired containers are named with their container and the note **should be emptied**, so you know which one to clear out. Containers to [thaw for a planned dish](#meal-plan) come first, with a **Thawed** button. Re-import the blueprint to get that button.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fexpiry_notification.yaml)

| Option | What it does |
|---|---|
| **Push notification** | One or more notify actions, separated by commas (`notify.mobile_app_your_iphone, notify.mobile_app_partner`), or a notify group. Empty for voice only. |
| **Buttons in the push** | **Recipes** opens the recipe page of the dashboard, **Dashboard** opens Larder. Tapping the notification itself opens the dashboard as well. |
| **One push per entry with buttons** (5.2) | Instead of one summary, a push for each expiring entry (at most the number you choose, the rest is counted in a last push) with the buttons **Used up · Thrown away · Best-before +2 days · On the list**. Tapping one does it right away, without opening the app: a pack is one less, a container is emptied (with the answer in the history), the date moves two days, or the product goes onto its shopping list. Android shows the first three buttons. |
| **Voice output** | Notify actions that read the summary out loud, for example `notify.alexa_media_kitchen` (Alexa Media Player) or a group of speakers. The spoken text is made for listening: "Salmon expires today. Gouda expires tomorrow. Pizza in Box 3 has expired and should be emptied." (at most six containers, the rest is counted). With recipe ideas it adds "Idea: …". |
| **Voice options** | Extra data for the voice action. Alexa Media Player needs the type, for example `type: announce` (with chime) or `type: tts`. |
| **Speak only when someone is home** | Persons, groups or zones; the voice output is skipped when nobody is home. The push is always sent. |
| **Time** and **motion sensors** | Without motion sensors the summary is sent at the time. With motion sensors (for example the kitchen) it is sent at the **first motion after that time**, once per day, and at the **latest time** at the latest if nobody came by. |
| **Days ahead**, **include expired**, **add recipe ideas** | How many days ahead, whether expired items are included, and whether the AI adds recipe ideas. Recipe ideas need the *AI Task* integration; if the AI fails, the message is still sent. |

**Easiest:** **More → 🔔 Notifications** in the dashboard shows the name of your phone to enter (`notify.mobile_app_…`), sends a test message and imports every blueprint with one tap. Only administrators can import blueprints; since 6.38 everyone else sees at the top what they can do themselves (test message, 👁 watch a product) and **📨 Ask an admin** next to each blueprint – it shares (the phone's share menu) or copies a ready-made message with the import link and their own phone.

**Without the blueprint:** the service `larder.get_expiring` returns the same data for your own automations:

```yaml
action: larder.get_expiring
data:
  days: 3               # containers expiring within 3 days (default: "Expiring soon" from the settings)
  include_expired: true
response_variable: result
# result.count, result.expired, result.summary (text with bullets for a push),
# result.speech (sentences to read out), result.labels (button titles),
# result.items (name, content, quantity, unit, area, best_before, days_left, status,
#   line: the text of one entry, actions: its buttons for a push)
```

The buttons work in your own automations too: put `result.items[i].actions` into `data.actions` of a push to the Home Assistant app. Larder listens for the event `mobile_app_notification_action` with the actions `LARDER_EATEN_<id>`, `LARDER_THROWN_<id>`, `LARDER_PLUS2_<id>` and `LARDER_SHOP_<id>` and fires `larder_notification_action_done` afterwards. Since 7.23 *Used up* or *Thrown away* belongs to the person whose phone it was, and the event brings an **↩ Undo** button for the next push in `undo_action`.

`larder.suggest_recipes` also returns `speech` ("Idea: …"). For your own dashboards there is the sensor **Days until best before** on every container.

**Short version (since 5.8).** The blueprints *daily summary*, *weekly review*, *monthly report*, *opened items* and *medicines expiring* have the option **Short version**: one short line per entry, only what and when (*• Salmon: tomorrow*), without container, amount and place. The services return it as `summary_short` (entries of `get_expiring` as `line_short`).

**Freezer (since 5.8).** Frozen food stays safe; the date of a container in the freezer is the end of its **best quality**. Past it, the summary says *past its best quality for 10 days, use it soon* instead of *expired, should be emptied* (entries carry `frozen: true`), and the dashboard shows *quality ↓* in orange instead of red.

### Monthly report

A second blueprint sends a **monthly report** for the previous month on the day you choose: containers filled and emptied, eaten and thrown away, the share thrown away compared with the month before, what was thrown away most and – for packs with a price – about how many euros. As a push (tapping it opens the statistics) and optionally read out loud. Nothing is sent for a month without activity. The same report is at the top of the [statistics](dashboard.md#statistics) and comes from the service `larder.get_monthly_report` (`month`: `YYYY-MM`, default the previous month).

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmonthly_report.yaml)

### Year review

<p align="center"><img src="../images/dashboard-year-en.png" width="250" alt="Year review"></p>

Since 6.17 a blueprint sends the **year review** for the year before on **1 January**: eaten, **rescued** (eaten, cooked or frozen in the last days before the date) and thrown away – count and value –, what was eaten and thrown away most and the share thrown away compared with the year before. As a push and optionally read out loud. The same review is in the [statistics](dashboard.md#statistics) under the period **📅 Year review** and comes from the action `larder.get_year_review` (`year` optional; without: in January the year before, otherwise the current year). Since 6.17 the monthly report and the weekly review also mention what was rescued and how the month compares with the **🎯 goal** (setting *Goal: thrown away below … %*).

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fyear_review.yaml)

### Weekly review

Since 5.2 a blueprint sends a **weekly review** on the day and time you choose (Sunday 18:00 by default): eaten and thrown away in the last 7 days, about how much the thrown-away food was worth, what expires in the next 7 days and, optionally, a recipe idea for it (AI Task). As a push and optionally read out loud. The service `larder.get_weekly_review` returns the same (`eaten`, `thrown`, `thrown_value`, `thrown_items`, `expiring`, `title`, `summary`, `speech`).

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fweekly_review.yaml)

### Opened items

Since 5.7 the blueprint **Larder – opened items** sends once a week (Saturday 10:00 by default) a push with everything **opened** that has to be used up within the next days (7 by default): how long ago it was opened and when it runs out, e.g. *Mayonnaise (1 piece, opened 8 weeks ago, fridge): in 5 days*. Unopened food is left out (that is what the daily summary is for); nothing is sent when nothing opened runs out.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fopened_reminder.yaml)

### Rescue list of the week

Since 6.5 the blueprint **Larder – rescue list of the week** sends once a week (Sunday 17:00 by default) a short push with everything that has to go this week and is not planned yet: what expires within 7 days, and frozen food in the last weeks of its best quality ([Freezer first](#week-suggestion)). The button **Into the meal plan** opens the week suggestion. **More → ♻️ Rescue this week** shows the same list in the dashboard, with **🧊 Freeze** for what keeps in the freezer. The service `larder.get_rescue_list` returns `count`, `items`, `title`, `summary`, `summary_short`, `button` and `url`.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Frescue_list.yaml)

**Freeze instead of throwing away** (since 6.5): something in the fridge that expires within 2 days and keeps in the freezer (the table has a freezer value) gets **🧊 Freeze** as a button in the daily summary's push per entry and in the rescue list. A tap moves it to the freezer area and gives it the freezer date of the table, counted from today.

### Medicines expiring

Medicines and household items with a date (e.g. sunscreen) warn much earlier than food (60 days by default) and are therefore not part of the daily summary. A blueprint of their own reminds you on the weekdays you choose (e.g. every Monday at 9:00): push to one or more phones and, optionally, read out on Alexa (Alexa Media Player, e.g. `notify.alexa_media_kitchen` with `type: announce`). Expired ones are named with *dispose of it*. Since 4.8 it also names [vouchers](containers.md#vouchers) that expire soon, with their value (switch *Include vouchers*; expired vouchers are never named). Nothing is sent when nothing is due; running it by hand sends it anyway, as a test.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmedicine_reminder.yaml)

For your own automations: `larder.get_expiring_medicines` (optional `days`, `include_expired`, `include_vouchers`) returns `count`, `expired`, `items`, `summary` and `speech`.

### At the fridge and the compartments

Two more blueprints (5.3): **fridge door reminder** – when the fridge door opens (a contact sensor) and something expires today or has expired, a speaker says *Please use up first: salmon, gouda* (optionally only for one area, at most once every few hours). **Say what is in a compartment** – when the NFC tag or QR label of a [compartment](scanning.md#compartments) is scanned, a speaker says what is in it (*Freezer · Drawer 2: salmon, peas*); optionally only for some compartments.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Ffridge_door.yaml) [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fcompartment_announce.yaml)

### Running low and recalls

A third blueprint sends a push when a product will soon [run low](containers.md#stock) and when a [recall warning](containers.md#recall-warnings) matches something in stock; both can be switched on or off. Since 4.6 it can also remind you when a household item is [due for replacement](containers.md#household-items) (event `larder_replace_due` with `name`, `due`, `weeks`, `title`, `message`; since 6.31 also `key`, `months`, `due_by` and `url` – and with the button **🔁 Changed** in the push, see [Changes](containers.md#changes)). Tapping it opens the Larder start page. The events `larder_running_low` (`name`, `count`, `min`, `lasts_days`, `message`) and `larder_recall` (`title`, `reason`, `link`, `products`, `places`, `message`) work for your own automations too. Running the automation by hand sends a test notification.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstock_alerts.yaml)

## Meal plan

**Planning for a weekday (since 6.29).** When planning, **Today · Tomorrow · Wed 9 · Thu 10 …** sit above the date to tap; under **📅 Week**, **Still free** shows the days of the coming week without a dish – one tap plans something there.

<p align="center"><img src="../images/dashboard-plan-en.png" width="250" alt="Meal plan"></p>

Plan a dish for a day: **📅 Plan** on a recipe idea or a recipe from the book (also for non-administrators). The dialog takes the dish, the day (preset: tomorrow) and the **containers** it needs; the containers whose contents appear in the recipe are already ticked.

- The **start page** shows what is planned for the next seven days, the **recipe page** all plans (✕ removes one).
- With a **calendar for the meal plan** in the [settings](reference.md#settings), every plan also becomes an all-day event "🍽 Spaghetti Bolognese"; removing the plan removes the event.
- **✓ Cooked** on a plan takes one portion from each of its containers (if they have more than one) or empties them as eaten, and removes the plan from the list.
- **Missing ingredients:** the dialog also takes the ingredients of the recipe. Those that are in none of your containers are shown on the plan; **🛒 n missing → shopping list** puts them on the [shopping list](#shopping-list) (items already open there are not added twice).

**Meals, entries without a recipe, costs** (since 6.14):

- **Meals:** every entry belongs to a meal (breakfast, lunch, dinner – set the list in the [settings](reference.md#settings) under *Meals in the meal plan*; older entries are *dinner*). The meal plan is sorted by them.
- **📝 Entries without a recipe:** **＋ Entry** takes a note (*leftovers*, *eating out*) or products from the stock (*frozen pizza*); *Cooked* takes the products out like ingredients.
- **For how many persons:** when planning a recipe with servings; ingredients, cost and the shopping list use it.
- **Cost:** *about €5.60* on every dish, on top **This week about €38 · 2 without a price** (the next 7 days).
- **🛒 Shopping list for the week:** collects the missing ingredients of all dishes of the next 7 days, leaves out what is in stock, merges the same ingredient (*cream (300 ml)*, *eggs (3×)*) and puts them on the list – nothing twice. Only the same ingredient is merged, similar ones stay apart.
- **→ Tomorrow** moves a dish by a day (with its calendar entry).
- **🥗 The week at a glance** (since 7.12) below the plans: energy and protein per portion of the dishes of the next 7 days together and on average, the share of vegetables and fruit among the ingredients and the meat, fish and vegetarian days. The nutrition comes from the products in stock (like for a [recipe](#recipe-book)); a dish without it is marked *incomplete*. Hints like *4× meat this week*, *no fish yet*, *little vegetables* or *Friday is fish day – planned: goulash* (from the [rules](#fill-the-week-by-rules)). For orientation, not a diet tracker. By voice: *How many calories does the lasagne have per portion?*
- **🍽 What's for dinner today?** The blueprint sends a push in the afternoon (default 16:00) with today's dishes, what is missing and what still has to thaw, with **✓ Cooked** and **→ Tomorrow** for dinner. Behind it is the action `larder.get_meal_today`.

  [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmeal_today.yaml)

**Instructions for planned dishes** (since 6.15.1): tapping the name of a planned dish opens its recipe – from the book directly, else the ingredients and steps as the AI suggested them (also from the week suggestion). Administrators keep it with **📖 To the recipe book**.

**🖨 Print** (since 6.17) on the *Week* tab opens the meal plan as a table to print (A4 landscape, readable in black and white): one column per day of the next 7 days, the meals as rows, per dish the persons and what still has to thaw; optionally the shopping list of the week below. The page opens in the browser – print it or save it as a PDF there.

**As a to-do list** (since 6.21): `todo.larder_meal_plan` shows the plan in the Home Assistant app; ticking off = cooked, see [For automations](good-to-know.md#for-automations).

**Thaw reminder.** If a container needed for a planned dish stands in the **freezer** (by the area's name or label), Larder reminds you in time to move it to the fridge, by default the day before (setting **Thawing: days ahead**, 0–3):

- on the start page under **🧊 Move to the fridge to thaw**, with a button **✓ Thawed**,
- in the [daily summary](#daily-summary) as the first lines ("🧊 Bolognese sauce (Box 4) for Spaghetti Bolognese, tomorrow") and in the voice output; the push gets a button **Thawed**. The summary is sent for this even when nothing expires.

**Thawed** works like the **Thawed** button on the card (shortens the best-before date) and moves [flexible containers](containers.md#filling-containers) to the fridge if there is exactly one fridge area.

### Week suggestion

<p align="center"><img src="../images/dashboard-week-en.png" width="250" alt="Week suggestion"></p>

**🪄 Suggest week** on the recipe page proposes dishes for the next days (setting *Week plan suggestion: days*, 5 by default) that use up the containers expiring first. Days that already have a plan are skipped, containers already planned are left out. Where the dishes come from is a setting, like the best-before estimate: *recipe book only*, *AI only*, *recipe book, otherwise AI* (default) or *recipe book and AI together*. A recipe from the book fits when one of its ingredient lines names the contents of a container. Per day you see the dish and the containers it uses; **↻ Other** swaps in another dish, **Remove** drops the day, **Accept** puts everything into the meal plan (with thaw reminders and missing ingredients as usual).

**Freezer first** (since 6.2): frozen food keeps safely, but its best quality ends. Frozen containers within the last weeks of their best quality (setting *Freezer first: weeks before the end of best quality*, 6 by default, 0 = off) are planned too – after what expires within a week in the fridge, before long-life food – and shown with 🧊. Frozen food far from that date is not suggested, so nothing is thawed at random. Recipe ideas get the same containers, marked *frozen, use soon*. Accepting a day brings the usual thaw reminder the day before.

### Fill the week by rules

Since 7.4 (Block 89) **🧩 Fill the week** (Recipes → Week plan) fills the free days of the next week **from your own recipes – without any AI**. Rules per weekday: **🥕 vegetarian**, **🌱 vegan**, **🐟 fish**, **🥩 meat**, **⚡ quick** (at most 30 minutes) or an own **#tag**. Larder recognises fish and meat from the ingredients (*minced beef*, *salmon fillet*; a dash of *fish sauce* does not count), a recipe with neither counts as vegetarian; the *Diet* ticks count too. **Own tags** (*Pasta*, *Kids*, *Guests*) are given to a recipe when editing it, in the field **Tags**. Also:

- **Use what expires first:** recipes that use up something expiring soon go to a day on which it is still good.
- **No repeat within … days** (default 14, 0 = off) – dishes already in the plan or on recently count too.
- **Prefer seasonal** – recipes with ingredients from the [seasonal calendar](#seasonal-calendar).
- **Meal**, if you have several (default the last one, usually dinner).

Days with a rule are filled first (*Friday fish* gets the fish recipe, even if Tuesday would also have fitted). The **preview** shows the dish per day with a choice (up to five alternatives or *leave free*), what it uses up and what is in season; days without a fitting recipe are listed below with the reason. **Take over n days** plans them. The rules are saved.

### Seasonal calendar

Since 7.4 Larder knows when regional fruit and vegetables (**Germany, Austria, Switzerland**) are in season – fresh from the field or from storage, following the seasonal calendars of the German consumer advice centres and the BZfE. **More → 🌱 Seasonal calendar** shows *Now in December: kale, Brussels sprouts, …* and the whole list; **Months** changes it, **＋ Own entry** adds something (e.g. *Jerusalem artichoke*), **Remove** takes something out, and everything can be reset to Larder's list. What is in season now is marked on the **shopping list** with *🌱 in season*, in the **recipe book** with *🌱 in season: pumpkin*, the **AI recipe ideas** get the list as a suggestion for fresh ingredients, and **Fill the week** prefers such recipes. Processed food does not count (*apple juice*, *tomato paste*).

## Shopping list

**Time for … again?** The start page suggests what you ate at least three times in the last 90 days but have in no container or pack right now ("Bolognese, eaten 4× …"). **🛒 Shopping list** puts it on the list, **✕** hides the suggestion for 30 days.

Under Settings → Devices & services → **Larder** → **Configure** you can pick a **to-do list** of Home Assistant, for example the built-in *Shopping list*, Todoist or Bring!. Each container then has a checkbox **Add to shopping list when emptied** (the `Shopping list` switch, off by default). When you press **Empty container** on a container with the checkbox on, its contents are added to the list, for example "Basmati".

- **Brand and package:** if they are known (e.g. after a [barcode scan](containers.md#filling-containers)), they go onto the list too: "Oats (Kölln, 500 g)". An open "Oats" counts as the same item and is not added twice. Can be switched off in the settings; with several contents ("Salami, liver sausage") only the names are added.
- Not everything belongs on the list: leftovers like "pizza leftovers" simply stay unchecked and are never added. The setting belongs to the container and is kept when you empty it, so rice is always bought again and pizza never.
- An item that is already open on the list is not added twice. Items that are already checked off do not count, so you can buy the same thing again.
- Without a chosen list nothing happens and the checkbox is hidden. If the list is unavailable, the container is still emptied.
- Planned: adding expired containers as well.

**Several lists (since 4.1).** Everything Larder puts on a list (emptied containers, minimum stock, running low, meal plan ingredients, *Time for … again?*, 🛒) goes to one of these:

| Which list | Set where | Used for |
|---|---|---|
| **Shopping list (food)** | Configure | food, and household items without a list of their own |
| **Shopping list for household items** | Configure (optional) | household items; empty = the food list |
| **Shopping list for medicines** (since 4.4) | Configure (optional) | medicines; empty = the food list |
| **Shopping list for Genuss / Hobby** (since 7.13) | Configure (optional) | what lies (or last lay) in a [leisure area](containers.md#genuss--hobby); empty = the list as before. On **🛒 Shopping** only those who may see leisure areas see it |
| **A list per product** | the card (**Shopping list**) or the add dialog | this product, e.g. *Butcher* for liver loaf or *Pharmacy* for plasters; remembered by product name, so the next pack goes there too. **Default list** goes back |

*Bought – add to stock* watches every list Larder wrote to, and *Brand and package on the shopping list* applies to all of them. If a chosen list is removed from Home Assistant, the product falls back to the default list.

### Store sections

Since 4.7 every product belongs to a **store section**: 🥦 fruit & vegetables, 🥖 bakery, 🥩 meat, sausage & fish, 🧀 chilled, 🫙 oil, sauces & dry goods, 🍝 pasta & rice, 🥫 canned food, 🧁 baking (flour, sugar …), 🧂 spices, 🌏 international food (Asian, Eastern European, Turkish …), ☕ breakfast & coffee, 🍫 sweets & snacks, 🥤 drinks, 🧊 frozen, 🧴 drugstore & household, 💊 pharmacy, 🛒 other (the six after dry goods and *sweets & snacks* exist since 6.9; in an order saved before they stand behind their old neighbour). Larder suggests it from the kind, the row of the shelf-life table and keywords (household items → drugstore, medicines → pharmacy, *TK-* → frozen, water and juice → drinks, flour and sugar → baking, coconut milk and pelmeni → international food); **Store section** on the card of a product overrides it, remembered by product name, and **Automatic** goes back to the suggestion.

The [shopping mode](#shopping-mode) shows every list by section in your order, so it follows your way through the store; items you typed yourself are sorted in by their name as well. Set the order once under **More → 🏪 Store sections** (administrators) with ↑ and ↓. Since 6.9 you also add **own sections** there (e.g. *organic corner*), rename them with ✏️ or delete them with ✕; they then appear in the order, at the stores and in **Store section** on the card. A deleted one sends its products back to the suggestion. On the to-do list itself new items are simply added at the end (up to 5.3.3 Larder moved them behind their section; that needed access to the list beyond Home Assistant's public actions, so it was dropped).

### Shopping mode

The **🛒 Shopping** page *is* the shopping mode – there is no separate switch. **🛒 Shopping** in the bar at the bottom (since 5.0, with the number of open items) shows every list Larder writes to, grouped by [store section](#store-sections) in your order. **Tick an item off** and two things happen: it is completed on its to-do list, and it goes **into stock right away** at its usual place, with brand, package and price as known and as many packs as Larder asked for (*→ Pantry · Shelf (+2)*). Items Larder does not know yet (*unknown – add it below*) are collected: **＋ Add n new items** opens the pack dialog with their names, household goods (by the product databases) separately as household items. *Bought – into stock?* does not offer them again. Since 6.10 chips **Quick add** below **Onto the list …** offer what you buy often or struck off or put away lately (not what is on the list already); typing suggests your products. A pasted list (e.g. from a chat) becomes **one item per line**, with a preview to untick. Tapping an item opens **Amount and note** (*2×*, *lactose-free*); *2×* puts two packs into stock when ticked off. Lists that cannot keep a description get the note in brackets behind the name – similar products such as *milk* and *low-fat milk* always stay separate. On top is the **total**: *about €19.24 open · €5.37 in the basket · 1 without a price* (with the prices of the chosen store, else the last paid ones). Since 6.9.3 **✕** next to an item strikes it off its list without putting anything into stock (e.g. when you do not need it after all); **Undo** in the notice puts it back. A product with a minimum stock comes back onto the list when it runs low. Since 6.9 the page refreshes itself as soon as a list changes elsewhere; **Prepare the order**, **Recurring** and **Refresh** are under **⋯ More**. Since 6.7 a short notice after ticking off says where it went (*Milk → Pantry · Shelf*), with **Undo**: the item is open again and the pack is out of stock again. At the top, **Onto the list …** puts something straight on the shopping list (its own list, else the default list; nothing twice). Since 6.29 the list comes first: the explanation only shows on the first three visits, **🏪 Store · shop together · templates** is one folded line, and unknown items are added at home when putting away instead of in the shop.

**By store (since 5.9).** **📍 Where are you?** at the top: *Everywhere* or one of your stores (**＋ Store** adds one; the choice is remembered on the device). At a store the page shows what you bought there before and everything without a known store; what you have only bought elsewhere so far is folded at the end (*Bought elsewhere – not at Aldi so far*). **🏪 Sections at …** gives the store its own order of sections (back to the general one with *General order*). *Everywhere* shows the cheapest store under each item (*💶 Aldi*). Where a product was bought comes from its **price**: the store read from a [receipt](good-to-know.md#putting-things-into-stock-the-same-rules-everywhere) (the AI reads it from the receipt header, you can correct it before adding), or the price entered in the shopping mode while a store is chosen. The stock view and the product view show **🏪 Prices per store**, cheapest first, and the price history names the store.

**Learning the order (since 7.18).** While a store is chosen, Larder notes in which order you tick off the sections (only the sections, the last 8 trips). When at least three trips agree that another order fits better, the page asks: *🧭 At Rewe you tick things off in another order … Use this order?* Nothing changes without your yes, a no forgets the trips. Sorting by hand stays possible under **🏪 Sections at …**; after that Larder learns anew.

**For which dish (since 7.18).** Items from the week plan say what they are for: *🍽 for Lasagne (Wed), Soup (Fri)* – also in the answer of `larder.get_shopping_list` (`for`). When you move a dish, the day is right at once. When you delete it, what was on the list only for it disappears; if other dishes still need it, the amount goes down. What is bought already, items you edited and everything that was on the list before stay untouched. Pressing **🛒 Shopping list for the week** again adjusts the amounts of Larder's own items to new dishes.

**Scanning in the store, price and best-before when ticking off, putting away** (since 4.11):
- **📷 Scan** (Home Assistant app): scan the barcode in the store. The matching item on the list is ticked off and put into stock; a known product that is not on the list goes into stock anyway (*Scanned, not on the list*); an unknown one is collected with its name from Open Food Facts.
- **€ / date** next to a ticked-off item: enter the **price** (goes into the price history) and the **best-before date**. If the pack joined an entry with more packs, it gets an entry of its own, so the others keep their date.
- **📥 Put away** opens the three ways to put things away, among them **🧾 Receipt or invoice**; reads a receipt instead (see [Packs](containers.md#bags-and-packs)).

### Without a connection

No network in the store? Since 7.32 the shopping list stays visible and you go on ticking off:

- What you ticked shows **⏳**, and the top of the page says how many ticks are waiting. Tap again to untick.
- The ticks are kept on the device, also when you close the page. As soon as the connection is back Larder makes up for them – or tap **Send now**.
- **Nothing is booked twice.** If somebody else ticked the item off meanwhile, nothing more happens.
- What did not work is named under **Noticed while making up for it**: the item was not on the list any more, Larder does not know the product yet, or the list could not be changed. It stays until you confirm it.

**Limit:** Larder has to be open before the network is gone – without a connection Home Assistant itself does not load. So open the shopping list before you enter the store. Everything else (adding, striking off, scanning) still needs a connection.

### At the checkout

Since 7.3 (Block 88) Larder also helps in the shop itself.

**💳 Loyalty cards** (**More → 💳 Loyalty cards** or in the shopping mode under **⋯ More**): name, shop, number and barcode type – **EAN-13** (13 digits; without the check digit Larder adds it), **Code 128** (digits and letters) or **QR code**. Larder draws the barcode itself, no outside service sees the number. Instead of a number you can pick the **picture of another integration**: if e.g. [ha-lidl](https://github.com/FaserF/ha-lidl) or [ha-rewe](https://github.com/FaserF/ha-rewe) provides your loyalty card QR code as an image entity, choose it – the card is then always up to date. Optional: the **zone** of the shop; when you are there, the checkout shows this card. The cards are for the whole household. Online loyalty programmes (Kaufland Card, Lidl Plus, Payback …) have no official interface; Larder therefore only reads what such an integration provides in Home Assistant.

**💳 Checkout** in the bar of the shopping mode opens the **checkout view**: the card of the chosen shop as a large barcode and all **valid vouchers** of this shop, the one expiring first in front – swipe between them. **✓ Used** or a **part of it** books the voucher right there. Only administrators see the code of a voucher (as before), then also as a barcode. Tip: turn the screen brightness up.

**⏭ Didn't get it** next to an item: **On the next trip** keeps it on the list and hides it for today (*Didn't get it – next time*, with **Bring back**); **Get it at another shop** remembers the shop – it is on the list there and under *Elsewhere* anywhere else. If a product is missing at a shop more often (twice in 90 days), it says *⚠ often missing here (2×) – dm?*.

**Total and receipt:** the total at the top now also names **what has no price** (tap it). Larder remembers the expected total of the shop for the day; when you read the [receipt](good-to-know.md#putting-things-into-stock-the-same-rules-everywhere) afterwards, it says *🧾 Receipt: €23.40 · expected about €21.80 (+€1.60)*.

**📤 Share the list** (**⋯ More**): the open items by section, with amount and note, as text – via **📤 Share** to WhatsApp, Messages or mail, or **📋 Copy**. For someone without Home Assistant.

### Offers

Since 7.11. Larder never fetches leaflets itself. It only reads sensors of other integrations chosen in the settings under **Offers, coupons and receipts** – e.g. the *offers* attribute of ha-rewe or ha-lidl or an own [REST sensor](https://www.home-assistant.io/integrations/sensor.rest/). It reads the first list in the attributes: title, price, regular price, category, valid until, brand (German and English names like `title`, `name`, `price`, `regular_price`, `old_price`, `valid_until`). When a sensor is unavailable there are simply no offers.

- **On the shopping list:** an entry with a matching offer shows *🏷 at Lidl €0.99 instead of €1.49* (the cheapest). Larder compares carefully word by word: *Butter* fits *Kerrygold Süßrahmbutter*, *Milch* not *Milchschokolade*. **✕** next to it says "doesn't fit" – that offer does not come back for the product for 30 days. **🏷 Only offers** shows only the entries with an offer.
- **🏷 Offers for you:** below the list the offers for products below their minimum stock and for things bought often (put away at least twice in 60 days), with **＋ List**.
- **Push:** the blueprint **Larder – offers we need** sends a push once a day when something of it is on offer – each product at most once a week: *Butter: 🏷 at REWE €1.79 instead of €2.49 – only 1 left*. When a product keeps long (best before at least two months away) and is used regularly, it adds *Stocking up is worth it: 7 last about 3 months at your rate*. For own automations: action `larder.get_offers`.
- **By voice:** *What is on offer this week that we need?* and *Is butter on offer?*
- **Coupons** (coupon sensors, e.g. ha-lidl): shown in the checkout view of the shop with *✓ activated* or *not activated – activate it in the app*.
- **New receipt** (receipt sensors, e.g. the last purchase of ha-lidl): when the sensor changes, a notification asks *Lidl purchase €23.40 – put away now?* with a link to **📥 Put away**; automations get the event `larder_receipt_detected` (entity_id, shop, total).

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Foffer_alerts.yaml)

### Online order

Since 6.6 **Shopping → 📦 Prepare the order** helps with an online order (REWE, delivery services): enter the **delivery day** and Larder lists what runs out before the delivery after that one (by consumption, delivery day + the lead time of the settings) and what is below its minimum stock, with how many – *8× milk · lasts 2 more days*. **📋 Copy** puts the list on the clipboard for the shop's app, **🛒 Onto the shopping list** puts it there. **Remember the delivery day** keeps the day: the blueprint **Larder – delivery day** then sends a push that morning whose button opens **📥 Put away** – afterwards the list to add price and date. The day is forgotten once it is over. Nothing reads your e-mail or shop account. Service `larder.get_delivery`.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fdelivery_day.yaml)

### Shopping together

Since 6.20, all on the **🛒 Shopping** page:

- **📋 Templates** (under **⋯ More**): fixed sets like *Barbecue* or *Pizza night*, one item per line; **Take the open items** fills the template from the current list. The templates then show as chips next to **📣 I am going shopping** – one tap puts all of them onto the list (each item onto its own list), only what is not on it yet.
- **📣 I am going shopping** tells the household: *Yan is at Rewe – anything missing?* (with the chosen store). Everyone the blueprint **Larder – shopping started** asks gets it (one automation per person; whoever goes shopping is not asked). What the others add shows up for you right away. Event `larder_shopping_started` (person, store, number of open items) for your own automations.
- **🏁 Shopping done** (since 7.17) appears once something is ticked off: the list starts afresh, and automations get `larder_shopping_done` with store, count and total ([reference](reference.md#services-and-events)). It counts what was ticked off on this device.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fshopping_started.yaml)

- **Reminder at the store:** the blueprint **Larder – reminder at the store** sends a push as soon as someone enters the **zone** of a store (*Settings → Areas, labels & zones → Zones*): what is still open there, in the store's order of sections; what you have only bought elsewhere is left out. Nothing is sent when nothing is open. The store's name is the zone's or one of your own (as under **📍 Where are you?**). No extra sensors – the location of the Home Assistant app is enough. Action `larder.get_shopping_list`.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstore_reminder.yaml)

### Recurring purchases

Things you buy regularly but do not count go onto the list on their own: **🔁 Recurring** on the shopping page. Give a name, the **weekdays** (e.g. *Fri* for a crate of water) or **every n days** (milk every 3 days) and optionally a list. Larder adds them in the morning at 8, never twice while one is still open.

<p align="center">
<img src="../images/dashboard-shopping-en.png" width="250" alt="Shopping mode">
<img src="../images/dashboard-recurring-en.png" width="250" alt="Recurring purchases">
</p>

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

## Best-before dates in your calendar

Under Settings → Devices & services → **Larder** → **Configure** you can pick an existing **calendar** (Google, *Local Calendar* …). Every container then gets an all-day event "Best before: Pizza" on its best-before date. The event is created when a date is set, moved when the date or the contents change, and deleted when the date is cleared, the container is emptied or removed, or you pick another calendar. Your own events are recognised by a tag in the description and never touched otherwise.

**Clean-up.** On every start and whenever you save the settings, Larder checks the whole calendar, keeps exactly one event per container and removes duplicates. The service `larder.rebuild_calendar` does the same on demand and also removes events of containers that no longer exist. With `include_unmarked: true` it additionally removes events titled "Best before: …" / "MHD: …" that carry no Larder tag (for calendars that drop the description) and creates them anew.

The calendar must be able to create **and** delete events. Read-only calendars (for example an iCal link) cannot be used and are rejected when you save the settings; the *Local Calendar* integration is a good choice if you have no other one. **CalDAV** (iCloud, Nextcloud …) is not supported since 4.10.3: Home Assistant's CalDAV calendar can only create events, and Larder only uses Home Assistant's calendar features (before, it reached into the CalDAV integration's own connection, which is not allowed for the HACS default catalogue). Events written earlier stay in that calendar; delete them there if you like.
