# Meal plan

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/meal-plan.md)

Plan what to eat when – Larder says what is missing and what has to thaw in time.

<!-- toc -->
- **[Planning](#planning)**: [Planning for a weekday](#planning-for-a-weekday) · [Meals, entries without a recipe, costs](#meals-entries-without-a-recipe-costs) · [Thaw reminder](#thaw-reminder) · [Start in time](#start-in-time)
- **[Week suggestion](#week-suggestion)**
- **[Fill the week by rules](#fill-the-week-by-rules)**
- **[Seasonal calendar](#seasonal-calendar)**
<!-- /toc -->

## Planning

Plan a dish for a day: **📅 Plan** on a recipe idea or a recipe from the book (also for non-administrators). The dialog takes the dish, the day (preset: tomorrow) and the **containers** it needs; the containers whose contents appear in the recipe are already ticked.

<p align="center"><img src="../images/dashboard-plan-en.png" width="250" alt="Meal plan"></p>

- The **start page** shows what is planned for the next seven days, the **recipe page** all plans (✕ removes one).
- With a **calendar for the meal plan** in the [settings](reference.md#settings), every plan also becomes an all-day event "🍽 Spaghetti Bolognese"; removing the plan removes the event.
- **✓ Cooked** on a plan takes one portion from each of its containers (if they have more than one) or empties them as eaten, and removes the plan from the list.
- **⚠ Dates in view** (since 7.62): when planning, every entry says whether it is past its date or will be by that day, and so does the meal plan. Frozen food gets no mark.
- **Missing ingredients:** the dialog also takes the ingredients of the recipe. Those that are in none of your containers are shown on the plan; **🛒 n missing → shopping list** puts them on the [shopping list](shopping.md#setting-up-the-shopping-list) (items already open there are not added twice).

### Planning for a weekday

When planning, **Today · Tomorrow · Wed 9 · Thu 10 …** sit above the date to tap; under **📅 Week**, **Still free** shows the days of the coming week without a dish – one tap plans something there.

### Meals, entries without a recipe, costs

- **Meals:** every entry belongs to a meal (breakfast, lunch, dinner – set the list in the [settings](reference.md#settings) under *Meals in the meal plan*; older entries are *dinner*). The meal plan is sorted by them.
- **📝 Entries without a recipe:** **＋ Entry** takes a note (*leftovers*, *eating out*) or products from the stock (*frozen pizza*); *Cooked* takes the products out like ingredients.
- **For how many persons:** when planning a recipe with servings; ingredients, cost and the shopping list use it.
- **Cost:** *about €5.60* on every dish, on top **This week about €38 · 2 without a price** (the next 7 days).
- **🛒 Shopping list for the week:** collects the missing ingredients of all dishes of the next 7 days, leaves out what is in stock, merges the same ingredient (*cream (300 ml)*, *eggs (3×)*) and puts them on the list – nothing twice. Only the same ingredient is merged, similar ones stay apart.
- **One stock for all dishes (since 7.59):** when two planned dishes need the same cream, it counts only once, first for the earlier dish. The other one shows *⚠ Not enough for all dishes: 100 ml cream (also for lasagne, Wed)*, and the shopping list gets what is really missing. Larder counts g and ml, pieces when their number is known, and packs (*2 cans of tomatoes*). When it does not know the amount, an ingredient counts as there, as before. The stock itself does not change.
- **→ Tomorrow** moves a dish by a day (with its calendar entry), **📅 Another day** (since 7.55, on the *Week* tab) to any day of the next two weeks.
- **🥗 The week at a glance** (since 7.12) below the plans: energy and protein per portion of the dishes of the next 7 days together and on average, the share of vegetables and fruit among the ingredients and the meat, fish and vegetarian days. The nutrition comes from the products in stock (like for a [recipe](recipes.md#recipe-book)); a dish without it is marked *incomplete*. Hints like *4× meat this week*, *no fish yet*, *little vegetables* or *Friday is fish day – planned: goulash* (from the [rules](#fill-the-week-by-rules)). For orientation, not a diet tracker. By voice: *How many calories does the lasagne have per portion?*
- **🍽 What's for dinner today?** The blueprint sends a push in the afternoon (default 16:00) with today's dishes, what is missing and what still has to thaw, with **✓ Cooked** and **→ Tomorrow** for dinner. Behind it is the action `larder.get_meal_today`.

  [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmeal_today.yaml)

**Instructions for planned dishes**: tapping the name of a planned dish opens its recipe – from the book directly, else the ingredients and steps as the AI suggested them (also from the week suggestion). Administrators keep it with **📖 To the recipe book**.

**🖨 Print** on the *Week* tab opens the meal plan as a table to print (A4 landscape, readable in black and white): one column per day of the next 7 days, the meals as rows, per dish the persons and what still has to thaw; optionally the shopping list of the week below. The page opens in the browser – print it or save it as a PDF there.

**As a to-do list**: `todo.larder_meal_plan` shows the plan in the Home Assistant app; ticking off = cooked, see [For automations](automations.md#for-automations).

### Thaw reminder

If a container needed for a planned dish stands in the **freezer** (by the place's name or label), Larder reminds you in time to move it to the fridge, by default the day before (setting **Thawing: days ahead**, 0–3):

- on the start page under **🧊 Move to the fridge to thaw**, with a button **✓ Thawed**,
- in the [daily summary](notifications.md#daily-summary) as the first lines ("🧊 Bolognese sauce (Box 4) for Spaghetti Bolognese, tomorrow") and in the voice output; the push gets a button **Thawed**. The summary is sent for this even when nothing expires.

**Thawed** works like the **Thawed** button on the card (shortens the best-before date) and moves [flexible containers](containers.md#filling-containers) to the fridge if there is exactly one fridge place.

### Start in time

Since 7.50 Larder looks for long waiting times in the steps: *marinate overnight*, *let the dough rest for 24 hours*, *smoke for 12 hours* (from four hours, in all four languages). A planned dish with one is named in time, mostly the day before,

- on the start page under **⏳ Start in time**, with a button **✓ Started**,
- in the [daily summary](notifications.md#daily-summary), with a button **Started** in the push. Import the blueprint once more, so that it is also sent for this when nothing expires.

**⏰ Ready at …** (since 7.55, in an open recipe under **⋯ More**) says when to start even without planning it.

**🕕 Eat at …** on the *Week* tab counts for all dishes of a meal. Larder works backwards and says for each when to start, so that everything is ready together (*15:00 · Roast*, *17:20 · Dumplings*). *What's for dinner today?* names it, too.

- It is an **estimate** from the total time in the recipe. If that is shorter than the waiting times in the steps, Larder adds both; *overnight* counts as 12 hours.
- Without a total time in the recipe there is no start time, without a long waiting time no reminder.
- Switch it off: **Settings → Larder → Configure → Recipes & week plan → Start in time**.

## Week suggestion

<p align="center"><img src="../images/dashboard-week-en.png" width="250" alt="Week suggestion"></p>

**🪄 Suggest week** on the recipe page proposes dishes for the next days (setting *Week plan suggestion: days*, 5 by default) that use up the containers expiring first. Days that already have a plan are skipped, containers already planned are left out. Where the dishes come from is a setting, like the best-before estimate: *recipe book only*, *AI only*, *recipe book, otherwise AI* (default) or *recipe book and AI together*. A recipe from the book fits when one of its ingredient lines names the contents of a container. Per day you see the dish and the containers it uses; **↻ Other** swaps in another dish, **Remove** drops the day, **Accept** puts everything into the meal plan (with thaw reminders and missing ingredients as usual).

**Freezer first**: frozen food keeps safely, but its best quality ends. Frozen containers within the last weeks of their best quality (setting *Freezer first: weeks before the end of best quality*, 6 by default, 0 = off) are planned too – after what expires within a week in the fridge, before long-life food – and shown with 🧊. Frozen food far from that date is not suggested, so nothing is thawed at random. Recipe ideas get the same containers, marked *frozen, use soon*. Accepting a day brings the usual thaw reminder the day before.

## Fill the week by rules

Since 7.4 (Block 89) **🧩 Fill the week** (Recipes → Week plan) fills the free days of the next week **from your own recipes – without any AI**. Rules per weekday: **🥕 vegetarian**, **🌱 vegan**, **🐟 fish**, **🥩 meat**, **⚡ quick** (at most 30 minutes) or an own **#tag**. Larder recognises fish and meat from the ingredients (*minced beef*, *salmon fillet*; a dash of *fish sauce* does not count), a recipe with neither counts as vegetarian; the *Diet* ticks count too. **Own tags** (*Pasta*, *Kids*, *Guests*) are given to a recipe when editing it, in the field **Tags**. Also:

- **Use what expires first:** recipes that use up something expiring soon go to a day on which it is still good.
- **No repeat within … days** (default 14, 0 = off) – dishes already in the plan or on recently count too.
- **Prefer seasonal** – recipes with ingredients from the [seasonal calendar](#seasonal-calendar).
- **Meal**, if you have several (default the last one, usually dinner).

Days with a rule are filled first (*Friday fish* gets the fish recipe, even if Tuesday would also have fitted). The **preview** shows the dish per day with a choice (up to five alternatives or *leave free*), what it uses up and what is in season; days without a fitting recipe are listed below with the reason. **Take over n days** plans them. The rules are saved.

## Seasonal calendar

Since 7.4 Larder knows when regional fruit and vegetables (**Germany, Austria, Switzerland**) are in season – fresh from the field or from storage, following the seasonal calendars of the German consumer advice centres and the BZfE. **More → 🌱 Seasonal calendar** shows *Now in December: kale, Brussels sprouts, …* and the whole list; **Months** changes it, **＋ Own entry** adds something (e.g. *Jerusalem artichoke*), **Remove** takes something out, and everything can be reset to Larder's list. What is in season now is marked on the **shopping list** with *🌱 in season*, in the **recipe book** with *🌱 in season: pumpkin*, the **AI recipe ideas** get the list as a suggestion for fresh ingredients, and **Fill the week** prefers such recipes. Processed food does not count (*apple juice*, *tomato paste*).
