// 7.4 (Block 89, #353–#355): fill the week by rules, seasonal calendar, CO₂ in the statistics.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, D, makeHass, mount, go, flush, $, $$ } from "./dashboard-setup.mjs";

const season = await import("../../custom_components/larder/frontend/larder-dashboard-season.js");

test("months as ranges, weekdays Monday first", () => {
  const names = season.monthNames({ language: "de" }, "short");
  assert.equal(season.monthsText([11, 12, 1, 2], names), `${names[11]}–${names[2]}`);
  assert.equal(season.monthsText([3, 4, 5, 9, 10, 11], names), `${names[3]}–${names[5]}, ${names[9]}–${names[11]}`);
  assert.equal(season.monthsText([7], names), names[7]);
  assert.equal(season.monthsText([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], names), `${names[1]}–${names[12]}`);
  assert.equal(season.weekdayNames({ language: "de" })[0], "Montag");
  assert.equal(season.weekdayNames({ language: "en" })[4], "Friday");
});

function planHass() {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    const { request_id: _id, ...clean } = msg;
    if (msg.type === `${D}/plan_rules`) return { rules: { weekdays: { 4: "fish" }, use_expiring: true, no_repeat_days: 14, prefer_seasonal: true, meal: "" }, kinds: ["vegetarian", "vegan", "fish", "meat", "quick"], tags: ["Pasta"], meals: ["Mittag", "Abend"] };
    if (msg.type === `${D}/plan_rules_save` || msg.type === `${D}/plan_add`) {
      hass.sent.push(clean);
      return { rules: {}, plan: {} };
    }
    if (msg.type === `${D}/plan_fill`) {
      hass.sent.push(clean);
      return {
        meal: "Abend",
        recipes: 4,
        days: [
          { date: "2026-12-14", meal: "Abend", rule: "#pasta", recipe_id: "r1", title: "Penne Arrabbiata", ingredients: ["Penne"], uses: [{ device_id: "d1", content: "Tomaten" }], seasonal: ["Grünkohl"], alternatives: [{ recipe_id: "r2", title: "Lasagne", ingredients: ["Platten"] }] },
          { date: "2026-12-18", meal: "Abend", rule: "fish", recipe_id: "r3", title: "Forelle blau", ingredients: ["Forelle"], uses: [], seasonal: [], alternatives: [] },
        ],
        empty: [{ date: "2026-12-16", rule: null, reason: "repeat" }],
      };
    }
    if (msg.type === `${D}/season`) return { month: 12, now: ["Grünkohl", "Rosenkohl"], entries: [{ id: "kale", name: "Grünkohl", months: [11, 12, 1, 2], builtin: true, changed: false }, { id: "own_1", name: "Topinambur", months: [10, 11], builtin: false, changed: false }] };
    if ([`${D}/season_save`, `${D}/season_delete`].includes(msg.type)) {
      hass.sent.push(clean);
      return { entries: [], now: [] };
    }
    return base(msg);
  };
  return hass;
}

test("fill the week: rules, preview, change a day, take over", async () => {
  const hass = planHass();
  const el = mount(hass);
  await flush();
  await el.openPlanFill();
  let form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-f="rule-4"]').value, "fish");
  assert.deepEqual([...form.querySelector('[data-f="rule-0"]').options].map((o) => o.value), ["", "vegetarian", "vegan", "fish", "meat", "quick", "#pasta"]);
  form.querySelector('[data-f="rule-0"]').value = "#pasta";
  form.querySelector('[data-f="rule-repeat"]').value = "10";
  assert.equal(form.querySelector('[data-f="rule-meal"]').value, "Abend");
  form.querySelector('[data-role="plan-fill-preview"]').click();
  await flush();
  await flush();
  const save = hass.sent.find((m) => m.type === `${D}/plan_rules_save`);
  assert.equal(save.weekdays["0"], "#pasta");
  assert.equal(save.weekdays["4"], "fish");
  assert.equal(save.weekdays["1"], null);
  assert.equal(save.no_repeat_days, 10);
  assert.equal(save.meal, "Abend");
  form = $(el, "form.dialog");
  const cards = [...form.querySelectorAll('[data-role="plan-fill-list"] .weekday')];
  assert.equal(cards.length, 2);
  assert.match(cards[0].textContent, /#pasta.*verbraucht: Tomaten.*Saison: Grünkohl/s);
  assert.match(form.textContent, /alle passenden Rezepte waren gerade dran/);
  // the second day: leave free; the first: the alternative
  cards[1].querySelector('[data-f="fill-choice"]').value = "";
  cards[1].querySelector('[data-f="fill-choice"]').dispatchEvent(new Event("change"));
  assert.equal(form.querySelector('[data-role="plan-fill-accept"]').textContent, "1 Tage übernehmen");
  cards[0].querySelector('[data-f="fill-choice"]').value = "1";
  form.querySelector('[data-role="plan-fill-accept"]').click();
  await flush();
  await flush();
  const added = hass.sent.filter((m) => m.type === `${D}/plan_add`);
  assert.deepEqual(added, [{ type: `${D}/plan_add`, date: "2026-12-14", title: "Lasagne", recipe_id: "r2", ingredients: ["Platten"], device_ids: [], meal: "Abend" }]);
});

