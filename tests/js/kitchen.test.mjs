// 7.1 (Block 86): cooking mode (#351/#356), substitutes (#357), units (#358), kitchen view (#55).
process.env.TZ = "Europe/Berlin";

import assert from "node:assert/strict";
import test from "node:test";
import { $, D, DOSES, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const RECIPE = { id: "r1", title: "Nudeln mit Soße", ingredients: ["400 g Nudeln", "1 cup cream"], steps: ["Wasser aufsetzen", "Nudeln 10 Minuten kochen"], source: "manual" };

function session(step = 0, timers = []) {
  return {
    recipe_id: "r1",
    title: "Nudeln mit Soße",
    servings: 2,
    lines: ["200 g Nudeln", "120 ml cream"],
    parts: [{ line: "200 g Nudeln" }, { line: "120 ml cream", original: "1/2 cup cream" }],
    steps: [
      { text: "Wasser aufsetzen", timers: [] },
      { text: "Nudeln 10 Minuten kochen", timers: [{ seconds: 600, label: "10 Minuten" }] },
    ],
    step,
    timers,
  };
}

function kitchenHass(extra = {}) {
  const hass = makeHass(DOSES, { recipes: [RECIPE], ...extra });
  const base = hass.callWS;
  hass.cooking = [];
  let current = null;
  hass.callWS = async (msg) => {
    if (msg.type.startsWith(`${D}/cooking_`)) hass.cooking.push(msg);
    if (msg.type === `${D}/cooking_start`) return (current = session());
    if (msg.type === `${D}/cooking_step`) return (current = { ...current, step: Math.max(0, Math.min(1, current.step + (msg.move || 0))) });
    if (msg.type === `${D}/cooking_timer`) return { timer: msg.cancel ? null : { id: "t1", name: msg.name, seconds: msg.seconds } };
    if (msg.type === `${D}/cooking_stop`) return null;
    if (msg.type === `${D}/cook_check`) return { title: RECIPE.title, ingredients: [] };
    return base(msg);
  };
  // live updates from Home Assistant (voice, the tablet)
  hass.connection = {
    subscribeMessage: async (cb, msg) => {
      hass.subscribed = msg;
      hass.push = cb;
      return () => (hass.unsubscribed = true);
    },
  };
  return hass;
}

async function openRecipe(el) {
  await go(el, "recipes");
  $(el, "main .recipe h3").click();
  await flush();
}

test("cooking mode: start from the recipe, step by step, ingredients with the original, back and next", async () => {
  const hass = kitchenHass();
  const el = mount(hass);
  await flush();
  await openRecipe(el);
  const start = $(el, '.recipe [data-role="cook-mode"]');
  assert.equal(start.textContent, "👩‍🍳 Kochen starten");
  assert.equal(start.getAttribute("aria-label"), "Nudeln mit Soße: Kochmodus starten");
  start.click();
  await flush();
  assert.deepEqual(hass.cooking[0], { type: `${D}/cooking_start`, recipe_id: "r1" });
  assert.deepEqual(hass.subscribed, { type: `${D}/cooking_subscribe` });
  const view = el.shadowRoot.querySelector(".cookmode");
  assert.equal(view.hidden, false);
  assert.equal(view.getAttribute("role"), "dialog");
  assert.equal(view.querySelector('[data-role="cook-count"]').textContent, "Schritt 1 von 2");
  assert.equal(view.querySelector('[data-role="cook-step"]').textContent, "Wasser aufsetzen");
  assert.equal(view.querySelector('[data-role="cook-back"]').disabled, true);
  assert.match(view.querySelector(".cookings").textContent, /120 ml cream \(1\/2 cup cream\)/);
  view.querySelector('[data-role="cook-next"]').click();
  await flush();
  assert.deepEqual(hass.cooking.at(-1), { type: `${D}/cooking_step`, move: 1 });
  assert.equal(view.querySelector('[data-role="cook-step"]').textContent, "Nudeln 10 Minuten kochen");
  // the last step: Cooked instead of Next
  assert.equal(view.querySelector('[data-role="cook-next"]'), null);
  const timer = view.querySelector('[data-role="cook-timer-start"]');
  assert.equal(timer.textContent, "⏱ 10 Minuten");
  timer.click();
  await flush();
  assert.deepEqual(hass.cooking.at(-1), { type: `${D}/cooking_timer`, seconds: 600, name: "Nudeln mit Soße" });
  el.remove();
  assert.equal(hass.unsubscribed, true);
});

test("cooking mode follows Home Assistant live: a step by voice, a timer, a finished timer rings", async () => {
  const hass = kitchenHass();
  const el = mount(hass);
  await flush();
  await openRecipe(el);
  $(el, '.recipe [data-role="cook-mode"]').click();
  await flush();
  let rang = 0;
  el._ring = () => rang++;
  hass.push({ session: session(1, [{ id: "t1", name: "Nudeln", seconds: 600, left: 185, ends: 0 }]) });
  const view = el.shadowRoot.querySelector(".cookmode");
  assert.equal(view.querySelector('[data-role="cook-step"]').textContent, "Nudeln 10 Minuten kochen");
  assert.match(view.querySelector('[data-role="cook-timers"]').textContent, /⏱ Nudeln3:05/);
  hass.push({ session: session(1, [{ id: "t1", name: "Nudeln", seconds: 600, left: 0, ends: 0, done: true }]) });
  assert.equal(rang, 1);
  assert.match(view.querySelector('[data-role="cook-timers"]').textContent, /⏰ Nudeln fertig/);
  // the same update again does not ring twice
  hass.push({ session: session(1, [{ id: "t1", name: "Nudeln", seconds: 600, left: 0, ends: 0, done: true }]) });
  assert.equal(rang, 1);
  view.querySelector('[data-role="cook-timer-cancel"]').click();
  await flush();
  assert.deepEqual(hass.cooking.at(-1), { type: `${D}/cooking_timer`, cancel: "t1" });
  // an own timer
  view.querySelector('[data-f="cook-timer-minutes"]').value = "4";
  view.querySelector('[data-f="cook-timer-name"]').value = "Soße";
  view.querySelector('[data-role="cook-timer-own"]').click();
  await flush();
  assert.deepEqual(hass.cooking.at(-1), { type: `${D}/cooking_timer`, seconds: 240, name: "Soße" });
  // hide keeps the session: the start page offers to go back in
  view.querySelector('[data-role="cook-hide"]').click();
  await go(el, "start");
  assert.match($(el, 'main [data-role="cook-resume"]').textContent, /Weiter kochen: Nudeln mit Soße/);
  $(el, 'main [data-role="cook-resume"]').click();
  assert.equal(view.hidden, false);
  // stopped elsewhere: the view closes
  hass.push({ session: null });
  assert.equal(view.hidden, true);
  el.remove();
});

test("cooking mode: Cooked stops the session and opens the cooked dialog", async () => {
  const hass = kitchenHass();
  const el = mount(hass);
  await flush();
  await openRecipe(el);
  $(el, '.recipe [data-role="cook-mode"]').click();
  await flush();
  const view = el.shadowRoot.querySelector(".cookmode");
  view.querySelector('[data-role="cook-next"]').click();
  await flush();
  view.querySelector('[data-role="cook-done"]').click();
  await flush();
  await flush();
  assert.ok(hass.cooking.some((m) => m.type === `${D}/cooking_stop`));
  assert.equal(view.hidden, true);
  assert.equal($(el, "form.dialog h2").textContent, "Gekocht: Nudeln mit Soße");
  el.remove();
});

test("cooked dialog: a missing ingredient offers a substitute from the stock (#357)", async () => {
  const hass = makeHass(DOSES, { recipes: [RECIPE] });
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/cook_check`) return { title: RECIPE.title, ingredients: [
      { line: "200 ml Sahne", staple: false, matches: [], pick: null,
        substitutes: [{ device_id: "d7", content: "Crème fraîche", area: "Kühlschrank", best_before: "2026-12-15", days_left: 2 }] },
    ] };
    if (msg.type === `${D}/cook_done`) {
      hass.wsCalls.push(msg);
      return { emptied: 0, taken: 1 };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openCookDialog(RECIPE);
  const form = $(el, "form.dialog");
  const select = form.querySelector('[data-f="cook-substitute"]');
  assert.equal(select.getAttribute("aria-label"), "200 ml Sahne: Ersatz aus dem Vorrat");
  assert.equal(select.value, ""); // nothing taken unless chosen
  assert.match(form.querySelector('[data-role="cook-substitute-hint"]').textContent, /Fehlt – stattdessen da: Crème fraîche/);
  select.value = "d7";
  el._classic.openFillDialog = () => {};
  form.querySelector('[data-role="cook-take"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.filter((m) => m.type === `${D}/cook_done`).at(-1), { type: `${D}/cook_done`, device_ids: ["d7"], recipe_id: "r1" });
  el.remove();
});

test("recipe view: converted units show the original, °F steps as °C (#358)", async () => {
  const hass = makeHass(DOSES, { recipes: [RECIPE] });
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/recipe_info`) return {
      servings: null, for: null, factor: 1, lines: ["400 g Nudeln", "250 ml cream"], cost: null, nutrition: null,
      parts: [{ line: "400 g Nudeln" }, { line: "250 ml cream", original: "1 cup cream" }],
      steps: ["Bake at 175 °C (350 °F)"],
    };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await openRecipe(el);
  await flush();
  assert.equal($(el, '.recipe [data-role="recipe-original"]').textContent, " (1 cup cream)");
  assert.match($(el, ".recipe ol").textContent, /175 °C \(350 °F\)/);
  el.remove();
});

