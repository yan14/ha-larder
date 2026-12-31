# Larder by voice

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/voice.md)

Ask, add and cook by voice: with Assist or Alexa.

<!-- toc -->
- **[Setting it up](#setting-it-up)**
- **[What you can say](#what-you-can-say)**
- **[Follow-up questions on Voice PE and other satellites](#follow-up-questions-on-voice-pe-and-other-satellites)**
<!-- /toc -->

Since 7.0 you ask and book by voice – with Assist in the Home Assistant app, on the watch, with Voice PE or an AI assistant. Everything you need is in the dashboard under **More → 🗣 By voice**: example sentences, one-tap import and a field to try it out.

## Setting it up

- **Assist** (built-in voice assistant): import the blueprint **Larder by voice** once and create an automation from it (administrators, **More → 🗣 By voice**). It brings the sentences in English, German, French and Dutch.

  [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fvoice.yaml)
- **AI assistant:** an AI conversation agent (OpenAI, Anthropic, Google, Ollama …) with *Assist* control knows Larder without any setup and understands free phrasing too.
- **Alexa and other speakers:** fixed questions (*What expires soon?*, *What shall I cook today?*, *What is running low?*, *What is on the shopping list?*) through the script blueprint **Larder answers on a speaker**: an Alexa routine with your phrase starts the script, the Echo says the answer (via Alexa Media Player or any TTS). An Alexa routine cannot pass product names – *Where is the ketchup?* only works with Assist or a custom Alexa skill.

  [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fscript%2Flarder%2Fspeaker_answer.yaml)

After an update with new sentences, import the blueprint **Larder by voice** again (choose *Overwrite* on import – the automation stays).

## What you can say

| You say | Larder answers |
|---|---|
| *Do we have milk?* | *Yes, Milk: 3 – 2 in Kitchen, Fridge and 1 in Basement. The first one expires in 2 days.* |
| *Where is the ketchup?* | *Ketchup: 2 in Basement, Shelf and 1 in Kitchen, Door (opened).* |
| *What expires soon?* · *What is in box 3?* | the same as the daily summary · contents and best-before date |
| *What shall I cook today?* | today's meal plan, else a recipe that fits the stock, else what has to go soon |
| *How much did we rescue this month?* / *What is our streak?* | rescue rate of the month and how long nothing was thrown away (since 7.12) |
| *How many calories does the lasagne have per portion?* | energy and protein per portion of a recipe from the book (since 7.12) |
| *How much flour is left?* | the amount in g/ml – opened packs with what is left, *one opened pack and one full* (since 7.15, [Fill level and weights](stock.md#fill-level-and-weights)) |
| *What is on offer that we need?* / *Is butter on offer?* | offers of the offer sensors for the list, things running low and bought often (since 7.11) |
| *What can I cook from Mealie?* | the Mealie recipe that uses most of what expires soon (since 7.10, with the Mealie integration) |
| *What is running low?* · *What is on the shopping list?* | below the minimum stock · the open items |
| *I ate the yoghurt.* · *The salad is bad.* | *Okay, Yoghurt is booked out. 2 left.* (used up or thrown away) |
| *I opened the ketchup.* | shortens the date like **Opened** in the dashboard |
| *Put butter on the shopping list.* · *Fill box 3 with chili.* | onto the right list (with the brand) · container filled, date estimated |
| *Next step* · *How much flour do I need?* · *Cooking timer 10 minutes for pasta* | in the [cooking mode](recipes.md#cooking-mode) (since 7.1) |
| *I ate 2 yoghurts* · *200 grams of flour used up* · *half of the chili* | amounts and number words (*two*, *box three*); half a container stays as it is (since 7.2) |
| *I bought milk* · *Put 2 packs of pasta in the basement* | put away like **📥 Put away** – at the usual place or the one said, ticks off the shopping list; new things are under *Recently put away* (since 7.2) |
| *What do we have in the fridge?* · *What is stored in the basement shelf?* | the contents of a place or compartment, what expires first first (since 7.2) |
| *I froze the chili* · *I took the minced meat out to thaw* | like **🧊 Freeze** or **Thawed** in the dashboard (since 7.2) |
| *How long does opened cream keep?* · *How long does minced meat keep in the fridge?* | from the shelf-life table, without AI (since 7.2) |
| *Undo that* | takes back your last booking by voice of the last 10 minutes – only your own (since 7.2) |
| *What is here?* · *What expires here?* · *Put the butter here* | "here" is the place of the speaker (Voice PE or a satellite with a place); bookings prefer what is in that place (since 7.5) |
| *What's for dinner tomorrow?* · *What are we eating on Friday?* · *What is planned this week?* | from the [meal plan](meal-plan.md#meal-plan) (since 7.6) |
| *Plan lasagne for Friday* · *Move the curry to tomorrow* | a recipe of the book (or just the name) for the day; if the day is taken it is added and the satellite asks *Drop pizza?* (since 7.6) |
| *We cooked* · *I cooked the lasagne* | like **✓ Cooked** on today's dish (since 7.6) |
| *Fill the week* | like [Fill the week](meal-plan.md#fill-the-week-by-rules) with your rules, without the preview (since 7.6) |
| *What do we need at Aldi?* · *What do I need for Friday?* | the shopping list for one shop in its order; what the day's dishes need and is not in stock – onto the shopping list on request (since 7.6) |
| *Milk is in the cart* | like *I bought milk*: ticked off and put away (since 7.6) |
| *Water filter changed* · *Batteries of the remote replaced* · *Drill battery charged* | like the dialog [Batteries, rechargeables & changes](household.md#batteries--rechargeables) – the batteries come out of the stock (since 7.6) |
| *Which batteries does the smoke detector need?* · *How many AA batteries do we have?* | type, number and stock; which devices need them (since 7.6) |

## Follow-up questions on Voice PE and other satellites

If the satellite can start a conversation (Voice PE, ESPHome satellites …), Larder asks right after its answer and listens for *yes*/*no* or a name:

- *That was the last one.* → **Onto the shopping list?** – *Yes* puts it there.
- *There are several ketchup.* → **Which one: Curry Ketchup or Heinz Ketchup?** – *Heinz* books it (with the amount said).
- *From the stock, lasagne fits …* → **Plan it for today?** – *Yes* plans it for today.

On the phone, the watch and Alexa it stays one sentence. AI assistants get the question at the end of the answer and simply carry on.

**Like the dashboard:** Larder books opened packs first, then the earliest best-before date; a group (*Milk*) counts all its products. If a name fits several products (*Heinz Ketchup*, *Curry Ketchup*), Larder asks back instead of guessing. Every booking is in the [journal](dashboard.md#journal) as *🗣 by voice* with the person and can be undone there.

For your own automations: the action `larder.voice` (`intent`, `product`, `container`, `content`, `language`) returns the sentence to say as `speech`.
