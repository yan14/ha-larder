// Block 139 (7.54, #508): clear again – start page, stock, shopping, recipes and More
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, D, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
import { START_BOXES, startOrder, viewOptions, viewTexts } from "../../custom_components/larder/frontend/larder-dashboard-view.js";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const role = (el, name) => $(el, `[data-role="${name}"]`);
function kitchen(answers = {}, opts = {}) {
  if (!opts.keep) dom.window.localStorage.clear();
  document.body.innerHTML = "";
  const hass = makeHass(opts.doses || DOSES, opts);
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
const LOW = { running_low: () => ({ items: [{ key: "reis", name: "Reis", count: 1, lasts_days: 4 }], shopping_list: true }) };
const soon = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const PLANS = { plan_list: () => ({ plans: [{ id: "p", date: soon(), title: "Suppe", containers: [] }], thaw: [], meals: [] }) };

test("the order of the start page: checked, and a new box gets its usual place", () => {
  assert.deepEqual(startOrder(null), START_BOXES);
  assert.deepEqual(startOrder(["datacare", "nonsense", "todo", "datacare"]).filter((k) => ["datacare", "todo"].includes(k)), ["datacare", "todo"]);
  const without = START_BOXES.filter((k) => k !== "opened").reverse();
  const order = startOrder(without);
  assert.equal(order.length, START_BOXES.length);
  assert.equal(order[order.indexOf("opened") - 1], "planned");
  const saved = viewOptions({ startShow: { low: "off", todo: "auto", x: "off", month: "loud" }, moreFavs: ["menu-stats", 3] });
  assert.deepEqual(saved.startShow, { low: "off" });
  assert.deepEqual(saved.moreFavs, ["menu-stats"]);
});

test("start page: boxes are sorted, folded and switched off, and it lasts", async () => {
  const el = mount(kitchen({ ...LOW, ...PLANS }).hass);
  await settle();
  const boxes = () => [...$(el, "main").children].map((n) => (n.classList.contains("low") ? "low" : n.dataset.role === "todo" ? "todo" : /Suppe/.test(n.textContent) ? "planned" : null)).filter(Boolean);
  assert.deepEqual(boxes().filter((k) => k !== "todo"), ["low", "planned"]);
  role(el, "start-setup").click();
  const row = (key) => $(el, `form.dialog [data-key="${key}"]`);
  assert.equal(row("todo").querySelector('[data-role="up"]').disabled, true);
  while ([...$$(el, "form.dialog .startsetuprow")].findIndex((n) => n.dataset.key === "planned") > 0) row("planned").querySelector('[data-role="up"]').click();
  await settle();
  assert.deepEqual(boxes().filter((k) => k !== "todo"), ["planned", "low"]);
  const select = row("low").querySelector("select");
  select.value = "off";
  select.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.equal($(el, "main .stat.low"), null);
  const again = mount(kitchen({ ...LOW, ...PLANS }, { keep: true }).hass);
  await settle();
  assert.equal($(again, "main .stat.low"), null);
  role(again, "start-setup").click();
  role(again, "start-reset").click();
  await settle();
  assert.ok($(again, "main .stat.low"));
});

test("urgent: everything soon in one list, after six the rest on request", async () => {
  const doses = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: `d${n}`, name: `Dose ${n}`, content: `Essen ${n}`, days: n % 3, category: "other" }));
  const el = mount(kitchen({}, { doses }).hass);
  await settle();
  assert.equal($$(el, '[data-role="urgent"] .soontile').length, 6);
  role(el, "urgent-all").click();
  await settle();
  assert.equal($$(el, '[data-role="urgent"] .soontile').length, 8);
});

