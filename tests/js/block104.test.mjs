// 7.19 (Block 104): spending (#336), budget (#114), real cost of a dish (#433), forecast by amount (#432).
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { $, D, DOSES, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const SPENDING = {
  months: [{ month: "2026-11", food: 100, household: 0, total: 100, unpriced: 0 }, { month: "2026-12", food: 231.4, household: 80.6, total: 312, unpriced: 2 }],
  month: { month: "2026-12", food: 231.4, household: 80.6, total: 312, unpriced: 2 }, previous: { month: "2026-11", total: 100 }, previous_same_day: 60.5, estimated: true,
  sections: [{ section: "dairy", value: 62.3, before: 71 }], budget: { amount: 450, spent: 312, left: 138, percent: 69, level: "ok" },
};
const text = (node) => node.textContent.replace(/\u00a0/g, " ");

test("the budget on the start page, only with a budget and with prices", async () => {
  const hass = makeHass(DOSES, {});
  const base = hass.callWS;
  let spending = SPENDING;
  hass.callWS = async (msg) => (msg.type === `${D}/spending` ? spending : base(msg));
  const el = mount(hass);
  await flush();
  await flush();
  assert.match(text($(el, 'main [data-role="budget-line"]')), /💶 Budget: 312,00 € von 450,00 € \(69 %\)/);
  spending = { ...SPENDING, budget: null };
  await el.loadSpending();
  await flush();
  assert.equal($(el, 'main [data-role="budget-line"]'), null);
  assert.equal(el.budgetLine({ off: true }), null);
  el.remove();
});

test("statistics: bought this month, per section, next to the previous month", async () => {
  const el = mount(makeHass(DOSES, {}));
  await flush();
  const box = el.spendingBox(SPENDING);
  const shown = text(box);
  assert.match(shown, /Eingekauft im Dezember/);
  assert.match(shown, /231,40 €Lebensmittel.*80,60 €Haushalt.*312,00 €zusammen/);
  assert.match(shown, /Vormonat bis zum gleichen Tag: 60,50 €/);
  assert.match(shown, /62,30 € · Vormonat 71,00 €/);
  assert.match(shown, /2 Einträge ohne Preis/);
  assert.equal(box.querySelectorAll(".month").length, 2);
  assert.equal(el.spendingBox(undefined), null);
  assert.equal(el.spendingBox({ ...SPENDING, months: [{ month: "2026-12", total: 0, unpriced: 0 }] }), null);
  el.feature = (name) => name !== "prices";
  assert.equal(el.spendingBox(SPENDING), null);
  assert.equal(el.budgetLine(SPENDING), null);
  el.remove();
});

test("cooked history: what it really cost, exact, about or at least", async () => {
  const el = mount(makeHass(DOSES, {}));
  await flush();
  const at = "2026-12-01T18:00:00+01:00";
  const recipe = { id: "r1", title: "Pizza", cooked: [
    { at, cost: 3.2, cost_exact: true, cost_per_serving: 0.8 },
    { at, cost: 4, cost_exact: false, cost_per_serving: 1 },
    { at, cost: 2, cost_exact: true, cost_estimated: true },
    { at },
  ] };
  const box = el.cookedHistory(recipe);
  assert.deepEqual([...box.querySelectorAll('[data-role="cooked-cost"]')].map(text), ["💶 3,20 € (0,80 € pro Portion)", "💶 mindestens 4,00 € (1,00 € pro Portion)", "💶 ca. 2,00 €"]);
  assert.match(text(box.querySelector('[data-role="cooked-average"]')), /im Schnitt mindestens 0,90 € pro Portion/);
  el.feature = (name) => name !== "prices";
  assert.equal(el.cookedHistory(recipe).querySelector(".priceinfo"), null);
  el.remove();
});

test("the stock names the amount per week; the bare button in the fill dialog has a style", async () => {
  const items = await import("../../custom_components/larder/frontend/larder-dashboard-items.js");
  assert.equal(items.fmtAmount(450, "g", true), "450 g");
  const style = readFileSync(new URL("../../custom_components/larder/frontend/larder-panel-style.js", import.meta.url), "utf8");
  assert.match(style, /button\.onlymove \{[^}]*min-height: 44px/);
});
