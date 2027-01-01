# Recipes and cooking

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/recipes.md)

Your recipe book, the cooking mode and ideas from what is there. Recipe book, stock check and cooking mode work without AI.

<!-- toc -->
- **[Recipes](#recipes)**
- **[Recipe book](#recipe-book)**
- **[Cooking mode](#cooking-mode)**
- **[Cooked, equipment and amounts](#cooked-equipment-and-amounts)**
- **[Core temperature, baking tin and own versions](#core-temperature-baking-tin-and-own-versions)**
- **[Recipe ideas](#recipe-ideas)**
- **[Photos, stars and order](#photos-stars-and-order)**
- **[Search, text, share and print](#search-text-share-and-print)**
- **[Mealie and recipes from other apps](#mealie-and-recipes-from-other-apps)**
- **[Kitchen view](#kitchen-view)**
<!-- /toc -->

## Recipes

All recipe features use the Home Assistant **AI Task** integration (the same one as for the [AI estimate](best-before.md#ai-optional)); the estimate mode does not matter. Depending on the provider each request may cost a small amount, and nothing is sent without you pressing a button or running an automation.

## Recipe book

The **Recipes** page is your own recipe book (stored in Home Assistant, `.storage/larder.recipes`). Everyone can read it; administrators add (**＋**), edit and delete recipes. Sort by newest or by name; tap a recipe to see ingredients and steps.

**Recipe from a photo or file** (**＋ Recipe → 📷 Photo / PDF**, administrators; with the choice **📷 Photo** or **📄 PDF**): take a photo of a recipe from a cookbook or a card, pick up to four photos (for example two pages) or a PDF. The AI reads the recipe, translates it into your language if needed and opens it for you to **check**; nothing is saved until you tap *Save*. The selected AI task must support attachments (for example Anthropic, OpenAI, Google). Photos are shrunk before uploading, are kept in Home Assistant's media folder (`media/larder/recipe_photos`) only while they are read and are deleted afterwards. Only the photo or file is sent, to the AI service you chose.

**Cooking with the stock**:

- **🍳 Cooked** on a recipe of the book shows what Larder takes from the stock – per ingredient the container or pack with the earliest date (salt, pepper, water and oil count as always there). Change a pick or choose *not from the stock*, then **Take from the stock**: a pack less, a portion of a container with several, else the container is emptied as eaten. *Cooked* in the meal plan does the same.
- Afterwards **🥡 Store the leftovers?** offers the empty containers; one tap opens the fill dialog with the dish as contents and the date estimated. This works without a recipe too – **🥡 Store leftovers** on the start page and under **More**, into a container, a bag or a box without a label.
- **✅ Fits the stock** (since 7.54 a button above the recipe book, also a sorting in the **⚙** line) puts the recipes first whose ingredients are there – without AI – with *✓ 3/4 there · 1 expiring soon · missing: cream*.
  Since 7.62 it says below **what is there** (*There: eggs, milk*) and which of it is only there past its date. Recipes of which nothing is in stock, or for which a device is missing, are folded under **Other recipes**. Boiled eggs do not count as eggs for a cake.
- **⏱ Filter by time** (since 7.62): the button **up to 30 min** is next to *Fits the stock*, other times (15 to 90 minutes) are in the **⚙** line with *All devices & tins*. The total time counts; recipes without a time are mentioned but not shown.

**Servings and cost**: when a recipe has **servings** (add them when editing; photo and link recipes bring them along) it shows **👥 − 4 persons ＋**. The ingredients are scaled (500 g mince for 4 → 250 g for 2), *Cooked* checks the scaled amounts (*⚠ only 500 g there (1000 g needed)*) and takes as many packs (1000 g with 500 g packs = 2). Next to it **💶 about €1.40 per serving · €5.60 in total** from the prices in the stock: proportional when amount and [contents per piece](stock.md#groups-contents-and-unit-price) are known, else by the piece or one pack; *n without a price* counts what has no price.

**Recipes in recipes, checks, nutrition**:

- **Recipe in a recipe:** when an ingredient line names another recipe of the book (*pizza dough*, *2 pizza dough*), its ingredients count – for the stock check, the missing list, *Cooked*, the cost and the week's shopping list, scaled by the count and the portions. The recipe shows them under **📖 pizza dough**.
- **Ingredients to choose (since 7.59):** write the possibilities on one line, *100 g ham | cheese | salami*. The amount counts for all of them, or each has its own (*1 can tuna | 150 g mushrooms*). *One of: ham, cheese, salami* works too. You choose with a tap on the recipe, when planning and at *Cooked*; without a choice Larder takes what is there (✓). The stock check, cost, cooking mode and shopping list follow it. The recipe itself stays as it is, also when shared or printed.
- **🔍 Only check:** in the *Cooked* dialog administrators mark an ingredient as *only check* (oil, spices): it counts for *Fits the stock* and the missing list but is not taken out. The mark stays when the recipe is edited.
- **🍎 Nutrition per serving:** when the ingredients in stock have nutrition data (Open Food Facts), the recipe shows energy, protein, fat and carbohydrates per serving – from the amount (g/ml) or the count × contents per piece; *(incomplete)* when ingredients without nutrition data or amount are part of it.

**Diets**: when editing, recipes get ticks for **🌱 vegan, 🥕 vegetarian, 🌾 gluten-free, 🥛 lactose-free, ✡️ kosher, ☪️ halal**; chips above the recipe book filter by them (vegan also counts as vegetarian and lactose-free). With **Diets in the household** in the [settings](reference.md#settings) the AI's recipe ideas and week suggestion keep to them; recipes of the book are then only suggested when they are tagged accordingly.

**Recipe from a link** (🔗, administrators): paste the address of a recipe page. Most recipe sites embed the recipe in a machine-readable form (schema.org *Recipe*); Larder reads title, servings, total and working time (since 7.50), ingredients and steps from it – no AI needed – and opens it to check, with the source link kept. Ingredients you have in stock get a ✓. Larder also reads recipe data as *microdata* and recipe data written with small errors. When a page has no recipe data at all and an [AI task](best-before.md#ai-optional) is set up, the AI reads the recipe from the visible text of the page (*Read by the AI – please check*); without AI nothing is guessed. Some sites do not let automatic visitors in (bot protection) – Larder then says so; use 📷 with a screenshot in that case.

**🌐 Translate to …** (administrators, since 7.20, with *AI Task*): the AI translates a recipe in another language into the **system language** of Home Assistant – in the open recipe, or already in the check dialog after an import. When the recipe clearly is in that language there is no button. Amounts, temperatures and units like *cup* or *°F* stay; if the numbers of a line do not match afterwards, Larder keeps the original line and says so. Photo, stars, notes, tags and history stay. **Show the original** opens the old text, **↩ Bring back the original** restores it. Recipes from a photo came in the system language before already.

## Cooking mode

Since 7.1 you cook a recipe of the book step by step: **👩‍🍳 Start cooking** on the recipe (with the chosen persons).

- **Large and awake:** one step at a time in large type, **‹ Back** / **Next ›** (or the arrow keys), the screen stays on while the cooking mode is open. The ingredients for your servings fold out below.
- **Timers from the steps:** *Cook the pasta for 10 minutes* gets **⏱ 10 minutes**, *smoke for 12 hours* **⏱ 12 hours** (up to 24 hours, since 7.49); **＋ Timer** sets your own (*4 minutes · sauce*). Several run at once, with names and the time left at the top. When one is done, the device rings and vibrates; the blueprint **Cooking timer** says it on a speaker or sends a push (under **More → 🔔 Notifications → More blueprints**). When Home Assistant restarts, the cooking mode and its timers go on; if one ended meanwhile, Larder reports it right after the start (since 7.49).
- **Get ready** (since 7.49): the first step shows what you need: devices, pots and tins, a core thermometer.
- **🔥 Preheat** (since 7.17): When a step names a device and a temperature (*Preheat the oven to 180 °C fan*), it shows **🔥 Preheat 180 °C · fan**. An administrator chooses a script per device under **Recipes → 🔌 Equipment → 🔥 Preheat from the cooking mode**; it gets `temperature` (°C), `mode` (`fan`, `top_bottom`, `grill` or empty), `equipment`, `recipe` and `step`. It goes up to 300 °C, for a grill up to 350 °C, for a pizza oven up to 500 °C (since 7.49). Without a script there is no button, and only your tap starts it. Example below the list.
- **After cooking** (since 7.17): The blueprint **Larder – after cooking** reminds some time after *Cooked*, e.g. of the dishwasher, or runs an action of your own.
- **The same everywhere:** the cooking mode and its timers run in Home Assistant, not in the browser. Phone, kitchen tablet and voice assistant show and move the same step; **Continue later** keeps it running (*👩‍🍳 Continue cooking* on the start page), **⏹ End cooking** ends it with its timers.
- **Several dishes at once** (since 7.50, up to six): **＋ Dish** at the top of the cooking mode, or **Start cooking** on a second recipe and then **＋ Cook it too**. At the top you switch between roast, dumplings and red cabbage; all timers stand together with the name of their dish. Every dish has its own servings and its own **✓ Cooked**; **End this dish** lets the others go on. *Start over* replaces what is being cooked.
- **Tick off** (since 7.50): ingredients and **📋 All steps** have boxes, the same on every device. Tapping a step jumps to it. The ticks are gone when the dish ends.
- **By voice** (with the blueprint [Larder by voice](voice.md#larder-by-voice)): *Next step*, *Go back a step*, *Read the step again*, *How much flour do I need?* (the amount for your servings), *Cooking timer 10 minutes for pasta*, *How long are the cooking timers?*. With several dishes the answer says which one it means; *next step for the red cabbage* picks one (since 7.50, import the blueprint again for it). Home Assistant's own timers ("timer 10 minutes") are not affected.
- **✓ Cooked** on the last step opens the usual *Cooked* dialog.
  If a timer of this dish is still running, Larder asks first (since 7.62).
- **Servings from the meal plan** (since 7.62): if the dish is planned for six today, the cooking mode starts with six, and *Cooked* counts with it. What you set at the recipe comes first.
- **Time left on every page** (since 7.62): *👩‍🍳 Continue cooking: lasagne · ⏱ 12:30* shows the timer that ends next.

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

Blueprint **Larder – cooking timer**:

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fcooking_timer.yaml)

Blueprint **Larder – after cooking**:

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fafter_cooking.yaml)

**Substitutes from the stock** (since 7.1): if an ingredient is missing in the *Cooked* dialog, Larder offers what is there instead – what expires first first: *Missing – there instead: crème fraîche*. It uses its own table (cream ↔ crème fraîche, sour cream · butter ↔ margarine · fresh ↔ dry yeast with *1 cube = 2 sachets* · onion ↔ shallot · parmesan ↔ grana padano · stocks · pasta, rice …), without AI. Only what you choose is booked.

**Units** (since 7.1): recipes with cups, ounces, pounds, sticks or °F (often from English recipe links) are shown in g, ml and °C – flour, sugar, butter and co. with their weight per cup, liquids in ml; the original stays next to it in brackets (*125 g flour (1 cup flour)*, *175 °C (350 °F)*). Scaling the persons rounds like a cook: 1.33 eggs → 1 egg, 237 ml → 250 ml, spoons to halves.

## Cooked, equipment and amounts

Since 7.8:

- **How often cooked:** the recipe shows *🍳 cooked 7× · last 3 weeks ago*, and when open the list **Cooked** with date, who and servings. Every *🍳 Cooked* in the recipe book counts (also with nothing taken), *✓ Cooked* in the week plan, *We cooked* by voice and the action `larder.cooked`. Afterwards the leftovers dialog asks **How was it?** – stars, ♥ and **📷 Photo of the plate** (everyone in the household); the plate photos show in the list. Sorting **Most cooked** and **Not cooked for long**.
- **💶 What it really cost** (since 7.19): after *Cooked* the **Cooked** list shows what the booked amounts cost, in total and per serving, and the average of all times above it. *At least …* means: an ingredient had no price or was not booked. *About* means: a price is only an average from Open Prices.
- **📝 Notes** (since 7.18, everyone in the household): a note on the recipe (*with rice instead of pasta*), always at the top of the open recipe, and one per cooking (*less salt next time*) – asked in **How was it?**, can be changed later in the **Cooked** list. The cooking mode shows the note of the recipe and the last one of a cooking at the first step; the recipe search finds both.
- **🔌 Equipment** (administrators, above the recipe book): tick what you have, inside (oven, air fryer, Thermomix, steamer, waffle iron …) and outside (grill, smoker, pizza oven, fire pit), plus own ones. Also under **More → 🔌 Equipment**. What a recipe needs Larder recognises from its steps (*bake in the oven at 180 °C* → oven); the edit dialog can change it. When something is missing, the recipe shows *⚠ Missing: Thermomix* and is left out of **Fill the week** and the ideas from the recipe book; the AI gets the list. As long as nothing is ticked, nothing is left out. When an update brings new devices, Larder asks about them once; until then they do not count as missing.
- **🍳 Pots, pans & tins** (since 7.49, in the same dialog): Dutch oven, roasting tin, wok, grill pan, cast-iron pan, baking dish, springform tin, pizza stone, tajine and own ones. They are only a hint: the recipe stays in the meal plan and the ideas even when something is missing.
- **Filter by device** (since 7.49): the choice **All devices & tins** above the recipe book shows only recipes for the smoker, the wok …
- **⏲ Working time** (since 7.50): beside the total time a recipe has a field *of which working time*. The recipe shows *13 h · 45 min work*, and the sorting **Least work** puts first what is little work. Larder takes both from links, photos and the files of other apps when they say so.
- **Ingredients in the step:** the cooking mode shows below each step the ingredients it names, with the scaled amount (*mix flour and eggs* → *200 g flour*, *2 eggs*).
- **Amounts: ½ or 0.5:** pieces, spoons and cups as *½*, *¼*, *1½*, grams and millilitres as decimals – also after scaling and in the cooking mode. The button **Amounts: ½ or 0.5** in the **⚙** line above the recipe book switches (remembered per device).
- **Fill the week and the ideas** take favourites and well-rated recipes first, recipes not cooked for a long time get a bonus, those rated 1–2 stars come last. New rule per weekday: **♥ Favourite** (♥ or 4 stars and more).

**🛒 What is missing?** (since 7.53, in an open recipe) shows the ingredients that are not in stock and puts the ticked ones onto the shopping list. If something in stock can stand in, it is named and not ticked in advance.

## Core temperature, baking tin and own versions

Since 7.51:

- **🌡 Core temperature in the cooking mode:** when it is about meat, poultry or fish, the step shows what the recipe says and below it the safe values with their source. If the recipe is below them, Larder warns. Since 7.62 the thermometer can be connected for every dish, also for bread or a casserole.
- **Connect a thermometer:** choose a temperature sensor of Home Assistant and a target per dish. The top then shows *62 °C → 68 °C · 6 °C to go*; when the target is reached it rings, and the blueprint **cooking timer** says it. If the sensor is silent for more than five minutes, Larder says that too. Larder only reads the sensor and never switches a device.
- **🍰 Convert the baking tin** (in the recipe under **⋯ More**): from the tin in the recipe to yours, round, square, loaf or tray. It goes by the area; if you know both heights, by the volume. The size in the recipe (*springform tin (26 cm)*, *9 x 13 inch pan*) Larder recognises itself. Ingredients, *Cooked*, cooking mode and print follow. Larder does not convert the baking time, but it does change: test with a skewer. The week plan still goes by servings.
- **↔ Own substitutes** (administrators; since 7.55 also under **More → ↔ Own substitutes**): *instead of cream we take oat cream, same amount*, for all recipes or only for one. They come before the built-in table and show at *Cooked*, for missing ingredients in the week plan, at *Fits the stock* and in the cooking mode. Still only what you choose is booked.
- **Suggestions for missing ingredients** (since 7.62): if there is no egg, *Cooked*, *What is missing?* and the cooking mode say *Instead: apple sauce (for baking: 60 g per egg)*. They exist for egg, buttermilk, baking powder, cream, sour cream, butter, milk, starch, breadcrumbs and white wine. These are common kitchen rules; with allergies please check yourself. In **↔ Own substitutes** a tap takes the suggestion over.
- **⧉ Copy** (administrators): a copy to change, with text, note and photo. Stars and history stay with the original.
- **🕘 Earlier versions:** Larder keeps the last five versions of a recipe, with date and name. **↩ Take back** swaps the text back; the present version is kept too.

| | Safe value | Source |
|---|---|---|
| Poultry | 74 °C (165 °F) | USDA |
| Minced meat, sausages | 71 °C (160 °F) | USDA |
| Beef, veal, pork, lamb, whole piece | 63 °C (145 °F) and 3 minutes of rest | USDA |
| | or 70 °C (158 °F), hold 2 minutes | BfR |
| Game, rabbit | 71 °C (160 °F) | USDA |
| Fish | 63 °C (145 °F) | USDA |
| Reheating leftovers | 74 °C (165 °F) | USDA |

These are guide values and no guarantee. The German BfR recommends 70 °C for two minutes everywhere inside, for all kinds. Measure at the thickest part, not at the bone. For children, pregnant, elderly and ill people better cook it through. Sources: [USDA FSIS](https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/safe-temperature-chart), [BfR](https://www.bfr.bund.de/cm/350/verbrauchertipps-schutz-vor-lebensmittelbedingten-infektionen-mit-campylobacter.pdf).

## Recipe ideas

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

**In the daily notification:** the [blueprint](notifications.md#daily-summary) has the switch **Add recipe ideas**. The recipes are appended to the message; if the AI fails, the normal message is still sent. Re-import the blueprint to get the new switch.

Only the contents, quantity with unit, remaining days and place (place name) are sent to the AI service you chose, never container names, IDs or anything else. The suggestions are ideas from a language model, not tested recipes: check that food is safe to eat, especially thawed or older food.

**From selected containers:** select containers and press **✨ Recipe ideas**, see [Selecting several containers](dashboard.md#selecting-several-containers). In automations use `containers` with the device IDs.

## Photos, stars and order

Since 7.7 the recipe book has more order:

- **📷 Photo on a recipe** (administrators, under *Edit*): an own photo is shrunk in the browser and kept in Home Assistant (`larder_recipe_photos`) – it does not go online. A recipe from a link brings the picture of the recipe page (only its address; your browser loads it from there without telling from where). With a photo import the first photo becomes the recipe photo. The photo shows in the recipe book, the cooking mode and the kitchen view; *Remove photo* takes both away. The *Product pictures* switch does not touch recipe photos.
- **⭐ Rating and ♥ favourite:** in an open recipe everyone in the household gives 1–5 stars (tapping the same star again takes them back) and ♥. Sort **Best first** shows favourites, then the most stars.
- **📚 Cookbooks:** chips above the recipe book – *All*, *♥ Favourites* and your cookbooks. **＋ Cookbook** (administrators) adds one: **Pick them myself** (ticks on recipes) or **By a filter** that fills itself (tags, an ingredient, at least n stars, favourites only, diet). *✎ Edit cookbook* appears when one is chosen. Deleted recipes leave the cookbooks; deleting a cookbook keeps the recipes.
- **🏷 Manage tags** (administrators): all tags with their count; **Rename** (an existing name merges both, e.g. *noodles* → *pasta*), **Delete** and **Give several recipes a tag**. Cookbooks with the tag in their filter follow.
- **Sections in the ingredients:** a short line with a colon and no number (*For the dough:*, *Topping:*) is a heading – bold in the recipe, not in the stock check, not on the shopping list, not in cost and nutrition; when the servings are scaled it stays in its place. Link and photo imports keep such sections.

## Search, text, share and print

Since 7.9:

- **🔍 Search recipes:** the field above the recipe book filters by title, ingredients, tags and method – tolerant of typos and endings (*Lasange* finds *Lasagne*, *potato* finds *potatoes*) and together with cookbook, diet and sort order. The 🔍 search at the top finds recipes too (under **📖 Recipes**); a tap opens the recipe.
- **📋 Recipe from text** (administrators): paste text from WhatsApp, a mail or a web page → **Split**. Larder recognises the title (first line), *Ingredients* / *Method*, bullets, numbered steps, *Serves 4* and *30 min*, also without headings; sections like *For the dough:* stay. Then the recipe opens to check. With an AI set up, **✨ Tidy up with AI** sorts out messy text. Since 7.58 one line is enough as well: *Pancakes: 250 g flour, 3 eggs, 500 ml milk. Stir and bake.*
- **📤 Share:** in an open recipe, as it is converted right now.
  - **🔳 QR code and link** (since 7.52): the whole recipe is in the code and in the link: title, ingredients, steps, servings, times and source. Whoever scans it with the phone camera sees the recipe on a simple page, also without Larder. Nothing is uploaded; the part of the link after `#` stays in the browser. Photo, notes, stars and history are not included. Very long recipes come as a link only.
  - **📋 Text:** via the share sheet or to copy.
- **Take over a shared recipe** (administrators): scan the QR code with **📷** at the top of Larder, or paste the link under **🔗 Link** or **📋 Text**. The usual dialog opens to check it; it is only saved with **Save**.
- **🖨 Print:** in an open recipe a clean print page (photo, ingredients for the chosen servings, steps) – there **Print** or **Save as PDF**; optionally a **QR code** that opens the recipe in Larder, and a large one (62 mm) with the whole recipe for everyone. With a cookbook chosen, **🖨 Print "name"** prints the whole cookbook, one recipe per page.

## Mealie and recipes from other apps

Since 7.10. Larder never talks to Mealie itself, only through Home Assistant's official [Mealie integration](https://www.home-assistant.io/integrations/mealie/). Without it, everything here stays hidden.

- **🥘 Mealie** in the recipe book (administrators): searches Mealie (empty = all) and shows the stock check for every hit: *✓ 3/5 in stock*, *⚠ missing: cream*, *⏳ expiring: rice*. **Take over** puts the recipe with ingredients, steps, servings, time, tags and a link to the original page into the recipe book (source *Mealie*). A second time it opens the recipe already taken over.
- **🥘 Ideas from Mealie** (everyone, on the recipes page): **Load ideas** shows Mealie recipes that use what expires soon – the one that saves the most first, without AI. By voice: *What can I cook from Mealie?* In the [daily summary](notifications.md#daily-summary), *Add recipe ideas from Mealie* adds them (action `larder.mealie_ideas`).
- **Mealie meal plan in the week plan** (setting under *Recipes & week plan*, off by default): the Mealie meal plan of the next two weeks shows in the [week plan](meal-plan.md#meal-plan) with the mark *Mealie*, with missing ingredients, thaw reminder and **✓ Cooked** like any dish. What you plan in Larder also goes to the Mealie meal plan (a recipe from Mealie as the recipe, anything else as a note). Deleting an entry in Larder deletes it in Mealie too, and it does not come back. An entry deleted in Mealie disappears from Larder while it is not cooked.
- **📚 Import recipes** (**More → Import**, administrators): export files from **Paprika** (`.paprikarecipes`), **Mealie** and **Tandoor** (export `.zip` or `.json`) and **Cooklang** (`.cook`, also several in a `.zip`). The preview shows how many recipes are in it and which are already there (same title). **Skip recipes that are already there** is on. Once, like the Grocy import: nothing goes online, nothing is merged, pictures stay out. Paprika stars come along.
- **📤 Export recipes** (since 7.52, **More → 📦 Export and import** or next to *Print cookbook*, administrators): all recipes, a cookbook or chosen ones as one zip file with photos, in the open format [schema.org](https://schema.org/Recipe). Mealie and Tandoor read it when importing as *Nextcloud Cookbook*. With **Also notes, stars and history** it is your backup: Larder reads everything again under **📚 Import recipes**, also cookbooks and own substitutes. Better without it when you pass the file on, because the history contains names.

## Kitchen view

For a tablet on the wall (since 7.1): **More → 🖥 Kitchen view** or the dashboard's address with `?view=kitchen&kiosk=1` (without header and bar – e.g. in Fully Kiosk Browser). Large tiles: **Today** and **Tomorrow** from the meal plan (with *👩‍🍳 Start cooking* and what is missing), **Expires soon**, **Thaw**, the running **cooking mode** with its timers and the open items of the **shopping list**. The view refreshes itself (data live, the meal plan every 5 minutes, the new day after midnight). When the voice control asks a **follow-up question** (*Onto the shopping list?*, *Heinz or Curry?*), it shows at the top with big buttons since 7.13 – tapping works like the spoken answer, a satellite then says the result. The tile goes away with the question (after about 90 seconds).
