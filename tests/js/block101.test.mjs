// 7.16 (Block 101): cards, badges, the tile card feature and the dashboard strategy (#408–#411).
import assert from "node:assert/strict";
import { test } from "node:test";
import { makeHass, mount, flush } from "./dashboard-setup.mjs";

const { careRows, larderView, moreCardTexts, stockOf, weekDays } = await import("../../custom_components/larder/frontend/larder-more-cards.js");
await import("../../custom_components/larder/frontend/larder-card.js");

const day = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const PLANS = [
  { id: "p0", date: day(0), title: "Suppe", meal: "Mittag" },
  { id: "p1", date: day(0), title: "Lasagne <b>", meal: "Abend", servings: 4, recipe_id: "r1", image: "/x.jpg", missing: ["Mozzarella"], containers: [] },
  { id: "p2", date: day(2), title: "Gulasch", meal: "Abend" },
  { id: "p3", date: day(9), title: "Zu spät", meal: "Abend" },
];
const CARE = {
  devices: [{ device_id: "d1", name: "Türsensor", low: true, level: 8, type: "CR2032", count: 1 }, { device_id: "d2", name: "Ok", low: false }],
  rechargeables: [{ id: "k1", name: "AA", due: true, overdue_days: 3 }],
  changes: [{ key: "filter", name: "Wasserfilter", days: 0 }, { key: "brush", name: "Zahnbürste", days: 5 }],
};

/** Two entries: a pack with three pieces and a container, in the pantry. */
function hassWith(extra = {}) {
  const calls = [];
  const entities = {};
  const states = {};
  const add = (dev, kind, content, count, unit, storage) => {
    for (const [domain, state, attributes] of [["text", content, { kind }], ["number", String(count), {}], ["select", unit, {}], ["date", day(1), { soon_days: 3, storage }]]) {
      const id = `${domain}.${dev}`;
      entities[id] = { entity_id: id, device_id: dev, platform: "larder", translation_key: domain === "text" ? "content" : domain === "select" ? "unit" : domain };
      states[id] = { entity_id: id, state, attributes };
    }
  };
  add("pack1", "pack", "Milch", 3, "pieces");
  add("box1", "container", "Gulasch", 2, "portions", "freezer");
  add("leer", "container", "unknown", 0, "portions");
  return {
    language: "de", entities, states, areas: { v: { area_id: "v", name: "Vorrat" }, k: { area_id: "k", name: "Keller" } },
    devices: { pack1: { id: "pack1", name: "Packung", area_id: "v" }, box1: { id: "box1", name: "Dose", area_id: "k" }, leer: { id: "leer", name: "Dose 2", area_id: "k" } },
    calls,
    callWS: async (msg) => {
      const { request_id: _id, ...rest } = msg;
      calls.push(rest);
      return { "larder/plan_list": { plans: PLANS }, "larder/batteries": CARE }[msg.type] || {};
    },
    callService: async (...args) => calls.push(args),
    ...extra,
  };
}

async function show(type, hass, config = {}) {
  const e = document.createElement(type);
  e.setConfig(config);
  e.hass = hass;
  document.body.append(e);
  await flush();
  await flush();
  return e;
}
const text = (e) => e.shadowRoot.textContent.replace(/\s+/g, " ");

test("everything is registered with Home Assistant", () => {
  const types = (name) => window[name].map((c) => c.type);
  for (const type of ["larder-week-card", "larder-today-card", "larder-care-card"]) assert.ok(types("customCards").includes(type));
  assert.deepEqual(types("customBadges"), ["larder-expiring-badge", "larder-meal-badge", "larder-care-badge"]);
  assert.deepEqual(types("customCardFeatures"), ["larder-stock-feature"]);
  const strategy = window.customStrategies.find((s) => s.type === "larder");
  assert.equal(strategy.strategyType, "dashboard");
  assert.ok(customElements.get("ll-strategy-dashboard-larder"));
  for (const type of ["larder-week-card", "larder-care-badge"]) assert.equal(customElements.get(type).getConfigElement().cardType, type);
});

test("weekDays and careRows", () => {
  const days = weekDays(PLANS);
  assert.equal(days.length, 7);
  assert.deepEqual(days.map((d) => d.plans.length), [2, 0, 1, 0, 0, 0, 0]);
  assert.deepEqual(careRows(CARE).map((r) => r.id), ["k1", "d1", "filter"]);
  assert.deepEqual(careRows(CARE, 7).map((r) => r.id), ["k1", "d1", "filter", "brush"]);
  assert.deepEqual(careRows(null), []);
});

test("week card: seven days, photo, today with ✓ Gekocht", async () => {
  const hass = hassWith();
  const card = await show("larder-week-card", hass);
  assert.equal(card.shadowRoot.querySelectorAll(".day").length, 7);
  assert.equal(card.shadowRoot.querySelectorAll(".day.today").length, 1);
  assert.equal(card.shadowRoot.querySelector("img").getAttribute("src"), "/x.jpg");
  assert.ok(text(card).includes("Lasagne <b>")); // shown as text
  assert.equal(card.shadowRoot.querySelectorAll("[data-do]").length, 2); // only today
  card.shadowRoot.querySelectorAll("[data-do]")[1].click();
  await flush();
  assert.deepEqual(hass.calls[1], { type: "larder/plan_cooked", plan_id: "p1" });
  assert.equal(hass.calls[2].type, "larder/plan_list"); // loaded again
});

