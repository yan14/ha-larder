// Block 144 (7.59, #513): fill up to, one stock for all planned dishes, ingredients to choose
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, D, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const role = (el, name) => $(el, `[data-role="${name}"]`);
const RECIPE = { id: "r1", title: "Pizza", ingredients: ["300 g Mehl", "100 g Schinken | Käse"], steps: ["Backen"], servings: 2 };
const KEY = "schinken|käse";
const start = (answers = {}) => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    sent.push(msg);
    const chosen = (msg.choices || {})[KEY] || "Käse";
    const choices = [{ key: KEY, chosen, auto: !msg.choices, options: [{ name: "Schinken", there: false }, { name: "Käse", there: true }] }];
    const what = msg.type.slice(D.length + 1);
    if (answers[what]) return answers[what](msg);
    if (what === "recipes") return { recipes: [RECIPE] };
    if (what === "recipe_info") {
      const lines = ["300 g Mehl", `100 g ${chosen}`];
      return { servings: 2, for: 2, factor: 1, lines, parts: [{ line: lines[0] }, { line: lines[1], choice: KEY, open: RECIPE.ingredients[1] }], cost: null, nutrition: null, steps: [], choices };
    }
    if (what === "cook_check") {
      const milk = { device_id: "d", content: "Mehl" };
      return { title: "Pizza", for: 2, choices, ingredients: [{ line: "300 g Mehl", matches: [milk], pick: "d", planned: { need: 300, left: 50, unit: "g", for: [{ title: "Brot", date: "2027-01-06" }] } }, { line: `100 g ${chosen}`, matches: [], choice: KEY }] };
    }
    return base(msg);
  };
  return { el: mount(hass), sent, hass };
};
const last = (sent, what) => sent.filter((m) => m.type === `${D}/${what}`).pop();

test("on the recipe: another one with a tap, and cooking, the check and sharing know it", async () => {
  const { el, sent } = start();
  await settle();
  el.openBookRecipe("r1");
  await settle();
  const chips = () => $$(el, '[data-role="choice-option"]');
  assert.deepEqual(chips().map((c) => [c.textContent, c.getAttribute("aria-pressed")]), [["Schinken", "false"], ["✓ Käse", "true"]]);
  assert.equal(last(sent, "recipe_info").choices, undefined);
  chips()[0].click();
  await settle();
  assert.deepEqual(last(sent, "recipe_info").choices, { [KEY]: "Schinken" });
  assert.match($(el, ".recipe .body").textContent, /100 g Schinken/);
  role(el, "cook-mode").click();
  await settle();
  assert.deepEqual(last(sent, "cooking_start").choices, { [KEY]: "Schinken" });
  await el.openCookDialog(RECIPE);
  assert.deepEqual(last(sent, "cook_check").choices, { [KEY]: "Schinken" });
  $$(el, 'form.dialog [data-role="choice-option"]')[1].click(); // chosen here at the latest
  await settle();
  assert.deepEqual(last(sent, "cook_check").choices, { [KEY]: "Käse" });
  assert.match(role(el, "cook-planned").textContent, /Brot \(Mi\), es bleiben 50 g/);
});

test("planning asks only when there is something to choose", async () => {
  const { el, sent } = start({ plan_add: () => ({ plan: {} }) });
  await settle();
  el.openPlanDialog(RECIPE);
  await settle();
  $$(el, '[data-role="plan-choices"] [data-role="choice-option"]')[0].click();
  assert.equal($(el, '[data-role="plan-choices"] [aria-pressed="true"]').textContent, "Schinken");
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  assert.deepEqual(last(sent, "plan_add").choices, { [KEY]: "Schinken" });
  const plain = start({ plan_add: () => ({ plan: {} }), recipe_info: () => ({ lines: [] }) });
  await settle();
  plain.el.openPlanDialog(RECIPE);
  await settle();
  assert.equal(role(plain.el, "plan-choices").children.length, 0);
  $(plain.el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  assert.equal("choices" in last(plain.sent, "plan_add"), false);
});

test("the plan says what two dishes need, and what is missing knows it", async () => {
  const taken = [{ line: "100 ml Sahne", need: 100, left: 0, unit: "ml", for: [{ title: "Lasagne", date: "2027-01-06" }] }];
  const plan = { id: "p", date: "2099-01-01", title: "Suppe", containers: [], missing: ["3 Möhren"], taken, choices: { [KEY]: "Käse" }, kind: "dish" };
  const { el } = start({ plan_list: () => ({ plans: [plan], thaw: [], start: [], meals: ["Abend"] }) });
  await settle();
  await el.loadPlans();
  const words = { planned: "", planDay: () => "", planCooked: "", planShopping: (n) => String(n), planDayLater: "", planTomorrow: "", planDelete: "", planEntry: "", planWeekShopping: "" };
  const box = el._plannedBox(words, true);
  assert.match(box.querySelector('[data-role="plan-taken"]').textContent, /100 ml Sahne \(auch für Lasagne \(Mi\)\)/);
  assert.equal(box.querySelector('[data-role="plan-choice"]').textContent, "mit Käse");
  assert.match(box.querySelector('[data-role="plan-shopping"]').textContent, /2/);
  await el.openMissing(RECIPE);
  const rows = $$(el, '[data-role="missing-list"] label').map((l) => l.textContent);
  assert.equal(rows.length, 2);
  assert.match(rows[0], /300 g Mehl .*Brot/);
});

test("fill up to: next to the minimum, only when there is one", async () => {
  const { el, sent } = start({ stock_min: () => ({ products: [] }), product_history: () => ({ product: { name: "Milch", min: 2, fill: 6 } }) });
  await settle();
  const product = { key: "milch", name: "Milch", count: 3, min: 2, places: [] };
  const item = el._stockItem(product, () => {});
  const input = item.querySelector('[data-role="stock-fill"]');
  input.value = "6";
  input.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.deepEqual([last(sent, "stock_min").min, last(sent, "stock_min").fill], [2, 6]);
  assert.equal(el._stockItem({ ...product, min: 0 }, () => {}).querySelector('[data-role="stock-fill"]'), null);
  await el.openMinimum("Milch");
  assert.equal($(el, '[data-f="fill"]').value, "6");
  $(el, '[data-f="fill"]').value = "";
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  assert.equal(last(sent, "stock_min").fill, null);
});
