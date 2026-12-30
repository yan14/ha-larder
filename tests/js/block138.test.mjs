// Block 138 (7.53, #507): what the third user test found
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { $, $$, DOSES, D, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
import { bareName } from "../../custom_components/larder/frontend/larder-dashboard-variants.js";
import { START_BOXES } from "../../custom_components/larder/frontend/larder-dashboard-view.js";
import { moreAnswers, splitRecipe } from "../../docs/demo/answers.js";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const strings = await import("../../custom_components/larder/frontend/larder-dashboard-strings.js");
const LANGS = strings.STRINGS || strings.TEXTS || Object.values(strings).find((v) => v && v.de && v.en);
const iso = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const RECIPES = [
  { id: "r1", title: "Suppe", ingredients: ["1 Karotte"], steps: ["Kochen"], created: "2" },
  { id: "r2", title: "Soße", ingredients: ["200 ml Sahne", "500 g Mehl (Type 405)", "Salz"], steps: ["Kochen"], created: "1" },
];
function kitchen(answers = {}, opts = {}) {
  dom.window.localStorage.clear();
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { recipes: RECIPES, ...opts });
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    const { request_id: _id, ...clean } = msg;
    sent.push(clean);
    const what = msg.type.replace(`${D}/`, "");
    return what in answers ? answers[what](msg) : base(msg);
  };
  return { hass, sent };
}

test("every folded section of the start page has a name in every language", () => {
  const source = readFileSync(new URL("../../custom_components/larder/frontend/larder-dashboard-start.js", import.meta.url), "utf8");
  const keys = START_BOXES.filter((key) => !["todo", "early"].includes(key)); // those two have names of their own
  const scopes = JSON.parse(/const others = (\[[^\]]+\])/.exec(source)[1]);
  assert.ok(keys.length >= 2 && scopes.includes("pets"));
  for (const lang of ["de", "en", "fr", "nl"]) {
    for (const key of [...keys, ...scopes]) assert.ok(LANGS[lang].startMoreNames[key] || LANGS[lang].scopes[key], `${lang}: ${key}`);
  }
});

test("the notice floats, goes away by itself and stays while its button has the focus", async (t) => {
  const el = mount(kitchen().hass);
  await settle();
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const notice = $(el, ".notice");
  el.showNotice("Gespeichert.");
  assert.equal(notice.hidden, false);
  t.mock.timers.tick(5000);
  assert.equal(notice.hidden, false);
  t.mock.timers.tick(3000);
  assert.equal(notice.hidden, true);
  let undone = 0;
  el.showNotice("Weg.", { label: "Rückgängig", run: () => (undone += 1) });
  t.mock.timers.tick(11000);
  assert.equal(notice.hidden, false);
  const undo = notice.querySelector("button");
  undo.focus();
  t.mock.timers.tick(5000);
  assert.equal(notice.hidden, false);
  undo.click();
  assert.equal(undone, 1);
  assert.equal(notice.hidden, true);
  t.mock.timers.reset();
});

test("a planned dish opens its recipe unfolded; what is planned for later moves a day, not to tomorrow", async () => {
  const plan = (id, days, recipe_id) => ({ id, date: iso(days), title: id, containers: [], recipe_id });
  const { hass } = kitchen({ plan_list: () => ({ plans: [plan("Heute", 0, "r1"), plan("Später", 2, "r2")], thaw: [], meals: [] }) });
  const el = mount(hass);
  await settle();
  await go(el, "recipes");
  await settle();
  assert.deepEqual($$(el, '[data-role="plan-tomorrow"]').map((b) => b.textContent), ["→ Morgen", "→ 1 Tag später"]);
  $$(el, '[data-role="plan-open"]')[1].click();
  await settle();
  assert.ok($(el, 'main .recipe[data-id="r2"] [data-role="cook-mode"]'));
  assert.equal($(el, 'main .recipe[data-id="r1"] [data-role="cook-mode"]'), null);
});

