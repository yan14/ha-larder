// Block 147 (7.62, #516): cooking made easier
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, D, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
const { inLitres, splitAmount, suggestContainers } = await import("../../custom_components/larder/frontend/larder-dashboard-cook.js");

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const role = (el, name) => $(el, `[data-role="${name}"]`);
const change = (node, value) => {
  node.value = value;
  node.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
};
const iso = (days = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const RECIPES = [
  { id: "r1", title: "Omelett", minutes: 15, ingredients: ["4 Eier", "Milch"], steps: ["Braten"], created: "3", servings: 2 },
  { id: "r2", title: "Kuchen", minutes: 90, ingredients: ["3 Eier"], steps: ["Backen"], created: "2", servings: 4, needs: ["oven"] },
  { id: "r3", title: "Salat", ingredients: ["1 Gurke"], steps: ["Schneiden"], created: "1" },
];
const RANK = [{ recipe_id: "r1", title: "Omelett", have: 2, total: 3, soon: 0, missing: ["Salz"], short: [], there: ["Eier", "Milch"], expired: ["Milch"] }];
const session = (over = {}) => ({ id: "d1", recipe_id: "r1", title: "Omelett", servings: 6, lines: ["4 Eier"], parts: [{ line: "4 Eier" }], steps: [{ text: "Braten", timers: [], ingredients: [] }], step: 0, timers: [], started: 1, ...over });
const start = async (answers = {}) => {
  document.body.innerHTML = "";
  window.localStorage.clear();
  const hass = makeHass(DOSES, { recipes: RECIPES });
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    sent.push(msg);
    const what = msg.type.slice(D.length + 1);
    if (what in answers) return answers[what](msg);
    if (what === "recipes") return { recipes: RECIPES, cookbooks: [], substitutes: [] };
    if (what === "cook_ranking") return { recipes: RANK };
    if (what === "cooking_start") return session({ servings: msg.servings || 2 });
    if (what === "cooking_stop") return null;
    if (what === "recipe_info") return { servings: 2, for: msg.servings || 2, factor: 1, lines: ["4 Eier", "Milch"], parts: [{ line: "4 Eier" }, { line: "Milch" }], steps: [], there: ["Milch"] };
    if (what === "cook_check") return { for: msg.servings || 2, ingredients: [{ line: "4 Eier", matches: [], ideas: [{ use: "Apfelmus", note: "60 g je Ei" }] }] };
    return base(msg);
  };
  const el = mount(hass);
  await settle();
  return { el, sent, hass };
};
const last = (sent, what) => sent.filter((m) => m.type === `${D}/${what}`).pop();

test("fits the stock: what is there by name, the rest folded", async () => {
  const { el } = await start();
  await go(el, "recipes");
  role(el, "recipe-fits").click();
  await settle();
  assert.match(role(el, "recipe-there").textContent, /^Da: Eier, Milch · ⚠ MHD vorbei: Milch$/);
  const rest = role(el, "recipe-rest-fold");
  assert.match(rest.querySelector("summary").textContent, /Andere Rezepte \(2\)/);
  assert.equal(rest.open, false);
  assert.deepEqual([...rest.querySelectorAll(".recipe")].map((n) => n.dataset.id).sort(), ["r2", "r3"]);
  // one of them opened from elsewhere is not hidden in the fold
  el.openBookRecipe("r3");
  await settle();
  assert.equal(role(el, "recipe-rest-fold").open, true);
});

test("nothing fits: the message, and no full list below it", async () => {
  const { el } = await start({ cook_ranking: () => ({ recipes: [] }) });
  await go(el, "recipes");
  role(el, "recipe-fits").click();
  await settle();
  assert.match($(el, "main").textContent, /Kein Rezept aus dem Rezeptbuch passt zum Vorrat/);
  assert.equal($$(el, "main > .recipe").length, 0);
  assert.equal(role(el, "recipe-rest-fold").querySelectorAll(".recipe").length, 3);
});

test("the time: one tap, a choice next to the devices, recipes without a time are named", async () => {
  const { el } = await start();
  await go(el, "recipes");
  await settle();
  role(el, "recipe-quick").click();
  await settle();
  assert.deepEqual([...$$(el, "main .recipe")].map((n) => n.dataset.id), ["r1"]);
  assert.match(role(el, "recipe-time-note").textContent, /Bei 1 Rezept steht keine Zeit/);
  assert.equal(role(el, "recipe-quick").getAttribute("aria-pressed"), "true");
  assert.ok(role(el, "recipe-device").parentElement.contains(role(el, "recipe-time")));
  change(role(el, "recipe-time"), "90");
  await settle();
  assert.equal($$(el, "main .recipe").length, 2);
  el._recipeDevice = "oven";
  change(role(el, "recipe-time"), "15");
  await settle();
  assert.match(role(el, "recipe-time-note").textContent, /Kein Rezept bis 15 Minuten/);
  role(el, "recipe-time-off").click();
  await settle();
  assert.deepEqual([...$$(el, "main .recipe")].map((n) => n.dataset.id), ["r2"]);
});

test("the ticks at a recipe come from the same check as \"Cooked\"", async () => {
  const { el } = await start();
  await go(el, "recipes");
  await settle();
  $(el, '.recipe[data-id="r1"] h3').click();
  await settle();
  const lines = [...$$(el, '.recipe[data-id="r1"] .body ul li')].map((n) => n.textContent);
  assert.ok(lines.includes("4 Eier") && lines.includes("✓ Milch"), lines.join("|"));
});