test("take out: used up or thrown away, by search or from what expires soon", async () => {
  const { hass, sent } = kitchen({ empty: () => ({}) }, { admin: false });
  const el = mount(hass);
  await settle();
  role(el, "take").click();
  await settle();
  assert.ok($$(el, '[data-role="take-item"]').length >= 3);
  const input = $(el, '[data-f="take-input"]');
  input.value = "Gou";
  input.dispatchEvent(new dom.window.Event("input"));
  assert.deepEqual($$(el, '[data-role="take-item"] .name').map((n) => n.textContent), ["Gouda"]);
  role(el, "take-item").click();
  assert.equal(role(el, "take-part"), null);
  role(el, "take-back").click();
  assert.equal($(el, '[data-f="take-input"]').value, "Gou");
  role(el, "take-item").click();
  role(el, "take-thrown").click();
  await settle();
  const call = sent.find((m) => m.type === `${D}/empty`);
  assert.equal(call.outcome, "thrown");
  assert.match($(el, ".notice").textContent, /Gouda: weggeworfen/);
  assert.ok($(el, ".overlay").hidden);
});

test("take out: an error stays in the dialog and can be tried again", async () => {
  const { hass } = kitchen({ empty: () => { throw new Error("Nicht erreichbar"); } });
  const el = mount(hass);
  await settle();
  el.openTakeOne(el._rows().find((r) => r.content === "Gouda"));
  role(el, "take-used").click();
  await settle();
  assert.match($(el, "form.dialog .error").textContent, /Nicht erreichbar/);
  assert.equal(role(el, "take-used").disabled, false);
});

test("stock: the view folds into one line that names what is active and stays open while changing", async () => {
  const el = mount(kitchen().hass);
  await settle();
  await go(el, "containers");
  const fold = () => role(el, "view-fold");
  assert.equal(fold().open, false);
  assert.match(fold().querySelector("summary").textContent, /Ablaufdatum.*Kacheln/);
  fold().open = true;
  fold().dispatchEvent(new dom.window.Event("toggle"));
  const state = role(el, "state");
  state.value = "soon";
  state.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.equal(fold().open, true);
  assert.ok(fold().classList.contains("filtered"));
  assert.match(fold().querySelector("summary").textContent, /läuft|bald|ab/i);
  for (const name of ["mode", "select", "add", "to-stock"]) assert.ok(role(el, name), name);
  assert.equal($$(el, "[data-group]").length, 4);
});

const PRODUCTS = [
  { key: "reis", name: "Reis", kind: "pack", count: 0, packs: 0, min: 2, low: true, places: [] },
  { key: "senf", name: "Senf", kind: "pack", count: 3, packs: 3, min: 1, low: false, places: [] },
];
test("what do we lack: from the shopping page to the products below their minimum, onto the list", async () => {
  const { hass, sent } = kitchen({
    stock: () => ({ products: PRODUCTS, groups: [], shopping_list: "todo.x" }),
    shopping_mode: () => ({ order: [], store: null, stores: [], items: [], lists: [] }),
    shopping_add: () => ({ created: true }),
  });
  const el = mount(hass);
  await settle();
  await go(el, "shopping");
  await settle();
  role(el, "shop-lacking").click();
  await settle();
  assert.deepEqual($$(el, '[data-role="stock-product"]').map((n) => n.textContent), ["Reis"]);
  role(el, "stock-to-list").click();
  await settle();
  assert.equal(sent.find((m) => m.type === `${D}/shopping_add`).item, "Reis");
  role(el, "stock-lacking").click();
  await settle();
  assert.equal($$(el, '[data-role="stock-product"]').length, 2);
});