test("what is missing for a recipe goes onto the shopping list", async () => {
  assert.equal(bareName("500 g Mehl (Type 405)"), "Mehl");
  const row = (line, over = {}) => ({ line, matches: [], ...over });
  const { hass, sent } = kitchen({
    cook_check: () => ({ ingredients: [row("200 ml Sahne", { substitutes: [{ content: "Haferdrink" }] }), row("500 g Mehl (Type 405)"), row("Salz", { staple: true }), row("2 Eier", { matches: [{ device_id: "x", content: "Eier" }] })] }),
    shopping_add_many: (m) => ({ added: m.items, already: [], failed: [] }),
  }, { admin: false });
  const el = mount(hass);
  await settle();
  await go(el, "recipes");
  await settle();
  $(el, 'main .recipe[data-id="r2"] h3').click();
  await settle();
  $(el, '[data-role="recipe-missing"]').click();
  await settle();
  const boxes = $$(el, '[data-role="missing-list"] input');
  assert.deepEqual(boxes.map((b) => [b.value, b.checked]), [["Sahne", false], ["Mehl", true]]);
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  assert.deepEqual(sent.find((m) => m.type === `${D}/shopping_add_many`).items, ["Mehl"]);
  assert.match($(el, ".notice").textContent, /1 auf der Einkaufsliste/);
});

test("nothing in stock: the dialog does not offer to take something out", async () => {
  const { hass } = kitchen({ cook_check: () => ({ ingredients: [{ line: "Sahne", matches: [] }] }) });
  const el = mount(hass);
  await settle();
  await el.openCookDialog(RECIPES[1]);
  assert.equal($(el, "form.dialog .submit").textContent, "✓ Gekocht");
});

test("the hidden leisure area: the search says that it did not look there", async () => {
  const { hass } = kitchen({ shopping_lists: () => ({ lists: [] }) });
  const el = mount(hass);
  await settle();
  const search = async () => {
    const input = el.openSearch();
    input.value = "Rotwein";
    input.dispatchEvent(new dom.window.Event("input"));
    await settle();
    return $(el, '[data-role="search-leisure"]');
  };
  assert.equal(await search(), null);
  el._closeDialog();
  el.leisureShown = () => true;
  (await search()).click();
  assert.equal(el._opts.scope, "leisure");
});

test("demo: moving a meal, cooking from the stock, a pasted recipe", async () => {
  assert.deepEqual(splitRecipe("Pfannkuchen\n250 g Mehl\n3 Eier\nAlles verrühren und backen"), { title: "Pfannkuchen", ingredients: ["250 g Mehl", "3 Eier"], steps: ["Alles verrühren und backen"], source: "text" });
  assert.equal(splitRecipe("nichts"), null);
  const hass = {
    areas: { k: { name: "Küche" } }, devices: { a: { area_id: "k" } }, entities: { "text.a_c": { entity_id: "text.a_c", device_id: "a" } },
    states: { "text.a_c": { state: "Bolognese-Sauce", attributes: { kind: "container" } }, "date.a_b": { state: "2027-01-01" } },
    callWS: async (m) => (m.type === "larder/plan_list" ? { plans: [{ id: "p", date: "2026-12-31" }, { id: "q", date: "2027-01-01" }] } : { recipes: [{ id: "r", ingredients: ["Bolognese-Sauce", "Käse"] }] }),
  };
  moreAnswers(hass, { de: true, day: iso });
  await hass.callWS({ type: "larder/plan_move", plan_id: "p", days: 2 });
  await hass.callWS({ type: "larder/plan_delete", plan_id: "q" });
  assert.deepEqual((await hass.callWS({ type: "larder/plan_list" })).plans, [{ id: "p", date: "2027-01-02" }]);
  const rows = (await hass.callWS({ type: "larder/cook_check", recipe_id: "r" })).ingredients;
  assert.deepEqual(rows.map((r) => r.pick), ["a", null]);
});

test("in the shop: tapping the tick again takes it back", async () => {
  const { hass, sent } = kitchen({
    shopping_lists: () => ({ lists: ["todo.x"] }),
    shopping_mode: () => ({ order: [], store: null, stores: [], items: [{ uid: "u1", list: "todo.x", summary: "Milch", section: "fridge", known: true }] }),
    shopping_check: () => ({ status: "added", content: "Milch", device_id: "d1", added: 1 }),
    shopping_undo: () => ({}),
  });
  const el = mount(hass);
  await settle();
  await go(el, "shopping");
  await settle();
  const tick = () => $(el, '[data-uid="u1"] [data-role="shop-check"]');
  tick().click();
  await settle();
  assert.equal(tick().textContent, "✓");
  assert.equal(tick().disabled, false);
  assert.match(tick().getAttribute("aria-label"), /Rückgängig: Milch/);
  tick().click();
  await settle();
  assert.deepEqual(sent.find((m) => m.type === `${D}/shopping_undo`), { type: `${D}/shopping_undo`, list: "todo.x", uid: "u1", device_id: "d1", added: 1 });
  assert.equal(tick().textContent, "○");
});
