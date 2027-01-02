# Notifications

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/notifications.md)

The quickest way: **More → 🔔 Notifications**, choose your phone, switch on **⏰ Daily reminder**, done ([more about it](#without-a-blueprint)). All other messages are set up there with a few taps. A single product needs no blueprint either: [tell me when it runs low](#a-single-product).

<!-- toc -->
- **[Notifications: which blueprint for what?](#notifications-which-blueprint-for-what)**
- **[Three for almost everything](#three-for-almost-everything)**
- **[Daily summary](#daily-summary)**: [Without a blueprint](#without-a-blueprint) · [With the blueprint](#with-the-blueprint) · [Only to the person it concerns](#only-to-the-person-it-concerns)
- **[Running low and recalls](#running-low-and-recalls)**: [A single product](#a-single-product)
- **[Opened items](#opened-items)**
- **[Rescue list of the week](#rescue-list-of-the-week)**
- **[Medicines expiring](#medicines-expiring)**
- **[At the fridge and the compartments](#at-the-fridge-and-the-compartments)**
- **[Shopping, putting away, door and morning](#shopping-putting-away-door-and-morning)**
- **[Too warm and power cut](#too-warm-and-power-cut)**
- **[Weekly review](#weekly-review)**
- **[Monthly report](#monthly-report)**
- **[Year review](#year-review)**
- **[Best-before dates in your calendar](#best-before-dates-in-your-calendar)**
<!-- /toc -->

## Notifications: which blueprint for what?

<p align="center"><img src="../images/dashboard-notify-en.png" width="250" alt="Notifications"></p>

| Blueprint | Sends |
|---|---|
| [Daily summary](#daily-summary) (simple form since 7.63 [without a blueprint](#without-a-blueprint)) | what expires soon, optionally one push per entry with the buttons **Used up · Thrown away · Best-before +2 days · On the list** (and **🧊 Freeze** for what keeps in the freezer), recipe ideas, voice output |
| **[Alerts](#three-for-almost-everything)** | everything Larder reports by itself: running low, recalls, batteries, rechargeables, changes, budget, stocktake, too warm; a switch for each (since 7.47) |
| **[What ends soon](#three-for-almost-everything)** | medicines, vouchers, warranties and, if you like, opened food in one message (since 7.47) |
| **[Reviews](#three-for-almost-everything)** | week, month and year (since 7.47) |
| [Weekly review](#weekly-review) | last week eaten / thrown away (value), next week's expiring food, a recipe idea |
| [Opened items](#opened-items) | once a week everything opened that runs out soon, with how long ago it was opened |
| [Delivery day](shopping.md#online-order) | on the delivery day of your online order, with **Put away** |
| [Shopping started](shopping.md#shopping-together) | *Yan is at Rewe – anything missing?* when someone taps **📣 I am going shopping** |
| [Reminder at the store](shopping.md#shopping-together) | on entering the zone of a store, what is still open there |
| [Rescue list of the week](#rescue-list-of-the-week) | once a week what has to go this week and is not planned, with **Into the meal plan** |
| [What's for dinner today?](meal-plan.md#meal-plan) | in the afternoon today's planned dish, what is missing or still has to thaw, with **Cooked** and **Tomorrow** |
| [Monthly report](#monthly-report) | the previous month compared with the month before |
| [Year review](#year-review) | on 1 January the year before: eaten, rescued, thrown away |
| [Medicines expiring](#medicines-expiring) | medicines, dated household items and vouchers on chosen weekdays |
| [Running low and recalls](#running-low-and-recalls) | running low, recall warnings, replacement due |
| [Batteries & rechargeables](household.md#batteries--rechargeables) | when a device runs low on batteries or a rechargeable needs charging |
| [Stocktake of the week](stocktake.md#stocktake) | on Saturdays the compartment checked longest ago, with **Start stocktake** |
| [At the fridge and the compartments](#at-the-fridge-and-the-compartments) | an announcement when the fridge door opens and something expires today; what is in a scanned compartment |
| [Too warm and power cut](#too-warm-and-power-cut) | when the freezer or fridge is too warm and when it is cold again (since 7.40) |
| [Cooking timer](recipes.md#cooking-mode) | an announcement or push when a timer of the cooking mode is done |
| [Offers you need](shopping.md#offers) | a push when something on the list, running low or bought often is on offer (since 7.11) |
| [Take by tag or QR code](scanning.md#take-one-by-tag) | asks on the phone that scanned *Take 1× toilet paper?* and takes it out (since 7.13) |
| [Appliance books itself](automations.md#for-every-area) | books a fixed amount as soon as an appliance is done, with a push and **↩ Undo** if you like (since 7.23) |
| [Appliances and warranties](appliances.md) | appliances whose warranty ends soon, on the chosen weekdays (since 7.34) |
| [Monthly budget](dashboard.md#statistics) | when the spending of the month gets close to the budget or goes over it (since 7.19) |
| [After cooking](recipes.md#cooking-mode) | some time after *Cooked* a reminder (dishwasher) or an action of your own (since 7.17) |
| [Morning announcement](#shopping-putting-away-door-and-morning) | a speaker says what is for dinner, what is missing or has to thaw and what expires (since 7.47) |
| [Shopping done](#shopping-putting-away-door-and-morning) | *Anna was at Rewe: 12 items. Still open: 3.*, with **Put away** (since 7.47) |
| [Put away](#shopping-putting-away-door-and-morning) | one message with everything new, if you like only for one place or only without a date (since 7.47) |
| [Door open too long](#shopping-putting-away-door-and-morning) | when the fridge door stays open, with the temperature if you like (since 7.47) |
| [Print label](scanning.md#print-a-label-right-away) | no message: hands new labels to your label printer (since 7.44) |

Besides that, the scanning phone gets a notification after an NFC scan (setting *NFC: notify the phone*), and the [overview sensors](reference.md#overview-sensors) work in your own automations.

## Three for almost everything

Since 7.47 four automations are enough for most notifications: the daily summary and these three. Import once, enter your phone, done. Switch off what you do not want.

| Blueprint | Contains | Replaces |
|---|---|---|
| **Larder – alerts** | running low, recalls, batteries, rechargeables, changes, monthly budget, stocktake of the week, too warm | [Running low and recalls](#running-low-and-recalls), batteries & rechargeables, budget, stocktake, [Too warm](#too-warm-and-power-cut) |
| **Larder – what ends soon** | medicines and household, vouchers, warranties, optionally opened food; on the chosen weekdays | [Medicines expiring](#medicines-expiring), warranties |
| **Larder – reviews** | week (chosen day), month (on its first day), year (1 January), optionally with a recipe idea and voice output | [Weekly review](#weekly-review), [Monthly report](#monthly-report), [Year review](#year-review) |

[![Import alerts](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Falerts.yaml) [![Import what ends soon](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fending_soon.yaml) [![Import reviews](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Freviews.yaml)

**You already use the single ones?** Then there is nothing to do, they go on unchanged. If you want to change over, switch the old automations off, or some messages come twice. Single blueprints are still worth it when topics should go to different phones, for texts of your own and for the announcement when it is *too warm*. Run by hand, all three send a message as a test.

## Daily summary

### Without a blueprint

Since 7.63, for everyone in the household, also without administrator rights:

1. Open **More → 🔔 Notifications** and choose your phone.
2. Tick **⏰ Daily reminder** and choose the time. It is saved right away.
3. **🧪 Try it now** sends the message at once.

It names what expires soon, what has expired and what has to thaw, with buttons to the recipes and the dashboard. With nothing to say, there is no message. How many days ahead count is in the settings under *Expiring soon*. Was Home Assistant off at the chosen time, the message follows up to three hours later.

During an entered [holiday](stock.md#holiday) it waits. Untick it to switch it off. Each phone has a time of its own, ten phones at most.

If you already have an automation made from the blueprint below, Larder names it here, so that the message does not come twice. Larder cannot see whether it reaches your phone.

### With the blueprint

The blueprint can do more: speakers, motion sensors, recipe ideas, a push per entry with buttons, or only to the person it concerns. The included blueprint sends a **daily summary** of what expires soon. Nothing is sent when nothing expires. Expired containers are named with their container and the note **should be emptied**, so you know which one to clear out. Closed cans, jars and dry goods say *often still good – check it* instead ([why](best-before.md#best-before-is-no-throw-away-date)). Containers to [thaw for a planned dish](meal-plan.md#meal-plan) come first, with a **Thawed** button. Re-import the blueprint to get that button.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fexpiry_notification.yaml)

| Option | What it does |
|---|---|
| **Push notification** | One or more notify actions, separated by commas (`notify.mobile_app_your_iphone, notify.mobile_app_partner`), or a notify group. Empty for voice only. |
| **Buttons in the push** | **Recipes** opens the recipe page of the dashboard, **Dashboard** opens Larder. Tapping the notification itself opens the dashboard as well. |
| **One push per entry with buttons** | Instead of one summary, a push for each expiring entry (at most the number you choose, the rest is counted in a last push) with the buttons **Used up · Thrown away · Best-before +2 days · On the list**. Tapping one does it right away, without opening the app: a pack is one less, a container is emptied (with the answer in the history), the date moves two days, or the product goes onto its shopping list. Android shows the first three buttons. |
| **Voice output** | Notify actions that read the summary out loud, for example `notify.alexa_media_kitchen` (Alexa Media Player) or a group of speakers. The spoken text is made for listening: "Salmon expires today. Gouda expires tomorrow. Pizza in Box 3 has expired and should be emptied." (at most six containers, the rest is counted). With recipe ideas it adds "Idea: …". |
| **Voice options** | Extra data for the voice action. Alexa Media Player needs the type, for example `type: announce` (with chime) or `type: tts`. |
| **Speak only when someone is home** | Persons, groups or zones; the voice output is skipped when nobody is home. The push is always sent. |
| **Time** and **motion sensors** | Without motion sensors the summary is sent at the time. With motion sensors (for example the kitchen) it is sent at the **first motion after that time**, once per day, and at the **latest time** at the latest if nobody came by. |
| **Days ahead**, **include expired**, **add recipe ideas** | How many days ahead, whether expired items are included, and whether the AI adds recipe ideas. Recipe ideas need the *AI Task* integration; if the AI fails, the message is still sent. |

**Setting it up:** **More → 🔔 Notifications** in the dashboard shows under **More messages** the name of your phone to enter (`notify.mobile_app_…`), sends a test message and imports every blueprint with one tap. Only administrators can import blueprints; everyone else sees at the top what they can do themselves (daily reminder, test message, 👁 watch a product) and **📨 Ask an admin** next to each blueprint – it shares (the phone's share menu) or copies a ready-made message with the import link and their own phone.

**Your own automation:** the service `larder.get_expiring` returns the same data for your own automations:

```yaml
action: larder.get_expiring
data:
  days: 3               # containers expiring within 3 days (default: "Expiring soon" from the settings)
  include_expired: true
response_variable: result
# result.count, result.expired, result.summary (text with bullets for a push),
# result.speech (sentences to read out), result.labels (button titles), result.thaw, result.start (since 7.50: start in time),
# result.items (name, content, quantity, unit, area, best_before, days_left, status,
#   line: the text of one entry, actions: its buttons for a push)
```

The buttons work in your own automations too: put `result.items[i].actions` into `data.actions` of a push to the Home Assistant app. Larder listens for the event `mobile_app_notification_action` with the actions `LARDER_EATEN_<id>`, `LARDER_THROWN_<id>`, `LARDER_PLUS2_<id>` and `LARDER_SHOP_<id>` and fires `larder_notification_action_done` afterwards. Since 7.23 *Used up* or *Thrown away* belongs to the person whose phone it was, and the event brings an **↩ Undo** button for the next push in `undo_action`.

`larder.suggest_recipes` also returns `speech` ("Idea: …"). For your own dashboards there is the sensor **Days until best before** on every container.

**Short version.** The blueprints *daily summary*, *weekly review*, *monthly report*, *opened items* and *medicines expiring* have the option **Short version**: one short line per entry, only what and when (*• Salmon: tomorrow*), without container, amount and place. The services return it as `summary_short` (entries of `get_expiring` as `line_short`).

**Freezer.** Frozen food stays safe; the date of a container in the freezer is the end of its **best quality**. Past it, the summary says *past its best quality for 10 days, use it soon* instead of *expired, should be emptied* (entries carry `frozen: true`), and the dashboard shows *quality ↓* in orange instead of red.

### Only to the person it concerns

Since 7.45, with the feature [Several people](good-to-know.md#several-people): switch on **Only the person it concerns** in the blueprint *daily summary* or *opened items* (import the blueprint again once for this).

- What is **known** goes only to the phone of the person who put it away. If two did, both hear of it.
- What is **unknown** goes to everybody under *Push notification*, as before. The same holds when a person has no phone: nothing gets lost.
- **Which phone?** Larder takes the phone that is entered as a tracker of the person in Home Assistant and has the app. Choose another one under **More → 👥 People**.
- The thaw reminder, recipe ideas and voice output stay for everybody.

For your own automations: `larder.get_expiring` with `targets` (a list of notify actions) also answers with `pushes`, per phone with `target`, `everyone`, `count`, `items`, `summary` and `summary_short`.

## Running low and recalls

The blueprint sends a push when a product will soon [run low](stock.md#stock) and when a [recall warning](stock.md#recall-warnings) matches something in stock; both can be switched on or off. It can also remind you when a household item is [due for replacement](household.md#household-items) (event `larder_replace_due` with `name`, `due`, `weeks`, `title`, `message`; also `key`, `months`, `due_by` and `url` – and with the button **🔁 Changed** in the push, see [Changes](household.md#changes)). Tapping it opens the Larder start page. The events `larder_running_low` (`name`, `count`, `min`, `lasts_days`, `message`) and `larder_recall` (`title`, `reason`, `link`, `products`, `places`, `message`) work for your own automations too. Running the automation by hand sends a test notification.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fstock_alerts.yaml)

### A single product

**🔔 Tell me when it runs low** (since 7.55): open a product (🔍 Search → tap it → **📦 Product & history**, or its name in the stock view) and tick your phone. Larder sends the push itself, without an automation and without an administrator:

- when there is less than the minimum stock; without a minimum, when only one is left,
- or when by consumption it lasts at most the *days until the next shopping trip*.

It comes once, and again only after there was enough in between. **More → 🔔 Notifications → Single products** shows what is chosen. If you also get *Running low* from the blueprint **Alerts**, you may hear about such a product twice. For automations there is the event `larder_low_alert`.

## Opened items

The blueprint **Larder – opened items** sends once a week (Saturday 10:00 by default) a push with everything **opened** that has to be used up within the next days (7 by default): how long ago it was opened and when it runs out, e.g. *Mayonnaise (1 piece, opened 8 weeks ago, fridge): in 5 days*. Unopened food is left out (that is what the daily summary is for); nothing is sent when nothing opened runs out.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fopened_reminder.yaml)

## Rescue list of the week

The blueprint **Larder – rescue list of the week** sends once a week (Sunday 17:00 by default) a short push with everything that has to go this week and is not planned yet: what expires within 7 days, and frozen food in the last weeks of its best quality ([Freezer first](meal-plan.md#week-suggestion)). The button **Into the meal plan** opens the week suggestion. **More → ♻️ Rescue this week** shows the same list in the dashboard, with **🧊 Freeze** for what keeps in the freezer. The service `larder.get_rescue_list` returns `count`, `items`, `title`, `summary`, `summary_short`, `button` and `url`.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Frescue_list.yaml)

**Freeze instead of throwing away**: something in the fridge that expires within 2 days and keeps in the freezer (the table has a freezer value) gets **🧊 Freeze** as a button in the daily summary's push per entry and in the rescue list. A tap moves it to the freezer place and gives it the freezer date of the table, counted from today.

## Medicines expiring

Medicines and household items with a date (e.g. sunscreen) warn much earlier than food (60 days by default) and are therefore not part of the daily summary. A blueprint of their own reminds you on the weekdays you choose (e.g. every Monday at 9:00): push to one or more phones and, optionally, read out on Alexa (Alexa Media Player, e.g. `notify.alexa_media_kitchen` with `type: announce`). Expired ones are named with *dispose of it*. It also names [vouchers](household.md#vouchers) that expire soon, with their value (switch *Include vouchers*; expired vouchers are never named). Nothing is sent when nothing is due; running it by hand sends it anyway, as a test.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmedicine_reminder.yaml)

For your own automations: `larder.get_expiring_medicines` (optional `days`, `include_expired`, `include_vouchers`, since 7.47 `include_medicines`) returns `count`, `expired`, `items`, `summary` and `speech`.

## At the fridge and the compartments

Two blueprints: **fridge door reminder** – when the fridge door opens (a contact sensor) and something expires today or has expired, a speaker says *Please use up first: salmon, gouda* (optionally only for one place, at most once every few hours). **Say what is in a compartment** – when the NFC tag or QR label of a [compartment](scanning.md#compartments) is scanned, a speaker says what is in it (*Freezer · Drawer 2: salmon, peas*); optionally only for some compartments.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Ffridge_door.yaml) [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fcompartment_announce.yaml)

## Shopping, putting away, door and morning

Four blueprints, all since 7.47:

- **Shopping done** (`shopping_done`): when someone taps **🏁 Shopping done**, *Anna was at Rewe: 12 items, 34.50 €. Still open: 3.* comes with the button **Put away**. Enter whose phone it is under *Not when this person was shopping*, then your own shopping is not reported to you. Actions of your own work as well.
- **Put away** (`put_away`): two minutes after the last thing one message with everything new, not one per pack. If you like only for some places or only what has no best-before date yet. *Leisure / Hobby* is only included when you switch it on.
- **Door open too long** (`door_open`): a push or an announcement when the door contact is open longer than the chosen time, with the temperature if you choose a sensor. Three times at most, until the door is closed.
- **Morning announcement** (`morning_briefing`): *Good morning. Today there is lasagne. Still missing for it: cheese. Salmon expires today.* On the chosen days and only when someone is home. It stays silent when there is nothing to say.

[![Import shopping done](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fshopping_done.yaml) [![Import put away](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fput_away.yaml) [![Import door open too long](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fdoor_open.yaml) [![Import morning announcement](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmorning_briefing.yaml)

## Too warm and power cut

Since 7.40. All you need is a temperature sensor in the freezer or fridge, entered under *Settings → Areas → area → temperature sensor*. Without a sensor nothing changes.

- **Start page:** a place that is too warm for too long is at the very top, with temperature and duration. The limits are listed under [temperature warning](reference.md#repairs).
- **What to do now?** shows everything in there: *better throw away*, *cook or use today*, *can stay*. Tick and throw away or move several at once; nothing is booked before a question. Throwing away can be undone.
- **Cold again?** The hint stays with the highest temperature until you tap **Done**, for 14 days at most.
- **After a power cut** Home Assistant was usually off itself. When more than 30 minutes are missing, Larder asks whether the power was out and shows the temperature before and after. If Home Assistant was stopped properly (restart, update), Larder only asks from two hours on.
- **Silent sensor:** when a sensor is *unavailable* for an hour or says nothing at all for twelve hours, Larder says so. It does not assume that it is cold.
- **Push:** the blueprint reports *too warm* and *cold again*, if you like also when the phone is silent.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Ftemperature_alert.yaml)

**What Larder goes by.** Where the sources differ, the stricter one counts:

| Place | Rule |
|---|---|
| Fridge | Perishable food that was too warm for more than 2 hours (above 7 °C, in the 0 °C drawer above 5 °C): better throw away. Hard cheese, butter, mustard, jam, whole fruit and vegetables can stay. |
| Freezer up to −5 °C | still frozen solid, can stay |
| up to 0 °C | softened, use it soon; throw away softened ice cream |
| above | cook raw meat and fish through today, then it may be frozen again; use everything else today |
| above 4 °C for more than 2 hours | meat, fish, dairy and ready-made food: better throw away; vegetables after 6 hours |

What Larder does not know is rated strictly. For medicines it advises asking the pharmacy.

> **This is a hint, not an all-clear.** The sensor measures the air, not the food. If something smells, sticks or looks different: throw it away, do not taste it. When in doubt, throw it out.

Sources (as of 27 December 2026): [foodsafety.gov](https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage) (USDA, FDA, CDC), [CDC](https://www.cdc.gov/food-safety/foods/keep-food-safe-after-emergency.html), [BfR](https://www.bfr.bund.de/fragen-und-antworten/thema/korrektes-kuehlen-von-lebensmitteln-im-privathaushalt/).

## Weekly review

A blueprint sends a **weekly review** on the day and time you choose (Sunday 18:00 by default): eaten and thrown away in the last 7 days, about how much the thrown-away food was worth, what expires in the next 7 days and, optionally, a recipe idea for it (AI Task). As a push and optionally read out loud. The service `larder.get_weekly_review` returns the same (`eaten`, `thrown`, `thrown_value`, `thrown_items`, `expiring`, `title`, `summary`, `speech`).

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fweekly_review.yaml)

## Monthly report

The blueprint sends a **monthly report** for the previous month on the day you choose: containers filled and emptied, eaten and thrown away, the share thrown away compared with the month before, what was thrown away most and – for packs with a price – about how many euros. As a push (tapping it opens the statistics) and optionally read out loud. Nothing is sent for a month without activity. The same report is at the top of the [statistics](dashboard.md#statistics) and comes from the service `larder.get_monthly_report` (`month`: `YYYY-MM`, default the previous month).

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fmonthly_report.yaml)

## Year review

<p align="center"><img src="../images/dashboard-year-en.png" width="250" alt="Year review"></p>

A blueprint sends the **year review** for the year before on **1 January**: eaten, **rescued** (eaten, cooked or frozen in the last days before the date) and thrown away – count and value –, what was eaten and thrown away most and the share thrown away compared with the year before. As a push and optionally read out loud. The same review is in the [statistics](dashboard.md#statistics) under the period **📅 Year review** and comes from the action `larder.get_year_review` (`year` optional; without: in January the year before, otherwise the current year). The monthly report and the weekly review also mention what was rescued and how the month compares with the **🎯 goal** (setting *Goal: thrown away below … %*).

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fyear_review.yaml)

## Best-before dates in your calendar

Under Settings → Devices & services → **Larder** → **Configure** you can pick an existing **calendar** (Google, *Local Calendar* …). Every container then gets an all-day event "Best before: Pizza" on its best-before date. The event is created when a date is set, moved when the date or the contents change, and deleted when the date is cleared, the container is emptied or removed, or you pick another calendar. Your own events are recognised by a tag in the description and never touched otherwise.

**Clean-up.** On every start and whenever you save the settings, Larder checks the whole calendar, keeps exactly one event per container and removes duplicates. The service `larder.rebuild_calendar` does the same on demand and also removes events of containers that no longer exist. With `include_unmarked: true` it additionally removes events titled "Best before: …" / "MHD: …" that carry no Larder tag (for calendars that drop the description) and creates them anew.

The calendar must be able to create **and** delete events. Read-only calendars (for example an iCal link) cannot be used and are rejected when you save the settings; the *Local Calendar* integration is a good choice if you have no other one. **CalDAV** (iCloud, Nextcloud …) is not supported: Home Assistant's CalDAV calendar can only create events. Events from before 4.10.3 stay there; delete them if you like.