test("shopping: finish also below the list, words on the buttons, and it shows that one is shopping", async () => {
  const { hass } = kitchen({
    shopping_mode: () => ({ order: [], store: null, stores: [], items: [{ uid: "u1", list: "todo.x", summary: "Milch", section: "fridge" }, { uid: "u2", list: "todo.x", summary: "Brot", section: "bread" }] }),
    shopping_check: () => ({ status: "added", content: "Milch", device_id: "d1", added: 1 }),
    shopping_started: () => ({}),
  });
  const el = mount(hass);
  await settle();
  await go(el, "shopping");
  await settle();
  assert.match(role(el, "shop-missed").textContent, /später/);
  assert.equal(role(el, "shop-finish"), null);
  role(el, "shop-check").click();
  await settle();
  assert.ok(role(el, "shop-finish"));
  assert.ok(role(el, "shop-finish-below"));
  assert.ok(role(el, "shop-putaway-below"));
  role(el, "shop-going").click();
  await settle();
  assert.equal(role(el, "shop-going").getAttribute("aria-pressed"), "true");
  assert.match(role(el, "shop-going").textContent, /Du bist einkaufen/);
});

test("recipes: search first, one tap for what fits, deleting at the end of More", async () => {
  const recipes = [{ id: "r1", title: "Suppe", ingredients: ["Karotte"], steps: ["Kochen"], created: "1" }];
  const el = mount(kitchen({ cook_ranking: () => ({ recipes: [] }) }, { recipes }).hass);
  await settle();
  await go(el, "recipes");
  await settle();
  assert.ok($(el, 'main .searchrow1 [data-role="recipe-filter"]'));
  for (const name of ["recipe-link", "recipe-text", "add-recipe"]) assert.ok($(el, `[data-role="recipe-add-fold"] [data-role="${name}"]`), name);
  role(el, "recipe-fits").click();
  await settle();
  assert.equal(el._opts.recipeSort, "fit");
  assert.equal(role(el, "recipe-fits").getAttribute("aria-pressed"), "true");
  role(el, "recipe-fits").click();
  $(el, "main .recipe h3").click();
  await settle();
  assert.equal($(el, "main .recipe .actions button").dataset.role, "cook-mode");
  const more = $$(el, '[data-role="recipe-more"] button').map((b) => b.dataset.role);
  assert.equal(more.at(-1), "delete");
  for (const name of ["recipe-print", "edit", "recipe-copy"]) assert.ok(more.includes(name), name);
});

test("More: search finds by name and explanation, favourites come first and last", async () => {
  const el = mount(kitchen().hass);
  await settle();
  await go(el, "more");
  const count = $$(el, "main .moreitem").length;
  const input = role(el, "more-search");
  const type = (q) => {
    input.value = q;
    input.dispatchEvent(new dom.window.Event("input"));
  };
  type("garantie");
  assert.deepEqual($$(el, "main .moreitem").map((b) => b.dataset.role), ["menu-appliances"]);
  type("qqq");
  assert.match($(el, "main .note").textContent, /qqq/);
  type("");
  assert.equal($$(el, "main .moreitem").length, count);
  $(el, '[data-star="menu-stocktake"]').click();
  await settle();
  assert.equal($(el, "section.more").dataset.section, "favourites");
  assert.ok(role(el, "menu-stocktake"));
  role(el, "fav-menu-stocktake").click();
  await settle();
  assert.equal(el._view, "stocktake");
  const again = mount(kitchen({}, { keep: true }).hass);
  await settle();
  await go(again, "more");
  assert.ok(role(again, "fav-menu-stocktake"));
});

test("every entry of More is explained in every language", async () => {
  const el = mount(kitchen().hass);
  await settle();
  const roles = el._moreItems().flatMap(([, items]) => items).map(([name, , , , sub]) => [name.replace("menu-", ""), sub]);
  for (const language of ["de", "en", "fr", "nl"]) {
    const subs = viewTexts({ language }).subs;
    for (const [name, sub] of roles) assert.ok(sub || subs[name], `${language}: ${name}`);
  }
});

test("the running cooking mode is one tap away on every page", async () => {
  const el = mount(kitchen().hass);
  await settle();
  el._cooking = { id: "c", title: "Suppe", steps: [] };
  for (const view of ["containers", "shopping", "more"]) {
    await go(el, view);
    await settle();
    assert.equal($$(el, '[data-role="cook-resume"]').length, 1, view);
  }
  el._cooking = null;
});
