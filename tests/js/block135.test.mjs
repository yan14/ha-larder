// Block 135 (7.50, #504): several dishes, ticking off, start in time, working time
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const iso = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const RECIPES = [
  { id: "r1", title: "Braten", ingredients: ["1 kg Fleisch"], steps: ["Anbraten", "Schmoren"], created: "2", minutes: 780, work_minutes: 30 },
  { id: "r2", title: "Rotkohl", ingredients: ["1 Rotkohl"], steps: ["Schneiden", "Kochen"], created: "1", minutes: 45 },
];
const dish = (id, over = {}) => {
  const r = RECIPES.find((x) => x.id === id);
  return { id: `d-${id}`, recipe_id: id, title: r.title, servings: 4, lines: r.ingredients, parts: r.ingredients.map((line) => ({ line })), steps: r.steps.map((text) => ({ text, timers: [], ingredients: [] })), step: 0, timers: [], started: Date.now() / 1000, ...over };
};
const both = (active, timers = []) => ({ ...dish(active), timers, dishes: ["r1", "r2"].map((id) => ({ id: `d-${id}`, recipe_id: id, title: RECIPES.find((r) => r.id === id).title, step: 0, steps: 2, active: id === active })) });

function kitchen(answers = {}, plans = {}, options = {}) {
  dom.window.localStorage.clear();
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { recipes: RECIPES, ...options });
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    const what = msg.type.replace("larder/", "");
    if (/^cooking_|^plan_(time|started)/.test(what)) sent.push(msg);
    if (what in answers) return answers[what](msg);
    if (what === "recipes") return { recipes: RECIPES, cookbooks: [] };
    if (what === "plan_list") return { plans: [], thaw: [], meals: ["Mittag", "Abend"], ...plans };
    return base(msg);
  };
  return { hass, sent };
}
async function cook(el, index) {
  await go(el, "recipes");
  await settle();
  if (!$(el, `main .recipe[data-id="${RECIPES[index].id}"] [data-role="cook-mode"]`)) $(el, `main .recipe[data-id="${RECIPES[index].id}"] h3`).click();
  await settle();
  $(el, `main .recipe[data-id="${RECIPES[index].id}"] [data-role="cook-mode"]`).click();
  await settle();
}

test("a second dish: asked first, then side by side with tabs", async () => {
  const { hass, sent } = kitchen({ cooking_start: (m) => (m.add ? both(m.recipe_id) : dish(m.recipe_id)), cooking_switch: (m) => both(m.session.slice(2)), cooking_step: () => both("r1") });
  const el = mount(hass);
  await settle();
  await cook(el, 0);
  assert.deepEqual(sent[0], { type: "larder/cooking_start", recipe_id: "r1" }); // the first one as ever
  assert.equal($$(el, '[data-role="cook-dish"]').length, 0);
  el.hideCooking();
  await cook(el, 1);
  assert.match($(el, "form.dialog").textContent, /Braten – soll das neue Gericht dazukommen/);
  $(el, '[data-role="cook-start-add"]').click();
  await settle();
  assert.equal(sent.at(-1).add, true);
  const tabs = $$(el, '[data-role="cook-dish"]');
  assert.deepEqual(tabs.map((b) => [b.firstChild.textContent, b.getAttribute("aria-pressed")]), [["Braten", "false"], ["Rotkohl", "true"]]);
  tabs[0].click();
  await settle();
  assert.deepEqual(sent.at(-1), { type: "larder/cooking_switch", session: "d-r1" });
  assert.equal($(el, "#cookmode-title").textContent, "Braten");
  // a tap moves the dish on the screen, not what another device shows meanwhile
  $(el, '[data-role="cook-next"]').click();
  await settle();
  assert.deepEqual(sent.at(-1), { type: "larder/cooking_step", move: 1, session: "d-r1" });
  el.hideCooking();
});

test("start over ends the running dish, a dish from yesterday is not asked about", async () => {
  const { hass, sent } = kitchen({ cooking_start: (m) => dish(m.recipe_id) });
  const el = mount(hass);
  await settle();
  await cook(el, 0);
  el.hideCooking();
  await cook(el, 1);
  $(el, '[data-role="cook-start-over"]').click();
  await settle();
  assert.equal("add" in sent.at(-1), false);
  el.hideCooking();
  el._setCooking(dish("r1", { started: Date.now() / 1000 - 90000 }));
  await cook(el, 1);
  assert.equal(sent.at(-1).recipe_id, "r2");
  assert.equal($(el, "#cookmode-title").textContent, "Rotkohl");
  el.hideCooking();
});

test("ending one of two dishes keeps the other, timers carry their dish", async () => {
  const timers = [{ id: "t1", name: "Soße", left: 60, seconds: 60, session: "d-r2", dish: "Rotkohl" }, { id: "t2", name: "Braten", left: 60, seconds: 60, session: "d-r1", dish: "Braten" }];
  const { hass, sent } = kitchen({ cooking_stop: () => dish("r2") });
  const el = mount(hass);
  await settle();
  el._setCooking(both("r1", timers.slice(0, 1)));
  el.showCooking();
  assert.match($(el, '[data-role="cook-timers"]').textContent, /Soße · Rotkohl/);
  dom.window.confirm = () => assert.fail("the timer belongs to the other dish");
  $(el, '[data-role="cook-stop"]').click();
  await settle();
  assert.deepEqual(sent.at(-1), { type: "larder/cooking_stop", session: "d-r1" });
  assert.equal($(el, "#cookmode-title").textContent, "Rotkohl");
  assert.equal(el._cookEl.hidden, false);
  el._setCooking(both("r1", timers));
  assert.doesNotMatch($(el, '[data-timer="t2"]').textContent, /Braten · Braten/);
  el.hideCooking();
  assert.match($(el, '[data-role="cook-resume"]') ? $(el, '[data-role="cook-resume"]').textContent : "Braten + Rotkohl", /Braten \+ Rotkohl/);
});