test("today card: the last meal of the day with photo, servings, missing things and the cooking mode", async () => {
  const card = await show("larder-today-card", hassWith());
  assert.ok(text(card).includes("Lasagne") && text(card).includes("4 Portionen") && text(card).includes("Fehlt: Mozzarella") && text(card).includes("Außerdem: Suppe"));
  card.shadowRoot.querySelector("button.main").click();
  assert.equal(window.location.search, "?view=recipes&recipe=r1&cook=1&servings=4");
  window.history.replaceState(null, "", "/");
  const none = await show("larder-today-card", hassWith({ callWS: async () => ({ plans: [] }) }));
  assert.ok(text(none).includes("Für heute ist nichts geplant."));
});

test("batteries & changes card books what is done", async () => {
  const hass = hassWith();
  const card = await show("larder-care-card", hass);
  assert.ok(text(card).includes("seit 3 Tagen fällig") && text(card).includes("Batterie 8 % · CR2032"));
  for (const i of [0, 1, 2]) {
    card.shadowRoot.querySelectorAll("[data-do]")[i].click();
    await flush();
    await flush();
  }
  assert.deepEqual(hass.calls.filter((c) => c.type !== "larder/batteries"), [
    { type: "larder/rechargeable_charged", key: "k1" }, { type: "larder/battery_replaced", device_id: "d1" }, { type: "larder/change_done", key: "filter" },
  ]);
});

test("badges: text, tap, hidden when empty", async () => {
  const hass = hassWith();
  const expiring = await show("larder-expiring-badge", hass);
  assert.ok(text(expiring).includes("2 laufen bald ab"));
  assert.ok(text(await show("larder-meal-badge", hass)).includes("Heute: Lasagne"));
  const care = await show("larder-care-badge", hass);
  assert.ok(text(care).includes("3 fällig"));
  care.shadowRoot.querySelector("button").click();
  assert.equal(window.location.search, "?batteries=1");
  window.history.replaceState(null, "", "/");
  const quiet = hassWith({ callWS: async () => ({ plans: [], devices: [], rechargeables: [], changes: [] }) });
  assert.ok(text(await show("larder-care-badge", quiet)).includes("Nichts fällig"));
  assert.equal((await show("larder-meal-badge", quiet, { hide_empty: true })).hidden, true);
});

test("tile feature: which buttons, and what they book", async () => {
  const hass = hassWith();
  assert.equal(stockOf(hass, "light.x"), null);
  assert.deepEqual(stockOf(hass, "text.box1").can, { take: true, eaten: true, add: true, freeze: false }); // already frozen
  const feature = document.createElement("larder-stock-feature");
  feature.setConfig({ type: "custom:larder-stock-feature", buttons: ["take", "eaten", "freeze", "add"] });
  feature.hass = hass;
  feature.context = { entity_id: "date.pack1" };
  const tap = async (action) => {
    feature.shadowRoot.querySelector(`[data-action="${action}"]`).click();
    await flush();
  };
  await tap("take");
  await tap("eaten");
  assert.equal(hass.calls.length, 1); // asks first
  assert.ok(text(feature).includes("Wirklich alles?"));
  await tap("eaten");
  await tap("freeze");
  await tap("add");
  assert.deepEqual(hass.calls, [
    { type: "larder/pack_take", device_id: "pack1", outcome: "eaten" },
    { type: "larder/pack_take", device_id: "pack1", outcome: "eaten", amount: 3 },
    { type: "larder/freeze", device_id: "pack1" },
    ["number", "set_value", { entity_id: "number.pack1", value: 4 }],
  ]);
  hass.calls.length = 0;
  feature.context = { entity_id: "text.box1" };
  await tap("take");
  assert.deepEqual(hass.calls, [["number", "set_value", { entity_id: "number.box1", value: 1 }]]);
  feature.context = { entity_id: "text.leer" };
  assert.ok(text(feature).includes("leer"));
});

test("tile feature editor reports the chosen buttons", () => {
  const editor = document.createElement("larder-stock-feature-editor");
  editor.setConfig({ type: "custom:larder-stock-feature" });
  editor.hass = hassWith();
  let got = null;
  editor.addEventListener("config-changed", (ev) => (got = ev.detail.config));
  const freeze = editor.querySelector('[data-button="freeze"]');
  freeze.checked = true;
  freeze.dispatchEvent(new window.Event("change"));
  assert.deepEqual(got.buttons, ["take", "freeze", "add"]);
});

test("the strategy makes a dashboard with one section per storage area", async () => {
  const hass = hassWith();
  const dashboard = await customElements.get("ll-strategy-dashboard-larder").generate({ type: "custom:larder" }, hass);
  const view = dashboard.views[0];
  assert.equal(view.type, "sections");
  assert.equal(view.badges.length, 3);
  assert.deepEqual(view.sections.map((s) => s.cards[0].area || s.cards[0].type), [
    "custom:larder-today-card", "custom:larder-card", "custom:larder-shopping-card", "custom:larder-week-card", "custom:larder-care-card", "k", "v",
  ]);
  const small = await larderView({ hide: ["week", "badges", "batteries"], areas: ["v", "weg"] }, hass);
  assert.equal(small.badges, undefined);
  assert.deepEqual(small.sections.map((s) => s.cards[0].area).filter(Boolean), ["v"]);
  assert.equal(moreCardTexts({ language: "fr" }).dashboard, "Larder");
});

test("the cooking mode link opens the recipe and starts cooking", async () => {
  const hass = makeHass([], {});
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === "larder/recipes" ? { recipes: [{ id: "r1", title: "Lasagne", ingredients: [], steps: ["backen"] }] } : base(msg));
  window.history.replaceState(null, "", "/larder?view=recipes&recipe=r1&cook=1&servings=4");
  const el = mount(hass);
  let started = null;
  el.openCooking = async (recipe, servings) => (started = [recipe.id, servings]);
  for (let i = 0; i < 5; i += 1) await flush();
  assert.deepEqual(started, ["r1", 4]);
  el.remove();
});