test("a missing ingredient: what can stand in, in the dialogs", async () => {
  const { el, sent } = await start({ substitute_ideas: () => ({ ideas: [{ use: "Apfelmus", note: "60 g je Ei" }] }) });
  await el.openCookDialog(RECIPES[0]);
  assert.match(role(el, "cook-ideas").textContent, /Stattdessen: Apfelmus \(60 g je Ei\)/);
  await el.openMissing(RECIPES[0]);
  assert.match(role(el, "cook-ideas").textContent, /Apfelmus/);
  el.openSubstitutes(null);
  change($(el, '[data-f="swap-for"]'), "Ei");
  await settle();
  assert.equal(last(sent, "substitute_ideas").name, "Ei");
  role(el, "swap-idea").click();
  assert.equal($(el, '[data-f="swap-use"]').value, "Apfelmus");
  assert.equal($(el, '[data-f="swap-note"]').value, "60 g je Ei");
});

test("the servings of the meal plan go along into the cooking mode and to \"Cooked\"", async () => {
  const plan = { id: "p", date: iso(), title: "Omelett", recipe_id: "r1", servings: 6, containers: [], meal: "Abend" };
  const { el, sent } = await start({ plan_list: () => ({ plans: [plan], thaw: [], meals: ["Abend"] }) });
  await el.loadPlans();
  await settle();
  await el.openCooking(RECIPES[0]);
  await settle();
  assert.equal(last(sent, "cooking_start").servings, 6);
  assert.match($(el, ".notice").textContent, /Für 6 Personen, wie geplant/);
  role(el, "cook-done").click();
  await settle();
  assert.equal(last(sent, "cook_check").servings, 6);
  el._closeDialog();
  // chosen at the recipe: that counts
  await el.openCooking(RECIPES[0], 3);
  assert.equal(last(sent, "cooking_start").servings, 3);
  el.hideCooking();
  el.openPlannedRecipe({ ...plan, servings: 5 });
  assert.equal(el._recipePersons.r1, 5);
});

test("Cooked asks while a timer runs, and the line to continue shows the time left", async () => {
  const { el, sent } = await start();
  const timer = { id: "t", name: "Nudeln", seconds: 300, left: 200 };
  el._setCooking(session({ timers: [timer] }));
  el.showCooking();
  const asked = [];
  window.confirm = (text) => {
    asked.push(text);
    return false;
  };
  role(el, "cook-done").click();
  await settle();
  assert.match(asked[0], /Nudeln \(3:(20|19)\)/);
  assert.equal(last(sent, "cooking_stop"), undefined);
  el.hideCooking();
  await settle();
  assert.match(role(el, "cook-resume").textContent, /Omelett · ⏱ 3:(20|19)$/);
  el._setCooking(session({ timers: [{ ...timer, done: true }] }));
  el._sig = "";
  el._update();
  assert.match(role(el, "cook-resume").textContent, /⏱ abgelaufen$/);
  // a finished timer does not ask; a timer of another dish does not either
  window.confirm = () => assert.fail("asked");
  el._setCooking(session({ timers: [{ ...timer, done: true }, { ...timer, id: "o", session: "other" }] }));
  assert.equal(el.timersDone(), true);
  clearInterval(el._resumeTick);
});

test("batch cooking: containers for portions, the larger one gets more", () => {
  const options = ["2 l", "1 l", "0,5 l", "0,5 l"].map((size) => ({ size }));
  assert.equal(inLitres(6, "portions"), 6 * 0.4);
  assert.equal(inLitres(6, "pieces"), 0);
  assert.deepEqual(suggestContainers(inLitres(6, "portions") * 1000, options).map((o) => o.size), ["2 l", "0,5 l"]);
  assert.deepEqual(splitAmount(6, "portions", ["2 l", "0,5 l"]), [5, 1]);
  assert.deepEqual(splitAmount(6, "portions", ["1 l", "1 l"]), [3, 3]);
  assert.deepEqual(splitAmount(7, "portions", ["1 l", "1 l", null]), [3, 2, 2]); // a size is unknown: evenly, as before
  const grams = splitAmount(1505, "grams", ["1 l", "0,5 l"]);
  assert.equal(grams[0] + grams[1], 1505);
  assert.ok(Math.abs(grams[0] - 1003) < 20, String(grams));
});

test("planning marks what is past its date, now or on that day", async () => {
  const { el } = await start();
  const mark = (row, days) => el.pastMark(row, iso(days));
  assert.match(mark({ days: -1 }, 0), /MHD vorbei/);
  assert.match(mark({ days: 2 }, 3), /läuft bis dahin ab/);
  assert.equal(mark({ days: 2 }, 2), "");
  assert.equal(mark({ days: -5, frozen: true }, 3), "");
  assert.equal(mark({ days: null }, 3), "");
  el.openPlanDialog(RECIPES[0], false, { date: iso(400) });
  const marks = () => [...$$(el, '[data-role="plan-past"]')].map((n) => n.textContent).filter(Boolean);
  assert.ok(marks().length > 0);
  const before = marks().length;
  change($(el, '[data-f="date"]'), iso(0));
  assert.ok(marks().length < before || marks().every((m) => /vorbei/.test(m)));
});