test("seasonal calendar: now, months, edit, add, remove", async () => {
  const hass = planHass();
  const el = mount(hass);
  await flush();
  await go(el, "more");
  $(el, 'main button[data-role="menu-season"]').click();
  await flush();
  let form = $(el, "form.dialog");
  assert.match(form.querySelector('[data-role="season-now"]').textContent, /Grünkohl, Rosenkohl/);
  const rows = [...form.querySelectorAll("[data-season]")];
  assert.match(rows[0].textContent, /🌱 Grünkohl/);
  assert.match(rows[1].textContent, /Topinambur.*eigener/);
  rows[0].querySelector('[data-role="season-edit"]').click();
  form = $(el, "form.dialog");
  assert.equal(form.querySelectorAll('[data-role="season-months"] .chip.active').length, 4);
  form.querySelector('[data-month="3"]').click();
  form.querySelector('[data-role="season-save"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/season_save`, name: "Grünkohl", months: [1, 2, 3, 11, 12], season_id: "kale" });
  await flush();
  form = $(el, "form.dialog");
  form.querySelector('[data-role="season-add"]').click();
  form = $(el, "form.dialog");
  form.querySelector('[data-f="season-name"]').value = "Mispeln";
  form.querySelector('[data-role="season-save"]').click();
  await flush();
  assert.match(form.textContent, /mindestens einen Monat/);
  form.querySelector('[data-month="11"]').click();
  form.querySelector('[data-role="season-save"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/season_save`, name: "Mispeln", months: [11] });
});

test("recipe tags in the editor; 🌱 and tags on the recipe; CO₂ in the statistics", async () => {
  const hass = makeHass(DOSES, { recipes: [{ id: "r1", title: "Grünkohl mit Pinkel", ingredients: ["1 kg Grünkohl"], steps: [], tags: ["Winter"], seasonal: ["Grünkohl"] }] });
  const el = mount(hass);
  await flush();
  el._recipeTab = "book";
  await go(el, "recipes");
  await flush();
  const tags = $(el, '[data-role="recipe-tags"]');
  assert.ok(tags, "tags shown");
  assert.match(tags.textContent, /#Winter · 🌱 Saison: Grünkohl/);
  // statistics
  const st = await import("../../custom_components/larder/frontend/larder-dashboard-season.js");
  assert.match(st.seasonTexts({ language: "de" }).co2("2,3", 4, 1), /ca\. 2,3 kg CO₂ mit 4 weggeworfenen Lebensmitteln \(bei 1 Gewicht geschätzt\) – Schätzung nach ifeu 2020/);
  assert.ok($$(el, "*").length);
});

test("statistics: the CO₂ line; recipe editor sends tags", async () => {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/statistics`) return { emptied: 3, eaten: 2, thrown: 1, unknown: 0, waste_percent: 33, thrown_co2: { kg: 2.3, count: 1, assumed: 0, estimate: true }, top_thrown: [], top_eaten: [], thrown_by_area: [], months: [], containers: { total: 1, filled: 1, empty: 0, expired: 0, soon: 0, undated: 0 } };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "more");
  $(el, '[data-role="menu-stats"]').click();
  await flush();
  await flush();
  assert.match($(el, '[data-role="stats-co2"]').textContent, /ca\. 2,3 kg CO₂ mit 1 weggeworfenen Lebensmitteln – Schätzung/);
  // recipe editor: tags, comma separated
  hass.wsCalls = [];
  el.openRecipeDialog({ id: "r1", title: "Pasta", ingredients: ["Penne"], steps: [], tags: ["Kinder"] });
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-f="recipe-tags"]').value, "Kinder");
  form.querySelector('[data-f="recipe-tags"]').value = "Kinder, Pasta , ";
  form.querySelector("button.submit").click();
  await flush();
  const saved = hass.wsCalls.find((m) => m.type === `${D}/recipe_save`);
  assert.deepEqual(saved.tags, ["Kinder", "Pasta"]);
});
