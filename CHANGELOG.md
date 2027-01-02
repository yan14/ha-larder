# Changelog

Release notes for every version, newest first. They are also used as the text of the GitHub releases
(the workflow `release.yml` takes the section of the version in `manifest.json`).

## 7.64.0

Block 149: holiday (#518).

- **🧳 Holiday:** under *More → Holiday* enter from when you are away and when you are back. Everyone in the household can do this. Nothing changes for anyone who enters no period.
- **Before:** everything that expires until you are back, with *Used up*, *Freeze* and *Take along*, and recipes of your recipe book that use it up.
- **Meanwhile:** reminders about dates, *Running low*, recurring purchases, buying again automatically, replacing and stocktakes wait. Recall warnings and “too warm” are still reported.
- **Afterwards:** what has expired, and what the first days need, with one tap onto the shopping list. Enter once what you always need, such as milk and bread.
- **Right consumption:** days away do not count, so that *lasts … more days* is right afterwards. A past holiday can be entered, too.
- **Blueprints:** to keep quiet on holiday as well, import *expiring food*, *medicines*, *opened items*, *ending soon* and *morning briefing* once again. `larder.get_expiring` and `larder.get_expiring_medicines` additionally answer with `away` while you are away.

## 7.63.1

- **🗄 Compartment suggestions in *Just put away*:** below the field are the compartments of the chosen place, the one where this product is or was last time first. Nothing is filled in until you tap it. When you choose another place, a compartment that is not used there is cleared.

## 7.63.0

Block 148: easier to set up (#517).

- **⏰ Daily reminder without a blueprint:** under *More → Notifications* choose your phone and a time, done. Every day you get what expires soon or has to thaw; with nothing to say, there is no message. Everyone in the household can do this, with a test message and off again with one tap. The blueprint stays for speakers, motion sensors and recipe ideas, and Larder names an automation that already sends the same.
- **Product page:** days after opening, own storage time, group and contents per piece are folded under *Rarely used*. What is set stands in that line.
- **🔒 For administrators only:** without administrator rights, *More*, its search, *＋* and *＋ Recipe* now say what is reserved instead of finding nothing.
- **🏠 Always have it at home:** when the search finds nothing, one tap sets a minimum for the product, and it goes on the shopping list. The same buttons appear when only a recipe matches.
- **The search word goes along** when you look under *Leisure*.
- **Clearer words:** *Larder label* is now *Kind of place*, and the remembered *estimates* are called *shelf lives*.

## 7.62.0

Block 147: cooking made easier (#516).

- **✅ Fits the stock** now names what is there, not only how much, and says when something is only there past its date. Recipes of which nothing is there are folded instead of filling the page.
- **⏱ Up to 30 minutes:** a button above the recipe book; other times are next to the devices and tins.
- **↔ A suggestion for what is missing:** no egg? *Apple sauce, 60 g per egg.* For ten common ingredients, at *Cooked*, *What is missing?*, in the cooking mode and for your own substitutes.
- **🌡 Thermometer for every dish,** not only with meat.
- **Servings of the meal plan** are used in the cooking mode and at *Cooked*. Before, *Cooked* could take the amounts of the original recipe after cooking for more people.
- **Timers:** *Cooked* asks before it ends a dish whose timer is still running, and *Continue cooking* shows the time left on every page.
- **🍲 Batch cooking** suggests containers for portions and grams, too, and the larger container gets more.
- **⚠ Past its date** is shown when you plan a dish, also when the date runs out by that day.
- **Fixed:** boiled eggs are no longer taken for raw ones, and *1 Ei* in a German recipe is found in stock. The ✓ at the ingredients of a recipe now says the same as *What is missing?*.

## 7.61.0

Block 146: shopping and putting away (#515).

- **📍 A place for each row:** when you add several things by hand, each row can go to a place and compartment of its own. If Larder knows where the product was last time, that is filled in. The place at the bottom stays the one for all others.
- **🏬 Always buy it at this shop:** choose the shop of a product at its item on the list or on its page. At other shops it is folded away at the end. *Get it at another shop* now only lasts until it is ticked off.
- **🛒 Already in the trolley:** something that is not on the list goes into stock without scanning, with *Undo*. If it is on the list after all, it is ticked off there.
- **2 butter** typed onto the list means two packs of butter, and the message says so. This also works when you paste several lines. Sizes like *500 g mince* or *2 l milk* stay as they are.
- **💶 Left of the budget:** with a monthly budget, the shopping page, the start page and the statistics say how much is left.
- **Nothing hidden without a word:** with a shop chosen, a line says how many items are not sold there, or that all of them are shown.
- **New list:** the settings of the shopping lists say where to create one, with a button that goes there.

## 7.60.1

- **Fixed:** the repair hints *filled containers without a best-before date* and *containers expired more than 7 days ago* no longer name what is in *Genuss / Hobby* (tobacco, wine, spirits). What is lent out is left out, too.
- **Fixed:** things in *Genuss / Hobby* are no longer taken for food because of their name. *040 Hamburg* is no ham and *ByCandy* no chocolate. The icon now comes from the name or the place (💨 shisha and tobacco, 🍷 wine, 🍺 beer, 🥃 spirits, 🧵 filament), else it is 📦. On the shopping list they are under *Other* instead of meat or sweets, unless you chose a section.
- **Fixed:** packs kept in grams or millilitres show *185.6 g* instead of *185.6×* on the tiles and in the search.
- **Fixed:** *Hamburg* and other words that only begin with *ham* are no ham elsewhere either.

## 7.60.0

Block 145: lend containers and appliances (#514).

- **🤝 Lent out:** *Box 5 is at grandma's.* Note to whom, since when and, if you like, back by when. For a container use *🤝 Lend* on its card, for an appliance the button on its page, and for everything, also empty containers, **More → 🤝 Lent out**.
- **Shown everywhere:** on the tile, in the list, on the appliance and in the search, which finds *grandma*, too.
- **Back with one tap or a scan:** an empty container is back as soon as you scan it. If something was in it, Larder asks whether it comes back empty. *↩ Undo* takes it back, and filling a container again also means it is back.
- **No stock meanwhile:** what is lent out is not suggested for recipes, does not remind you of its date and is left out of overviews and stocktakes. Recall warnings stay.
- **Overdue:** the start page says so from the day it is due. For automations there is the event `larder_lent_overdue`, and `calendar.larder` shows the day.

## 7.59.0

Block 144: better shopping and planning (#513). Everything new is optional; without it Larder works as before.

- **Fill up to:** next to *🎯 Minimum stock* there is now a target. *Below 2 → fill up to 6* puts *Milk (5×)* onto the shopping list when one is left. It also works for groups, for packs with several pieces and for *📦 Prepare an order*.
- **One stock for all planned dishes:** two dishes in the week plan that need the same 200 ml of cream no longer count it twice. The week plan says *⚠ Not enough for all dishes*, the shopping list for the week gets what is really missing, and *🛒 What is missing?* and *🍳 Cooked* name the other dish. Larder counts g, ml, pieces of a pack with a known number, and packs (*2 cans of tomatoes*); where it does not know the amount, nothing changes.
- **Ingredients to choose:** write *100 g ham | cheese | salami* on one line of a recipe (or *one of: ham, cheese, salami*). You choose with a tap on the recipe, when planning or when cooking; without a choice Larder takes what is in stock. The stock check, cost, cooking mode and shopping list follow the choice.

## 7.58.0

Block 143: four people who had never seen Larder tried it, and what stopped them is fixed (#512).

- **↩ Undo** is now in every message after taking something out: on the start page, with *📤 Take out*, after a barcode scan, and after *Move*.
- **Messages** no longer stay in the way: after a moment a tap anywhere else closes them. Planning a meal and saving a recipe now say that it worked.
- **🔔 Tell me when it runs low** stands at the top of a product and is linked from *🎯 Minimum stock*.
- **🏪 Section in the shop:** choose it right at an entry of the shopping list.
- **More → Find a function** also knows *undo*, *help*, *hide*, *reminder*, *cat*, *dearer* and other everyday words. New there: *💡 How Larder works* and *⚙ Set up the start page*. An old search is empty the next time.
- **Leftovers for the freezer** no longer get a date three days away; Larder estimates it as for other frozen food.
- **Recipe from text** also reads a recipe in one line, such as *Pancakes: 250 g flour, 3 eggs, 500 ml milk. Stir and bake.*
- **Thermometer:** the target from the recipe is suggested at every step, not only at the one that names it.
- **Fixed:** a dialog could open scrolled down, *Recently put away → ✏️* stuck out at the side, the recently used products gave no answer when something went wrong, a double full stop after moving a meal, the text for pets on the start page, and in German *weitere Orte* on the start page (now *Abschnitte*).

## 7.57.0

Block 142: clearer words (#511). Nothing works differently, only the names changed. Names you gave (*Box 5*), entities, services, events and blueprints stay as they are.

- **Place** instead of *Area*, as in *Place: fridge, compartment: drawer 2*. In Home Assistant itself it is still called *area*.
- **Products** instead of *Stock* for the page with everything by product.
- **How is it stored?** instead of *Storage kind*, **Widget, shortcut, NFC** instead of *Quick access*, **Amounts: ½ or 0.5** instead of *½ fractions*.
- **Cooking mode:** *Continue later* and *End cooking* instead of *Hide* and *Stop*.
- **German:** *Behälter* instead of *Dose* (a tin of beans is a pack), *Ort* instead of *Bereich*, *Produkte* instead of *Bestand*. **French:** *contenant* instead of *boîte*, *lieu* instead of *pièce*. **Dutch:** *plek* instead of *ruimte*.
- **Voice** understands the old words as well as the new ones. For *contenant* in French, import the voice blueprint again.
- A new container without a name of its own is named in your language, no longer always *Dose …*.

## 7.56.0

Block 141: everyone moves containers, and large text fits (#510).

- **📍 Move containers** is now open to everyone in the household, no longer only to administrators: on the card, with *☑ Select → Move*, with *Only move (stays empty)* and when you store leftovers.
- **Large text:** cards, loyalty cards, the household members, the estimates and the diagnosis no longer stick out at the side; long page titles are shortened instead of pushing the buttons away.
- **Label printing:** the preview no longer makes the dialog scroll sideways.

## 7.55.0

Block 140: set it where you need it, and a push for one product (#509).

- **🔔 Tell me when it runs low:** open a product and tick your phone. Larder sends the push itself, only for this product, once until there is enough again. Everyone in the household can do that; *More → 🔔 Notifications* lists what was chosen. For automations there is the new event `larder_low_alert`.
- **⚙ Settings on their page** (administrators, take effect at once, the dialog of the integration stays): *expiring soon* on the start page and in the view of the larder, *goal and budget* in the statistics, the *shopping lists* under *Shopping → ⋯ More*.
- **🎯 Minimum stock** right from the search result and from an item of the shopping list.
- **Week plan:** *📅 Another day* moves a dish to any day of the next two weeks.
- **⏰ Ready at …** in a recipe (*⋯ More*) says when to start, without planning it.
- **Own substitutes** also under *More → ↔ Own substitutes*; the same product twice joins one line.
- **Containers** have *Move* on their card like packs, and *Store leftovers* asks where the container goes (administrators). Its choices name size and place.
- **Shopping list:** says when something is on the list already.
- **Batteries:** the overview names where they are.
- **Export and import:** says how to back up everything.
- **Notifications:** set up in plain words, no blueprint knowledge needed.

## 7.54.0

Block 139: the pages are clear again, the list comes first (#508). No function was removed.

- **Start page:** everything that has to go soon is in one list at the top – food, household, medicines, vouchers and what is thawed. *To do* shows the first few and folds the rest.
- **📤 Take out** on the start page: search, scan or tap what expires soon, then *used up*, *thrown away* or *only a part*.
- **⚙ Customise the start page:** sort the boxes and choose for each one whether it is open, folded or off (on this device).
- **Larder:** grouping, sorting, filter, tiles and select fold into one line that names what is active. Tiles of packs show how many there are, and with many areas the tabs can be swiped instead of being cut off.
- **Shopping:** the list starts right at the top. *What do we lack?* shows what is below its minimum, with *Onto the list* on every product. *Done* and *Put away* are below the list too, the buttons say *later* and *remove*, and *You are shopping* stays visible.
- **Recipes:** search first, *Fits the stock* as one button, all ways to add a recipe behind *＋ Recipe*. *Start cooking* is the main button, *Delete* is at the end of *More*.
- **Cooking mode:** its head takes two lines instead of three, and *Continue cooking* is on every page.
- **More:** a search, a short explanation for every entry, and ☆ for favourites at the top.
- **Dialogs:** the heading stays while scrolling, so ✕ no longer covers a button.
- **Fixed:** the stock page forgot *columns* after a reload, the start page whether *more sections* was open.

## 7.53.0

Block 138: four people without any knowledge of Larder tried everyday tasks (#507). This is what got better.

- **Messages** now float above the navigation: always in view, the page no longer jumps while you tap, and they go away by themselves. *Undo* stays long enough to reach it.
- **🛒 What is missing?** in an open recipe: puts the missing ingredients onto the shopping list, without planning it first.
- **In the shop:** tapping a tick again takes it back, and the buttons are larger.
- **Week plan:** tapping a planned dish really opens its recipe. A dish for a later day moves *1 day later*, the button no longer says *Tomorrow*.
- **Search:** says when the hidden *Genuss / Hobby* area was not searched, and leads there (only for those who may see it).
- **Goal and budget** on the start page open the statistics.
- **Fixed:** the word *null* beside the date in *Recently put away* without AI, the raw word *pets* on the start page, the squashed line under *Untouched for long*, grey unstyled buttons in *More actions*, *Not got it*, *Store leftovers* and the product card, and the cooking mode shining through below its buttons.
- **Online demo:** has a *Genuss / Hobby* area, can be viewed as a member without administrator rights, and moving meals, cooking from the stock and pasted recipes work in it.

## 7.52.0

Block 137: recipes out of Larder and back (#506).

- **🔳 Share a recipe as a QR code or a link** (open recipe → *📤 Share*): the whole recipe is in the code and in the link. Friends scan it with the phone camera and see it on a simple page, also without Larder. Nothing is uploaded; photo, notes, stars and history stay with you. Sharing as text is still there.
- **Take over a shared recipe:** scan its code with 📷 in Larder, or paste the link under *🔗 Link* or *📋 Text*. You check it before it is saved.
- **On paper:** *🖨 Print* can add a large QR code with the whole recipe.
- **📤 Export recipes** (*More → Export and import*): all, a cookbook or chosen ones as one file with photos, in an open format other recipe apps read. With notes, stars and history it is a backup that *Import recipes* reads again completely, also cookbooks.
- **Import:** files up to 100 MB, and the photos of the recipes come along.
- **Fixed:** deleting a recipe failed when there was a cookbook that collects by a filter.
- **For developers:** new are `larder/recipe_share` and `larder/recipe_export`; `larder/recipe_import` takes the `token` of the preview.

## 7.51.0

Block 136: the temperature inside, baking tins, own substitutes and versions (#505). Recipes and what you have saved stay as they are.

- **🌡 Core temperature** in the cooking mode for meat, poultry and fish: what the recipe says first, then the safe values of USDA and BfR, with a warning when the recipe is below them. Guide values, no guarantee.
- **Connect a thermometer:** choose a temperature sensor and a target per dish; Larder shows how far it is to go, rings when it is reached and says when the sensor goes silent. Larder only reads the sensor. °C and °F.
- **🍰 Convert the baking tin** (recipe → *⋯ More*): from a 26 cm springform tin to 18 cm, a tray or a loaf tin. Ingredients, *Cooked*, the cooking mode and the print follow; for the baking time there is only a hint.
- **↔ Own substitutes:** *instead of cream we take oat cream*, for all recipes or only one. They show at *Cooked*, for missing ingredients, in the week plan and in the cooking mode.
- **⧉ Copy a recipe**, and **🕘 earlier versions:** the last five, with date and name, can be taken back.
- **Fixed:** *Cooked* now notes for how many servings you cooked; the history never showed it from the recipe book.
- **For developers:** new are `larder/core_temperatures`, `larder/cooking_probe`, `larder/recipe_copy`, `larder/recipe_versions`, `larder/recipe_restore` and `larder/substitute_save`; `larder/recipe_info`, `larder/cook_check` and `larder/cooking_start` take `scale`. The event `larder_cooking_timer` also comes from a thermometer, then with `core`.

## 7.50.0

Block 135: cooking with a schedule (#504). For one recipe everything works as before.

- **Several dishes at once** in the cooking mode: roast, dumplings and red cabbage side by side, each with its own servings and *Cooked*. All timers stand together with the name of their dish. Phone, tablet, kitchen view and voice see the same.
- **Tick off** ingredients and steps while cooking, the same on every device.
- **⏳ Start in time:** planned dishes that marinate overnight, rest for 24 hours or smoke for 12 are named in time on the start page and in the daily summary. Can be switched off in the settings.
- **🕕 Eat at …** in the week plan: Larder says when to start each dish, so that everything is ready together (an estimate).
- **Working time** beside the total time, also from links, photos and the files of other apps; sort by *Least work*.
- **Blueprints:** import *Larder – daily summary*, *Larder – morning announcement* and *Larder – by voice* once more, so that the reminder also comes when nothing expires and *next step for the red cabbage* works.
- **For developers:** `larder/cooking_start` takes `add`, the other cooking commands a `session`; new are `larder/cooking_switch`, `larder/cooking_tick`, `larder/plan_time` and `larder/plan_started`. `larder.get_expiring` also returns `start`.

## 7.49.0

Block 134: more kitchen equipment, and the menu *More* in order (#501, #503).

- **More devices:** smoker, pizza oven, fire pit, steamer, rice cooker, waffle iron, bread maker, deep fryer, raclette/fondue, ice cream maker and dehydrator. If you ticked your equipment before, Larder asks once which of them you have; until then none counts as missing. Own names like *Smoker* or *Pizza oven* become the new entry and keep their script.
- **Pots, pans & tins** as a group of their own: Dutch oven, roasting tin, wok, grill pan, cast-iron pan, baking dish, springform tin, pizza stone, tajine and own ones. Only a hint, a recipe is never left out for it.
- **Get ready:** the cooking mode shows at the first step what you need, also a core thermometer.
- **Recipe book:** filter by device or tin.
- **Timers up to 24 hours** from the steps (*smoke for 12 hours*), before 6. The cooking mode and its timers go on after a restart of Home Assistant; a timer that ended meanwhile is reported right after the start.
- **Menu More:** notifications, quick access, by voice, kitchen view and *Set up label printer* (was *Label printing*) are now under **Setup**, imports from Grocy and recipe apps under **Import**. All links still work.
- **Fixed:** a recipe for the Dutch oven or the pizza oven asked for an oven, a gas grill was not recognised, *BBQ sauce* counted as a grill. *🔥 Preheat* works up to 500 °C for a pizza oven and up to 350 °C for a grill.
- **For developers:** `larder/recipes` also returns `cookware` and `equipment_new`, `larder/equipment_save` takes `cookware` and `asked`; `larder_cooking_timer` carries `late` (seconds) when a timer ended during a restart.

## 7.48.0

Block 133: one scan, one dialog (#502). Everything that worked before still does.

- **A new container in one go:** scan an unknown NFC tag or QR code and choose **🥡 New container** or **🛍 New bag**. One dialog creates it, links the tag and fills it: content (the only thing needed), amount, date, area and compartment, with the compartments in use to tap. Name, empty weight and vacuum are under *More*. No second and third scan. Also from **＋ New → Container** and **Store leftovers**; *Create empty* is still there.
- **Sticker:** hold a written one to the phone while the dialog is open, or let Larder write a blank one afterwards (app). The dialog for bags can do that as well.
- **Filling an empty container** always asks for area and compartment, and for the empty weight while it is not known.
- **Fixed:** after adding a container the fill dialog did not open by itself any more (since 6.30). Leftovers put into the freezer kept the date for the fridge. The search in the stock could lose the cursor after the first letter.
- **For developers:** `larder/vessel_create` (WebSocket) creates, fills, links and weighs in one call.

## 7.47.1

- **A scanned product could get lost when putting away:** if it has a minimum stock (or is reordered automatically) and nothing of it was there, Larder took it for a known one, booked nothing and still said it was put away. Now it is created like any new product.
- **A scan just before *Done*** that was still waiting for its answer now counts as well.
- **A reload of the page no longer throws away what is not saved yet:** scanned products, the list with price and date, a receipt and the dialog for packs, bags and household items are kept on this device for up to three days. The start page offers **Go on** or **Discard**.
- After a lost connection, tapping again no longer books the products of the list twice that were already booked.

## 7.47.0

Block 132: blueprints (#500). All existing blueprints, their inputs and the events stay as they are.

- **Three blueprints for almost everything:** *Alerts* (running low, recalls, batteries, rechargeables, changes, budget, stocktake, too warm), *What ends soon* (medicines, vouchers, warranties, optionally opened food) and *Reviews* (week, month, year), each with a switch per topic. They come first under **More → 🔔 Notifications**; the ten single blueprints they cover are in a group of their own below and go on working. Use one or the other, or some messages come twice.
- **Four new ones:** *Shopping done* (who was where, what is still open, with **Put away**), *Put away* (one message two minutes after the last thing, optionally only for some areas or only without a date), *Door open too long* (with the temperature if you like) and *Morning announcement* (today's dish, what is missing or has to thaw, what expires).
- **For your own automations:** `larder_budget` and `larder_shopping_done` bring a finished text in the language of Home Assistant (`title`, `message`, `url`), `larder_put_away` brings `title` and `recent`. `larder.get_expiring` names the `language`, `larder.get_expiring_medicines` knows `include_medicines` (off: only vouchers).
- **Fixed:** `best_before` in `larder_put_away` was empty for new packs.

## 7.46.1

- **Best-before field too narrow on the iPhone:** since 7.45.1 the empty field in *Recently put away* was only a small box. It is wide enough again, and its name now stands inside it while it is empty, like that of the price; also in the shopping list and in the compartment view.

## 7.46.0

Block 131: tidying up and speed (#499). No new features; actions, events, blueprints, stored data and settings are unchanged.

- **The dashboard is sent packed.** Home Assistant sends static files as they are: 2.1 MB after every update. Larder now packs them itself: 0.6 MB. Measured from the call to the finished start page, with a processor slowed down four times: 1.7 instead of 2.6 seconds at 10 Mbit/s (mobile network), unchanged 0.9 seconds at 100 Mbit/s. Once loaded the files stay in the browser, then it is about 0.4 seconds.
- **Measured and left as it is:** loading rarely used pages only when they are opened would save less than 0.05 seconds with the files in the browser. The start of the integration takes about 3 ms per entry, as in 7.35 (300 packs: 0.9 to 1.0 seconds), and none of the answers for the start page grew noticeably.
- **Fixed:** a price of 0 or a size of "0 g" could take away the whole price overview.
- **Merged:** 51 copies of the same form helpers, eight copies of the answer when a photo cannot be read; what nobody used is gone (about 330 lines).

## 7.45.1

Bug fixes.

- **Best-before field without a name:** an empty date field is a blank box on the iPhone. It now has its name beside it, in *Recently put away*, after ticking off in the shopping list and in the compartment view.
- **The filling is not the food:** "Rindfleisch Tortellini" were treated as raw meat (meat icon, "use by", 3 days in the fridge), "Käsetortelloni" as cheese. Filled pasta now counts as pasta, also when misspelt ("Tortelini"); the same for Maultaschen, cheese spaetzle, gyoza and instant noodles with a meat in the name. Tortillas have an icon of their own.
- **Another place in *Recently put away*:** when you choose another area, the line above says so, and an estimate made for the old place disappears.
- **Errors in your language:** messages of Larder's actions came in English, for example when a best-before date was to be estimated without an area. They now come in the language of the user.

## 7.45.0

Block 130: several people in the household (#53). A feature of its own, off by default (*Configure → Features → Who put what away*). Switched off there is nothing of it, and nothing is stored in addition.

- **Who was it?** The card of an entry says who put it away and what happened to it last; the product view shows the last bookings with the person. Moving, splitting, opening and undoing keep the right person. Automations, speakers and shared devices stay "unknown", nobody is guessed.
- **Only the person it concerns:** new option in the blueprints *daily summary* and *opened items* (import them again). An entry goes only to the phone of the person who put it away; without a known person or a phone it goes to everybody, as before. The phone comes from the person in Home Assistant or is chosen under *More → 👥 People*.
- **Figures per person** with a switch of their own: put away, used and thrown away per month, sorted by the alphabet, no ranking. *Leisure / hobby* never counts.
- **Not being named:** everybody can choose that for themselves, and only they take it back.
- For developers: `larder.get_expiring` has the optional field `targets` and then answers with `pushes`; without it the answer is unchanged. New commands `larder/people`, `people_me`, `people_set`, `people_info` (error `feature_off` while the feature is off). Events are unchanged.

## 7.44.0

Block 129: print a label when putting away (#268). A feature of its own, off by default (*Configure → Features → Print a label right away*). Switched off there is nothing of it: no question, no button, no event, no print.

- **A label for every new entry** with name, best-before or use-by date, day it was stored, place and QR code: Larder asks every time or prints right away (*More → 🏷 Label printing*), only for the kinds and areas you choose. **Print label** at an entry prints it again, a test label tries it out.
- **For any printer with an action in Home Assistant, or a webhook:** Larder fires `larder_label_print` with the signed address of a finished black and white picture; the new blueprint *print label* hands it over. Larder has no list of printers and talks to none itself.
- **Nothing twice:** a question answered on one phone is gone on the others, a request sent again prints once. Moving, taking and undoing print nothing; more than 10 new entries at once are asked about even when printing right away.
- **The printer never stops putting away.** When it reports an error or stays silent, Larder says so.
- The A4 label sheet and the QR codes are unchanged. The buttons for weight and amount on a card now look like the others.
- For developers: new commands `larder/label_print_info`, `label_print_set`, `label_print_now`, `label_print_subscribe` (error `feature_off` while the feature is off), the event `larder_label_printed` as the answer of an automation. The font DejaVu Sans Condensed (free licence, cut down) comes along for the pictures.

## 7.43.0

Block 128: warranty, part 3 (#497). Belongs to the feature *Appliances*.

- **Claims** at an appliance: reported, sent in, done with the result, each with its day, case number and note. A day to ask again is optional and shown on the start page only when it has come. Finished claims stay as history; after a replacement the old serial number stays with the claim.
- **Text for the claim** with appliance, serial number and purchase date to copy or to open as an e-mail. Nothing is sent by itself.
- **Contacts** of makers and shops, entered once per brand or shop: call, write, open the page or the map. The address and phone number of the shop can be read from the saved receipt (AI, only when asked, checked before saving). There is no built-in list and no number from an AI's own knowledge.
- **One receipt for several appliances:** the photo is stored once and deleted only when no appliance uses it any more.
- Prices, serial numbers, photos, contacts and claims are not in actions, events or notifications; `larder.get_appliances` and the CSV are unchanged.
- For developers: `larder/appliances` has the optional fields `claims`, `contacts` and `receipt_shared`, `larder/settings` has `claims_due`; new commands `larder/appliance_claim_save`, `appliance_claim_remove`, `appliance_contact_save`, `appliance_receipt_share`.

## 7.42.0

Block 127: pets, part 2 (#496). Only while the feature *Pets* is on (off by default).

- **Our animals** (*More → 🐾 Our animals*): name, kind and what an animal must not have.
- **Warning** on the shopping list, when putting away and in the product view: *contains*, *not ruled out* (only a group such as "meat and animal derivatives" is named) or *ingredients unknown* – never "fits".
- **Ingredients** from Open Pet Food Facts, typed in or read from a photo of the label with an AI in Home Assistant (to be checked before saving), with complete or complementary food and the analysis to look up.
- **Amount per day** for each animal and food: how long the food lasts for all of them and the cost per month.
- **Opened food:** what the package says counts; without it, 2 days in the fridge for wet food and 30 days for dry food. Other household items and food of an unknown kind keep their date.
- The names of the animals are only in the answers for the dashboard, never in actions, events, notifications or questions to an AI.
- For developers: new commands `larder/pets`, `pet_animal_save`, `pet_animal_delete`, `pet_product`, `pet_product_save`, `pet_lookup`, `pet_check`. Pet products stay household items; existing answers are unchanged.

## 7.41.0

Block 126: your own prices over time (#495). Only while the feature *Prices* is on, and only with your own prices.

- **Price curve** in the product view, per kg, litre or piece when the sizes are known, with all prices, stores and pack sizes in a table.
- **Then and now:** *12 % cheaper than a year ago* with both prices and the day; without a price from a year ago the oldest one is named.
- **Less in it:** a smaller pack for about the same price is pointed out.
- **Good price?** in the product view and at an entry of the shopping list: best price so far, good, usual or more than usual – or why there is no verdict. Matching offers get the same verdict.
- **Prices compared** in the statistics: the biggest changes, smaller packs and the usual month of shopping today and earlier, also by store. Missing prices are named, not estimated.
- For developers: `larder/product_history` has the additional field `trend`, an offer the additional field `rating` (also in `larder.get_offers`), new commands `larder/price_overview` and `larder/price_check`. Everything else is unchanged, nothing new is stored.

## 7.40.0

Block 125: too warm and power cut (#188), empty containers for other integrations (#498).

- **Too warm right now** is at the top of the start page, with temperature, duration and *What to do now?*: everything in there as *better throw away*, *cook or use today* or *can stay*, with the reason. Several can be thrown away or moved at once, after a question; throwing away is one booking that can be undone.
- **The rules** come from foodsafety.gov (USDA, FDA, CDC), CDC and BfR and are named in the dialog; the stricter one counts, unknown food is rated strictly. It is a hint and no all-clear.
- **After a power cut** Larder asks whether the power was out when Home Assistant was off for more than 30 minutes (after a proper stop: two hours), and shows the temperature before and after.
- **Highest temperature and duration** stay until somebody taps *Done*, also when it is cold again and over a restart.
- **Silent sensors** are named. When a sensor fails while it is too warm, `larder_temperature_ok` is no longer fired – that was a wrong all-clear.
- **New blueprint** *too warm in the freezer or fridge*, optionally as a critical notification.
- **`larder.get_stock`** has the optional field `empty`: with `empty: true` the answer also lists the empty containers in the areas of the scope, as targets for `larder.transfer`. `features` lists `empty_containers`; without the field the answer is unchanged.
- The events `larder_temperature_warning` and `larder_temperature_ok` have the additional field `language`. Limits and other fields stay as they are; without a temperature sensor nothing changes and nothing is stored.

## 7.39.1

- **Move a part into a container:** some g / ml out of a pack, bag or container into a container that is empty or holds the same product – e.g. 20 g of tobacco into the tin in the travel bag. The total stays the same, it is no consumption, the journal has one entry, and it can be undone. In the dashboard under *Into a container → Only a part*, now also on the card of containers and bags counted in g / ml.
- **New action `larder.transfer`** with `source`, `target`, `amount` (optionally `note`, `user_id`); the answer has `undo_id`. All of it or nothing: too little, another product or another unit is refused before anything changes. `features` lists `transfer`; existing actions stay as they are. `larder_stock_changed` reports both sides with `reason: moved`.
- A pack counted in g / ml is moved by amount; before, moving it into a container took just 1 g out of the pack.
- `larder.get_stock` now fills in the compartment of containers and gives their amount to a tenth of a gram instead of rounded.

## 7.39.0

Block 124: appliances and Home Assistant devices (#493).

- **Link:** an appliance can name its devices in Home Assistant – several for one purchase, e.g. a NAS and its volumes. Optional, and removable at any time.
- **Fills in what is known:** name, brand, model and room, the serial number only if Home Assistant has it. Only empty fields; purchase date and warranty are typed in.
- **Add from Home Assistant:** devices that have no appliance yet, without services, add-ons, helpers and Larder's own. A tap opens the filled form, nothing is created by itself.
- **Jump** from the appliance to the device page (administrators). When a device is gone, warranty and photos stay and Larder asks for the new one.
- The search also finds an appliance by its device.
- New optional field `device_ids` in `larder/appliance_save`, new `devices` in the answer when something is linked, new command `larder/appliance_devices`. The device itself is never changed; `larder.get_appliances` and the CSV file stay as they are.

## 7.38.1

Fixes for current versions of Home Assistant (Python 3.14).

- Fixed "Task was destroyed but it is pending!" (`larder journal grams`) after every start. Because of it, old bookings that counted grams as packs were never put right; this now happens once after the update.
- Temperature warnings, repair hints and the journal take their first look after the start in the right place, no longer in a worker thread.
- `larder.mark_opened` works with an entity as target again (it failed since Home Assistant 2026.10).
- Bookings started by an event – a tap on a notification, an automation, an NFC tag – name the person again and can be undone.
- AI conversation agents (OpenAI, Anthropic, Google, Ollama …) can use Larder again: newer versions of Home Assistant only offer them what an integration provides itself.
- The tests now also run with the current Home Assistant on Python 3.14.

## 7.38.0

Block 123: own fields (#267).

- **Own fields for products:** administrators define details once under *More → 🏷️ Own fields* (text, yes/no or a choice, e.g. organic, origin, for guests); everyone fills them in on the product card. They belong to the product and are still there after buying it again.
- **Search and filter:** the stock view gets one filter per field, also for *not filled in*, and all search fields find products by them.
- **Export and import:** one column per field at the end of the inventory table; fields and details can be saved as a file and read back, also on another Home Assistant.
- Renaming an option takes the products along; Larder asks before something filled in would be lost.
- Without own fields nothing looks different. Existing fields, actions, events and answers for other integrations stay as they are.

## 7.37.1

- The journal of 7.35 and before is made small a minute after the start, not only with the next booking.
- Data care, batteries and the emergency supply answer about twice as fast: a pack is only read again when something about it changed, and what a product name means is remembered.

## 7.37.0

Block 122: appliances, part 2 (#492).

- **Read the receipt or the name plate:** with an AI in Home Assistant, a photo (or a PDF invoice) fills in purchase date, shop, price, brand, model and serial number. Only empty fields are filled, what was read differently is named, and nothing is saved before *Save*. A new photo is saved together with the appliance; one that is already there can be read, too. The photo goes to the AI you set up in Home Assistant, only when you press the button. Without an AI, or for people who may not use it, the buttons are hidden.
- **Maintenance at the appliance:** recurring changes (filter, descaling, cleaning) can belong to an appliance and are shown there with the next date, *Done* and *＋ Maintenance*. They are the same ones as in *Batteries, rechargeables & changes*, with the same reminders. The same name at a second appliance becomes a change of its own. Deleting an appliance keeps its changes.
- **Search:** appliances are found by name, brand, model, serial number, room, shop and note.
- New optional field `appliance_id` in `larder/change_save`; existing changes and the action `larder.get_appliances` stay as they are.

## 7.36.0

Block 121: write less, open faster.

- **Journal** (#491): bookings of one minute are written together, at the latest when Home Assistant stops, instead of the whole file after every booking. A booking also takes less than half the space. After a crash the stock is right, only the history (and undo) of the last minute can be missing. Journals of older versions are read as before; an older version started afterwards begins with an empty journal.
- **Week plan** (#491): the ingredients of the planned dishes are found in the stock much faster, also the first time after a start.
- **Opening the dashboard** (#491): the requests come in three waves – first what decides how the page looks, at last the recipe book and the data care – instead of all at once. The browser keeps the files of a version (new address `/larder_files/<version>/`; `/larder_static/` stays for a card added by hand).
- **Diagnosis** tells working from waiting and shows how long the first request after the start took.
- **Prices for years** (#494): every price you paid is kept with the store and the size of the pack, up to 400 per product, in a file of its own. The short history in the product view stays as it is; comparisons follow in 7.41.
- Fixed: opening or changing an older pack brought its old price back as the current one.

## 7.35.0

Block 120: the documentation by topic. No change to how Larder works.

- **Short pages instead of three very long ones** (#489): putting away, stock, containers, areas, stocktake, household, recipes, meal plan, shopping, notifications, by voice, for automations and troubleshooting each have their own page, in German and English with the same structure. Every page starts with the most important thing.
- **Old links keep working:** the old pages list where each topic went, and every old anchor is still there.
- Explanations that stood in two or three places now stand in one; notes such as "since 5.8" are gone from these pages. The list of blueprints also names *warranties ending*, *after cooking* and the *budget* alert.

## 7.34.0

Block 119: appliances and warranties.

- **New page More → 🛡 Appliances & warranties:** purchase date, warranty (years from the purchase or until a date), brand, model, serial number, shop, price, room, where the receipt is kept, link to the manual, note, and a photo each of the receipt and the name plate – large enough to read (#266, #106).
- **Reminder before a warranty ends:** on the start page, in `calendar.larder` and with the new blueprint *warranties ending* as a push; how early is set per appliance (30 days unless changed).
- Export as CSV, e.g. for the insurance. New action `larder.get_appliances` for own automations, without price, serial number and photos.
- Appliances create no entities, so the start of Home Assistant does not get slower. The feature can be switched off in the settings.
- **Fixed: own photos of products, recipes and compartments did not show.** Home Assistant refused their addresses, because the version was added after signing them. The photos themselves were always stored and show again without doing anything.

## 7.33.1

- **The recipe book really opens fast now.** 7.33.0 was measured with recipes that share few words; with the many different words of a real recipe book the first opening after a start still took over a second. The season calendar is now looked up instead of compared word by word. Measured with 300 recipes of 1,500 different words: 0.94 s → 0.03 s, with exactly the same results.
- The week plan compares the ingredients with the stock faster, too.

## 7.33.0

Block 118: shelf life, part 2, and a fast recipe book.

- **The recipe book and the week plan open much faster.** For every ingredient of every recipe Larder checked the whole season calendar again and again, and for every planned dish it worked out all prices anew; both blocked Home Assistant meanwhile. Now it remembers the results. Measured with 300 recipes and 260 packs: recipe book 2.6 s → 0.3 s the first time after a start, then under 0.01 s; week plan 0.75 s → 0.13 s. The results are the same (#490).
- **Closed or opened:** a closed can, a jar of jam or a bottle of ketchup keeps its long shelf life in the fridge, too; until now the short value for an opened one was used there. Opened packs, containers and chilled food keep the cautious values (#485).
- **New rows for drinks:** plant-based drinks, juice, smoothies and fresh juice, soft drinks, mineral water and beer, closed and opened, each with its source or marked as Larder's own estimate. Dates already set, own values and rows chosen by hand stay (#485).
- **A best-before date is no throw-away date:** closed cans and jars, dry goods and drinks past their date say "best before passed" instead of "expired", and the dialog names what to look at. The daily summary no longer tells you to empty them. Never for use-by food, chilled food, opened packs or containers (#486).
- Date entities of such packs have the new attribute `past_ok` (`can`, `dry` or `drink`). Products that now have a drink row get the category `drink`. Everything else stays as it is.
- The diagnosis page showed 0 journal entries; it now counts them (#490).

## 7.32.0

Block 117: shopping without a connection.

- **The shopping list stays visible without a connection and ticking goes on.** Waiting ticks are marked with ⏳ and counted, can be taken back, stay on the device when the page is closed and are made up for as soon as the connection is back. Nothing is booked twice: Larder asks the list first, so an item somebody else ticked off meanwhile is no error. What could not be booked is named and stays until you confirm it. Larder has to be open before the connection is lost (#484).
- `larder/shopping_check` takes the optional fields `late` and `probe`, `larder/shopping_undo` an optional `request_id`; without them nothing changes.
- **Shorter README:** the most important things first; all features, the installation in detail and notes for contributors have pages of their own (#488).

## 7.31.0

Block 116: own barcode list.

- **More → 🔖 Barcode list** (administrators): Larder recognises products by their barcode from a list of its own – also offline and when Open Food Facts does not know them. Order: your own entries, an imported list, then Open Food Facts as before. Import (CSV or JSON) with a preview where you decide on contradictions, export in the same format `ean,brand,name,pack_grams,aromas`; other columns are kept (#477, #487).
- **Bought again:** size, empty weight, grams or pieces, kind, area and compartment belong to the barcode and are filled in again, also when nothing of it was left. 200 g and 1 kg of the same product keep their own size and empty weight and no longer share an entry. Opening date, rest, best-before date and price stay with the single pack (#483).
- Packs put away or corrected are added to the list by themselves; once, the barcodes in stock can be taken over. Nothing in stock is renamed.
- New action `larder.get_barcodes` for other integrations, named in `features`: barcode, brand, name, grams per pack, aromas, in stock or not. Existing answers stay as they are (#487).

## 7.30.0

Block 115: Larder measures itself.

- New page **More → ⏱ Diagnosis** for administrators: how long Larder needs to start with Home Assistant (and the last ten starts), how fast the dashboard appears on this device, the slowest requests, the number of entries and the size of the stored data. **📋 Copy** makes a short text without names of products, places or people. Nothing is sent anywhere (#475).
- New WebSocket command `larder/diagnosis` (administrators). Nothing existing changed.
- Tests for parts no test had run so far: an order onto the shopping list, the battery threshold, own weights of pieces and spoons, a meal ticked off by mistake, the repair hint for area uses, dates of offer sensors (#476).

## 7.29.0

Block 114: canned food and *Genuss / Hobby* recognised.

- **Cans, jars, UHT milk and dried food have a shelf life of their own** (de / en / fr / nl): canned tomatoes, kidney beans or passata no longer count as fresh with 3 days in the pantry. Closed 1 to 2 years (UHT milk 90 days), opened 3 to 5 days in the fridge. Also dry mixes, milk powder, dried vegetables and crispbread. Dates already set, your own values and rows chosen by hand stay (#473).
- Food that keeps only in the closed pack gets **no date in the pantry when it is in a container or opened** – this now also goes for canned fish and coconut milk.
- The *Emergency supply* uses this table instead of a word list of its own; apple sauce counts as fruit, milk powder as dairy.
- **Leisure / hobby recognised:** a new product whose brand or name is known from a leisure area is suggested for that area instead of as a household item – when putting away, after scanning and with ＋. Only for those who may see these areas (#474).
- Fixed: a row chosen for a product did not count for the shelf life after opening.
- Fixed: something new scanned in the shelf view of a leisure area opened the form for household items.

## 7.28.0

Block 113: code review, larger points. Nothing changes in use; Larder opens and books faster.

- **The dashboard opens faster over a slow connection:** its parts are fetched at the same time instead of one after the other. Measured with a simulated delay per file: 60 ms 5.5 → 1.4 s, 150 ms 10.2 → 2.5 s (#482).
- **A booking only works out its own product** instead of every entry: with 282 entries 56 → 6 ms, with 500 entries 80 → 10 ms. Once a day everything is worked out again. *Data gaps* takes half the time (#479).
- **Full, rest and opened** of packs counted in g / ml are worked out in one place, with a test for putting away, taking, counting, moving and undo (#472).
- The value of a difference in the **stocktake summary** is also known when the size of a full pack comes from its weights or the package.
- The entities of an entry and their values are read in one place (#480).
- **Large files split:** larder-dashboard.js 5,350 → 2,470 lines, stock.py 1,951 → 790 (#481).

## 7.27.0

Block 112: code review. Nothing changes in use; Larder starts and answers faster.

- **Start:** the entries no longer queue up one behind the other. With 282 entries and a busy Home Assistant the start takes about a quarter of the time (measured on a test system: 14.3 → 3.5 s, very busy 39.8 → 7.9 s; idle 1.6 → 1.5 s) (#465).
- **Faster answers** with 282 entries and two years of history: spending 110 → 11 ms, statistics 350 → 125 ms, changing an amount 100 → 50 ms. The day of a stored time and the section of a product are worked out once instead of thousands of times (#467).
- **One place instead of copies:** asking the AI (seven copies), the ID of a device (six), and helpers of the dashboard for prices, names and rights (#466).
- **Unused code removed:** functions and texts nobody used any more. Actions, events, fields and stored data stay as they are (#468).
- The requests of the dashboard about the stock are in a file of their own (#469).
- Fixed: a price typed as *1.234,50* became 1.23 when putting away and was refused at *Data gaps*.

## 7.26.0

Block 111: finish a stocktake properly.

- **Decide at once** about everything that was not checked: there after all, used, thrown away, never there, elsewhere or leave open (#461).
- **Pause and count together**: Home Assistant keeps the open stocktake, others see at once who checked what, and the start page reminds you of it (#462).
- **Summary** with every difference (expected → counted) and its value, and **undo for the whole stocktake**; entries changed since stay as they are (#463).
- **All compartments** in one list with the day of the last check, due ones first (#464).
- Old bookings that counted the grams of a new pack as packs (before 7.25) are corrected once after the update, in the journal and in the spending (#478).
- Finding more g / ml than expected is in the journal now and can be undone. A pack that was used up in two steps can be undone in both.
- Fixed: the *stocktake of the week* could name a hidden *Genuss / Hobby* compartment to everyone.

## 7.25.0

Block 110: stocktake and compartment view.

- **One row for both**: − number ＋ (for containers, packs in grams and opened packs what is left), best-before date, and everything else behind ⋯. **📋 Start stocktake** is at the top of the compartment view and comes back to it at the end (#453).
- **Why less?** *Used*, *thrown away* or *never there*; the last one is a correction and no consumption. One choice can be set for the whole stocktake (#460).
- **More found** than expected, on request with a date and price of its own (#454); **＋ Missing here** adds a known or a new product to the compartment (#455).
- **☑ Select** moves several entries, or parts of them, in one go (#456).
- **Count by scanning**: three scans are three pieces, the scanner stays open (#457); what is stored elsewhere can be moved here (#458).
- **Best-before date in the row**, expired ones marked, a tap changes it (#459).
- **➖ Take an amount** in g / ml in the product view and in the row (#470).
- *Genuss / Hobby* areas: opening something no longer sets an estimated best-before date, only the day is noted. `larder.mark_opened` answers with `days: null` there unless `days` is given (#471).
- Every one of these bookings can be undone from the message.
- Fixed: a new pack counted in grams was one booking of e.g. 1000 packs in the journal and the spending; it is one pack now.
- Fixed: undoing a take right after changing the price or unit of a pack brought the old price or unit back.

## 7.24.2

- Fixed: a pack counted in grams or millilitres now counts as **opened** as soon as it holds less than a full pack – also after taking an amount, changing the number or entering the full size later. The day is only shown when Larder knows it; the best-before date stays as it is. New attribute `opened_rest` for packs opened on an unknown day.
- In *Genuss / Hobby* areas all products have the same symbol, also those stored as household items.
- New products put away as *Genuss / Hobby* are always saved as packs.
- The *Genuss* tab is there right away when the dashboard opens. So far it waited for an answer behind all other requests.

## 7.24.1

- **Much faster start of Home Assistant with many containers and packs.** Every entry watched the dates of all others and registered itself again with each new one, so the time exploded with their number. Now one listener serves all. In a test with 400 entries and a long history the start went from 17 to 2 seconds, with 800 entries (no history) from 29–151 to 5.
- The words for recognising food are only prepared when their letters are in the name (before: 3,600 search patterns at each start), and the consumption of a product is found through an index.
- The journal no longer checks every entry while Home Assistant is still loading.

## 7.24.0

Block 109: calories, emergency supply, pets.

- **Calories in the statistics**: eaten and thrown away per period, from the nutrition values of the products. It says on how many takes that rests; nothing is estimated. Can be switched off under *Features* (#43).
- **Rotate the emergency supply**: what expires in the next three months, with recipe ideas and 🛒 to buy it again; the start page reminds you a month before. Also as the attribute `rotate` of `sensor.larder_supply_days` (#109).
- **🐾 Pets** as a side of their own for food, litter and treats, with consumption, forecast, cost per month and a shopping list of its own. Off by default; recognised by name, nothing has to be converted, and for automations they stay household items (#103).
- Fixed: tuna or vegetables *in oil* counted as fats in the emergency supply.

## 7.23.2

- Fixed: moving a pack counted in grams to a place where the same product already was made *2 pieces* of both, and the grams were lost. Such packs and opened ones with a known rest now stay entries of their own.
- Fixed: putting away one more of a product counted in grams could turn *200 g* into *2 g*. It is a pack of its own now, with the size of the full pack.
- For add-ons: `pack_grams` is left out while the size of a pack counted in grams is not known (packs from before 7.23.1), and a take no longer stores the rest as the size. The weight dialog asks for it, with one tap when the pack is still full.

## 7.23.1

- **Genuss / Hobby can be chosen when putting away**: next to food, household and medicine, in *Just put away*, in the list after a receipt or scan, and under **＋**. It offers only your *Genuss / Hobby* areas (the only one is chosen right away) and asks for no best-before date. Choosing such an area switches the kind along. It only shows when there is such an area and you may see it.
- Fixed: for a pack counted in grams, the weight dialog took the *content of a full pack* for what is in it now – the pack stayed full although it had been weighed, and the *weight with content* was lost. Weighing counts now, the weights of the full pack are kept next to it, and the fill level follows (*98 g, 49 %*).
- A closed pack with a new weight far below its size: Larder asks whether that is what is left. *Yes* keeps the size, stores the rest and marks the pack as opened.
- For add-ons: `pack_grams` (`pack_ml`) in `larder.get_stock` is always the size of the full pack. A pack counted in grams keeps the amount it had before the first take; an opened one whose size is not known has no `pack_grams`. New fields `full_net_grams`, `full_gross_grams` and `full_source`; `net_grams` stays what is in it now.

## 7.23.0

Block 106: an interface for every area. Everything is added; answers without the new fields stay as they are.

- **`scope`** for `larder.get_stock` and `larder.get_history`: `food`, `household` or `all`; without it still only *Genuss / Hobby*. With reason and dish from 7.22, and examples for a sensor, a spreadsheet and an AI assistant (#437).
- **`larder.take` with `grams` in every area**, from packs with a known size and from containers in g / ml. Everyone may; out of *Genuss / Hobby* still only administrators (#438).
- New blueprint **an appliance takes its share**: coffee machine, pet feeder or dishwasher done → a fixed amount leaves the stock (#438).
- **Event `larder_inventory_changed`** for every change outside *Genuss / Hobby*, off by default (*Configure → Advanced*) (#439).
- **↩ Undo from a push**: `larder.take`, `larder.cooked` and `larder_cooked` answer with a ready-made button (`undo_action`); a dish is undone as a whole. Only the person who booked it or an administrator (#440).
- *Used up* and *Thrown away* in a push are booked for the person of the phone.
- Fixed: the blueprint **take one by NFC tag or QR code** stopped with an error right after the scan. **Please import it again** (overwrite) – it now has the undo button too.
- Fixed: the minimum by amount (*below 200 g → shopping list*) was only checked when weighing, not when taking something out.

## 7.22.0

Block 105: what was it for?

- **Reason with one tap, never required**: after throwing away *mouldy*, *bought too much*, *forgotten*, *did not taste good*; after taking out a small *What for?* with *for baking*, *given away* or own words, the last ones suggested. It can be added or changed in the journal (#434).
- **Statistics and monthly report** show the most common reasons and a hint when one keeps coming back (*Bread: 4× bought too much – Buy smaller?*). A switch under *Features* turns all of this off (#434).
- **Which dish used it**: *Cooked* writes the dish into the journal (*Flour −250 g · Pancakes*), the product view lists *Used in: Pancakes (4×), Pizza (2×)* (#435).
- **🥣 Own mixes** (recipe page): muesli, spice or baking mixes from the stock into a container, with the earliest best-before date, allergens, nutrition and price. If something is missing, nothing is taken – or as much as possible on request. One undo for the whole mix, and a reminder when it runs low (#436).
- Throwing a pack away on its card now offers the undo message as well.
- For add-ons: entries of `larder.get_history` can have `why` (new, only when given); all existing fields are unchanged.

## 7.21.0

Block 107: check the photo of the shopping before it is put away.

- **Check first, then put away**: a list with ticks where name, count and best-before date can be changed; nothing is booked, ticked off or learned before the confirmation. The old way is a setting (#442).
- **The photo stays visible** with marks per product and zoom; it is never stored (#443).
- **What is this?** Unsure rows name up to three of your products and have a barcode button of their own (#444).
- **Remembered corrections** for the photo and the receipt; what was removed several times is suggested unticked. List under *More → 📸 Photo recognition* (#445).
- **Compared with the shopping list**: on it, not on it, and what is still missing (#446).
- Fixed: the photo of the shopping and the receipt gave the AI the names of *Genuss / Hobby* products also when the person has no access to them.

## 7.20.0

Block 108: product groups on one page, and recipes in your language.

- **📦 Groups** in the stock view: every group with its products; rename, add and take out products (#447).
- **Dissolve a group with one tap**, with undo for the group, its products and its minimum stock (#448).
- **✨ Suggestions** on the same page, all of them; on request the AI also finds groups the names do not show (#449).
- Change a suggestion before accepting it: untick products, change the name (#450).
- **☑ Select** several products in the stock view and put them into a group or take them out (#451).
- Declined suggestions can come back (#452).
- A single product is now suggested for an existing group too (*Coconut milk* → *Milk*).
- **🌐 Translate to <system language>** for saved recipes and in the check dialog after an import. Amounts are checked line by line, the original is kept and can be brought back (#441).
- Fixed: marking an ingredient *only check* wrote the recipe file without cookbooks and kitchen equipment; after a restart right afterwards they were missing.

## 7.19.3

- Searching on the storage page stays on the chosen tab: typing or emptying the search on *Household* listed the entries of every tab.
- **✕ in every search field** empties it with one tap (storage, stock, search dialog, recipe book, Mealie).

## 7.19.2

- **No more invented best-before dates when putting away.** Suggested dates were filled into the field, so **Save** entered them for every row, touched or not – e.g. two years for a cup of rice pudding, from the dry rice of the same name. A suggestion now stands next to the field and only counts once you tap it, in the put away list and in the shopping mode.
- **Dates from the photo of the shopping** are offered to compare instead of being entered. The AI has to copy the print word for word; a date without a matching print is dropped.
- Larder no longer learns from accepted estimates (they confirmed themselves at the next purchase), ignores purchases that contradict each other, and for things in the fridge ignores an earlier purchase of more than 120 days.
- The AI is told that ready or chilled products and dry or uncooked ones are different products.
- **No more toilet paper in the freezer.** "Add packs" prefilled the area used last time for any product. What is known about the product now beats it, household items go where your other household items are (never into a fridge or freezer), and a household item typed as a pack can be added as one with a tap. An area you choose yourself stays.
- Ice cream is no longer taken for body care ("…creme") and is suggested for the freezer.

## 7.19.1

- **Putting away: delete or correct a row.** A product the AI read wrongly on the photo could not be removed. Now every row, while putting away and under *Recently put away*, has **🗑** (delete), **−1** and **✏️** (another name), with **↩ Undo**. Deleted packs count neither as used nor as thrown away nor as spent, and a shopping list item they had ticked off is open again. The journal shows them as *Deleted*.
- Fixed: undoing a tick in the shopping mode counted as consumption when the product was there already.

## 7.19.0

Block 104 – exact consumption and spending.

- **Consumption log for every area** (#431): two years, with grams and millilitres. The *Genuss / Hobby* entries stay and stay hidden from people without access; the last 30 days of the other areas come from the journal. Undone bookings leave it.
- **Forecast by amount** (#432): products with a known size show *about 450 g per week · lasts about 2 weeks*. *Running low*, buying again by consumption, the order and the suggested minimum use it. `usage` keeps its fields and gets `amount_per_week` and `amount_unit`.
- **What a dish really cost** (#433): the cooked history shows the cost of the booked amounts, in total and per serving, and the average; *at least* when an ingredient had no price.
- **Spending per month** (#336): statistics, monthly report and the new `sensor.larder_spending_month` – food by section and household, next to the previous month.
- **Monthly budget** (#114): a line on the start page, the event `larder_budget` at 80 % and 100 % and the blueprint **Larder – budget**.
- Fixed: the button *Only move (stays empty)* in the fill dialog looked like a bare grey browser button.
- Online demo: the tour closes the fill dialog when it goes on.

## 7.18.0

Block 103 – notes, and where things on the list come from.

- **Notes on recipes and on each cooking** (#416): *less salt next time* – asked in *How was it?*, on the recipe always at the top, shown again at the first step of the cooking mode and found by the recipe search. Everyone in the household may write them.
- **Shopping list: for which dish** (#417): items from the week plan show *🍽 for Lasagne (Wed)*. Deleting a dish takes its items not bought yet off the list, or lowers the amount when other dishes need them; a moved dish shows its new day. Items edited by hand or on the list before are never changed. Pressing the week's shopping again now adjusts the amount of Larder's own items. `larder.get_shopping_list` adds `for`.
- **Store order learned from ticking off** (#418): after three trips that agree, the Shopping page suggests the order you really walk; nothing changes without a yes.

## 7.17.0

Block 102 – automations without templates, preheating from the recipe, shopping list for add-ons.

- **Device triggers and conditions** (#413): choose a container, bag or pack in an automation – *expires in N days*, *emptied*, *filled*, *opened*; conditions *is empty*, *expires within N days*, *is in the freezer*. Moving and undoing do not trigger.
- **Events** (#414): `larder_cooked` (dish, servings, who), `larder_put_away` (product, count, place) and `larder_shopping_done` (store, count, total). New on the Shopping page: **🏁 Shopping done**, once something is ticked off. New blueprint **Larder – after cooking**: a reminder or an action some time after *Cooked*, e.g. for the dishwasher.
- **Preheat from the cooking mode** (#415): a step that names a device and a temperature shows **🔥 Preheat 180 °C** and runs the script chosen for this device (Recipes → 🔌 Equipment) with `temperature` and `mode`. °F is converted; the core temperature of the food is left alone.
- **`larder.add_to_shopping_list`** (#430): `product`, optional `brand`, `packs` or `grams`, `note`, `leisure`. It goes onto the product's own list, else the one for *Genuss / Hobby*, else the default list; what is on the list already is not doubled, only its amount goes up. `features` names it.

## 7.16.0

Block 101 – Larder in the Home Assistant dashboard, and a complete interface for add-ons.

- **A whole dashboard in one click** (#408): dashboard strategy `custom:larder` – *Today*, *Expiring soon*, *Shopping*, *Week plan*, *Batteries & changes* and one section per storage place, with badges. Home Assistant 2026.5 and later lists it under *Community dashboards* when adding a dashboard; older versions use a YAML snippet from the docs. Options `hide` and `areas`.
- **Buttons on the tile card** (#409): card feature **Larder: Stock** for every entity of a container or pack – −1, 🍳 all used up (asks first), 🧊 freeze, ＋1; which ones is chosen in the editor.
- **Badges** (#410): *3 expire soon*, *Today: lasagne*, *2 due* – a tap opens the matching page, on request hidden when there is nothing.
- **Three cards** (#411): week plan (photos, today highlighted, ✓ Cooked), today's dish (photo, servings, missing ingredients, cooking mode) and batteries & changes. All with an editor, readable on a wall tablet.
- **New entities** (#412): `sensor.larder_meal_today`, `image.larder_meal_today`, `binary_sensor.larder_expires_today`, `binary_sensor.larder_change_due`.
- **Interface for add-ons** (#429, *Genuss / Hobby*, administrators only; existing fields are unchanged): `larder.get_stock` adds `pack_grams` / `pack_ml`, barcode, package, brand, put-away date, use-by flag and image per pack, and minimum, use, unit price, prices per shop, price history, group, list and more per product. `larder.take` accepts a `note` and `strict` (nothing is booked when there is too little – without it the rest is taken as before) and answers with `containers`, `emptied` and `undo_id`. New actions `larder.get_history` (what was taken, up to two years back) and `larder.undo`; new event `larder_stock_changed` with the amount before and after. `api_version` and `features` in the answers.
- **Journal**: bookings of some grams from an opened pack (*Cooked*, `larder.take`) are listed and can be undone – they were missing before; undoing also brings weights and what was left back. *Genuss / Hobby* bookings are hidden from people who do not see these areas.

## 7.15.1

- **`larder.get_stock` names the day of opening and the price** (reported by an add-on): every container carries `opened_on` (ISO date, `null` when closed) and `price`, `price_source` (`receipt`, `own`, `openprices`) and `store` – the price per pack, own before remembered; the product line carries `price` and `price_source`.

## 7.15.0

Block 100 – opened packs, fill level and scales.

- **Weights: two of three** (#428): empty weight (tare), weight with the content (gross) and content (net) of a pack or container – two are entered, the third is calculated (*calculated*); a third entry replaces the oldest. Impossible values are refused with a clear message. The empty weight is remembered per product (the next pack takes it) and per Larder container. Out to the world: attributes `tare_grams`, `gross_grams`, `net_grams`, `weights_source`, `left_grams`, `fill_level` on the content entity, the same per container in `larder.get_stock`, the new action `larder.set_weight` (by product or device) and the WebSocket commands `larder/pack_weight` and `larder/pack_weight_info`.
- **Fill level of opened packs** (#404): **⚖ Weight** on the card (and in the barcode dialog) – one tap on full / ¾ / ½ / ¼, an amount, or weigh the opened pack (left = weighed − empty weight). The card shows *🔓 Opened on … · about 600 g left (60 %)*; the stock and the recipe check count opened packs with what is left (*≈ 1.6 kg*). **Minimum amount** (*below 300 g → shopping list*) next to the minimum stock in packs, with `larder_running_low` (`reason: amount`).
- **Cooking takes the amount** (#405): *Cooked* takes what the recipe uses from the opened pack or container and opens the next one when one is not enough; the cook dialog shows *⚖ takes 250 g, 750 g stays*. Spoons, cups and pieces are converted per ingredient (*2 tbsp flour ≈ 20 g*, *2 onions ≈ 160 g*) – an own value per product in the product view first, then a small table. `larder.cooked` does the same.
- **Scales** (#406): any `sensor` with a weight unit (g, kg, lb, oz – e.g. an ESPHome load cell) linked to a pack or container; the fill level follows it. Docs with an ESPHome example.
- **How much is left – by voice** (#407): *How much flour is left?* → *About 1.6 kg of flour is left – one opened pack and one full.* Four languages, intent `LarderHowMuch` for AI agents. **Re-import the blueprint *Larder by voice*** (*Overwrite*) for the new sentences.
- **Gram-exact `larder.take`** (#420): new field `grams` (0.1 steps) – from the opened pack first, then the next one is opened; only administrators (calls without a user, e.g. automations and other integrations, as usual) and only packs in *Genuss / Hobby*. Answers with `grams`, `left`, `total_left`.

## 7.14.0

Block 99 – findability and tidy-up.

- **Faster best-before entities** (#427): the storage kind per area, labels and hint is computed once and remembered (instead of for every container on every update); renaming or relabelling an area only updates the containers in it (before: every best-before entity at once). A speed test with 120 packs guards it. If an update is still slow, Larder logs one line per entity naming the slow part (*storage* / *use_by*) for the issue.
- **Second findability test** (#346): a tester without prior knowledge looked for 70 everyday questions (60 from the first test, 10 new): 63 found right away, 7 with some effort, none not found. Fixed from it: rows in *Where is what?* for Genuss / Hobby, rescue rate, offers, Mealie, take by tag, undo, the online demo and error messages; the blueprint table lists the cooking timer, offers and take by tag; *Opened packs* and *Genuss / Hobby* are headings of their own (with links); new section **Troubleshooting and reporting a bug** (dashboard messages, log warnings like *took … seconds*, diagnostics, issue); the reference lists the offers section, the shopping list for Genuss / Hobby, Mealie meal plan, milestones, offer sensors and *AI for everyone*; README *What Larder can do* mentions offers, Genuss / Hobby and the rescue rate. Online demo: data care shows its products and *long untouched*, the statistics show rescue rate, streak and milestones, one number for December, `start.html?lang=de` keeps the language, the blueprint text of *compartment announcement* matches what it does.
- **One dialog helper** (#347): the dashboard uses the same accessible-dialog helper as the cards (`larder-a11y.js`).
- **One word for an opened pack** (#347, follows #338): a test checks every text table, translation, blueprint and doc – *angebrochen / opened / entamé / aangebroken*. French and Dutch texts that still said *ouvert* / *geopend* are fixed; the docs example *seit 8 Wochen offen* now reads *seit 8 Wochen angebrochen* like the push.

## 7.13.0

Block 98 – getting started.

- **Tour in the online demo** (#386): an optional five-step tour (fill a container → put away → recipe idea → shopping mode → ask by voice) that opens each place in the real dashboard and marks it; skippable, remembered per browser, offered on the first visit, again with 🧭 in the demo bar, and directly with `?tour=1` (links on the start page and in the README).
- **Follow-up questions in the kitchen view** (#387): an open voice question (*Onto the shopping list?*, *Heinz or Curry?*) shows at the top of the kitchen view with big answer buttons; tapping answers like speaking (the satellite then says the result), whoever answers first wins, the tile ends with the question (90 s). WebSocket `larder/voice_questions_subscribe`, `larder/voice_question_answer`; `larder.voice` answers `question_id` when no satellite asks.
- **Take one by NFC tag or QR code** (#424): blueprint *Larder – take one by NFC tag or QR code* – scanning a Home Assistant tag asks on the phone that scanned (*Take 1× toilet paper?*, Yes / No), Yes calls `larder.take` and answers *taken – 7 left*; optional without the question, a fixed phone, own texts. `larder.take` answers `total_left` (and `piece` for household items).
- **Own shopping list for Genuss / Hobby** (#425): setting *Shopping list for Genuss / Hobby* – products in a leisure area (also once used up: the last place is remembered) go onto it; a list per product keeps priority. The shopping page shows that list and leisure entries only to those who may see leisure areas.
- **`larder.mark_opened` by product name** (#426): besides a target it takes `product` (optionally `area_id` / `device_id`), opens the closed pack that runs out first and answers with product, area, device, `date_entity_id` and the new date (`already_open` when one is open). It is now a domain action (targets work as before). `larder.get_stock` lists `containers` per area with `device_id`, `date_entity_id`, best-before, opened and amount.
- Tests: one more test depended on the weekday (Friday) and is fixed.

## 7.12.1

- **"To do" on the start page without leisure items** (#423, fix): the reminder *n put away without a best-before date* still counted packs in a *Genuss / Hobby* area – only data care had been fixed in 7.12.0. `larder/put_away_recent` marks those rows (`leisure`); the reminder and the list *Recently put away* no longer ask for their date.

## 7.12.0

Block 97 – rescue balance and week overview.

- **Rescue rate, streak and milestones** (#383): in the statistics the rescue rate of this month (eaten vs. thrown away) and the months before, the streak *🔥 12 days nothing thrown away* with the record, and household milestones (things rescued 10/25/50/…, streaks 7/14/30/… days, a month with at least 90 %; a new one is marked, the next one shown) – no ranking between people, setting *Milestones* (on). In the weekly and monthly review (`rescue_rate`, `streak`, `new_milestones`) and as `sensor.larder_rescue_rate` (%, attributes with the month, streak, record and milestones).
- **Nutrition of the week plan** (#384): *🥗 The week at a glance* below the plans – energy and protein per portion of the dishes of the next 7 days (together and on average; dishes without nutrition marked incomplete), the share of vegetables and fruit, meat/fish/vegetarian days, and hints (*4× meat this week*, *no fish yet*, *little vegetables*, a weekday rule of the plan rules that a dish does not keep). WebSocket `larder/plan_nutrition`.
- **By voice** (#385): *How much did we rescue this month?*, *What is our streak?*, *How many calories does the lasagne have per portion?* – intents `LarderRescueMonth`, `LarderStreak`, `LarderRecipeNutrition`, in four languages.
- **Best-before date from the shopping photo** (#422): *Put away by photo* also reads a printed best-before date per product when it is clearly readable (never guessed; past dates ignored) and puts it on the pack like a GS1 code (`best_before` in `larder/put_away`).
- **Leisure areas without date gaps** (#423, fix): products in a *Genuss / Hobby* area no longer show up as *best-before missing* (or without a shelf-life kind) in data care; the place list leaves out *no best-before date* for them.
- Tests: two tests depended on the weekday (Thursday) and are fixed.

## 7.11.0

Block 96 – offers. Larder fetches nothing itself: it only reads sensors of other integrations chosen in the new settings section *Offers, coupons and receipts*.

- **Offer sensors** (#378): e.g. ha-rewe, ha-lidl or an own REST sensor. The first list of offers in the attributes is read with known keys for title, price, regular price, category, validity, brand and picture (German and English names); expired and unavailable ones are left out.
- **Offers on the shopping list and for what we need** (#379): an entry with a matching offer shows *🏷 at Lidl 0.99 € instead of 1.49 €* (the cheapest; matched word by word – *Butter* fits *Süßrahmbutter*, *Milch* not *Milchschokolade*). ✕ dismisses that offer for the product (30 days). Filter *🏷 Only offers*. Box *🏷 Offers for you* for products below their minimum stock and bought often, with *＋ List*. WebSocket `larder/offers`, `larder/offer_dismiss`.
- **Offer push and stock-up hint** (#380): action `larder.get_offers` (matches, summary, speech; `only_new` = each product once a week, `product` = one product) and the blueprint *Larder – offers we need*. A stock-up hint when the product keeps at least two months and is used regularly (*7 last about 3 months at your rate*).
- **Coupons and new receipt** (#381): coupons of coupon sensors in the checkout view of the shop (activated ones first); a changed receipt sensor fires `larder_receipt_detected` and a notification *Lidl purchase 23.40 € – put away now?* with a link to 📥 Put away.
- **By voice** (#382): *What is on offer this week that we need?* and *Is butter on offer?* – intents `LarderOffersNeeded` (`offers_needed`) and `LarderOfferFor` (`offer_for`), in four languages.

## 7.10.0

Block 95 – recipes from elsewhere. Only through Home Assistant's official Mealie integration; without it nothing of it shows.

- **Mealie bridge** (#374): **🥘 Mealie** in the recipe book searches Mealie (`mealie.get_recipes`), shows each hit with the stock check (✓ in stock, ⚠ missing, ⏳ expiring) and takes one over (`mealie.get_recipe`) with ingredients, steps, servings, time, tags and the link to the original page (source `mealie`; a second time opens it). WebSocket `larder/mealie_status`, `larder/mealie_search`, `larder/mealie_take` (administrators).
- **Mealie meal plan in the week plan** (#375): setting *Mealie meal plan in the week plan* (off by default). The Mealie meal plan of the next two weeks comes into the week plan, marked *Mealie*, with the stock check, thaw reminder and *Cooked*; planning in Larder also plans in Mealie (`mealie.set_mealplan`, a recipe from Mealie as the recipe, anything else as a note). Deleted in Larder: deleted in Mealie too (`mealie.delete_mealplan`) and it does not come back; deleted in Mealie: removed from Larder while not cooked.
- **Import recipe exports** (#376): **More → 📚 Import recipes** reads Paprika (`.paprikarecipes`, `.paprikarecipe`), Mealie and Tandoor exports (zip / JSON), schema.org JSON and Cooklang (`.cook`, also in a zip) – preview with the number of recipes and duplicates, then `larder/recipe_import` (source `import`, Paprika stars come along). Once, nothing online, nothing merged (`POST /api/larder/recipe_import`, administrators).
- **Recipe ideas from Mealie** (#377): **🥘 Ideas from Mealie** on the recipes page, action `larder.mealie_ideas` (recipes, summary, speech) and the blueprint option *Add recipe ideas from Mealie* in the daily summary – sorted by how many ingredients expire soon, without AI. By voice: *What can I cook from Mealie?* (intent `LarderCookMealie`, `cook_mealie`).

## 7.9.1

- **Packs with grams** (fix): in *Put away* a pack row reads *2 × 200 g* – with the unit g or ml the middle field is now the content of one pack (it became *200 pieces per pack* before). The size per piece of the product is set (`piece_size` in `larder/create_items`), so the stock and `larder.get_stock` show the grams. A pack saved with its amount in g/ml (without a size) now counts with that amount in the stock and in `larder.get_stock`.
- **Empty "Genuss / Hobby" areas** (fix): on the *Areas* page an empty leisure area showed on the normal tabs, and empty normal areas on the 🍷 tab.

## 7.9.0

Block 94: recipes in and out, search (#389, #399, #400, #401) and `larder.get_stock` (#421).

- **Recipe search** (#389): a filter field above the recipe book (title, ingredients, tags, method; tolerant of typos and endings, Damerau distance, stems) together with cookbook, diet and sort; the 🔍 search at the top lists recipes under *📖 Recipes*.
- **Recipe from pasted text** (#399, administrators): `larder/recipe_from_text` splits title, servings, time, ingredients (with sections) and steps by rules, with or without headings; optionally the AI task tidies it up; opens in the editor, saved with source `text`.
- **Share a recipe as text** (#400): 📤 in an open recipe – scaled servings, sections, steps and source; share sheet or copy.
- **Print view** (#401): 🖨 in an open recipe or for a whole cookbook – `/api/larder/recipe.html` (signed link) with photo, scaled ingredients, steps and an optional QR code that opens the recipe (`?view=recipes&recipe=…`).
- **`larder.get_stock`** (#421): the stock of the "Genuss / Hobby" areas for add-ons – per product and brand packs, grams / ml and the amount per area (name, compartments, device ids); filters `product`, `area_id`; administrators only (calls without a user allowed); read only.

## 7.8.1

- **Use "Genuss / Hobby"** (#419): a fourth use of an area (label `Larder: Genuss` / `Larder: Hobby` / `Larder: Leisure`, set under Areas → ✏️ → For) for tobacco, a wine cellar, spirits. Such an area takes every kind and is hidden by default – left out of the stock, overviews, reminders, calendar, cards, recipes and voice answers; those allowed see it on its own tab 🍷. Who may: administrators only (default) or everyone in the household (`larder/leisure_set`; only then voice answers about it). Hiding works per area – the same product elsewhere stays normal. Wine cellars and humidors are suggested by name.

## 7.8.0

Block 93: cooking 2 (#394, #395, #396, #397, #398) and pictures of areas and compartments (#403).

- **Cooked history** (#394): a recipe shows *cooked 7× · last 3 weeks ago* and the list with date, who and servings. Every *Cooked* counts – recipe book (also with nothing taken), week plan, voice, `larder.cooked`. After cooking the leftovers dialog asks *How was it?* with stars, ♥ and a photo of the plate (whole household, `larder/recipe_plate`, kept locally). Sorting *Most cooked* and *Not cooked for long*.
- **Kitchen equipment** (#395): the household ticks its equipment (`larder/equipment_save`); a recipe's needs are recognised from title and steps or chosen in the editor. Recipes needing something missing get a hint and are left out of *Fill the week*, the ideas from the book and the voice answer; the AI recipe ideas get the list. Nothing is left out while nothing is ticked.
- **Ingredients of a step** (#396): the cooking mode shows the ingredients a step names, with the scaled amount.
- **Fractions** (#397): ½, ¼, 1½ for pieces, spoons and cups, decimals for g and ml; a switch *½ fractions / 0.5 decimals* above the recipe book.
- **Liked and long-ago recipes** (#398): *Fill the week* and the ideas prefer favourites and well-rated recipes, give a bonus to recipes not cooked for a long time and put 1–2-star recipes last; new weekday rule *Favourite*. The AI ideas know the household's favourite dishes.
- **Pictures of areas and compartments** (#403): the area picture from Home Assistant on area tiles, rows and the area filter; an own photo per compartment (e.g. each freezer drawer, administrators, kept locally) on tiles, in the compartment dialog and on the compartment chips.

## 7.7.0

Block 92: recipe book 2 – photos, rating, order (#388, #390, #391, #392, #393).

- **Photos on recipes** (#388): an own photo per recipe (administrators), shrunk in the browser and kept in Home Assistant (`larder_recipe_photos`, served through a signed address – nothing goes online); a link import keeps the picture of the recipe page (schema.org `image`, else `og:image`; only the https address, loaded without a referrer); a photo import makes its first photo the recipe photo. Shown in the recipe book, the cooking mode and the kitchen view. Independent of the *Product pictures* switch; deleting a recipe deletes its photo.
- **⭐ Rating and ♥ favourites** (#390): 1–5 stars and ♥ for everyone in the household (`larder/recipe_rate`), kept when a recipe is edited; sort **Best first**.
- **Cookbooks** (#391): chips above the book – *All*, *♥ Favourites* and own cookbooks, hand-picked or a saved filter (tags, ingredient, minimum stars, favourites, diet) that fills itself.
- **Manage tags** (#392): all tags with counts, rename (an existing name merges), delete, give several recipes a tag at once; cookbook filters follow.
- **Ingredient sections** (#393): *For the dough:* is a heading – not checked against the stock, not on the shopping list, not in cost or nutrition, kept in place when scaling; link and photo imports keep such headings.

## 7.6.1

- **Fix: put away by photo never worked** (6.24–7.6): the dashboard sent the photo under the field name `photo`, the server only read `file` – every photo ended with *Nothing could be recognised*. The server now accepts both, the dashboard sends `file`.
- Put away by photo: the reason is shown when it fails (only administrators may use the AI, photo too large, format, the AI's own message) instead of *nothing recognised*; photos (and receipt photos) are scaled down to 2000 px before the upload.
- Put away by photo: if the digits under a barcode are fully readable, the AI returns them and Larder books exactly that product like a scan – only with a valid EAN check digit.

## 7.6.0

Block 91: household and planning by voice (#371, #372, #373).

- **Changes, rechargeables, batteries** (#371): *Water filter changed*, *Batteries of the remote replaced* (the batteries come out of the stock, missing ones go onto the list), *Drill battery charged*, *Which batteries does the smoke detector need?*, *How many AA batteries do we have?* / *Do we have AA batteries?* (with the devices that need them).
- **The week plan** (#372): *What's for dinner tomorrow?*, *What is planned this week?*, *Plan lasagne for Friday* (a recipe of the book or any title; a taken day gets it as well and a satellite asks *Drop pizza?*), *Move the curry to tomorrow*, *We cooked* (like ✓ Cooked; which one if there are several), *Fill the week* (the plan rules of 7.4).
- **In the shop** (#373): *What do we need at dm?* (the list of one shop in its order, the rest counted), *What do I need for Friday?* / *… this week* (what the planned dishes need and is not in stock – onto the list on a *yes*), *Milk is in the cart* (ticked off and put away).
- Eleven more intents for AI agents; `larder.voice` has the field `day`. Import the blueprint **Larder by voice** again after updating.

## 7.5.0

Block 90: voice conversations (#369, #370).

- **Follow-up questions on Assist satellites** (#369): on satellites that can start a conversation (Voice PE, ESPHome …) Larder asks right after its answer with Home Assistant's `assist_satellite.ask_question` and acts on *yes*/*no* or a name: *That was the last one. Onto the shopping list?*, *Which one: Curry Ketchup or Heinz Ketchup?* (the amount said is kept), *Lasagne fits. Plan it for today?*. The result is spoken with `assist_satellite.announce`. Phones, watches and Alexa keep the one-sentence answer; AI agents get the question at the end of the answer, which keeps their conversation open. `larder.voice` returns the question as `ask` for own automations.
- **The speaker's area** (#370): *What is here?*, *What expires here?*, *Put the butter here* use the area of the satellite (entity or device); bookings by voice prefer entries in that area. `larder.voice` has the new fields `satellite` and `device_id`; the blueprint passes them on – import it again after updating.

## 7.4.0

Block 89: plan rules, seasonal calendar, CO₂ (#353, #354, #355).

- **Fill the week by rules – without AI** (#353): 🧩 Fill the week in the week plan. Rules per weekday (vegetarian, vegan, fish, meat, quick or an own #tag), use what expires first (only on a day it is still good), no repeat within n days (planned and recent dishes count), prefer seasonal, the meal. Days with a rule are filled first. Preview with up to five alternatives per day or *leave free*, days without a fitting recipe with the reason; nothing is saved before *Take over*. Fish and meat are recognised from the ingredients; recipes get **own tags** in the editor.
- **Seasonal calendar** (#354): regional fruit and vegetables for Germany, Austria and Switzerland, months of the main season (field or storage). More → 🌱 Seasonal calendar: what is in season now, change months, own entries, remove, reset. 🌱 on the shopping list and in the recipe book; the AI recipe ideas get the list; Fill the week prefers seasonal recipes. Processed food (apple juice, tomato paste) does not count.
- **CO₂ of thrown-away food** (#355): the statistics show an estimate of kg CO₂ next to the money value – values per food or group after ifeu (2020), weight from the pack size or the container, a typical weight otherwise (counted and said). Clearly marked as an estimate.

## 7.3.0

Block 88: in the shop and at the checkout (#352, #359, #360, #361, #362).

- **Loyalty cards** (#352): More → 💳 Loyalty cards – name, shop, number and barcode type (EAN-13 with the check digit added if missing, Code 128, QR). Larder draws the barcode itself (SVG, no outside service). Instead of a number, a card can show the picture of an **image entity** of another integration (e.g. the loyalty card QR code of ha-lidl or ha-rewe) – always up to date. Optional zone of the shop: being there picks the card. Shared for the household.
- **Checkout view** (#359): 💳 Checkout in the shopping mode shows the card of the chosen shop as a large barcode and all valid vouchers of the shop, closest expiry first, to swipe through; *✓ Used* or a part of the value books them right there. Voucher codes (and their barcode) for administrators only, as before.
- **Didn't get it** (#360): ⏭ next to an item – keep it for the next trip (hidden for today, *Bring back*) or get it at another shop (listed there, under *Elsewhere* everywhere else). Missing twice in 90 days at a shop: *⚠ often missing here (2×) – dm?*.
- **Expected total** (#361): the total names the items without a price; the expected total at a shop is remembered for the day and the receipt reader shows *🧾 Receipt: €23.40 · expected about €21.80 (+€1.60)* (the AI now also reads the total of the receipt).
- **Share the list** (#362): ⋯ More → 📤 Share the list – the open items by section with amount and note as text, via the share sheet or copied.
- Online loyalty programmes and offer sites (Kaufland Card, Lidl Plus, kaufDA …) have no official interface – Larder only reads what other integrations provide in Home Assistant.

## 7.2.0

Block 87: Larder by voice understands more (#363, #364, #365, #366, #367, #368).

- **Amounts and number words** (#363): *I ate 2 yoghurts*, *zwei Heinz Ketchup weggeworfen*, *200 grams of flour* (packs in g/ml), *half of the chili* (packs: half of them; a container: the rest stays, nothing is booked), *Dose drei*. Several packs are taken in the dashboard's order (opened first, then the earliest date).
- **Put away by voice** (#364): *I bought milk*, *Put 2 packs of pasta in the basement* – like `larder.add_stock`: the usual place or the one said (area, also *area + compartment*), the shopping list item is ticked off, unknown products are created and listed under *Recently put away*. A place Larder does not know is said instead of guessed.
- **What is where** (#365): *What do we have in the fridge?*, *Was liegt im Keller Regal?* – the contents of an area or compartment, earliest dates first, at most five named plus the count.
- **Freeze and thaw** (#366): *I froze the chili* (like 🧊 Freeze: freezer, freezer date), *I took the minced meat out to thaw* (like *Thawed*: thawed date, flexible containers to the fridge); the journal shows them as moved.
- **Shelf-life questions** (#367): *How long does opened cream keep?*, *Wie lange hält Hackfleisch im Kühlschrank?* – from the built-in table (fridge, freezer, pantry, after opening), without AI.
- **Undo** (#368): *Undo that* / *Mach das rückgängig* takes back the last booking by voice of the same person within 10 minutes – never someone else's.
- Six more intents for AI agents and the sentences in four languages; checked against Home Assistant's own sentences (calendar, rooms, time, timers).
- Fix: the Dutch journal said *Geopend* for opened packs – now *Aangebroken* like everywhere else.

## 7.1.0

Block 86: cooking in the kitchen (#351, #356, #357, #358, #55).

- **Cooking mode** (#351): **👩‍🍳 Start cooking** on a recipe – one step at a time in large type, back and next (also arrow keys), the screen stays on (Wake Lock), the ingredients for the chosen servings fold out. The times of a step (*10 Minuten kochen*, *10–12 min*, *1 hour*, *2 heures*) become timer buttons; **＋ Timer** sets an own one. **✓ Cooked** on the last step opens the *Cooked* dialog.
- **One session in Home Assistant** (#351/#356): `larder/cooking_start|step|timer|stop|subscribe` – phone, kitchen tablet and voice show and move the same step live; *Hide* keeps it running (*👩‍🍳 Continue cooking* on the start page). Named timers run in Home Assistant, up to six at once; a finished one rings and vibrates in the browser and fires `larder_cooking_timer` (name, recipe, message). New blueprint **Larder – cooking timer** says it on a speaker and/or sends a push.
- **Cooking by voice** (#356): six more intents for AI agents and sentences in the voice blueprint (four languages): *Next step*, *Go back a step*, *Read the step again*, *How much flour do I need?* (for the chosen servings), *Cooking timer 10 minutes for pasta* (number words too), *How long are the cooking timers?*. Phrased so that Home Assistant's own sentences (time, weather, timers) stay untouched – a test checks it.
- **Substitutes from the stock** (#357): the *Cooked* dialog offers what can stand in for a missing ingredient (`kitchen.py`: cream ↔ crème fraîche / sour cream, butter ↔ margarine, fresh ↔ dry yeast with the amount note, onion ↔ shallot, cheeses, stocks, pasta, rice …), what expires first first; only what you choose is booked.
- **Units and rounding** (#358): cups (per ingredient: flour 125 g, sugar 200 g, butter 227 g … liquids in ml), oz, lb, sticks, pints become g/ml, °F in the steps °C (`175 °C (350 °F)`); the recipe and the cooking mode show the original. Scaling rounds like a cook: whole pieces (at least one), g in 5 g steps (25 g from 200 g), ml in 10/50 ml steps, spoons to halves.
- **Kitchen view** (#55): **More → 🖥 Kitchen view** or `?view=kitchen&kiosk=1` (kiosk: without header and bar) – large tiles for a wall tablet: today and tomorrow from the meal plan (with *Start cooking* and what is missing), expires soon (food), thaw, the running cooking mode with its timers, the open shopping list. Refreshes itself.
- Demo: the cooking mode works (*Mac'n Cheese*), the English recipe has *1 cup milk* and *400°F* to show the conversion.

## 7.0.0

Block 85: Larder by voice (#4, #348, #349, #350). A major version: Larder now listens.

- **Ask by voice**: *Do we have milk?* (how many and where, the first date when it is soon), *Where is the ketchup?*, *What expires soon?*, *What is in box 3?*, *What shall I cook today?* (today's meal plan, else a recipe that fits the stock, else what has to go soon), *What is running low?*, *What is on the shopping list?* – full sentences without symbols, in German, English, French and Dutch.
- **Book by voice**: *I ate the yoghurt*, *The salad is bad* (thrown away), *I opened the ketchup*, *Put butter on the shopping list*, *Fill box 3 with chili* (the date is estimated). The dashboard's rules apply (opened first, then the earliest date; a group counts all its products). A name that fits several products is asked back (*Which one do you mean: Curry Ketchup or Heinz Ketchup?*) instead of guessed. Every booking is one journal entry *🗣 by voice* with the person and can be undone.
- **Three ways in**: twelve intents for every AI conversation agent with Assist control (OpenAI, Anthropic, Google, Ollama …) – no setup; the blueprint **Larder by voice** brings the sentences for Home Assistant's own Assist as conversation triggers in four languages (generated from `scripts/voice_blueprint.py`); the script blueprint **Larder answers on a speaker** lets Alexa (Alexa Media Player, started by an Alexa routine) or any TTS speaker say the fixed answers.
- **More → 🗣 By voice**: example sentences, one-tap import of both blueprints (administrators), what AI agents and Alexa can do, and a field to try a sentence right there through Home Assistant's conversation agent.
- **New action `larder.voice`** (`intent`, `product`, `container`, `content`, `language`) returns `speech` – the same answers for your own automations.
- Tests: the matching of spoken names (articles, groups, close spelling, ask back), every question and booking with journal and undo, the intents as LLM tools, the blueprint end to end through Assist (CI installs the conversation requirements of the tested Home Assistant), the dialog with axe-core.

## 6.39.0

Block 84: try Larder online (#345).

- **Online demo** at https://yan14.github.io/ha-larder/ – the real dashboard with sample data, no installation and no Home Assistant needed. A new workflow (`pages.yml`) publishes it to GitHub Pages after every release, with the frontend files of that release; it checks that nothing is loaded from the root of the host.
- **Demo bar**: language (German, English, French, Dutch), design (light, dark, iOS Dark, Mushroom, Material You), **↺ Reset** and the note *sample data, nothing is saved*. The entry page opens the demo in the browser's language and, with a dark system setting, in the dark design.
- **Inside the demo**: links to files of Home Assistant (exports, print pages, labels) and pages outside Larder (settings) show a note instead of a dead page; the dashboard's own links stay on the demo page and keep language and design. Checked under a sub-path like on Pages, the bar with axe-core in all five designs.
- **README**: *Try it online* / *Online ausprobieren* with a link and a QR code for the phone. Screenshots still work without the bar (`&width=…` or `&bar=0`); the demo pages load the frontend with relative paths.
- Docs: *Who may do what* lists the 6.38 changes (AI for everyone, recipe book, notifications).

## 6.38.0

Block 83: AI and setup for the whole household (#343, #344).

- **AI for everyone in the household** (#343): new setting under *Configure → Advanced* (off by default – AI may cost money). When on, household members without admin rights get the AI buttons too: receipt and PDF invoice, shopping photo, best-before and contents from a photo, voucher from a photo, ✨ ideas from leftovers and AI in the week plan suggestion. Recipe book, settings and learned shelf lives stay with the administrators.
- **One rule in the backend**: every AI endpoint asks the same check (`ai_access.py`) – the photo readers answer 403 `ai_admin_only`, `larder.suggest_recipes` raises *Unauthorized* for household members without the setting (automations and scripts may always), the week plan suggestion falls back to the recipe book. **Changed:** the best-before, contents and voucher photo readers were open to every user before; without the setting they are now for administrators only, like the receipt.
- **Household members get a clear way** (#344): *More → 🔔 Notifications* shows what they can do themselves (test message, 👁 watch a product) and **📨 Ask an admin** next to each blueprint – shares (phone share menu) or copies a ready-made message with the import link and their phone.
- **Audit**: a new test opens every view, every entry under *More* and taps every button in the dialogs as a household member – none may send one of the 30 admin-only commands (a backend test keeps that list complete). Dashboard, container page and cards were clean; the dialogs now prove it.
- Docs: *Who may use the AI*, what household members can do, the ✨ legend.

## 6.37.0

Block 82: the cards as robust and accessible as the dashboard (#342).

- **No double bookings, plain messages**: the Lovelace cards (Larder: Stock, Shopping, Compartment, expiring soon) and the container cards use the request ids of 6.34 – after a lost connection the same tap again books once. A failed 🛒 or −1 shows *No connection …* on the card; the container cards say what went wrong instead of failing silently (no connection, offline, only administrators).
- **Screen readers**: 🛒 and −1 have names (*Ketchup onto the shopping list*, *Gulasch: take one out*); the fields of a container card get the name of their label (they stood next to it, not around it) and the unit its own; the NFC button is hidden while the tag state is unknown instead of being an empty button. The fill, new and recipe dialogs are real dialogs (role, name from the heading, focus, Escape) – the same helper as in the dashboard (`larder-a11y.js`).
- **Themes**: the badges of the container cards have the fixed colours of 6.36 (they were white on orange/light red); checked in light, dark and the three community themes.
- **Wording**: the container card says *Angebrochen* instead of *Geöffnet* (FR *Entamé*, NL *Aangebroken*), also in data care and the settings text – the rest of #338.
- Tests: axe-core for all four cards and the container cards with the fill dialog, a lost connection on the stock and container cards.

## 6.36.0

Block 81: dark theme and Home Assistant themes (#341).

- **Checked in five themes**: the light and dark default theme of Home Assistant and three popular community themes in the style of iOS Dark, Mushroom and Material You – contrast with axe-core in every view, the main dialogs and all 25 items under *More*. Only the primary colour of a theme itself (white text on light blue) stays as the theme sets it.
- **Fixed**: neutral badges (*in 4 days*) were white on grey – now theme background and text colour; the badges *soon* and *expired* have fixed colours (a light error colour like in Material You made white text unreadable); red and orange text (low batteries, warnings, *Ignore*) is mixed towards the text colour; empty tiles are no longer faded (the dashed border says empty).
- A test keeps it that way: no text in a pure error/warning colour, no white backgrounds except QR codes and product photos.
- **Demo**: `?theme=dark|ios|mushroom|material`; screenshots in the dark theme in *Good to know*.

## 6.35.0

Block 80: demo, wording, leftovers, AI and admin.

- **Store leftovers without a recipe** (#339): **🥡 Store leftovers** on the start page and under *More*: type what is left, then an empty container, **🛍 into a bag** or **📦 into a box without a label** – contents (*goulash (leftover from …)*) and the short leftovers date are filled in. After *Cooked* Larder still asks by itself.
- **AI and admin** (#340): the AI buttons (receipt, best-before and recipes from photos, ideas from leftovers) were already hidden without AI and for non-admins; now administrators without an AI get one quiet hint under *More* and on the recipe page – what an AI adds and how to set it up. README and *Good to know* mark features with ✨ (needs AI) and 🔑 (administrators only).
- **One word for opened** (#338): an opened pack is called *angebrochen* everywhere in German (tile, start page, push, service, docs), *opened* in English, *entamé* in French, *aangebroken* in Dutch. "Open" only means open entries of a list.
- **Demo** (#337): something opened on the start page, the product view shows the tapped product, the meal plan has instructions, *Rescue this week* has content.

## 6.34.0

Block 79: robustness – nothing booked twice, old data, speed guard.

- **Lost connection and restarts** (#333): bookings from the dashboard (eaten, put away, ticked off, changed, charged … 35 commands) carry a request id. Larder remembers the answers of the last bookings for ten minutes: the same booking again – after a lost connection the dashboard sends it with the same id – gets the first answer instead of a second booking. No answer within 20 seconds, a dropped connection or an offline phone show a plain message right in the open dialog, which stays open. Error codes become sentences (*only administrators*, *an entry does not fit*, *see the log*).
- **Old and broken stored data** (#334): every store reads its file through a guard – entries of the wrong kind are skipped, and if reading still fails, only the broken part is left out (whole keys, else single entries) with a warning in the log. Before, one broken entry could stop Larder from starting. Tests feed every store with broken values and data in the style of 5.x / early 6.x.
- **Speed guard** (#335): a pytest with 120 packs (reload, stock, data gaps) and a JS test with 150 containers (first render, views, state changes) fail with a clear message when Larder gets slower again.
- **Doc links checked**: `scripts/check_docs.py` checks every relative link and anchor of the README and the docs; a test runs it.

## 6.33.0

Block 78: languages & accessibility.

- **French and Dutch complete** (#331): the 33 missing dashboard texts (notifications dialog, groups, amounts), and in the backend the CSV export (columns, units, status – with ";" and decimal comma like Excel there), labels (*DDM*, *THT*, local date format), emergency-supply purchases and the saving tips. New tests fail as soon as a text is missing in a language – frontend text tables (nested ones too), backend text tables and `translations/*.json`.
- **Accessibility** (#332):
  - Dialogs are real dialogs for screen readers: role, name from the heading, the focus moves to the heading (not into a field – no keyboard popping up) and back to where it came from, **Escape** closes.
  - Fields without a visible label got one (battery type and count, the unit when adding).
  - Touch targets of at least ~36 px for the small buttons, a larger hit area for text links without changing the look.
  - Contrast: dark text on orange badges, a darker red, darker goal line colours. The primary colour stays the one of the Home Assistant theme.
  - Checked with the largest font (no overflow) and with axe-core; a new test runs axe-core on the views and dialogs.
- Demo: page title and language set.

## 6.32.0

Block 77: discoverability test (#330). A fresh tester looked for 60 everyday features only in the README, the docs and the demo: 39 found right away, 21 only with effort, none missing. This version fixes what made them hard to find.

- **Complete tables of contents** on every doc page (DE/EN), generated from all headings (`scripts/doc_toc.py`; a test fails when one is out of date).
- **README "What Larder does"** names what was hard to find: opened items and shelf life after opening, own shelf life, best-before from a photo, thawed, recalls, pasting several lines, prices per store, reminder at the store, recurring purchases, portions, nutrition, diets and allergens, leftovers, long untouched packs, Open Food Facts, NFC quick access, the temperature warning.
- **"Where is what?"** in *Good to know* answers 16 more everyday questions with the path in the dashboard.
- **Notifications dialog** now lists every blueprint – the rarer ones (store reminder, opened items, monthly report, fridge door …) behind *More blueprints*.
- **Docs and dashboard agree**: *More → 🧠 Shelf lives (learned)*, 🔄 Import from Grocy, *For* instead of *Usage*, *Configure* on the main entry, the freezer entry appears once something is frozen, the receipt link points to putting away, topic headings instead of "Since 6.15:".
- **Demo**: the search finds generic terms (*Nudeln* → Penne) like the real one.

## 6.31.0

Block 74: change intervals – visible, scannable, by sensor.

- **Changes as a feature of their own** (#317): the dialog is now *More → 🔋 Batteries, rechargeables & changes* with a section **🔁 Changes** – water filter, descaling, testing the smoke detector, also **without stock**. Every … **weeks or months**, last changed, *🔁 Changed* (takes one piece if there is one). The interval can be set right in the add dialog of household items. The blueprint *batteries, rechargeables & changes* pushes due changes with a button **🔁 Changed** in the notification (the stock alerts blueprint got the same button and push tag, so with both there is only one push).
- **Scan to change** (#318): a code belongs to a change item or a rechargeable – a QR label, a barcode or the code the device already has, e.g. the Data Matrix code with the serial number on a power-tool battery. **📷 Scan code** in the editor assigns it; scanning in the dashboard (and the scan webhook) checks these codes first and asks *Changed today?* or *Charged or empty?* before the product lookup. A new NFC tag can be assigned to a change item too (push with *🔁 Changed*, event `larder_change_scanned`). Every change is kept with date and who did it (*changed 5×, every 49 days on average*). New in *Good to know*: **Scanning: which codes Larder understands**.
- **Due by sensor** (#319): a Home Assistant sensor makes a change due at a threshold – at most / from a value (*filter left 5 %*) or every N since the last change (*every 2000 l*); the interval stays the fallback.
- New WebSocket commands `larder/changes`, `larder/change_save`, `larder/change_delete`, `larder/change_done`, `larder/code_lookup`; `larder/rechargeable_save` takes `code`; `larder_replace_due` carries `key`, `months`, `due_by` and `url`.

## 6.30.0

Block 72: housekeeping (#312) – no change in behaviour.

- **Faster start**: the shelf-life lookup remembers its result per text and language (the table does not change at runtime). In a test with 120 packs, reloading all entries went from 3.5 s to 1.0 s, the stock overview from 87 ms to 6 ms and the data gaps check from 124 ms to 11 ms.
- **Faster dashboard**: an embedded panel that only opens dialogs no longer sorts and updates all cards on every change, the to-do lists are found once per update instead of once per card, and dates are formatted with a shared formatter. Loading the demo took about 80 ms instead of 168 ms, and with five times the data about 110–160 ms instead of 617 ms.
- **Less duplicate code**: one shared language helper (`larder-lang.js`) instead of 20 copies; unused helpers removed.
- **Tests**: the large dashboard test file is split into six that run in parallel (npm test 96 s → 25 s, pytest 41 s → 32 s).
- **Screenshots** renewed (start, shopping, more, get started, alerts, search, stock) and a new one of *More → Notifications* in *Good to know*.

## 6.29.2

- **Dishes with an emoji of their own**: the name beats the row of the table – pizza 🍕, fries 🍟, burger 🍔, döner/gyros 🥙, sushi 🍣, curry 🍛, lasagne/gratin 🫕, Maultaschen/ravioli 🥟, croissant 🥐, pretzel 🥨, pancakes 🥞, waffles 🧇, ice cream 🍨, soup 🍲 and more (not for household items, medicines and vouchers).

## 6.29.1

- **Icons by product instead of by category**: every row of the shelf-life table gets its own icon (text attribute `food`), the category icon is only the fallback for mixed contents. Sauces 🫗 (ketchup 🍅) instead of the salt shaker of the spices, butter 🧈, milk and cream 🥛, yogurt 🥣, jam and honey 🍯, peanut butter and nuts 🥜, pasta 🍝, rice 🍚, hummus 🧆 and more – in the dashboard and the Lovelace cards.
- **Recognition**: fresh yeast (new row, about two weeks in the fridge; dry yeast stays pantry), coconut milk (new row – canned, no longer *milk*), *Schlagrahm*, *Kochrahm*, *Rahm* and co. as cream, *saure Sahne* as sour cream, *Hummus Tahin* as hummus (not nut butter).

## 6.29.0

Block 76: simpler II – everyday use.

- **Take out with undo** (#324): −1 on a pack card in the dashboard books *Used* at once; the toast offers **↩ Undo** and **🗑 It was thrown away**. *Undo* also after adding packs and after *Freeze* on the start page. New WebSocket `larder/undo_recent` (optional `device_id`, `redo: "thrown"`): everybody may take back their own booking of the last two minutes (the journal undo stays for administrators).
- **Plan for a weekday** (#325): day chips *Today · Tomorrow · Wed 9 …* above the date when planning; the *Week* tab shows **Still free** – the days of the coming week without a dish, one tap plans there.
- **Shopping: the list first** (#326): the explanation only on the first three visits, store, *I am going shopping* and templates in one folded line, unknown items say "add it at home when putting away".
- **Start page: one "To do" box** (#327): goal, *put away without best-before*, batteries, stocktake and the phone reminder in one box; *Thawed – eat soon* and *To thaw* merged; thawed food no longer appears twice.
- **Stock on the Larder page, More reordered** (#328): *🗃️ Stock* at the top of the Larder page (back with *📦 Entries*, the bar keeps *Larder* highlighted); More gets the sections *Print* (labels, contents list, meal plan – new entry) and *Household* (batteries).
- **Search by generic terms** (#329): *Nudeln* finds penne and spaghetti, *Käse* Gouda and Emmental – the same kind or family in the shelf-life table and own product groups (WebSocket `larder/search_related`), marked "fits …"; without a match *＋ Put away …* and *🛒 … onto the list*.

## 6.28.0

Block 75: simpler I – getting started.

- **Only packs** (#320): new feature switch *Reusable containers* (Configure → Features, and right in *Let's go*: "Yes, with containers / No, only packs"; WebSocket `larder/feature_set` for administrators). Off hides *Container* when adding, the empty-containers line, the filters *Filled/Empty*, batch cooking and container sizes; packs and bags stay. *Containers needed* when planning is now *From the stock for it*.
- **Notifications from the dashboard** (#321): *More → 🔔 Notifications* and step 4 of *Let's go*: the phone (notify actions of the app) with the exact name to enter, a test push, and the most important blueprints with one-tap import; a start-page line until one was imported (*Later* hides it for 30 days). Daily-summary docs explain every option (no more *as before*).
- **Blueprint batteries & rechargeables** (#322): one push for `larder_battery_low` and `larder_charge_due`; both events now carry `title`, `message` and `url` in the language of Home Assistant.
- **Watch a product** (#323): *👁 Watch a product* in the stock view sets a minimum for something that is not there at all (*always at least 2 packs of coffee*) – it goes onto the shopping list right away; `larder/stock_min` takes an optional `kind` (household items go onto their list).

## 6.27.0

Block 71: newbie test – fixes. A tester without any prior knowledge (only README, docs and the demo) worked through 15 everyday tasks; these are the fixes.

- **README for new users** (#311, #313): a first sentence for everyone (no special containers needed), installation and five getting-started steps right at the top (incl. the daily-summary blueprint), "What Larder does" by task instead of 16 long highlights, the documentation table as "read it when you …", only the last three versions under *What's new* (the rest is in the changelog), *Alternatives* rewritten as *Similar projects*, an up-to-date development section.
- **Planning a recipe** (#310): *Containers needed* lists only food (no batteries, medicines, vouchers), and nothing past its date is preselected.
- **Getting started** (#310): step 3 offers *📥 Put the shopping away* next to *＋ By hand*; ＋ starts with *Put the shopping away*; *Pack* is described as "cans, jars, pasta – with or without barcode"; *Create packs* asks for the contents first, the area after.
- **One word for one thing** (#310): barcode dialog *Thrown away* and *Move* (instead of *Discard*/*Rebook* in German), food packs *Used* (household and medicines *Used up*), *Open in Home Assistant* instead of *Open device*, *Choose ingredients* instead of *Containers* on the recipe page, a label like `Larder: Fridge` is no longer shown next to the storage kind.
- **Small things** (#310): no grey browser buttons (*How it works*, *Photo of the shopping*, *＋1*, 📷), compartment field with ✕ and 🏷 on one line, recipe buttons wrap, *Thawed* only for what is in the freezer, put-away dates as "5 Dec" instead of ISO, shorter placeholders and options that fit on a phone, a clear toast after choosing the shopping list.
- **Docs** (#311): *Stocktake of the week* in the blueprint table, household categories listed once, "own code (QR/NFC)" in the kinds table, German label names in the German docs, the shopping page *is* the shopping mode.

## 6.26.0

Block 50: order in the stock.

- **Stocktake in rhythm** (#182): *Done* remembers per compartment when it was checked (WebSocket `larder/stocktake_done`, stored as `checked`). Each week the compartment checked longest ago is due (never checked first, none checked within four weeks): a line on the start page (*Not this week* hides it for the week), on Saturdays at 10:00 the event `larder_stocktake_due` with title, text and a link that starts the stocktake of that compartment (`?place=…&stocktake=1`); new blueprint *Larder – stocktake of the week*; service `larder.get_stocktake_due`.
- **Printable contents list** (#183): `GET /api/larder/contents.html?area=…&compartment=…` (signed link) – A4 portrait, one table per compartment with contents, amount, best-before date, a ✓ column and empty lines for handwritten additions. From the compartment dialog (*📄 Print list*) and *More → 📄 Print contents list* (compartment, area or everything).
- **Long untouched packs in data care** (#184): packs stored for at least 180 days and never taken from since, oldest first, with *📅 Plan in* (meal plan) and *✓ Used up/given away* (taken out as eaten, not as waste). Packs have no fill date, so Larder notes the first day it sees a pack with its product (`pack_seen`; existing packs count from the update); bags and containers use their fill date. `larder/data_gaps` returns `untouched`.

## 6.25.0

Block 52: storing safely.

- **Use-by date** (#250): raw minced meat, poultry, meat, game, raw sausages and raw fish (shelf-life table, `USE_BY_IDS`) get *use by …*; after the date *⛔ do not eat any more* on the cards and in the daily summary (`build_summary`), and the push offers only *Thrown away* / *Used up* (no *+2 days*, no freezing). Not in the freezer (best quality). Per product in the product view (automatic / use-by / best-before; product field `use_by`, WebSocket `larder/product_use_by`). Best-before entity attribute `use_by`; `get_expiring` items `use_by`.
- **Thawed at a glance** (#189): *Thawed* remembers the day (attribute `thawed`, also in `get_expiring`); the start page lists everything thawed with until when. Cleared by a new filling or when it goes back into the freezer.
- **Do not refreeze** (#190): Freeze (start page, rescue list) and Move into a freezer area ask before thawed raw food goes back into the freezer; not for dishes.
- **Leftovers labelled** (#191): *Store the leftovers* fills *Lasagne (leftover from Dec 5)* with a date three days later.

## 6.24.0

Block 66: photos and pictures.

- **Put away by photo** (#284): **📥 Put the shopping away → 📸 Photo** (needs an AI task that reads pictures) – one or more photos of the shopping on the table. The AI lists every product with its count, fruit, vegetables and bread too, and uses the name of one of your products only when it is clearly the same (never merges similar ones). `POST /api/larder/shopping_photo`; the photo is not kept.
- **Photo and scanning in one go** (#285): the scan dialog has **📸 Photo of the shopping**; what the photo shows runs like a scan (known products to their place, already scanned ones counted up, the counter includes them). Unsure products go to the new ones marked **⚠️ please check**.
- **Product pictures** (#309): a small picture in the stock, the product view and the shopping list – the front picture from Open Food Facts (its address, product field `image`) or an **own photo** (made small in the browser, about 320 px, kept in `<config>/larder_pictures/`, served through a signed address `/api/larder/picture/…`). New feature switch **Product pictures** (*Settings → Features*): off = no pictures, own photos are deleted. WebSocket `larder/product_picture`.
- **Rechargeables: last charged and state** (#316) in the edit dialog.

## 6.23.0

Block 73: rechargeables with a tag and as boxes.

- **NFC tag for a rechargeable** (#314): the *new tag* question has **🔌 As a rechargeable** – choose one or create it (*cordless drill*). Scanning the tag sends the scanning phone *🔌 Cordless drill – charged?* with **⚡ Charged** and **🪫 Empty** (the buttons work right in the push); tapping it opens *Batteries & rechargeables* (`?batteries=1`). Event `larder_rechargeable_scanned`. **✕ 🏷** removes the tag; a tag belongs to one rechargeable.
- **Rechargeable boxes** (#315): a rechargeable gets an optional battery type and number (*Box 1: 12 × AA*) and is charged or empty (**🪫 Empty**, **⚡ Charged**). *Stock by type* shows *12 rechargeables (8 charged)*. WebSocket `larder/rechargeable_empty`; `larder/rechargeable_save` takes `battery`, `count`, `tag_id`.

## 6.22.0

Block 70: batteries and rechargeables – **More → 🔋 Batteries & rechargeables**.

- **Battery types in stock** (#307): household items (and packs) get a battery type, read from the name (*Varta AA 8er*, *Mignon*, *CR 2032*, *9V-Block*) or set by hand (product field `battery`). Stock per type with the products, a **minimum** per type – below it *Batterien AA* goes onto the household list once.
- **Devices with batteries** (#308): every device with a battery sensor in Home Assistant (sensor in %, or a low-battery binary sensor). Type and number per device, set once or taken over from another integration (attributes `battery_type`/`battery_quantity`, or a `…_battery_type` sensor, e.g. Battery Notes). Below the threshold (default 20 %) the device is on top and the start page shows *🔋 n devices need batteries*. **Replaced** takes the batteries out of the stock and remembers the day; missing ones go onto the shopping list. Event `larder_battery_low`, action `larder.battery_replaced`.
- **Rechargeables** (#265): name, charge interval, last charged, cycles. Due ones show on the start page (*🔌 charge n batteries*); **⚡ Charged** from the dashboard or the action `larder.charged` (by name, e.g. from an NFC tag). Event `larder_charge_due`.
- Hourly check (shopping list per type, the two events – each once).

## 6.21.0

Block 69: Larder for automations.

- **Actions** (#304) for automations, scripts, NFC tags, buttons and Assist – all with a response, all in the journal (marked as automation) and undoable:
  - `larder.take` – take out a product (opened first, then the earliest date; a group works too) or a chosen entry; `amount`, `outcome`
  - `larder.add_stock` – put away by name or barcode (GS1 brings the date), `packs`, optional `best_before`, `area_id`, `compartment`; ticks off the shopping list item
  - `larder.cooked` – a recipe was cooked: its ingredients are taken out like *Cooked* in the dashboard (`servings` optional); the response lists what was missing
  - `larder.add_missing_to_shopping_list` – everything below its minimum stock onto its shopping list (`kind`: all, food, household)
- **Meal plan as a to-do list** (#305): `todo.larder_meal_plan` – one item per planned meal from today on, due on its day. Ticking off = cooked (ingredients taken out), unticking opens it again; rename, move and delete work, a new item is a note (*Lunch: leftovers*). Plan and list stay in sync.
- **Larder's own calendar** (#306): `calendar.larder` with best-before dates (food, medicines, household items), thawing and the meal plan, live and without setup. On while no calendar is chosen; new setting *Larder's own calendar* under *Hints & notifications*.
- The main entry *Larder* now also sets up the calendar and to-do platforms.
- README: the Grocy link points to the actively maintained fork [iamkarlson/grocy](https://github.com/iamkarlson/grocy).

## 6.20.1

- **Plurals with an umlaut** are recognised like the singular: *Bratwürste*, *Würstchen*, *Äpfel*, *Nüsse* (before only *Bratwurst*, *Apfel* …).
- **Spices:** whole and ground spices and dried herbs are spices – Kümmel, Kreuz- and Schwarzkümmel, Nelken, Lorbeer, Thymian, Rosmarin, Majoran, Salbei, Kardamom, Sternanis, Piment, Wacholder, Safran, Garam Masala, Za'atar and many more (German and English). Spice words only count as the base word: *Kümmelbrot* stays bread, *Pfeffersalami* sausage, *Lebkuchengewürz* is a spice. *Kümmel/Ingwer gemahlen* are no longer ground coffee, *Mandeln gemahlen* are nuts, *Paprika edelsüß* and *Wacholderbeeren* no longer fresh produce.

## 6.20.0

Block 59: shopping together – and quick access.

- **Quick access** (#303): links that open a step right away – `?scan=putaway` (put away, camera starts), `?scan=take` (scan and take out), `?scan=add` (add by hand), `?view=shopping`. **More → 📲 Quick access** shows them ready to copy as `homeassistant://navigate/larder…` (iOS Shortcut, Action button) and as a web address (Android widget/tile, bookmark). An **NFC tag can be a shortcut**: the *new tag* question has **📲 As a shortcut**; scanning it sends the scanning phone a push that opens the chosen step (event `larder_shortcut_scanned`). WebSocket `larder/tag_shortcut`, `larder/tag_shortcuts`.
- **Shopping templates** (#247): **⋯ More → 📋 Templates** – sets like *Barbecue* or *Pizza night*, one item per line, optionally taken from the open items. They show as chips on the Shopping page; one tap puts every item onto its list, nothing twice. WebSocket `larder/shopping_templates`, `…_template_save`, `…_template_delete`, `…_template_apply`.
- **"I am going shopping"** (#248): **📣 I am going shopping** on the Shopping page fires `larder_shopping_started` (who, store, open items, ready text); the new blueprint **Larder – shopping started** sends the others *Yan is at Rewe – anything missing?* with a button to the list. New items show up live anyway.
- **Reminder at the store** (#249): new blueprint **Larder – reminder at the store** – entering the zone of a store sends the open items for that store in its order of sections; nothing when nothing is open. New action `larder.get_shopping_list` (optionally `store`).

## 6.19.0

Block 65: back to the community.

- **Products to Open Food Facts** (#275): the product view shows *🌍 Send to Open Food Facts* for products with a barcode – name, brand, quantity, category (filled in, editable) and an optional photo of the front. Only fills in, never deletes; household items and medicines go to Open Products Facts.
- **Prices to Open Prices** (#276): after a photo of a receipt, *📝 Just put away* shows *🌍 Share prices*. The photo is shown large with a warning to check it for personal data; it is sent as proof only after the tick. The shop is searched once in OpenStreetMap (Nominatim) and remembered by its name on the receipt. Only products with barcode and price; PDF invoices are never sent.
- **Settings section *Community***: user name, password, **test server** (on by default – everything goes to `world.openfoodfacts.net` and `prices.openfoodfacts.net`). Only administrators; `POST /api/larder/community/product|prices`, WebSocket `larder/community_status`, `larder/shop_search`, `larder/shop_location`.

## 6.18.0

Block 68: quick put-away.

- **Nothing scanned gets lost** (#296): *Done* in the put-away scan dropped the new products when *📍 put away the new ones* was not tapped first. Now *Done* always takes them.
- **One list** (#297): new products go to their suggested place right away; then one list shows everything just put away – for new products name and kind (food, household, medicine), for all best-before date (💡 suggestion from the last purchase, 📷 photo), price, area and compartment. `content` and `kind` per row in `larder/put_away_save`.
- **Put away first, details later** (#298): *Later* closes the list; the start page reminds you with *📝 7 put away without a best-before date – add it now* (food of the last 7 days without a date).
- **Best-before suggestion and photo** (#299, #300): the suggestion from the last purchase and 📷 for the printed date are part of the one list right after scanning (before only in the second list).
- **Scan the date along** (#301): GS1 2D codes (DataMatrix, QR with GS1 Digital Link, element strings with or without brackets) are understood – the GTIN finds the product like its EAN, the best-before (15) or use-by date (17) goes onto the new pack (*✓ Peas → Freezer · 📅 2027-06-30*); for new products it is kept for the list. Also when taking out and in the shopping mode.
- **Long and multi-page receipts and invoices** (#302): up to 120 lines instead of 30; a PDF or photo sent without a file type (`application/octet-stream`) is recognised by its content; a failure shows its reason.

## 6.17.1

- **Statistics**: the period of the year review is called *📅 Year review* (next to *1 year*, *Year* was ambiguous); the year to pick sits in its own bar; the explanations under *Rescued* and the trends are small grey notes.
- **Meal plan**: ✕ sits at the end of a dish's first line instead of on a line of its own; *Shopping list for the week* and *＋ Entry* look like the other buttons.
- **Docs**: new screenshots (start page, storage, cards, stock, shopping, recipes, More, statistics) and new ones for the journal, the meal plan and the year review; the READMEs list the journal, hiding features, diets, recipes from a link or PDF, printing the meal plan and the year review.

## 6.17.0

Block 67: balance and goals.

- **Rescued in euros** (#288): what was eaten (rescue list, *Cooked*, *Eaten*) or frozen with 🧊 Freeze within its *expires soon* days before the date counts as rescued, with its value where the price is known. Statistics (`rescued`, `rescued_value`), monthly report and year review show it. Freezing just in time is kept in the history (`rescues`).
- **A goal for the share thrown away** (#287): setting *Goal: thrown away below … %* (section *Hints & notifications*, 0 = none). The start page shows the month against it, the statistics a box *🎯 Goal*, the monthly report whether it was reached (`goal`, `goal_reached`) and the weekly review the month so far (`goal`).
- **Trends per category** (#289): per category of the shelf-life table, thrown away in the last 3 months against the 3 before (↑/↓), the share thrown away and a tip; `trends` in `larder/statistics`.
- **Year review** (#286): period **📅 Year** in the statistics – eaten, rescued, thrown away (count and value), top products, the share thrown away and the year before. Action `larder.get_year_review` (`year` optional), WebSocket `larder/year_review`, blueprint *year review* for a push on 1 January.
- **Recipe from a photo or PDF** (#294): the button reads *📷 Photo / PDF* and offers both ways, like the receipt.
- **Print the meal plan** (#295): **🖨 Print** on the *Week* tab opens a plain page (A4 landscape) with the next 7 days as columns and the meals as rows, persons and what to thaw per dish, optionally the shopping list of the week; print it or save it as a PDF in the browser. Signed link to `/api/larder/week_plan.html`.

## 6.16.2

- **Fix: AI recipe ideas and the receipt reader failed** with *not a valid option at 'structure.….fields.….description'*: Home Assistant does not accept a description on the fields inside an object of an AI task's structure. The fields of the recipe ideas (`diets`, since 6.15.1) and of the receipt lines (`line`, `household`, `price`) no longer carry one – the instructions already explain them. A test now checks every structure Larder gives the AI against Home Assistant's rules.
- **AI errors in the dashboard**: recipe ideas, recipe from a photo, the week suggestion and the receipt show a framed error – what failed in words, the technical detail small below it (for a bug report); recipe ideas also as a notice. Recipe ideas started while the *Week* tab was open now switch to the recipe tab, where the result or the error shows (before, an error there went unseen).

## 6.16.1

- **Recipes from more links** (#293): JSON-LD with line breaks inside strings, comments around it or the type as a URL, the recipe at any depth of the data, and schema.org microdata are read now; the request looks like a browser's. A page without any recipe data goes to the AI when an AI task is set up – it transcribes the visible page text and the recipe opens for checking (`ai: true`). Pages that block automatic visitors (HTTP 403/429/503, Cloudflare and similar protection pages) report `blocked` with a hint to use a screenshot.

## 6.16.0

Block 62: journal and lean interface.

- **Journal** (#262): **More → 📒 Journal** lists every booking of the last 30 days – put away, taken out, eaten/used up, thrown away, cooked, moved, opened, transferred – with amount, place, person and time, filtered by person, area and kind. Larder watches its own entities (contents, count, compartment, area), so every way in is caught: dashboard, card, device page, automations, actions. Administrators **undo** a single booking as long as nothing changed the entry since; consumption and history records of the booking are taken back. WebSocket `larder/journal`, `larder/journal_undo`.
- **Hide unused features** (#263): new settings section **Features** – medicine cabinet, vouchers, household items, prices, meal plan, recipes. What is off disappears from the dashboard (scope tabs, start page sections, adding, price fields and cost, recipe page/tabs, plan buttons) and from the reminders (best-before reminder, thawing, `larder.get_meal_today`); the data stays. `features` in `larder/settings`.
- **Pieces per pack when adding** (#292): the pack dialog, the list of new products after scanning and the receipt take *packs × pieces per pack* (Kinder bars 2 × 5 = 10 pieces); prefilled from the product or a clear package size (*5 x 21 g*). `pack_size` per item in `larder/create_items` and `larder/receipt_add`.

## 6.15.1

- **Instructions for planned dishes** (#290): dishes from the AI week suggestion and recipe ideas keep their steps in the plan (`steps` in `larder/plan_add`). Tapping a planned dish opens its recipe – a book recipe in the recipe book, else ingredients and steps; administrators save it with **📖 Into the recipe book**.
- **Diets** (#291): recipes can be tagged vegan, vegetarian, gluten-free, lactose-free, kosher, halal (`diets` in `larder/recipe_save`), with filter chips in the recipe book. New setting **Diets in the household** (section *Recipes & meal plan*): the AI's recipe ideas and week suggestion keep to it, book recipes are only suggested when tagged (vegan counts as vegetarian and lactose-free).

## 6.15.0

Block 61: recipes in detail.

- **Only check** (#258): in the *Cooked* dialog administrators mark an ingredient as *only check* (oil, spices); it counts for *Fits the stock* and the missing list, but nothing is taken out. Kept per recipe by ingredient name (survives editing). WebSocket `larder/recipe_check_only`; `check_only` per ingredient in `larder/cook_check`.
- **Recipe in a recipe** (#259): an ingredient line naming another recipe of the book (*Pizzateig*, *2 Pizzateig*) brings its ingredients – for the stock check, the missing list, *Cooked*, the cost and the week's shopping list, scaled by count and portions; up to three levels, no loops. `parts` (with `from`) in `larder/recipe_info`, `from` per ingredient in `larder/cook_check`.
- **Nutrition per serving** (#261): energy, protein, fat and carbohydrates per serving from the Open Food Facts data of the products in stock (amount in g/ml or count × contents per piece); *incomplete* when some are missing. `nutrition` in `larder/recipe_info`.

## 6.14.1

- **Stock view on wide screens**: product names are left-aligned and bold like the groups (they were small and centred). **▦ Columns / ☰ List** next to the search shows the stock in columns on wide screens (remembered on the device); a group stays one framed box over the whole width with its products in columns inside, so it is still recognised.

## 6.14.0

Block 51: meal plan complete.

- **Shopping list for the week** (#185): **🛒 Shopping list for the week** collects the missing ingredients of all dishes of the next 7 days (scaled to their persons), leaves out what the stock covers (too little → the rest), merges the same ingredient (*Sahne (300 ml)*, *Eier (3×)*) and puts them on the list – nothing twice, similar ingredients stay apart. WebSocket `larder/plan_week_shopping`.
- **Scale portions** (#186): recipes get **servings** (also read from a "Portionen: 4" line of photo recipes); the recipe shows **👥 − n persons ＋** with the scaled ingredients; *Cooked* checks the scaled amounts and takes as many packs (`take` per ingredient, `amounts` in `larder/cook_done`). WebSocket `larder/recipe_info`; `servings` in `larder/recipe_save`, `larder/cook_check` and `larder/plan_add`.
- **What's for dinner today?** (#187): new blueprint *meal_today* – a push in the afternoon with today's dishes, what is missing and what still has to thaw, with **✓ Cooked** and **→ Tomorrow**. Action `larder.get_meal_today`; **→ Tomorrow** also in the meal plan (WebSocket `larder/plan_move`).
- **Meals per day** (#251): breakfast, lunch, dinner (setting *Meals in the meal plan*); the plan is sorted by them, older entries are dinner. `meal` in `larder/plan_add`, `meals` in `larder/plan_list`.
- **Notes and products** (#252): **＋ Entry** plans a note (*leftovers*, *eating out*) or products from the stock (*frozen pizza*) without a recipe; *Cooked* takes the products out. `kind` (`dish`, `products`, `note`) per plan.
- **Cost per week** (#253) and **per serving** (#260): from the prices in the stock – proportional with amount and contents per piece, by the piece, else one pack; *n without a price*. `cost` per plan and `week_cost` in `larder/plan_list`, `cost` in `larder/recipe_info`.

## 6.13.0

Block 64: put away fast, each to its place.

- **A place per product after scanning** (#272): **📍 Put away the new ones** lists every new product with its own name, count, kind, area and compartment (all changeable); **📥 Put away all** adds them (one call per kind and place, nothing merged), then the list for price and date. Also for unknown items of the shopping mode. WebSocket `larder/put_away_plan`.
- **Place suggestion** (#273): group first (where most of the group is – beats the product itself), then the product, the last time, then the **shelf-life table** (storage kind → the area of that kind, its most used compartment for that category). Opened packs do not count for the majority (weighted by packs). Known products scanned or ticked off go there too. `reason` `group`/`table` with `group`/`storage` in `larder/place_suggest`.
- **Visible feedback for every scan** (#274): *✓ Butter → Kühlschrank · 7 scanned*, *✓ New: … – place at the end*, scanned twice counts as two; the text flashes in the dialog as well (tablets without vibration).
- **Area and compartment belong together** (#278): when the area changes (card, move, dialogs) the compartment stays only if it is used in the new area; suggestions only show compartments of that area.
- **✕ in the compartment field** (#279): empties it in one tap, then all compartments show again.
- **Receipt** (#280): the AI gets your product names and maps a till abbreviation only when it is clearly the same product (*Heinz Toma.Ket* → *Heinz Ketchup*); lines with different prices stay apart; every line shows what was read and recognised and gets its own place; known products join theirs, moved ones are created where you put them. `line` per item; `larder/receipt_add` takes `kind`, `area_id`, `compartment`, `moved` per row.
- **Deprecation fixed** (#281): no more `device_registry.devices` used as a mapping (ends with Home Assistant 2027.9).
- **Used up instead of eaten** (#282): household items and medicines say **✅ Aufgebraucht / Used up** on the card, the tiles, the stocktake and when emptying several.
- **Household categories** (#283): more words and brands (word start or end of a compound), new categories 🪥 dental care, 🤧 tissues, 🧰 tools & office supplies; *other* gets 🏷️. New products that are clearly household items are suggested as such; packs that look like household items show up in data care with **Convert to a household item** (never merged; a twin of the same name is mentioned).

## 6.12.0

Block 63: groups in the stock.

- **Search in the stock view** (#270): **More → 🗃️ Stock** has a search field like the Larder page – by name, brand and group; a hit on a member shows its group too.
- **Groups sorted in** (#271): a group is no longer a box on top but sorted into the list by its name (*Preiselbeeren* under P) with its total and minimum stock, its products indented right below it and not repeated under their own letter.
- **Group suggestions in data care** (#269): products sharing their base word (*Vollmilch*, *Fettarme Milch* → *Milch*; *Schwartau Preiselbeeren*, *Wild-Preiselbeeren* → *Preiselbeeren*) are suggested as a group for administrators. **Into group …** groups them, **No** hides the suggestion for good; nothing is grouped or merged by itself. `group_suggestions` in `larder/data_gaps`; WebSocket `larder/group_suggestion`.

## 6.11.2

- **The page scrolls like a website**: the dashboard no longer scrolls inside its own box, the page itself does; the header sticks to the top and the navigation to the bottom. So in the Home Assistant app **pull to refresh** works from anywhere at the top of a page (before only on the header), a **tap on the status bar** scrolls back to the top, and swiping on the navigation no longer stretches it. The selection bar sits right above the navigation.
- **✕ in every dialog**: every dashboard dialog has a ✕ in the top right corner that stays visible while a long dialog (a compartment, a product, the stock) scrolls – no more scrolling down to close it.

## 6.11.1

- **Faster first states after a restart**: the keyword patterns of the shelf-life table are now compiled once at setup outside the event loop. Before, the first content entity compiled them while writing its state, which on a Raspberry Pi could take about half a second and logged *Updating state for text.…_inhalt took 0.4 seconds*.

## 6.11.0

Block 60: group and convert products.

- **Parent products without merging** (#254): in the product view administrators put products into a group by hand (**📦 Belongs to**, e.g. *Milk* over *whole milk* and *low-fat milk*). The products stay separate – nothing is merged or grouped automatically. The stock view shows **📦 Groups** with the total; a group has its own minimum stock and puts the group name on the shopping list (not when a member is there already); a recipe naming the group takes any member, a line naming a member takes only that one; the meal plan's missing list counts the group too. WebSockets `larder/product_group`, `larder/group_min`; `larder/stock` returns `groups`; attribute `group` on the content entity.
- **Contents per piece** (#255): what one counted pack holds (500 g, 1 l, 6 pieces), by hand or read from the package size (*500 g*, *6 x 0,33 l*). The stock view shows the total (*≈ 1 kg*); the recipe book warns *⚠ only 300 g there (500 g needed)* for lines starting with g/kg/ml/l. **Pieces per pack** also for food packs (a crate of 6 bottles): the shopping list counts in packs and putting away adds a whole pack. WebSocket `larder/product_size`; `size` and `amount` per product.
- **Unit price** (#256): the price and *Prices per store* also show €/kg, €/l or €/piece when the size is known (`unit_price`).
- **Amount per tap** (#257): per product how much −1 takes (2 slices, 100 g for containers in grams); buttons show *−2* / *−100 g*. *Cooked* and *Replaced* still take one. WebSocket `larder/take_step`; `larder/pack_take` takes an optional `amount`; attribute `take_step`.

## 6.10.0

Block 58: shopping list 2.0.

- **Quick add** (#243): chips below *Onto the list …* with what you buy often (put away in the last 60 days) and what was struck off or put away lately – not what is on the list already; typing suggests your known products. WebSocket `larder/shopping_suggest`.
- **Amount and note per item** (#244): tap an item for *2×* and *lactose-free*; kept in the to-do item's description (`todo.update_item`), on lists without descriptions in brackets behind the name. *2×* puts two packs into stock when ticked off. Similar products are never merged. WebSocket `larder/shopping_note`; `larder/shopping_check` takes `packs`.
- **Running total** (#245): *about €19.24 open · €5.37 in the basket · 1 without a price*, with the chosen store's prices, else the last paid ones; `price` and `description` per item in `larder/shopping_mode`.
- **Paste several lines** (#246): a pasted list becomes one item per line, with a preview to untick; nothing twice. WebSocket `larder/shopping_add_many`.

## 6.9.3

- **Strike items off the shopping list** (#242): **✕** next to an item on the Shopping page removes it from its list – not bought, nothing goes into stock (Home Assistant's `todo.remove_item`, works with every list that can delete items). **Undo** in the notice puts it back on the same list; a product with a minimum stock says that it comes back when it runs low. WebSocket `larder/shopping_remove`; `larder/shopping_add` takes an optional `list`.

## 6.9.2

- **Move: choose a compartment** (#241): **📍 Move** shows the compartments used in the chosen area as chips again (they were missing), so you can tap one instead of typing it.

## 6.9.1

- **Put away by hand: bags with an NFC tag** (#239): **📥 Put the shopping away → ✍️ By hand** now asks what it is – pack, **bag**, household item or medicine – so vacuum-packed meat from the butcher becomes a bag and gets its NFC tag right after adding. A food pack already added can be turned into a bag on its card (**More → Convert to … → Bag**, renamed to the next free bag name) and then get a tag.
- **Move empty containers without filling them** (#240): the fill dialog has **📍 Only move (stays empty)**, and the selection bar **📍 Move** sets area and compartment of several entries at once – empty ones stay empty, contents and date stay.

## 6.9.0

Block 56: shopping, recipes and wording – the rest of the newcomer UX test, plus store sections that fit your store.

- **More store sections** (#237): 🍝 *Pasta & rice*, 🥫 *Canned food*, 🧁 *Baking* (flour, sugar …), 🧂 *Spices*, 🌏 *International food* (Asian, Eastern European, Turkish …) and 🍫 *Sweets & snacks* (split from *Dry goods* and *Breakfast*). Products are sorted by kind, the row of the shelf-life table and keywords; keywords now match at word starts, so *Preiselbeeren* is no drink and *Schweinefleisch* no wine any more. In an order saved before, the new sections go behind their old neighbour; your own choice per product stays.
- **Own store sections** (#238): add, rename and delete them under **More → 🏪 Store sections**; they appear in the order, at the stores and in the section choice on the card. A deleted one sends its products back to the suggestion. WebSocket `larder/section_own`, `own` in `larder/sections`, `own_sections` in `larder/settings`.
- **Shopping page refreshes itself** (#224): when a list changes elsewhere; *Prepare the order*, *Recurring* and *Refresh* moved under **⋯ More**. What you just ticked off stays with *Price/date*.
- **Wording on the Shopping page** (#225, #226): **＋ Store** instead of a bare ＋, *unknown – add it below* instead of *new – added at the end*.
- **Recipes** (#227, #233): the AI choices sit in a box **✨ AI ideas from your leftovers**; the buttons say what they do (*☑ Containers*, *📷 Photo*, *🔗 Link*, *＋ Recipe*).
- **Container sizes explained** (#228) with an example; **cook ahead** (#229) asks for the size of variable containers as a step of its own, only for the chosen ones.
- **Small wording** (#230–#232, #234–#236): *Get started* says why step 1 is done (*8 areas found*); tiles show *Dose 8 (2 l)*; the shopping list in the add dialog explains what it is for; the label design options are folded; the export says *All entries*; the push button reads **Best-before +2 days**.

## 6.8.0

Blocks 54 and 55: a calmer start page, filling and putting away without stumbling – from the newcomer UX test.

- **Shorter start page** (#209): below the tiles the two most urgent boxes stay open; everything else – quiet sections like *Household*, the month tile, data care – folds into **n more sections**, naming what is inside. The device remembers whether it is open.
- **Act right on the tiles** (#210): every *use soon* tile has **😋 Eaten** (expired ones **🗑 Thrown away**) and, when it keeps in the freezer, **🧊 Freeze**. WebSocket `larder/freezable`.
- **Repair hints with links** (#211): *Assign areas* and *Empty expired containers* list every entry with contents, place and **open**, like the best-before hint.
- **First start explained** (#212): one sentence on what Larder does and **How it works** – container, bag, pack, household item, medicine and voucher in one view.
- **Shopping list in step 2** (#213): the list is picked right in *Get started* instead of a hint at *Configure*. WebSocket `larder/shopping_list_set` (administrators).
- **Empty containers** (#214, #215): *Empty containers: 3 × 1 l* instead of *Free: …*; empty containers stand after the food, in a row of their own.
- **Link to the areas** (#216): *14 entries without a compartment* in the compartments view links to the areas.
- **Vacuum asked once** (#217): the fill dialog asks **Do you have a vacuum sealer?** once per household; *No* turns the preset off and removes the tick from empty containers (filled ones keep theirs). WebSocket `larder/vacuum_answer`, `vacuum_asked` in `larder/settings`.
- **Fill dialog** (#218–#221): a hint *Leave it empty – Larder estimates*, **Barcode** instead of *EAN*, *stored on* as a date only, and an example in the amount field (*e.g. 2 – optional*).
- **Putting away** (#222, #223): the button next to the barcode field says **Add**; goods without a barcode (fruit, bakery bread) go in by name.

## 6.7.0

Block 53: clearer for newcomers – from the newcomer UX test.

- **One way to put the shopping away** (#193): Start, Larder, Shopping and More have one button **📥 Put the shopping away** with three ways inside: **📷 Scan**, **🧾 Receipt or invoice**, **✍️ By hand**, plus *Recently put away*. The 📷 in the header stays for looking up and taking out; the second scan button on the start page is gone.
- **Receipt reader asks first** (#206): *Receipt or invoice* opens its own dialog – **📷 Photo of the receipt** or **📄 PDF invoice** – and then the list with the products read from it, no empty row first.
- **Settings in sections** (#194): the settings form is split into *Shelf life*, *Shopping*, *Recipes & meal plan*, *Hints & notifications*, *Emergency supply* and *Advanced*; the last four start folded.
- **Words on the buttons** (#195): *Grouped by: Nothing · Area · Compartment · Category* instead of a ☰ that meant grouping; **＋ New**, **☑ Select**, **✏️ Edit** and the view button with its name (**▦ Tiles**, **☰ List**, **🗂 Cards**); with four sides the scope switch shows the word under each symbol.
- **Storage kind of each area** (#196, #208): editing areas shows what Larder recognised (*❄️ Fridge*, *🥶 Freezer* … or *❓ not recognised*); the area dialog has **Storage kind** – automatic or your choice – which counts like a label `Storage: …` for estimates, freezing and what goes first. *Storage kind (label)* is now *Larder label*, *Used for* is now **For**. WebSocket `larder/area_storage`, `larder/area_storage_set`.
- **Data care per product** (#197): one line per product with everything missing (*missing: best-before · price · area/compartment*) and one dialog to fill in exactly that; `products` in `larder/data_gaps`.
- **Plain wording for days** (#198, #207): *tomorrow*, *in 3 days*, *in 2 months*, *expired yesterday* instead of *1 d* or *expired (1 d)*; recipes say *What expires within 3 days* instead of *Default (3 days)*.
- **Safer container card** (#199, #202): the card and its header are titled by the contents (*Salmon*, *Dose 1* small below; empty: *Empty · Dose 1*); **😋 Eaten · 🗑 Thrown away** sit at the bottom instead of a big *Empty container* at the top; *Open device* moved under More.
- **Onto the list and undo on the Shopping page** (#200): **Onto the list …** at the top adds an item (its own list, else the default, nothing twice); after ticking off a short *Milk → Pantry · Shelf* with **Undo** puts it back on the list and takes the pack out of stock again. WebSocket `larder/shopping_add`, `larder/shopping_undo`.
- **Own icons in More** (#201): ♻️ Rescue this week, 🔄 Import from Grocy, 🧠 Shelf lives (learned) with a short description – no second 🛟, 📋 or 📥.
- **Tiles** (#203, #204, #205): names get up to three lines with proper hyphenation and the full name as tooltip; the compartment shows as **📍 compartment** on its own line (and 📍 in the list); the compartment heading's button reads **🏷 Open compartment**.

## 6.6.1

- **Repair hints say what and where** (#192): *Filled containers without a best-before date* listed only generic names (*Dose HA-7VDCL64Z*). Every line now shows the **contents**, the container, the **area and compartment** and a link **open** that jumps straight to it in the dashboard. After *Estimate*, a second step lists what the estimate did not know – with the same links – instead of just closing. The fields of *Assign areas* and *Empty expired containers* show the contents too.

## 6.6.0

Block 47: online shopping – without reading e-mails.

- **Prepare the order** (#176): **Shopping → 📦 Prepare the order** lists what runs out before the delivery after the chosen delivery day (by consumption, delivery day + lead time) and what is below its minimum stock, with how many (packs for household items) – **📋 Copy** for the shop's app or **🛒 Onto the shopping list**. WebSocket `larder/order_prepare`, `larder/order_to_list`, `larder/delivery_set`.
- **Delivery day** (#177): the remembered delivery day brings a push in the morning with the new blueprint **Larder – delivery day**; its button (`/larder?putaway=1`) opens put away, and afterwards the list of 6.1. A past day is forgotten. Service `larder.get_delivery`.
- Reading invoices from e-mail (IMAP) stays in the backlog (#178, waiting for votes).

## 6.5.0

Block 49: throw away less.

- **Freeze instead of throwing away** (#179): what is in the fridge, expires within 2 days and keeps in the freezer (the table has a freezer value for its row) gets **🧊 Freeze** in the daily summary's push per entry (right after *Used up*) and in the rescue list. It moves to the freezer area (the only one, else the one with most in it) and gets the freezer date of the table from today. Action `LARDER_FREEZE_<id>`, WebSocket `larder/freeze`; entries of `get_expiring` carry `freezable`.
- **Rescue list of the week** (#180): new blueprint **Larder – rescue list of the week** (Sunday 17:00) – what has to go this week and is not planned yet, frozen food near the end of its best quality included, with the button **Into the meal plan** (`/larder?view=recipes&week=1` opens the week suggestion). **More → 🛟 Rescue this week** in the dashboard. Service `larder.get_rescue_list`, WebSocket `larder/rescue_list`.
- **What you throw away most** (#181): the statistics show the top 5 thrown-away products with count, value and one tip each (*lower the minimum stock*, *freeze half of it*, *buy a smaller pack*); `waste_top` in `larder.get_statistics`.

## 6.4.0

Block 37: cooking with the stock.

- **🍳 Cooked on a recipe** (#136): Larder shows per ingredient the container or pack it would take (earliest date first; salt, pepper, water and oil count as always there); after checking, a pack less, a portion of a container with several, else the container is emptied as eaten. *Cooked* in the meal plan uses the same and now counts packs as consumption. WebSocket `larder/cook_check`, `larder/cook_done`.
- **Leftovers into a container** (#137): after cooking (recipe or meal plan) **🥡 Store the leftovers?** offers the empty containers; the fill dialog opens with the dish as contents and the date estimated.
- **What can I cook?** (#138): sort **Fits the stock** on the recipes page ranks the recipe book by the share of ingredients in stock and what expires soon – without AI – with *✓ 3/4 there · 1 expiring soon · missing: cream*. WebSocket `larder/cook_ranking`.

## 6.3.0

Block 48: better recognition.

- **Open Food Facts categories and labels** (#173): a scanned product keeps the shelf-life row its categories point to (*meat analogues* → plant-based, *plant milks* → milk, *jams*, *canned fish* …); a *vegan* or *vegetarian* label turns a "salami" or "sausage" into plant-based. Stored with the product (`table`), it decides the estimate, the icon and the store section; the name is only the fallback.
- **Choose the kind yourself** (#174): data care lists food the table does not recognise – tap it and pick the kind (e.g. *Juice / smoothie*); the product view has **🧭 Kind for the shelf life**. Remembered for exactly this product, before Open Food Facts and the name. WebSocket `larder/table_rows`, `larder/table_row_set`.
- **Your shelf life from the history in data care** (#175): the suggestions from Estimates (*thrown away before the date* / *eaten long after it*) are counted in data care with a link to accept them.
- Remembered estimates are kept per chosen row.

## 6.2.0

Block 44: freezer first, compartment suggestion, the user's language.

- **Freezer first** (#159): frozen containers within the last weeks of their best quality are planned in the **week suggestion** – after what expires within a week in the fridge, before long-life food – and shown with 🧊; frozen food far from that date is not suggested (nothing is thawed at random). **Recipe ideas** get them too, marked *frozen, use soon*. Accepting a day brings the thaw reminder as before. New setting *Freezer first: weeks before the end of best quality* (6, 0 = off).
- **Compartment suggestion** (#160): when adding bags or packs or filling a container whose place varies, the compartment is suggested from the contents – where exactly this product is, else where it was last time, else the compartment with the least in it in the chosen area – with a short hint why. A compartment typed by hand is never replaced. WebSocket `larder/place_suggest`.
- **The user's language** (#172): the dashboard sends the language of your Home Assistant profile with an estimate (`language` in `larder.estimate_best_before`). Its words come first (*pommes*: apples for a French user, chips for a German one) and the tip is in that language; remembered estimates are kept per language where the meaning differs. Without a user (notifications, sensors, automations) the system language counts. For German and English the French and Dutch words are no longer used at all.
- *Pommes* (chips) is recognised as a dish; table version 12.

## 6.1.1

- **Plant-based products are recognised as plant-based** (#171): *vegan*, *veggie*, *vegetarisch* or *pflanzlich* together with a meat, sausage or fish word now always gives the plant-based row (tofu, tempeh, seitan & co.) – vegane Salami, Wiener and Mortadella, Veggie Hack (was ground meat, 1 day), Veggie Bratwurst, vegane Schnitzel, Like Chicken, vegetarisches Gyros, vegane Nuggets, Beyond Burger, veganer Räucherlachs. This changes the best-before estimate, the icon and the store section. Dishes (*vegetarische Frikadellen*) and dairy alternatives (*vegane Butter*, *Sojajoghurt*) keep their rows.
- New words: Oatly (plant drink), Hafer/Soja Cuisine (cooking cream), Mortadella, Lyoner, Bierschinken, Nuggets.
- Remembered table estimates are recalculated (table version 11); your own corrections stay.

## 6.1.0

Block 46: finishing the shopping – from real use after an online order.

- **List after putting away** (#167): **Done** after putting away and **Add** after a receipt open **📝 Just put away** – price, best-before date, area and compartment of every row in one list, one **Save** (only changes are sent; dated new packs get an entry of their own). **More → 📝 Recently put away** shows the last 7 days, *only incomplete ones* by default. Put away, the shopping mode, the receipt and ＋ all count. WebSocket `larder/put_away_recent`, `larder/put_away_save`.
- **Best-before suggestion** (#168): the date field is prefilled from earlier purchases of exactly this product (the median of how many days it kept when put away, last 5 purchases), else – for fresh food only – from the shelf-life table. Shown with a dashed frame and *💡 Like the last purchase: 9 days*. Also in the inline *Price/date* of put away and the shopping mode; `put_away` returns `suggest`. Similar products never share their history.
- **Online invoices and PDFs** (#169): **🧾 Receipt / invoice** takes PDFs (also several pages) and screenshots of invoices and order confirmations (REWE online, delivery services); delivery and service fees, deposits, discounts, VAT and missing items are left out, the store is read from the header (*REWE Markt GmbH* → *Rewe*).
- **Price later** (#170): **💶 Price per pack** in the product view (optionally with the store) sets the price on all packs of exactly this product; data care *Without a price* opens the product view. WebSocket `larder/price_set`.

## 6.0.1

- **Wildpreiselbeeren were estimated as game** (raw meat). The French and Dutch keywords of 6.0 (*wild* = game in Dutch) took German words starting the same way. They now only count when no German or English keyword matches, and short ones only as a word of their own. This also fixes *Sellerie* (was salt), *Spekulatius* (was bacon), *Wildlachs*, *Wildreis*, *Wildkräuter* and *Wildheidelbeeren*.
- **Preiselbeeren and Wildpreiselbeeren count as jam** (an opened jar in the fridge), no longer as fresh berries; likewise cranberry sauce.
- Remembered table estimates are recalculated (table version 10); your own corrections stay. Dates already set on containers are not changed – correct them once if needed.

## 6.0.0

Block 45: new languages, import from Grocy, card editor, recipe from a link – and old leftovers removed. A major version because of the languages and the removals below.

**Before updating**

- The blueprint **Larder – expiry notification** no longer has the input *Recipes button opens* (`recipes_page`); it had no effect since 3.0. Automations that still list it keep running, the leftover value is simply ignored; opening and saving the automation once drops it.
- Settings from version 0.5 and older (`ai_enabled`) are no longer migrated. If you update directly from 0.5, choose the *best-before estimate* once in the integration's settings.
- The dashboard's saved view options moved from the browser key `larder.experimental` to `larder.dashboard`; they are taken over automatically on first start.

**New**

- **French and Dutch** (#110): the dashboard, the four cards, the settings and repairs, notifications and speech, the daily summary, weekly review, monthly report and statistics, the meal plan's thaw reminders and the shelf-life table (food names, tips and area names like *réfrigérateur*, *congélateur*, *koelkast*, *vriezer* are recognised). Other languages fall back to English.
- **Translations are marked as such** (#162): French and Dutch were made without a native speaker; the README and the docs say so and ask for corrections ([Languages](docs/en/good-to-know.md#languages)).
- **Import from Grocy** (#163): **More → 📥 Import from Grocy** reads Grocy's REST API once with an API key (not stored) and turns every stock entry into a pack – name, amount, best-before date, barcodes, *opened*, Grocy's *days after opening* as the product's own value. A preview first; Grocy places are matched to areas by name or chosen. Nothing is merged with similar products. WebSocket `larder/grocy_preview`, `larder/grocy_import` (administrators).
- **Visual card editor** (#164): all four cards (`larder-card`, `larder-stock-card`, `larder-shopping-card`, `larder-place-card`) have a form editor in the card picker; YAML keeps working.
- **Recipe from a link** (#165): **🔗** on the recipes page reads a recipe page's schema.org data (title, servings, time, ingredients, steps) without AI and opens it to check; the source link is kept, ingredients in stock get a ✓. WebSocket `larder/recipe_from_url` (administrators).

**Removed** (#161)

- Blueprint input `recipes_page`, the `ai_enabled` migration, the storage key `larder.experimental` (see above).

## 5.9.0

Block 38: shopping by store.

- **Price per store** (#139): a price can carry the store where it was paid. Larder remembers the last price per store and product; the stock view and the product view show **🏪 Prices per store**, cheapest first, and the price history names the store (*1,49 € (Rewe) → 0,99 € (ALDI Süd)*). Products are never merged: every name keeps its own prices.
- **The receipt knows the store** (#141): the AI also reads the store from the receipt header; it is shown (editable) in the dialog, and the prices of the receipt go to that store.
- **"I am at …"** (#140): **📍 Where are you?** in the shopping mode – at a store it shows what you bought there before (and everything without a known store), what you only bought elsewhere so far folded at the end, in the store's own order of sections (**🏪 Sections at …**). *Everywhere* shows the cheapest store under each item. A price entered in the shopping mode goes to the chosen store.
- WebSocket: `larder/stores`, `larder/store_save` (add, own order, delete), `larder/shopping_mode` with `store`, `larder/receipt_add` and `larder/shopping_details` with `store`; the receipt photo returns `store`.

## 5.8.0

Block 43: freezer at a glance, short pushes, own storage time per product.

- **Freezer** (#156): frozen food stays safe, so the date of a container in the freezer is the end of its best quality. Past it, Larder says *quality ↓* (orange, not red) and the summary *past its best quality for 10 days, use it soon* instead of *expired, should be emptied*; speech likewise. **More → 🧊 Freezer** lists everything frozen, longest first, with *frozen since* and *best quality until*. The date entity has the attribute `storage: freezer`, which follows moving a container; entries of `get_expiring` carry `frozen`.
- **Short version for pushes** (#157): the option **Short version** in the blueprints daily summary, weekly review, monthly report, opened items and medicines expiring – one short line per entry, only what and when. Services return `summary_short`, entries of `get_expiring` `line_short`.
- **Own storage time per product** (#158): in the product view **📦 Own storage time (days)** for fridge, freezer and pantry, e.g. for homemade jam – for exactly this product, before the table, also for things only kept in containers. WebSocket `larder/storage_days`.

## 5.7.0

Block 42: shelf life per product, German sources, a reminder of opened items.

- **"Use within … after opening" per product** (#154): in the product view **🔓 Once opened, use within … days** stores what the pack says – typed in or read by the AI from a photo of the label (**📷**). It belongs to exactly this product (only *Heinz Ketchup Zero*, never *Heinz Ketchup* as well). **Opened** and **Open** use it before the table; the tip says *from the pack*. WebSocket `larder/opened_after`, `opened_after` in the stock view; `POST /api/larder/date_photo?read=opened`.
- **German sources** (#153): cooked rice 1 day in the fridge (Verbraucherzentrale / DGE, *Bacillus cereus*; was 2), eggs also after the Verbraucherzentrale, game after the USDA-based chart of the University of Nebraska (6 months frozen, was 9). Rows without a confirmed source keep saying so.
- **Blueprint "Larder – opened items"** (#155): once a week a push with everything opened that runs out within the next days, with how long it has been open. Unopened food stays out.

## 5.6.0

Block 41: shelf life with sources, opened items at a glance.

- **Shelf-life table checked against sources** (#151): every row now names where its values come from – the **USDA-FSIS Cold Food Storage Chart**, the **USDA FoodKeeper** or **USDA-based extension charts** – and the tip and the remembered estimates show it. Rows without a confirmed source (bread, cake, pasta, coffee, spices …) say so instead of pretending. For a range the lower value is used. Corrected values include: steaks, chops and roasts 3 days in the fridge (was 2) and 4 months frozen (was 6), poultry 9 months frozen (was 6), fish 2 months frozen (was 3), leftovers and soups 2 months frozen (was 3), cold cuts 3 days, milk 1 week (was 4 days), yogurt 1 week (was 5 days) and 1 month frozen, hard cheese 3 weeks (was 4), lettuce and mushrooms 3 days, berries 2 days, citrus 2 weeks, potatoes and onions 1 month in the pantry, jam 6 months in the fridge, raw sausage (Bratwurst) 1 day and bacon 1 week as rows of their own. Remembered table values are recalculated; your own corrections stay.
- **🔓 Opened at a glance** (#152): a box on the start page lists everything opened – since when and how long it still keeps, the shortest first. **Opened** on any card now notes the day of opening (once), and the expiry reminder says how long an item has been open (*Mayonnaise (fridge, open for 7 weeks): in 7 days*); `larder.get_expiring` returns `opened` and `opened_days`.

## 5.5.0

Block 39: hidden features brought forward, and the shelf life after opening from confirmed sources.

- **Shelf life after opening from USDA FoodKeeper** (#150): **Opened** on a card no longer uses only the fixed setting, and **Open** on a pack no longer uses storage times. Both look up how long the product keeps *once opened* at its place – ketchup 6 months in the fridge, mustard 1 year, mayonnaise 2 months, soy sauce 1 month, olives 2 weeks, jam 6 months, milk 1 week, … (values from the USDA FoodKeeper, the lower value of a range) –, never longer than the printed date. The tip says where the value comes from. Without a table value the AI is asked explicitly for the time *after opening*; only then the setting applies (and the card says so). Ketchup, mustard, mayonnaise, soy sauce & co. now have rows of their own instead of sharing one (mayonnaise had 6 months, mustard too little). Remembered table values are recalculated.
- **Product view** (#142): tapping a product name in the stock view, **📦 Stock & history** in the barcode dialog and the search, and **📦 …: stock & history** on a card open one view with everything about the product: places with **−1**, minimum stock, **🔁 buy again by consumption**, price and value, and its history.
- **Compartments tab** (#143): **List · Areas · Compartments · Categories** – every compartment with its containers, **🏷** when it has an NFC tag, one tap to the compartment view.
- **Long press** on a tile starts the selection (#143), not only the small ☑.
- **Month tile** on the start page (#144), e.g. *📊 November: 2 thrown away, about €4*, leads to the statistics.
- **Recipes · Week** (#144): the meal plan and the week suggestion have a tab of their own; the next days stay visible under Recipes.
- **Opening a pack** offers **🥫 Transfer into a container** right away (#144).

## 5.4.0

All about speed – with Home Assistant's public ways only, nothing else changes in use.

- **Dashboard, cards and container cards redraw only when it matters:** Home Assistant passes on every state change of *any* entity (lights, sensors, …). Larder now checks first whether one of its own entities, a to-do list, the areas/devices, the language or the date changed, and otherwise skips the redraw. On a busy system the dashboard stays much smoother and the phone does far less work. A field you are typing in is still never overwritten and catches up as soon as you leave it.
- **Overview sensors computed together:** the five `sensor.larder_*` share one listener and work out all values in one go (one pass over the containers for *expired* and *expires soon*) instead of five listeners each doing it on its own.
- **Finding a container's entry** goes through a small index instead of searching all Larder entries each time (NFC scans, push buttons, products, stock, calendar). The index is rebuilt whenever an entry is set up, unloaded or removed.
- **Stock overview:** the takes are grouped once per product instead of searching the whole take history for every product.

## 5.3.4

Only Home Assistant's public ways to other integrations' lists (as with the calendar after the HACS review):

- **Shopping mode** reads the lists only with the action `todo.get_items` again; a list that cannot be read is shown with the reason (no direct access to the list as in 5.3.2/5.3.3). The speed-up of 5.3.3 stays: the stock is looked at once for the whole list.
- **New items on a to-do list** are added at the end. Moving them behind their store section needed direct access to the list and is dropped; the shopping mode still shows everything by store section in your order.

## 5.3.3

- **Shopping mode loads much faster:** the open items are read straight from the list (the action *get items* only as a fallback), and the stock is looked at once for the whole list instead of once per item.
- **Ready for Home Assistant 2027.8:** devices are no longer looked up with the deprecated `device_registry.async_get_device` (and `DeviceEntry.config_entries`), which logged *Detected that custom integration 'larder' calls device_registry.async_get_device* and would stop working in 2027.8. Every Larder entry finds its device through its own config entry now.

## 5.3.2

- **Shopping mode:** lists from other integrations (e.g. Google Tasks) are read straight from the list when the action *get items* fails, and one odd item no longer hides the whole page. Instead of *Nothing on the shopping lists* the page now says why: which lists were read with how many open items, a list that cannot be read (with the reason), or a list chosen in the settings that does not exist (any more). While loading it says so.
- **Settings:** saving the integration's settings no longer resets the order of the store sections chosen in the dashboard.

## 5.3.1

Fixes from everyday use (block 40).

- **Barcode dialog:** tapping a place (or **Details**) opens the card of that pack; food packs can be **transferred into a container** right there.
- **Transfer into a container:** **＋ New container** (administrators) creates a container and transfers the pack into it right away.
- **Writing NFC stickers:** after *＋ → Write a new NFC tag* (and wherever Larder writes a sticker) a step of its own comes up – **📡 Write now** opens the app's writer, **Write again** if no window opened, **Done** goes on to filling. Before, the app was asked once in the background and nothing happened if it missed it.
- **Container card:** **✍ Write a new sticker** links a blank sticker (blank stickers cannot be scanned); the NFC row is back below the date instead of under *More*. *Scan NFC tag* now says that blank stickers have to be written.
- The check whether the app can write stickers waits for the app's settings everywhere, so *✍ Write sticker* in a compartment no longer goes missing.

## 5.3.0

Compartments and NFC tags made easy (block 36).

- **New tag? Just scan it:** a tag Larder does not know yet asks *What is it for?* – a compartment (area and compartment with suggestions), a container (administrators) or *Ignore*. In the open dashboard right away, otherwise as a notification on the scanning phone. Tags with a name in Settings → Tags (used for something else) stay untouched; event `larder_unknown_tag`.
- **More → 🏷 Compartments & tags:** every compartment with something in it and every linked one, with its tag status. Tap one to link or write a tag, print its label or start a stocktake; tick several to print their labels at once.
- **🏷 where compartments are:** next to the compartment on a card and next to each heading of the Larder page sorted by *area and compartment*. The tag buttons are now at the top of the compartment view.

## 5.2.0

Notifications you can act on, and Larder in your own Home Assistant dashboards and automations (blocks 34 and 35).

**Notifications**

- **Buttons in the push:** the daily summary can send one push per expiring entry with **Used up · Thrown away · +2 days · On the list**. A tap does it right away, without opening the app (option *One push per entry with buttons*; re-import the blueprint). The buttons are also in the result of `larder.get_expiring` for your own automations.
- **Buy again by consumption:** **🔁** next to a product in the stock view puts it onto the shopping list as soon as it will not last until the next shopping trip by its consumption – before the minimum stock is reached, once per purchase (event `larder_auto_reorder`).
- **Weekly review:** a new blueprint sends on Sunday what was eaten and thrown away last week (with its value), what expires next week and optionally a recipe idea (service `larder.get_weekly_review`).

**Larder in Home Assistant**

- **Overview sensors** on the main entry: `sensor.larder_expired`, `sensor.larder_expiring_soon`, `sensor.larder_stock_value`, `sensor.larder_shopping_open` and `sensor.larder_supply_days`, e.g. for a red light at the fridge.
- **Two new cards:** **Larder: Shopping** (open items per list, button to the shopping mode) and **Larder: Compartment** (what is in an area or compartment, with −1 – e.g. for a fridge tablet).
- **Two new blueprints:** *fridge door reminder* (door opens and something expires today → announcement) and *say what is in a compartment* (compartment tag scanned → a speaker lists its contents).

## 5.1.0

Faster entry and a history per product.

- **Product history:** what happened to a product across all containers, bags and packs – *ham was in container 3 last week, in container 7 this week* – with how often a year, how long it lasted on average, how much was thrown away (and its value), the prices and a hint like *thrown away 2 of 6 times – buy smaller amounts or freeze some?*. Open it with **📜 History of …** on the card, **📜 History** in the stock view or in the barcode dialog (also from the search).
- **Best-before date from a photo:** **📷** next to the date when putting away, in the shopping mode, after *One pack more* and on the card. The AI reads the printed date (administrators with an AI Task); only month and year printed → the last day of that month.
- **Several packs at once:** **＋1** next to a product when putting away and after *One pack more* adds another pack without scanning again; price and date then apply to all of them.
- **Recently used:** the last products added appear as chips in **＋** and in the empty search. One tap adds one pack at its usual place, even when none is left.

## 5.0.0

**Larder is now in the HACS default catalogue** – search for *Larder* in HACS (or the Home Assistant Marketplace), no custom repository needed any more. Existing installations keep updating as before.

A big usability release: what you need often is one tap away, and every way into and out of the stock follows the same rules.

**Navigation and start page**

- **New bar:** Start · Larder · **Shopping** (with the number of open items) · Recipes · **More**. *Areas* and *Categories* are now groupings at the top of the Larder page (**List · Areas · Categories**); old links like `?view=areas` keep working.
- **More** replaces the ⋮ menu, in three sections: *Everyday* (put away, receipt, stocktake, batch cooking, labels), *Overview* (stock, statistics, emergency supply, data care) and *Setup* for administrators (edit areas, store sections, container sizes, export, estimates, settings).
- **Quick actions** at the top of the start page: 📷 Scan · 📥 Put away · 🧾 Receipt · 🍳 Recipe idea.

**Scan and search**

- **One 📷 Scan button** at the top of every page (Home Assistant app) that recognises what was scanned: a barcode shows the packs of that product, a container's QR code or NFC opens its card, a compartment label the compartment view.
- **🔍 Search** at the top of every page: type a product to see every place with count and date, with −1, open, move and one pack more – no scan needed. Barcode digits are looked up like a scan.

**Slimmer card**

- The frequent actions as big buttons at the top: **−1**, **Open**, **Used up / Empty**, **Move**. Below only contents, amount, best-before date and place; everything else (price, store section, list, minimum stock, nutrition, NFC, replacement interval, convert …) is under **More**.

**The same rules everywhere**

- **Put away (📥)** now ticks off the shopping list too, and price and best-before date are entered right in the list (**Price/date**) instead of on the card.
- **Bought – into stock?** puts known products straight at their usual place with one tap; the dialog only opens for new products.
- **Barcode dialog → ＋ Add a new pack** joins the pack at the usual place (then price and date right away, or move it) instead of always creating a new entry.
- **Unknown products** are split into food packs and household items everywhere (put away, shopping mode, scan, receipt). The receipt now also reads household goods (🧻) and creates new ones as household items.
- **−1 on the card and in the compartment view** asks *Used up* or *🗑 Thrown away*, like the barcode dialog, so thrown-away packs count in the history, the statistics and the value lost.

## 4.12.0

- **Data care:** once a month, while something is missing, the start page shows **🧹 Data care** (hide it until next month with ✕; **⋮ → 🧹 Data care** any time): opened packs without a date, packs without a best-before date, products without a price, entries without an area or compartment, and products used often without a minimum stock. Tapping an entry opens its card.
- **🫙 Opened since …** on tiles and in lists, so it is clear why the date of an opened pack is shorter than printed.
- **Receipt ticks off the shopping list:** products read from a receipt also complete their open items on the shopping lists, so the shopping mode and *Bought – into stock?* do not add them twice.

## 4.11.1

- **Receipt like the shopping mode:** products from a receipt that are already in stock go to their usual place and join a pack there (with the price from the receipt and, if entered, their own best-before date). Only new products are created at the area and compartment chosen in the dialog.

## 4.11.0

- **Scan in the shopping mode:** **📷 Scan** (Home Assistant app) ticks off the matching item on the list and puts it into stock. Known products that are not on the list go into stock anyway; unknown ones are collected with their name from Open Food Facts and added at the end.
- **Price and best-before date when ticking off:** **€ / date** next to a ticked-off item. The price goes onto the pack and into a new **price history** (stock view: *€1.79 → €1.99 → €2.49*); with a date, the new pack gets an entry of its own when it joined one with more packs.
- **🧾 Receipt** is now also on the start page and in the shopping mode (administrators with an AI Task), not only in ＋ → Pack.

## 4.10.4

Better categories, from a real larder:

- **New category 🧂 Sauces, oil & spices:** ketchup, mustard, mayonnaise, soy sauce, curry paste, tomato paste, oils and spices (before: sweets or dry goods).
- **Game:** venison (Reh), deer, wild boar, rabbit, and cuts like *Unterschale*, *Keule*, *Rücken*, *Nacken*; marinated meat and gyros count as raw meat instead of a dish.
- **Fish:** more kinds (redfish, sea bream, halibut, Alaska pollock …) and canned fish (herring fillets in tomato sauce or cream, sardines, tuna in its own juice) instead of a sauce or dish.
- **More:** Brezen as bread, pumpkin seeds and nut butters as dry goods, cocoa drinks (Caotina, Kaba) with coffee, jam brands and fruit spreads as sweets, ready meals (teriyaki, dim sum, gyoza) as dishes, more pasta shapes.
- Raw pudding rice: *Milchreis roh*, *Milchreis ungekocht* or *Rundkornreis* count as dry goods; plain *Milchreis* stays a dish (cooked).
- Long shelf lives on tiles and in lists are shown in months or years from 60 days on (*8 mo*, *4 y* instead of *1556 d*).
- Remembered table estimates are calculated anew, your own corrections stay.

## 4.10.3

Changes requested in the review for the HACS default catalogue: Larder no longer reaches into other integrations.

- **Calendar:** only Home Assistant's calendar entity features are used. **CalDAV calendars are no longer supported**, because Home Assistant's CalDAV calendar cannot delete events (before, Larder used the CalDAV integration's own connection). Choosing one is rejected in the settings; events written earlier stay in that calendar.
- **NFC tags:** emptying a bag no longer deletes its tag from Settings → Tags (that list belongs to Home Assistant). The link in Larder is still removed, and an old sticker scanned by mistake still says when the bag was emptied.

## 4.10.2

- **Plant-based food:** new category **🌱 Plant-based** (*Vegan & Tofu*) for tofu, tempeh, seitan, veggie burgers, falafel, hummus and dry soy chunks, lupin or pea protein (kept long when dry). Before, they showed up as *Other* or as a dish.
- Soup pasta (*Sternchen*, *Buchstaben*, soup noodles) counts as dry goods instead of a cooked soup; bagels, tortillas, pita and naan as bread.
- The shelf-life table was extended: remembered table estimates are calculated anew, your own corrections stay.
- **How long expired:** tiles and lists show *expired (3 d)* (months and years for older ones), the card *expired 3 days ago*.

## 4.10.1

- Releases are now created only after all checks (hassfest, HACS action, lint, tests) have passed for that version – preparation for the default HACS catalogue. No functional changes.

## 4.10.0

- **Shopping mode:** **🛒 Go shopping** on the start page (or **⋮ → 🛒 Shopping mode**) shows every list Larder uses, grouped by store section. Ticking an item off completes it on its list and puts it into stock right away at its usual place (as many packs as Larder asked for); unknown items are collected and added together at the end. *Bought – into stock?* does not offer them again.
- **Recurring purchases:** **🔁 Recurring** on the shopping page puts things you do not count onto the list on chosen weekdays or every n days (at 8:00), never twice while still open.

## 4.9.0

- **Voucher from a photo:** with an AI Task set up, **📷 Read from a photo** in the voucher dialog fills in shop, value, valid until and code from a photo; everything can be checked before saving. The code is returned to administrators only.
- Vouchers no longer show up as classic cards (view *cards with all details* and the classic panel); they always open their own dialog.

## 4.8.0

- **Vouchers:** **＋ → 🎟️ Voucher** keeps vouchers with value, valid until and place (area and compartment). They get a side of their own, **🎟️ Vouchers**, which appears once there is one, with the open value and what expired or was redeemed in the last 12 months. Tap a voucher to **redeem part** of it (the remaining value goes down), mark it **fully redeemed** or **expired**, or edit value, date and code.
- **Reminder:** vouchers warn 60 days ahead like medicines, have a section on the start page and are named in the medicine reminder (blueprint switch *Include vouchers*, service field `include_vouchers`), e.g. "the Thalia voucher worth 25 euros".
- **Code for administrators only:** the optional code is kept outside the entity state and shown to administrators only.
- With four sides the switch shows the other sides as symbols.
- Docs: example of a hygiene box with an NFC tag or QR code (household items in a compartment).

## 4.7.0

- **One-click setup:** *Add integration* now creates a main entry **Larder** without a device or questions, so the dashboard is in the sidebar right away. While Larder is empty, the start page shows **🚀 Get started** (assign areas, choose a shopping list, add the first item). Existing installations get the main entry automatically; the settings are under its *Configure*. Adding the integration again offers the QR ways for a container.
- **Shopping list by store section:** every product has a section (fruit & vegetables, bakery, chilled, frozen, drugstore …), suggested from kind and category and changeable on its card. Items Larder writes are moved behind the last item of the same or an earlier section on lists that can move items (Shopping list, Local To-do). The order is set under **⋮ → 🏪 Store sections**.
- **Emergency supply check:** **⋮ → 🛟 Emergency supply** compares the stock with the BBK example supply for 10 days (drinks, grain, vegetables, fruit, dairy, protein, fats) and checks candles, batteries, radio, hygiene and first aid. Missing things go onto the right shopping list with 🛒. Persons and days are settings; it can be switched off.

## 4.6.0

- **Replace regularly:** household items such as a water filter or vacuum bags get an optional interval (*Replace every (weeks)* on the card). The card shows when it is due, **🔁 Replaced** takes one piece and restarts the interval, and the household section of the start page lists what is due within a week under **🔁 Replace soon**. On the due day the event `larder_replace_due` fires; the stock alerts blueprint can send it as push (new switch).
- **Names:** the bottom bar says **Vorrat / Larder** (🥫) instead of *Lager / Storage*; the stock view is now **🗃️ Bestand / Stock**; the food side uses 🍎.
- Household items and medicines: **Used up** instead of *Empty container* on the card; counts and empty texts no longer speak of containers.
- Tests: comments and test names are in English now.

## 4.5.0

- **Medicines expiring:** new blueprint *Larder – medicines expiring* reminds you on the chosen weekdays (e.g. every Monday) of medicines and household items with a date that expire within their warning period, as push to several phones and optionally read out on Alexa. Nothing is sent when nothing is due; run by hand it sends a test. New service `larder.get_expiring_medicines` (count, expired, items, summary, speech) for own automations. The daily summary stays food only.

## 4.4.0

- **Medicines (pharmacy):** a third side next to food and household (**＋ → 💊 Medicine**, tab *Pharmacy*). Expiry date with a **longer warning** (new setting, default 60 days) and a section of its own on the start page; not part of the daily summary, recipes or food statistics. Areas with the label `Larder: Pharmacy` / `Larder: Apotheke` are offered only for medicines (the automatic assignment knows medicine cabinets and first-aid kits). Own default shopping list. Categories for pain, colds, digestion, wounds, allergy and vitamins.
- **Household items with a date:** optional expiry date (e.g. sunscreen) on the card and in the add dialog, with the longer warning in the household section of the start page.
- **Period after opening** (*Keeps after opening, months* – the jar symbol): **Open** now also works for household items and medicines and limits the date to that period.
- The card offers **Convert to …** food pack, household item or medicine.

## 4.3.0

- **Put away after shopping** (**📥 Put away** on the start page, in the stock view and under ⋮): the app's barcode scanner stays open for one product after another. Known products become one more pack at their usual place right away (household items: a whole pack), confirmed in the scanner; unknown ones are collected and added together at the end. Bought items of these products are taken care of. Without the app's camera the barcode can be typed in.

## 4.2.0

- **Barcode dialog:** when a scanned product is in stock, every place (opened and oldest first) offers, for one pack, **Used up**, **Thrown away** (recorded in the history and statistics with its value), **Open** and **Move**. **＋ Add a new pack** adds another pack of the same product, prefilled with name, brand, barcode, price and the place where most of it is. Household items: *−1 piece* instead of *Used up*, no *Open*. Products not in stock: unchanged.

## 4.1.0

- **Several shopping lists:** a default list for food and, optionally, one for household items (empty = the food list). Each product can get a list of its own (e.g. butcher, pharmacy) on its card or in the add dialog; it is remembered by product name. Emptying, minimum stock, running low, meal plan, *Time for … again?* and 🛒 all follow this; *Bought – add to stock* watches every list Larder wrote to.
- **Household statistics:** the switch on **⋮ → 📊 Statistics** shows what household items cost per month on average, spending per month for six months and per product use and cost per month (from pieces taken, with pack size and price at that time).
- **Recall warnings for household items:** with household items, Larder also fetches the lebensmittelwarnung.de feed of all product types and matches household items against the cosmetics and consumer goods warnings. Food is still matched only against food warnings.
- Fixed an error in the log (`ValueError: too many values to unpack` in `repair_hints`) when a device of another integration with identifiers of more than two parts was changed.

## 4.0.1

- iOS app: the dashboard no longer starts with the bottom navigation half off the screen, and the page can no longer be pushed up so that the header disappears. Since 3.8.1 the dashboard took the full screen height although Home Assistant places it below the status bar; it now measures the space it really has (also after rotating the phone).

## 4.0.0

**Breaking change:** areas can now be used for food, for household items or for both. After the update every Larder area is offered for both; assign the use once (repair hint *Larder 4.0: assign areas to food and household*, or **Areas → ✏️ → Assign use automatically**). Only labels are added, existing labels and their descriptions stay as they are. See [Food or household](docs/en/containers.md#food-household-or-pharmacy).

- **Household items** (**＋ → 🧻 Household item**): toilet paper, detergent, batteries and the like, without a best-before date. Counted in **pieces** (−1, stocktake and minimum stock per piece) with **pieces per pack**; the shopping list gets the number of **packs**, rounded up (*Toilet paper (Zewa, 2 packs)*). Stock and card show *12 rolls · 1.5 packs*. A pack is converted with **→ Household item** on its card (and back); nothing is converted automatically. Household items stay out of *expires soon*, the daily summary, recipes and the food statistics.
- **Areas for food or household:** an additional label `Larder: Household` or `Larder: Food` (German names work too) limits an area to one side; storage-kind labels with temperature and max. storage time stay untouched. Set it under **Areas → ✏️ → Used for**.
- **Food | Household:** a switch on the pages Storage, Areas, Categories and in the stock view, remembered per device. The start page shows both in two sections.
- The page **Containers** is now called **Storage** (German: *Lager*), as it also holds bags, packs and household items.
- **Barcodes beyond food:** if Open Food Facts does not know a barcode, Larder also asks Open Beauty Facts, Open Products Facts and Open Pet Food Facts; such products are offered as household items.
- Housekeeping: all code comments are now in English, unused texts removed, documentation and screenshots updated.

## 3.8.1

- iOS: the bottom navigation no longer moves up (and shows a black bar) when the page is scrolled to the end; only the content scrolls, header and navigation stay put.
- Barcode: a pack added by scanning keeps its barcode when its name is changed, and Larder remembers *barcode → your name*, so a later scan finds it. Packs without a barcode can be linked from the barcode dialog (**🔗 Link to a product in stock**).
- Blueprint *Running low and recalls*: running the automation by hand sends a test notification instead of logging an error. Re-import the blueprint.

## 3.8.0

- **Container sizes:** a fixed size on the card of a container, or **variable** for lids that fit boxes of different sizes (chosen at every filling, the last one suggested). **⋮ → 📏 Container sizes** takes the loose boxes for variable lids; the storage view shows the **free containers by size**. Size on tile and card.
- **Batch cooking** (**⋮ → 🍲 Batch cooking**): split one dish into several empty containers; with millilitres Larder suggests fitting containers by size and splits the amount, then the fill dialog opens for all of them with the amount per container.
- **Week suggestion** (**🪄 Suggest week** on the recipe page): dishes for the next days (5 by default) that use up what expires first, from the recipe book and/or the AI (new settings for source and days); swap or remove single days, then accept them into the meal plan.

## 3.7.1

- Compartment tag: **Write sticker** now shows right away that the tag is linked (it no longer has to be linked again with *NFC tag*); both buttons are offered directly.

## 3.7.0

- **Compartment tags:** a compartment (or a whole area) can get its own NFC tag or QR label (**🏷 Compartment tag** in the stocktake). Scanning it opens the compartment: everything there, oldest best-before date first, **−1** for packs, **Open** for containers and bags, and **📋 Stocktake** for exactly this compartment. Notification on the scanning phone, event `larder_compartment_scanned`.
- **Labels:** text colour (dark blue, dark green, dark red, brown; QR code and frame stay black), **inverted** chalkboard look (QR code on a white patch) and the **Larder symbol in the middle of the QR code** (highest error correction, left out on very small labels).

## 3.6.0

- **Running low:** products with a minimum stock that will only last the *days until the next shopping trip* according to the forecast appear on the start page under **⏳ Running low**, before they drop below the minimum. **🛒 Shopping list** or hide for a week; new setting *Running low: add to the shopping list right away*. Event `larder_running_low`.
- **Recall warnings:** every 6 hours Larder compares the public recalls of [lebensmittelwarnung.de](https://www.lebensmittelwarnung.de) (last 30 days, optionally one German state) with brand, contents and barcode of everything in stock. Matches sit at the top of the start page with reason, place, how they matched and a link; **Read** hides them. The card of the entry shows the hint. Event `larder_recall`; settings to switch it off or limit it to one state.
- **New blueprint *Running low and recalls*** for push notifications of both.

## 3.5.1

- The card of a pack shows the price per pack (own, remembered or the Open Prices estimate, marked as such) and, with several packs, what they are worth together.

## 3.5.0

- **How long it lasts:** every pack taken (−1, emptying, stocktake) is counted, moving and opening are not. The stock view and the card of a pack show *lasts about … · from n takes in …*; the forecast uses 90 days, widens to 180 or 365 when there are fewer than 3 takes and weights recent takes more.
- **Suggested minimum stock:** *Suggestion: at least n* in the stock view, based on your use during the new setting *Stock: days until the next shopping trip* (7 days). Applied only with a tap.
- **Prices:** price per pack in the pack dialog, on the card and from the receipt photo; remembered per product. Without one, packs with a barcode get an estimate from [Open Prices](https://prices.openfoodfacts.org) (Open Food Facts, ODbL), marked as such.
- **Value:** price and value per product and the total value of the stock; the statistics and the monthly report show about how much was thrown away in euros.

## 3.4.0

- **Stocktake** (⋮ → 📋 Stocktake, for all users): go through an area or compartment, tick off, correct counts, remove what is gone (eaten / thrown away) or move it elsewhere; scanning QR codes, barcodes and NFC tags ticks off; summary at the end.
- **Opened packs:** **Open** on the card of a pack splits one off (with a count > 1), marks it 🔓 opened, moves it where you want (e.g. the fridge) and estimates the best-before date for the opened food, at most the printed date. Opened packs come first in the barcode dialog and the stock view.
- **Lovelace card `custom:larder-stock-card`:** below minimum stock (with 🛒), bought but not added yet, opened packs.
- Bags can now be moved to another area and compartment.


- Fix: scanning the barcode of a pack with 📷 offered to add a new container instead of showing the pack in the stock.

## 3.3.0

- **The estimate learns from the history:** remembered estimates get suggestions in the list (⋮ → Remembered estimates): shorter when something was thrown away before its best-before date at least twice, longer when it was eaten well after the date at least twice and never thrown away early. **Accept** or **Ignore**; nothing changes by itself.
- **Monthly report:** new blueprint and service `larder.get_monthly_report` – filled, emptied, eaten, thrown away, share thrown away compared with the previous month and what was thrown away most, as push and speech. Also at the top of the statistics.
- **Time for … again?** The start page suggests what was eaten often (3× in 90 days) but is in no container or pack right now; **🛒 Shopping list** or hide for 30 days.
- The history now records whether a container was vacuum-sealed (for the suggestions).


- **Compartment suggestions:** the compartments already used in the chosen area appear as chips below every compartment field (adding bags and packs, moving, card, fill dialog), most used first; typing filters them, and compartments entered before are remembered on the device.

## 3.2.0

- **Take a pack by barcode:** scan the barcode of a pack (📷 on the start and containers page, 📷 Barcode in the stock view). Larder shows every place of the product with count and best-before date, the oldest first; **−1** takes one from the place you choose. Unknown products can be added as a pack right away.
- **Oldest first:** the stock view sorts the places of a product by best-before date and shows the earliest; the card of a pack warns when an older pack of the same food lies elsewhere.
- **From the shopping list back into the stock:** items that Larder put on the shopping list (minimum stock, emptied containers) and that you tick off are offered on the start page; **Add to stock** opens the pack dialog with contents, brand, count and the usual place.


- **Stock view** (**⋮ → 🥫 Stock**): packs by product, summed over every place, with where they are and the **minimum stock**, editable at a glance.
- **Minimum stock** per product, also on the card of a pack: when there are fewer packs (−1, emptying, moving into a container), the product goes onto the shopping list with brand and package. Kept when the last pack is gone.
- **Move / split packs**: bring some or all packs of an entry to another area and compartment; packs of the same food with the same best-before date are merged.
- **Packs from a receipt photo**: 📷 Receipt in the pack dialog lets the AI propose the food items with their count.
- **Group by area and compartment** on the containers page.
- **NFC stickers for bags** can now be linked by all users (containers still by administrators).
- **Kind** (container, bag, pack) as a column in the inventory and history CSV.


- **Compartment for packs:** packs now have the **Compartment** entity too (e.g. "top shelf"), on the card, tiles and in the search. Existing packs get it after the update.
- **Compartment when adding bags and packs:** optional field in the dialog, applied to all items added at once.

## 3.0.0

**Breaking changes**

- **Larder experimental is gone:** the optional second sidebar entry and its setting were removed (it had been identical to the normal dashboard since 2.0). The blueprint option "Recipes button opens" has only one choice left; existing automations keep working.

**New**

- **Single-use bags** (e.g. vacuum bags): **＋ → Bag** adds several at once (× per content), vacuum preset, best-before date estimated. Mark them with **NFC stickers** one after another (write blank stickers or scan written ones) or print **labels**. After emptying, the bag, its entities and its NFC tag (also in Settings → Tags) are removed; it stays in the history. Scanning an old sticker or label says when the bag was emptied. Codes are never reused.
- **Packs** (stock without a container, e.g. cans): **＋ → Pack** by barcode (Open Food Facts) or by hand, with count and printed best-before date. No code, only six entities. They appear in expiring soon, daily summary, recipes and statistics; **−1** takes one, **Move into a container** opens a pack into an empty container (contents and nutrition move, best-before estimated again, at most the printed date).
- **Label right after filling:** a notice with **🖨 Label** for exactly the containers just filled.
- Filters **Bags** and **Packs**, 🛍 / 📦 on the tiles; attribute `kind` on the **Contents** entity and in `larder.get_expiring`.
- Bags and packs can be added by all users (containers still by administrators only).

**Housekeeping**

- **Docs:** the README is now an overview; the details moved to pages under `docs/en/` and `docs/de/`. New screenshots (bags, packs, statistics, labels, nutrition).
- **Code:** frontend texts and stylesheets split into their own modules, import order unified, linter (ruff) in CI.
- Repair hints "no area" and "no best-before date" skip packs.
- Devices of containers without a Zwilling code now show the manufacturer "Larder" instead of "ZWILLING".

## 2.13.0

- **Allergens in the household** (setting): containers whose allergens or contents match get a ⚠ on tile, list, card and Lovelace card; recipe ideas leave them out (unless picked) and avoid these allergens; attribute `allergen_warning`.
- **Shopping list with brand and package:** "Oats (Kölln, 500 g)" when known (setting, on by default); an open item with the same name is not added twice.
- **Labels:** contents and best-before date are now separate options, e.g. the contents permanently on a jar without a date.

## 2.12.0

- **Lovelace card** `custom:larder-card`: containers that expire soon on any dashboard (options title, days, show_expired, limit, area); loaded automatically, listed in the card picker, tap opens the container.
- **Contents from a photo:** 📷 in the fill dialog lets the AI recognise the food and fills in the contents.
- **Meal plan: ✓ Cooked** takes a portion from (or empties) the containers of the dish; **missing ingredients** of the recipe are shown and go to the shopping list with one tap.
- **Labels:** always black and white; text fills the label and wraps instead of being cut off; new option **nutrition** (kcal, Nutri-Score, allergens); new design **handwriting** (jar label with the Kalam font, OFL) replaces vintage.

## 2.11.0

- **Product data from the barcode:** brand, package size and EAN are kept along with the name.
- **Nutrition per container:** kcal per 100 g and per portion, Nutri-Score, allergens and nutrients as free text. Filled from Open Food Facts after a scan (credited as source), otherwise entered by hand in the new fold-out **Nutrition** section of the card. kcal on tiles and in the list; attributes of the **Contents** entity; in the CSV and the history; cleared when emptying.

## 2.10.0

- **Add container with options:** the add dialog now also sets **Vacuum**, **Add to shopping list when emptied** and **Flexible storage place** with **After emptying, back to** (also for the NFC ways).
- **Compartment** within an area (new entity, e.g. "drawer 2"): on the card, on tiles and in the list, searchable, sorted with the area, in the CSV and the history; asked in the fill dialog for flexible containers and cleared when they go back after emptying.
- **Barcode of bought food:** **EAN** in the fill dialog (Home Assistant app) scans the package and fills in the product name from Open Food Facts.
- **Labels:** choose what is printed (QR code, container name, contents and best-before date; at least one), four designs (plain, frame, notched corners, vintage) and label printers (62 × 29, 54 × 25, 89 × 36 mm, one label per page). The menu entry is now **🖨 Print labels**.

## 2.9.1

- Fix: translations of the fixable repair hints (hassfest check of 2.9.0 failed); no change in behaviour.

## 2.9.0

- **Meal plan:** **📅 Plan** on a recipe idea or a saved recipe puts a dish on a day, with the containers it needs (pre-ticked from the recipe). The start page shows the next seven days, the recipe page all plans. Optional calendar for the meal plan (all-day event "🍽 …", removed with the plan).
- **Thaw reminder:** containers from the freezer needed for a planned dish appear on the start page and at the top of the daily summary (default one day ahead, setting **Thawing: days ahead**), with a **Thawed** button in the push and in the dashboard; flexible containers then move to the fridge.
- **Inventory after a serial scan:** lists the filled containers that were not scanned; new **🗑 Empty (n)** in the selection (asks eaten / thrown away).
- **Temperature warning:** freezer, fridge or 0 °C drawer with a temperature sensor too warm for too long → repair hint and event `larder_temperature_warning` (setting **Temperature warning**).
- **Repairs:** hints can now be fixed in place (assign areas, estimate dates, empty expired containers); **Learn more** opens the affected containers in the dashboard.
- **Menu:** **⋮** instead of ⚙; statistics and QR labels also for non-administrators. The selection bar now always sits at the bottom of the screen.
- Docs: menu entries were wrongly described as ☰ → … in 2.4.0–2.8.0.

## 2.8.0

- **Statistics** (dashboard **⋮ → 📊 Statistics**): current stock (filled, empty, expiring soon, expired), eaten vs. thrown away with the share thrown away, average storage time until eaten, the contents thrown away and eaten most often, thrown away by area, and the last six months as bars. Period 30 / 90 days, one year or everything.
- New service `larder.get_statistics` with the same data, e.g. for template sensors (example in the README).

## 2.7.0

- **History per container:** every emptying is recorded (contents, quantity, area, filled on, best before, emptied on, days stored, expired or not). The card asks **😋 Eaten / 🗑 Thrown away** before emptying (after **−1** on the last portion it counts as eaten) and shows the last ten fillings under **History**. The whole history can be downloaded as CSV under **⋮ → 📦 Export and import**. Groundwork for statistics.

## 2.6.0

- **Export and import** (dashboard **⋮ → 📦 Export and import**, administrators): the inventory as a CSV table (semicolons in German, for Excel), the remembered estimates as a JSON backup, and importing such a file (own corrections are kept; optionally replace everything).
- **Diagnostics:** "Download diagnostics" on a container's entry (without the webhook ID and without the estimates themselves).
- **Rename a container** with **Reconfigure**; the ID, printed QR codes and NFC tags stay valid.

## 2.5.0

- **Several contents in one container:** separate them with commas, e.g. `Salami, Kochschinken, Leberwurst`. The table estimate looks up each item and takes the shortest best-before date (the tip names the item that decides it); the AI is told to answer for the item that spoils first. The shopping list gets one entry per item, and containers with items of different kinds get the new category **Mixed** 🍱. Remembered table estimates are recalculated once.

## 2.4.0

- **QR label sheet (A4):** **⋮ → 🖨 Print QR labels** (all containers) or **🖨 Labels** in the selection creates a PDF with the QR codes: 3 × 8, 3 × 7 or 2 × 4 labels per sheet, skip labels already used, optionally contents and best-before date, optionally cutting lines for plain paper. The PDF opens via a signed link (valid for five minutes), also in the Home Assistant app.
- **Take one (−1):** on the card of a container, **−1** next to the quantity takes one portion, piece or slice. At the last one it asks whether to empty the container. Not shown for grams and milliliters.

## 2.3.0

- **Daily summary:** expired containers are named with their container and the note *should be emptied*, in the push ("Pizza (Box 3, Fridge): expired 2 days ago, should be emptied") and in the voice output ("Pizza in Box 3 has expired and should be emptied."). Replaces the planned "remind again tomorrow".
- **Manage areas in the dashboard** (administrators): on the **Areas** page **＋** adds an area and **✏️** switches to editing, where you rename areas and set their storage kind (`Larder: …` label, other labels are kept). **New label …** creates a `Larder: …` label right away. Areas with a Larder label are listed even without containers.
- **Repairs:** hints under Settings → System → Repairs for containers without an area, filled containers without a best-before date and containers expired more than 7 days ago. They disappear by themselves; new setting **Repair hints** (on by default) to switch them off.

## 2.2.0

- **📷 Scan container** in the dashboard (Home Assistant app on iOS and **Android**): opens the app's QR scanner for a single scan. Your own codes and the original Zwilling codes both work: a known container opens (an empty one with the fill dialog), a Zwilling code that has not been added yet opens **Add container** with the code filled in. The button is on the start page and next to **＋**. Android users can now use the Zwilling codes without the iOS Shortcut, which stays available.
- README: the section **Adding a container** now lists all four ways, including the NFC ones, and a new section **Scanning in the app**.

## 2.1.0

- **Flexible storage place** for containers that move around (for example vacuum boxes: fridge one day, 0 °C drawer the next): new switch **Flexible storage place** per container (off by default). When it is on, the fill dialog also asks for the **area** (administrators; also when filling several containers at once), so the estimate uses the right place.
- New selection **Storage place after emptying**: the area a flexible container goes back to when it is emptied (or *stays where it is*). The area is remembered by its ID, renaming it does no harm; if the area is deleted the selection goes back to *stays where it is*.
- Both are on the card of the container (the selection only appears while the switch is on) and are kept when the container is emptied.

## 2.0.0

**The new dashboard.** The tile-based dashboard that was tried out as *Larder experimental* is now the normal **Larder** dashboard in the sidebar. The old dashboard is gone as a page of its own; everything it could do is in the new one:

- **Containers** page: search (name, contents, area), filter (expiring soon, expired, filled, empty), sort (best-before date, area, alphabet, category), the number of containers shown, and three views: tiles, list and **cards with all details**. The cards are the ones of the old dashboard with every field to edit (area, contents, quantity and unit, dates with +1 day / Opened / Thawed, estimate, vacuum, shopping list, NFC tag, open device, empty container).
- **⚙** (administrators) opens the **remembered estimates** (the old *Estimates* tab) and the integration settings.
- **Recipes** page: recipe ideas with period and **number of people** (like the old recipe dialog), recipe book, recipes from a photo.
- Scanning an NFC tag while the dashboard is open opens the container (an empty one with the fill dialog); scans and notifications open the new dashboard with the container, the fill dialog or the add dialog (the links `/larder?open=…`, `?add=…` stay the same; `?view=recipes` opens the recipe page).
- Start page, areas, categories, selection of several containers, serial scan with QR codes and NFC tags as before.

**Your own QR codes now work like NFC tags:** scanning one with the camera app opens the container in the Larder dashboard (an empty one with the fill dialog) and fires `larder_dose_scanned` (with `source: qr`). The code contains the ID of the container (`homeassistant://navigate/larder?cc=<ID>`) instead of the device ID, so it stays valid if a container is deleted and added again. **Codes printed before 2.0 still open the device page; print them again for the new behaviour.**

**Larder experimental** stays as an optional second sidebar entry for trying new features; at the moment it is the same as the new dashboard.

Also:

- New WebSocket command `larder/report_scan` (the dashboard reports QR scans).
- Blueprint: the **Recipes** button opens the recipe page of the dashboard by default.
- README rewritten for the new dashboard, with new screenshots.

## 1.11.0

- **Better recognition of contents** (table and category icons): the order of the words no longer matters ("Eier gekocht" are boiled eggs, not raw eggs), compound words count by their last part ("Butterkekse" are cookies, "Zwiebelkuchen" is cake), and fish/meat cuts go by the animal ("Lachsfilet" is fish, not raw meat). "Gehackt" no longer means minced meat ("Spinat gehackt" is spinach, "Gehackte Tomaten" are vegetables). New entries: peas, beans, edamame, corn and more vegetables, flour types (Dinkelmehl Typ 630 …), milk rice, semolina pudding, mashed potatoes, pancakes, more fish.
- Remembered table values from older versions are recalculated on their next use, so wrong values (for example raw eggs for boiled eggs) disappear by themselves. Your own corrections stay. Dates already set on containers are not changed.
- **Daily summary** (blueprint, re-import it): push to several notify actions at once, with **Recipes** and **Dashboard** buttons; optional **voice output** on Alexa (Alexa Media Player, `type: announce`) or other speakers with a notify action, only when someone is home; optionally sent at the **first motion** after a time (for example in the kitchen) with a latest time as fallback, once per day. Closes #11.
- `larder.get_expiring` returns `speech` (sentences to read out) and `labels`; `larder.suggest_recipes` returns `speech` ("Idea: …").
- Links: `/larder-experimental?view=recipes` opens a view of Larder experimental, `/larder?recipes=1` the recipe ideas dialog.

## 1.10.2

- **Serial scan:** a switch **📷 QR code | 📶 NFC** at the top of the containers page changes the scan method; tap or swipe it. NFC closes the app's QR scanner, QR code opens it again. Inside the QR scanner, **Switch to NFC** does the same.

## 1.10.1

- **Serial scan with NFC tags:** closing the QR scanner no longer ends the serial scan, so NFC tags can be scanned afterwards (while the camera is in use the iPhone does not read NFC tags). **📷 Open QR scanner** opens it again, **⏹ Stop scanning** ends the scan. The page explains how NFC works on the iPhone (tap the "Open in Home Assistant" banner).
- While a serial scan is running, an NFC scan no longer sends the Larder notification to the phone (tapping it would have left the page); the scan goes straight to the dashboard (new WebSocket subscription `larder/scan_session`). The `larder_dose_scanned` event still fires.

## 1.10.0

- **Select several containers** (Larder experimental, containers page, **☑ Select**): tap containers to select them, then **Fill (n)** fills all selected empty containers at once with the same contents, dates and vacuum (quantity per container, each gets its own estimate), or **✨ Recipe ideas** asks for recipes from exactly the selected containers. Closes #3.
- **Serial scan** during the selection (**📡 Scan**, administrators): every scanned container is selected, via NFC tags or via the QR scanner of the Home Assistant app, which stays open for one code after the other and confirms each hit. Good for an inventory or after shopping. Closes #9.
- **Recipe ideas from selected containers:** new option `containers` (device IDs) for `larder.suggest_recipes`; the recipe page has a **☑** button to pick containers. Expired and empty containers are still left out. Closes #15.
- The fill dialog of the normal dashboard can fill several containers at once (used by the selection).
- New WebSocket command `larder/resolve_code` (QR content → container).
- **README restructured:** contents, getting started, a table of all settings, areas and labels in one place, scanning and a reference of entities, services and events.

## 1.9.0

- **Recipe from a photo or file** (Larder experimental, recipe page, 📷): take or pick up to four photos of a recipe, or a PDF. The AI reads it through *AI Task*, translates it into your language if needed and opens it as a draft for you to check before it is saved to the recipe book (marked *From a photo*). Photos are shrunk on the device before uploading, stored only briefly in Home Assistant's media folder while the AI reads them, and deleted right after. Needs an AI task that supports attachments. Closes #12.

## 1.8.1

- **Larder experimental:** the page stayed empty after reloading the browser on it. Home Assistant could create the dashboard before its code had finished loading; the values it handed over were then lost. They are now picked up when the dashboard starts.
- **Larder experimental:** the bottom bar now sits at the bottom of the screen also when a page has little content.

## 1.8.0

- **Recipe ideas, period:** the number of days to look ahead is now a setting (*Configure* → *Period for recipe ideas*, default 3). The dashboard dialog starts with it, and the service `larder.suggest_recipes` uses it when `days` is omitted (`days` now accepts up to 365).
- **Larder experimental:** the recipe page has a period selector next to *From leftovers*: the default from the settings, a fixed number of days, or **All containers (no period)**. The last one uses every filled container, also those without a best-before date (service option `all_containers`). The choice is remembered per device.
- Recipe ideas never use expired containers, and now also skip containers that have a date but no contents (their name was sent to the AI as an ingredient before). At most 40 containers are sent, the most urgent first, and over-long AI answers are trimmed so every suggestion can be saved to the recipe book.
- **Calendar:** fixed duplicate and stale events. The cause on **CalDAV** calendars (iCloud, Nextcloud …): Home Assistant's CalDAV calendar can create events but not delete them, so every changed date or content added another event and nothing was ever removed. Larder now reads and deletes its own events directly through the CalDAV connection. Calendars that can neither delete nor be handled this way get no events at all any more and are rejected in the settings.
- The calendar sync is self-healing: it searches the whole calendar for the events of a container, keeps exactly one matching event, deletes all others and only creates a new one if none fits. Each container remembers the ID of its event, so two containers with the same contents on the same day keep one event each, also in calendars that drop the description.
- Only real value changes trigger the calendar sync (no more reactions to attribute-only changes), and a container that is temporarily *unavailable* (for example while Home Assistant starts) no longer removes its event.
- Existing duplicates are cleaned up automatically on the next start or when you save the settings. New service **`larder.rebuild_calendar`** (*Clean up calendar*) re-syncs everything on demand and removes events of containers that no longer exist; with `include_unmarked` it also removes untagged "MHD: …" / "Best before: …" events.
- **"Expiring soon" is a setting** (*Configure* → *"Expiring soon" from*, default 3 days): it drives the hint and the filter in both dashboards, the `status` attribute of the sensor and the default of `larder.get_expiring`.
- **AI estimates:** a pure AI value is capped per storage place (fridge 60 days, 0 °C drawer 90 days, freezer 18 months, pantry 3 years, unknown 1 year) and the tip says so. AI values you never corrected are asked again after 12 months; if the AI cannot be reached, the old value stays. Table values and your own corrections are not affected.
- **Template for the area label:** the description of an area label can follow a fixed template (`Storage: freezer`, `Temperature: -18 °C`, `Max storage: 18 months`, `Notes: …`; German keys work too). `Max storage` sets an upper limit for table and AI estimates in that area, also for remembered ones (your own corrections stay as they are); `Storage` places the area for the table even if its name does not say it. Free text in the description keeps working as before.
- Labels named `Larder: …` (for example `Larder: Freezer`) also mark an area as a storage place for the area picker in the dashboard, so one label per area is enough.
- Internal: settings are handled in one place now, and the calendar sync, the NFC handler and the recipe book are now created exactly once even when Home Assistant sets up all containers at the same time (a second instance could have reacted to every change twice).

## 1.7.1

- **Larder experimental:** fixed the old dashboard showing up below the new one when the browser or the app still had an older copy of the dashboard loaded. The embedded card now comes with its own element name and is always loaded together with the matching version.

## 1.7.0

- **Larder experimental:** a second, optional dashboard (turn it on under *Configure*, it then appears as a second sidebar entry; the normal dashboard is unchanged). Tile-based, made for the phone, with a bottom bar: **Start** (greeting, what to use up soon, shortcuts), **Containers** (tiles or list, sort by best-before date, area, alphabet or category), **Areas**, **Categories** and **Recipes**.
- **Recipe book:** save your own recipes (administrators add, edit and delete, everyone can read) and keep the ones you like from the AI suggestions "from leftovers".
- The **Contents** entity has a new attribute `category` (fish, meat, dairy, dishes, …) taken from the built-in shelf-life table.
- The normal dashboard can show the card of a single container (used by the experimental dashboard for details); nothing changes for you there.

## 1.6.2

- Dashboard header: the two-row layout on narrow screens now follows the screen width (a plain media query) instead of a container query, which is safer on iOS.

## 1.6.1

- Dashboard on phones: the header bar now wraps into two rows on narrow screens (title and **Add container** on top, tabs and **Recipe ideas** below), so nothing sticks out of the screen any more.

## 1.6.0

- **Shopping list:** pick a to-do list (e.g. Shopping list, Todoist, Bring!) under *Configure*. Every container gets a new **Shopping list** switch (off by default) that is also shown in the dashboard and in the fill dialog as "Add to shopping list when emptied". When you empty a container with the switch on, its contents are added to the list. Leftovers such as "pizza leftovers" stay off and are never added. Already open items are not added twice.
- The switch belongs to the container and is kept when it is emptied. Without a chosen list it has no effect and is hidden in the dashboard.

## 1.5.2

- Release notes are now written by hand in `CHANGELOG.md` and shown on every GitHub release (and in the update dialog of Home Assistant). No functional changes.

## 1.5.1

- After adding a new container in the dashboard (any way, including writing an NFC tag), the **Fill container** dialog opens right away, as if you had scanned an empty container.

## 1.5.0

- The area dropdown in the dashboard (container cards and the add dialog) lists only areas that carry the label **Larder**. If no area has it, all areas are shown as before. A container's current area always stays selectable.

## 1.4.0

- **Quantity and unit** per container: portions, pieces, slices, grams or milliliters (new entities *Quantity* and *Unit*, shown on the card, in the fill dialog and in `larder.get_expiring`). Existing portion values are kept.
- **Recipe ideas with AI** (needs the *AI Task* integration): a **Recipe ideas** button in the dashboard, the service `larder.suggest_recipes`, and an **Add recipe ideas** switch in the expiry notification blueprint (re-import the blueprint to get it). Only contents, quantity, remaining days and storage place are sent.

## 1.3.0

- **Thawed** button on every card and the service `larder.mark_thawed`: shortens the best-before date to a few days from today (default 2, setting *Time after thawing*). Never extends a date.
- **Portions** per container (replaced by quantity and unit in 1.4.0).

## 1.2.0

- **Write a new NFC tag** directly when adding a container (Home Assistant Companion app): creates the container, a new tag in Home Assistant and the link in one step, then opens the app's tag writer.

## 1.1.0

- New setting **Vacuum preset for new containers**. Existing containers keep their value.

## 1.0.4

- Docs: highlights list and the story behind the project.

## 1.0.3

- Docs: installation via the Home Assistant 2026.11 Marketplace (HACS is built in there).

## 1.0.2

- Removed the takeover from the old "Zwilling Food Storage" integration, it did not work reliably. Add your containers again after switching.

## 1.0.1

- Docs: screenshot of the iOS Shortcut.

## 1.0.0

- **Renamed to Larder** (domain `larder`, "Home Assistant Larder – Food storage tracker"). This is a new integration: remove the old "Zwilling Food Storage", add Larder and re-add your containers. Update the iOS Shortcut URL and re-import the blueprint.

## 0.10.1

- Docs: new screenshots.

## 0.10.0

- **Quick fill dialog**: an empty container opens a dialog for contents (with suggestions from earlier contents), vacuum, filled-on date and best-before date, optionally with automatic estimate. Also opens after a scan.

## 0.9.0

- **NFC tags**: link a tag to a container and scan it to open the dashboard on that container (notification on the phone, event `larder_dose_scanned` for automations).

## 0.8.0

- **Expiry notifications**: service `get_expiring` and a blueprint for a daily notification.
- Dashboard search, filter and sort.
- Best-before dates can be mirrored to a calendar.
- GitHub releases are created automatically.

## 0.7.0

- Dashboard tab **Estimates**: manage remembered estimates, with their source (table, AI, corrected by you).

## 0.6.0

- Built-in **shelf-life table** as an alternative to the AI estimate (modes: off, table, table then AI, AI).

## 0.5.1

- Fix: clearing the best-before and filled-on dates (dashboard and clear services).

## 0.5.0

- **Vacuum** switch and optional **AI best-before estimate** with a dashboard button.

## 0.4.0

- Dashboard: add containers and change the area. The scan webhook opens the dashboard for unknown containers.

## 0.3.3 – 0.3.1

- Original integration icon, English README, **Empty container** resets contents, best-before and filled-on.

## 0.3.0

- Best-before date, QR code image, flow to create new QR codes, live dashboard in the sidebar.
