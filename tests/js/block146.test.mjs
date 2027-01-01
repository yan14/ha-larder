// Block 146 (7.61, #515): shopping and putting away
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, D, buildItems, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
const { splitCount } = await import("../../custom_components/larder/frontend/larder-dashboard-trolley.js");

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const role = (el, name) => $(el, `[data-role="${name}"]`);
const change = (node, value) => {
  node.value = value;
  node.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
};
const submit = (el) => $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
const ITEMS = [
  { list: "todo.e", list_name: "E", uid: "1", summary: "Milch", section: "fridge", known: true, stores: [], here: true, price: 1.2 },
  { list: "todo.e", list_name: "E", uid: "2", summary: "Senf", section: "dry", known: true, stores: ["Aldi"], here: false, prefer: "dm", always: "dm" },
];
const start = async ({ store = null, items = ITEMS, budget = { amount: 400, spent: 300, left: 100, percent: 75, level: "ok" }, trolley = {}, configured = true, plan = {} } = {}) => {
  document.body.innerHTML = "";
  window.localStorage.clear();
  if (store) window.localStorage.setItem("larder-shop-store", store);
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    sent.push(msg);
    const what = msg.type.slice(D.length + 1);
    if (what === "shopping_mode") return { order: [], items: items.map((i) => ({ ...i })), lists: [], stores: [{ name: "Rewe" }, { name: "dm" }], store, configured };
    if (what === "shopping_suggest") return { chips: ["Eier"], known: ["Butter", "Milch", "7 Up"] };
    if (what === "shopping_add") return { list: "todo.e", created: true };
    if (what === "shopping_add_many") return { added: msg.items, already: [], failed: [] };
    if (what === "shopping_trolley") return trolley;
    if (what === "shopping_check") return { status: "added", content: msg.summary, device_id: "x", added: 1, area: "Küche" };
    if (what === "spending") return { budget };
    if (what === "product_store") return { content: msg.content, store: msg.store };
    if (what === "put_away_plan") return { items: msg.items.map((i) => ({ name: i.name, ...plan[i.name] })) };
    if (what === "create_items") return { items: [] };
    if (what === "undo_recent") return {};
    return base(msg);
  };
  const el = mount(hass);
  if (store) el._shopStore = store;
  await go(el, "shopping");
  await el.loadShopping();
  await settle();
  return { el, sent };
};
const last = (sent, what) => {
  const found = sent.filter((m) => m.type === `${D}/${what}`).pop();
  if (!found) return undefined;
  const { request_id: _id, ...msg } = found;
  return msg;
};

test("2 butter are two packs, sizes and names stay", () => {
  const known = ["Butter", "7 Up"];
  const is = (text, name, packs) => {
    const got = splitCount(text, known);
    assert.deepEqual([got.name, got.packs], [name, packs], text);
  };
  is("2 butter", "Butter", 2);
  is("2x Butter", "Butter", 2);
  is("3× Äpfel", "Äpfel", 3);
  is("2 Packungen Butter", "Butter", 2);
  is("2 packs of butter", "Butter", 2);
  for (const text of ["Butter", "500 g Hack", "2 l Milch", "2 Liter Milch", "3 Dosen Tomaten", "7 Up", "5 Minuten Terrine", "2", "0 Butter", "99 Ballons", "1,5 l Cola"]) is(text, text, 1);
});

test("the message says packs", async () => {
  const { el, sent } = await start();
  await el.shopAddOne("2 butter");
  assert.deepEqual(last(sent, "shopping_add"), { type: `${D}/shopping_add`, item: "Butter", packs: 2 });
  assert.match($(el, ".notice").textContent, /2 Packungen Butter stehen auf der Liste/);
  await el.shopAddOne("3 Bananen");
  assert.match($(el, ".notice").textContent, /Bananen steht auf der Liste \(3×\)/);
  await el.shopAddOne("Salz");
  assert.deepEqual(last(sent, "shopping_add"), { type: `${D}/shopping_add`, item: "Salz" });
  el.openShopPaste(["2 Butter", "Salz"]);
  assert.match($(el, "form.dialog .checks").textContent, /Butter \(2×\)Salz/);
  role(el, "shop-paste-add").click();
  await settle();
  assert.deepEqual(last(sent, "shopping_add_many"), { type: `${D}/shopping_add_many`, items: ["Butter", "Salz"], packs: [2, 1] });
});

test("already in the trolley: into stock, with a way back", async () => {
  const { el, sent } = await start({ trolley: { status: "added", matched: false, content: "Butter", device_id: "b", added: 2, area: "Küche", price: 2.5 } });
  $(el, '[data-f="shop-add"]').value = "2 butter";
  role(el, "shop-trolley").click();
  await settle();
  assert.deepEqual(last(sent, "shopping_trolley"), { type: `${D}/shopping_trolley`, name: "Butter", packs: 2 });
  assert.match(role(el, "shop-extra").textContent, /Butter/);
  assert.match(role(el, "shop-total").textContent, /5,00.*im Korb/);
  role(el, "trolley-undo").click();
  await settle();
  assert.equal(last(sent, "undo_recent").device_id, "b");
  assert.equal(role(el, "shop-extra"), null);
});

