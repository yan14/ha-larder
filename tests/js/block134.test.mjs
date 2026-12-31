// Block 134 (7.49, #501, #503): the menu More in order, more kitchen equipment and cookware
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const RECIPES = [
  { id: "r1", title: "Pulled Pork", ingredients: ["2 kg Nacken"], steps: ["12 Stunden smoken"], created: "2", needs: ["smoker"] },
  { id: "r2", title: "Lasagne", ingredients: ["Nudeln"], steps: ["backen"], created: "1", needs: ["oven"], needs_cookware: ["baking_dish"], missing_cookware: ["baking_dish"] },
];

function kitchen(options = {}, household = {}) {
  dom.window.localStorage.clear();
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { recipes: RECIPES, ...options });
  const base = hass.callWS;
  const saved = [];
  const state = { equipment: ["oven"], equipment_scripts: {}, cookware: ["wok"], equipment_new: ["smoker", "pizza_oven"], ...household };
  hass.callWS = async (msg) => {
    if (msg.type === "larder/recipes") return { recipes: RECIPES, cookbooks: [], ...state };
    if (msg.type === "larder/equipment_save") {
      saved.push(msg);
      Object.assign(state, { equipment: msg.equipment, cookware: msg.cookware || state.cookware, equipment_new: msg.asked ? [] : state.equipment_new });
      return state;
    }
    return base(msg);
  };
  return { hass, saved };
}
const roles = (el, section) => $$(el, `section.more[data-section="${section}"] button.moreitem`).map((b) => b.dataset.role);

test("More: set up once is together, imports are a group of their own, nothing is lost", async () => {
  const { hass } = kitchen();
  const el = mount(hass);
  await settle();
  await go(el, "more");
  assert.deepEqual(roles(el, "setup").slice(0, 6), ["menu-how", "menu-start-setup", "menu-quick", "menu-notify", "menu-voice", "menu-kitchen"]);
  assert.ok(roles(el, "setup").includes("menu-equipment"));
  assert.deepEqual(roles(el, "takeover"), ["menu-grocy", "menu-recipe-import"]);
  assert.ok(!roles(el, "everyday").includes("menu-notify"));
  for (const section of $$(el, "section.more")) assert.ok(section.querySelector("button"));
  $(el, '[data-role="menu-equipment"]').click();
  await settle();
  assert.ok($(el, '[data-role="equipment-household"] input[value="oven"]').checked);
});

test("a household member sees no import group and no equipment", async () => {
  const { hass } = kitchen({ admin: false });
  const el = mount(hass);
  await settle();
  await go(el, "more");
  assert.equal($(el, 'section.more[data-section="takeover"]'), null);
  assert.equal($(el, '[data-role="menu-equipment"]'), null);
  await go(el, "recipes");
  await settle();
  assert.equal($(el, '[data-role="equipment-new"]'), null);
});

test("new devices are asked about once", async () => {
  const { hass, saved } = kitchen();
  const el = mount(hass);
  await settle();
  await go(el, "recipes");
  await settle();
  assert.match($(el, '[data-role="equipment-new"]').textContent, /Smoker, Pizzaofen\. Habt ihr etwas davon\?/);
  $(el, '[data-role="equipment-new-none"]').click();
  await settle();
  assert.equal(saved[0].asked, true);
  assert.deepEqual(saved[0].equipment, ["oven"]);
  assert.equal($(el, '[data-role="equipment-new"]'), null);
});

test("cookware: ticks of its own, a hint on the recipe", async () => {
  const { hass, saved } = kitchen();
  const el = mount(hass);
  await settle();
  await go(el, "recipes");
  await settle();
  assert.match($(el, '.recipe[data-id="r2"] [data-role="recipe-equipment"]').textContent, /Fehlt: .*Auflaufform/);
  $(el, '[data-role="equipment-new-look"]').click();
  await settle();
  const form = $(el, "form.dialog");
  assert.ok(form.querySelector('[data-role="cookware-household"] input[value="wok"]').checked);
  form.querySelector('[data-role="equipment-household"] input[value="smoker"]').checked = true;
  form.querySelector('input[value="baking_dish"]').checked = true;
  form.querySelector('[data-f="cookware-own"]').value = "Paellapfanne";
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  assert.deepEqual(saved[0].equipment, ["oven", "smoker"]);
  assert.deepEqual(saved[0].cookware, ["wok", "baking_dish", "Paellapfanne"]);
});

test("recipe book: only recipes for one device", async () => {
  const { hass } = kitchen();
  const el = mount(hass);
  await settle();
  await go(el, "recipes");
  await settle();
  const pick = async (value) => {
    const select = $(el, '[data-role="recipe-device"]');
    select.value = value;
    select.dispatchEvent(new dom.window.Event("change"));
    await settle();
  };
  assert.deepEqual([...$(el, '[data-role="recipe-device"]').options].map((o) => o.value), ["", "baking_dish", "oven", "smoker"]);
  await pick("smoker");
  assert.deepEqual($$(el, "main .recipe").map((r) => r.dataset.id), ["r1"]);
  await pick("");
  assert.equal($$(el, "main .recipe").length, 2);
});

test("editor: cookware is sent only when it was changed", async () => {
  const { hass } = kitchen();
  const el = mount(hass);
  await settle();
  await go(el, "recipes");
  await settle();
  $(el, 'main .recipe[data-id="r2"] h3').click();
  await settle();
  $(el, 'main .recipe[data-id="r2"] [data-role="edit"]').click();
  await settle();
  const form = $(el, "form.dialog");
  form.querySelector('[data-role="recipe-cookware-field"] input[value="pizza_stone"]').checked = true;
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  const sent = hass.wsCalls.filter((m) => m.type === "larder/recipe_save").at(-1);
  assert.deepEqual(sent.cookware, ["baking_dish", "pizza_stone"]);
  assert.equal("equipment" in sent, false);
});

test("cooking mode: what to get ready, before the first step only", async () => {
  const { hass } = kitchen();
  const el = mount(hass);
  await settle();
  const session = { recipe_id: "r1", title: "Pulled Pork", steps: [{ text: "Anheizen", timers: [] }, { text: "Smoken", timers: [{ seconds: 43200, label: "12 Stunden" }] }], step: 0, timers: [], lines: [], ready: [{ key: "smoker", missing: true }, { key: "thermometer" }] };
  el._setCooking(session);
  el.showCooking();
  await settle();
  assert.match(el._cookEl.querySelector('[data-role="cook-ready"]').textContent, /Bereitstellen: 💨 Smoker \(fehlt\) · .*Thermometer/);
  el._setCooking({ ...session, step: 1 });
  await settle();
  assert.equal(el._cookEl.querySelector('[data-role="cook-ready"]'), null);
  assert.ok(el._cookEl.querySelector('[data-role="cook-timer-start"]'));
  el.hideCooking(); // stops the clock
});