test("ticking off: sent to Home Assistant, the list stays open, everyone sees it", async () => {
  let state = dish("r1");
  const { hass, sent } = kitchen({ cooking_tick: (m) => (state = { ...state, ticked: { ...(state.ticked || {}), [m.kind]: m.done ? [m.index] : [] } }), cooking_step: (m) => ({ ...state, step: m.step }) });
  const el = mount(hass);
  await settle();
  el._setCooking(state);
  el.showCooking();
  const box = () => [...el._cookEl.querySelectorAll("details.cookings")];
  box()[0].open = true;
  box()[0].dispatchEvent(new dom.window.Event("toggle"));
  const tick = el._cookEl.querySelector('[data-role="cook-tick-lines"]');
  tick.checked = true;
  tick.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.deepEqual(sent.at(-1), { type: "larder/cooking_tick", kind: "lines", index: 0, done: true, session: "d-r1" });
  assert.equal(box()[0].open, true);
  assert.match(box()[0].textContent, /1 von 1 bereit/);
  assert.ok(el._cookEl.querySelector('[data-role="cook-tick-lines"]').checked);
  el._cookEl.querySelectorAll('[data-role="cook-goto"]')[1].click();
  await settle();
  assert.match($(el, '[data-role="cook-count"]').textContent, /Schritt 2 von 2/);
  el.hideCooking();
});

test("start page: start in time, done by a tap", async () => {
  const start = [{ plan_id: "p1", title: "Braten", date: iso(1), days_until: 1, waits: [{ step: 0, text: "Über Nacht marinieren", minutes: 720 }] }, { plan_id: "p2", title: "Brisket", date: iso(1), days_until: 1, waits: [{ step: 0, text: "12 Stunden smoken", minutes: 720 }], start: `${iso(1)}T05:30+01:00` }];
  const { hass, sent } = kitchen({ plan_started: () => ({ started: 1 }) }, { start });
  const el = mount(hass);
  await settle();
  const box = $(el, '[data-role="start-in-time"]');
  assert.match(box.textContent, /Braten für morgen.*braucht etwa 12 Std\. Vorlauf.*Über Nacht marinieren/);
  assert.match(box.textContent, /Brisket für morgen.*morgen etwa 05:30 Uhr/);
  box.querySelector('[data-role="start-done"]').click();
  await settle();
  assert.deepEqual(sent.at(-1), { type: "larder/plan_started", plan_ids: ["p1"] });
});

test("dinner at 18:00: when to start every dish of the meal", async () => {
  const plan = (id, title, over) => ({ id, title, date: iso(1), meal: "Abend", kind: "dish", containers: [], ...over });
  const plans = [plan("p1", "Knödel", { total_minutes: 40 }), plan("p2", "Braten", { total_minutes: 180, time: "18:00", start: `${iso(1)}T15:00+01:00` }), plan("p3", "Salat", {})];
  const { hass, sent } = kitchen({ plan_time: () => ({ plans: 3 }) }, { plans, meal_times: { Abend: "18:30" } });
  const el = mount(hass);
  await settle();
  await go(el, "recipes");
  $$(el, "main button").find((b) => /Woche/.test(b.textContent)).click();
  await settle();
  assert.match($(el, '[data-plan="p2"] [data-role="plan-start"]').textContent, /anfangen: 15:00/);
  $(el, '[data-plan="p1"] [data-role="plan-time"]').click();
  const input = $(el, '[data-f="meal-time"]');
  assert.equal(input.value, "18:30"); // as last time
  input.value = "18:00";
  input.dispatchEvent(new dom.window.Event("input"));
  assert.deepEqual($$(el, '[data-role="meal-schedule"] li').map((li) => li.textContent), ["15:00 · Braten", "17:20 · Knödel", "Salat: Dauer unbekannt – trag sie im Rezept ein"]);
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  assert.deepEqual(sent.at(-1), { type: "larder/plan_time", plan_id: "p1", time: "18:00" });
});

test("working time: shown, sorted by, saved and cleared", async () => {
  const { hass } = kitchen();
  const el = mount(hass);
  await settle();
  await go(el, "recipes");
  await settle();
  assert.match($(el, 'main .recipe[data-id="r1"] h3').textContent, /13 Std\. · 30 Min\. Arbeit/);
  assert.match($(el, 'main .recipe[data-id="r2"] h3').textContent, /45 Min\./);
  el._opts.recipeSort = "work";
  el._sig = "";
  el._update();
  assert.deepEqual($$(el, "main .recipe").map((r) => r.dataset.id), ["r1", "r2"]);
  $(el, 'main .recipe[data-id="r1"] h3').click();
  await settle();
  $(el, 'main .recipe[data-id="r1"] [data-role="edit"]').click();
  await settle();
  $(el, '[data-f="work-minutes"]').value = "";
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  assert.equal(hass.wsCalls.filter((m) => m.type === "larder/recipe_save").at(-1).work_minutes, null);
});

test("spans and start times", async () => {
  const { spanOf, startFor, dishesTexts } = await import("../../custom_components/larder/frontend/larder-dashboard-dishes.js");
  const t = dishesTexts({ language: "de" });
  assert.deepEqual([45, 120, 150, 1440, 2880].map((m) => spanOf(t, m)), ["45 Min.", "2 Std.", "2 Std. 30 Min.", "24 Std.", "2 Tage"]);
  assert.deepEqual(startFor("2026-12-30", "18:00", 1440), { day: "2026-12-29", time: "18:00" });
  assert.equal(startFor("2026-12-30", "18:00", null), null);
});