test("kitchen view (#55): today, tomorrow, expiring, thaw, cooking and shopping – kiosk without header and bar", async () => {
  const hass = kitchenHass();
  const today = new Date();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/plan_list`) return {
      plans: [
        { id: "p1", date: iso(today), title: "Nudeln mit Soße", recipe_id: "r1", meal: "Abendessen", missing: ["Sahne"] },
        { id: "p2", date: iso(tomorrow), title: "Linsensuppe", meal: "Mittagessen", missing: [] },
      ],
      thaw: [{ content: "Hackfleisch", device_id: "d3", date: iso(tomorrow) }],
      meals: [],
    };
    return base(msg);
  };
  window.history.replaceState(null, "", "/larder?view=kitchen&kiosk=1");
  const el = mount(hass);
  await flush();
  await flush();
  el._handleViewParam();
  await flush();
  await flush();
  assert.equal(el.hasAttribute("kiosk"), true);
  assert.equal(el._view, "kitchen");
  const today_ = $(el, 'main [data-role="kitchen-today"]');
  assert.match(today_.textContent, /Abendessen: Nudeln mit Soße/);
  assert.match(today_.textContent, /Fehlt: Sahne/);
  assert.match($(el, 'main [data-role="kitchen-tomorrow"]').textContent, /Mittagessen: Linsensuppe/);
  assert.ok($(el, 'main [data-role="kitchen-soon"]'));
  assert.ok($(el, 'main [data-role="kitchen-thaw"]').textContent.includes("Hackfleisch"));
  assert.ok($(el, 'main [data-role="kitchen-shopping"]'));
  // cooking from the tablet
  today_.querySelector('[data-role="kitchen-cook"]').click();
  await flush();
  assert.deepEqual(hass.cooking[0], { type: `${D}/cooking_start`, recipe_id: "r1" });
  el.hideCooking();
  await flush();
  assert.match($(el, 'main [data-role="kitchen-cooking"]').textContent, /Nudeln mit Soße · Schritt 1 von 2/);
  el.remove();
  window.history.replaceState(null, "", "/");
});

test("More has the kitchen view", async () => {
  const el = mount(kitchenHass());
  await flush();
  await go(el, "more");
  $(el, 'main button[data-role="menu-kitchen"]').click();
  await flush();
  assert.equal(el._view, "kitchen");
  assert.match($(el, "main").textContent, /\?view=kitchen&kiosk=1/);
  el.remove();
});