test("already in the trolley: on the list it is ticked off, unknown is collected, empty asks", async () => {
  const { el, sent } = await start({ trolley: { status: "unknown", name: "Drachenfrucht", count: 3 } });
  await el.shopTrolley("milch");
  assert.equal(last(sent, "shopping_check").uid, "1");
  assert.equal(last(sent, "shopping_trolley"), undefined);
  role(el, "shop-trolley").click();
  $(el, '[data-f="trolley-name"]').value = "Drachenfrucht";
  $(el, '[data-f="trolley-packs"]').value = "3";
  submit(el);
  await settle();
  assert.deepEqual(last(sent, "shopping_trolley"), { type: `${D}/shopping_trolley`, name: "Drachenfrucht", packs: 3 });
  assert.deepEqual(el._shopUnknown, [{ content: "Drachenfrucht", count: 3 }]);
  assert.equal($(el, ".overlay").hidden, true);
});

test("a chosen shop says what it hides", async () => {
  const { el } = await start({ store: "Rewe" });
  assert.match(role(el, "shop-hidden").textContent, /1 Eintrag gibt es nicht bei Rewe/);
  role(el, "shop-hidden").click();
  assert.equal(role(el, "shop-elsewhere").open, true);
  assert.match(role(el, "shop-elsewhere").textContent, /bei dm/);
  const all = await start({ store: "Rewe", items: [ITEMS[0]] });
  assert.match(role(all.el, "shop-hidden").textContent, /nichts ausgeblendet/);
  assert.equal(role((await start()).el, "shop-hidden"), null);
});

test("always buy it here, at the entry and on the page of the product", async () => {
  const { el, sent } = await start();
  el.openShopNote(el._shopping.items[1]);
  const pick = $(el, '[data-f="always-store"]');
  assert.equal(pick.value, "dm");
  change(pick, "Rewe");
  await settle();
  assert.deepEqual(last(sent, "product_store"), { type: `${D}/product_store`, content: "Senf", store: "Rewe" });
  assert.match($(el, ".notice").textContent, /immer bei Rewe/);
  el.openShopNote(el._shopping.items[1]);
  change($(el, '[data-f="always-store"]'), "＋");
  assert.equal($(el, '[data-f="always-store-new"]').hidden, false);
  change($(el, '[data-f="always-store-new"]'), "Edeka");
  await settle();
  assert.equal(last(sent, "product_store").store, "Edeka");
  await el.openProduct("Senf");
  change($(el, '[data-f="always-store"]'), "");
  await settle();
  assert.equal(last(sent, "product_store").store, null);
});

test("what is left of the budget", async () => {
  const { el } = await start();
  assert.match(role(el, "budget-left").textContent, /Noch 100,00\s€ von 400,00\s€ Budget/);
  assert.match(el.budgetLine().textContent, /\(75 %\) · noch 100,00\s€/);
  const over = await start({ budget: { amount: 400, spent: 420, left: -20, percent: 105, level: "over" } });
  assert.match(role(over.el, "budget-left").textContent, /20,00\s€ über dem Monatsbudget/);
  assert.equal(role((await start({ budget: null })).el, "budget-left"), null);
});

test("where a new list is made", async () => {
  const { el } = await start({ items: [], configured: false });
  assert.match(role(el, "new-list").textContent, /To-do-Listen/);
  role(el, "open-lists").click();
  assert.equal(window.location.pathname, "/todo");
  window.history.pushState(null, "", "/");
});

test("by hand: a place of its own for each row, from last time", async () => {
  const { el, sent } = await start({ plan: { Milch: { reason: "before", area_id: "kitchen", compartment: "Tür" }, Nudeln: { reason: "table", area_id: "kitchen" } } });
  el.openItemsDialog("pack");
  const rows = () => $$(el, ".itemrow");
  const place = (i) => rows()[i].querySelector('[data-role="item-place"]');
  const own = (i, name) => rows()[i].querySelector(`[data-i="${name}"]`);
  assert.equal(place(0).parentElement.hidden, true);
  const options = [...own(0, "area").options].map((o) => o.value).filter(Boolean);
  assert.ok(options.includes("kitchen"), options.join());
  own(0, "content").value = "Reis";
  role(el, "item-more").click();
  assert.equal(place(0).parentElement.hidden, false);
  assert.match(place(0).textContent, /wie alle/);
  assert.equal(role(el, "place-for-all").hidden, false);
  change($(el, '[data-f="area"]'), options.find((o) => o !== "kitchen") || "");
  change(own(1, "content"), "Milch");
  await settle();
  assert.match(place(1).textContent, /· Tür \(wie zuletzt\)/);
  role(el, "item-more").click();
  change(own(2, "content"), "Nudeln");
  await settle();
  assert.match(place(2).textContent, /wie alle/);
  submit(el);
  await settle();
  const { items } = last(sent, "create_items");
  assert.deepEqual(items.map((i) => [i.content, i.area_id, i.compartment]), [["Reis", undefined, undefined], ["Milch", "kitchen", "Tür"], ["Nudeln", undefined, undefined]]);
});

test("buildItems: only rows with an area of their own carry one", () => {
  const row = (more) => ({ content: "Milch", quantity: "1", unit: "pieces", ...more });
  const [a, b] = buildItems("pack", [row({ area_id: "", compartment: "Tür" }), row({ area_id: "kitchen", compartment: "" })]);
  assert.ok(!("area_id" in a) && !("compartment" in a) && b.area_id === "kitchen" && !("compartment" in b));
});
