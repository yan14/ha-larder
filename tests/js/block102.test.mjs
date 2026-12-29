// 7.17 (Block 102): preheat from the cooking step (#415), "Shopping done" (#414).
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, D, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const SCRIPTS = { "script.backofen": { entity_id: "script.backofen", state: "off", attributes: { friendly_name: "Backofen vorheizen" } } };

test("a script per device: chosen in the equipment dialog, sent only when there is one", async () => {
  const hass = makeHass(DOSES, { recipes: [] });
  const base = hass.callWS;
  Object.assign(hass.states, SCRIPTS);
  const sent = [];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/recipes`) return { recipes: [], cookbooks: [], equipment: ["oven"], equipment_scripts: {} };
    if (msg.type === `${D}/equipment_save`) {
      const { request_id: _id, ...clean } = msg;
      sent.push(clean);
      return { equipment: msg.equipment, equipment_scripts: msg.scripts || {} };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  el.openEquipmentDialog();
  const form = $(el, "form.dialog");
  const heat = form.querySelector('[data-role="equipment-heat"]');
  assert.equal(heat.hidden, false);
  assert.equal(heat.open, false);
  const select = heat.querySelector('select[data-script="oven"]');
  assert.deepEqual([...select.options].map((o) => o.textContent), ["kein Skript", "Backofen vorheizen"]);
  select.value = "script.backofen";
  select.dispatchEvent(new dom.window.Event("change"));
  // ticking another device keeps the choice and adds a row
  const grill = form.querySelector('[data-role="equipment-household"] input[value="grill"]');
  grill.checked = true;
  grill.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  assert.equal(heat.querySelector('select[data-script="oven"]').value, "script.backofen");
  assert.ok(heat.querySelector('select[data-script="grill"]'));
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  assert.deepEqual(sent, [{ type: `${D}/equipment_save`, equipment: ["oven", "grill"], cookware: [], asked: true, scripts: { oven: "script.backofen" } }]);
  el.remove();
});

test("the cooking step shows 🔥 and runs the script by tap", async () => {
  const hass = makeHass(DOSES, { recipes: [] });
  const base = hass.callWS;
  const sent = [];
  let fail = false;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/cooking_heat`) {
      sent.push(msg);
      if (fail) throw { code: "no_script" };
      return {};
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  el._setCooking({ recipe_id: "r1", title: "Pizza", lines: [], timers: [], step: 0, steps: [
    { text: "Backofen auf 250 °C Umluft vorheizen", timers: [], heat: { equipment: "oven", temperature: 250, mode: "fan" } },
    { text: "Belegen", timers: [] },
  ] });
  el._cookOpen = true;
  if (!el._cookEl && el.showCooking) el.showCooking();
  el._renderCooking();
  await flush();
  const view = el.shadowRoot.querySelector(".cookmode");
  const heat = view.querySelector('[data-role="cook-heat"]');
  assert.equal(heat.textContent, "🔥 250 °C vorheizen · Umluft");
  heat.click();
  await flush();
  assert.deepEqual(sent, [{ type: `${D}/cooking_heat`, step: 0 }]);
  fail = true;
  view.querySelector('[data-role="cook-heat"]').click();
  await flush();
  assert.match(el.shadowRoot.textContent, /Das Skript zum Vorheizen lief nicht/);
  el.remove();
});

test("🏁 Shopping done: only once something is ticked, with count, total and store", async () => {
  const hass = makeHass(DOSES, {});
  const el = mount(hass);
  await flush();
  const data = { store: "Rewe", items: [{ uid: "1", summary: "Milch", price: 1.29, description: "2×" }, { uid: "2", summary: "Brot" }, { uid: "3", summary: "Eier", price: 3 }] };
  el._shopDone = {};
  el._shopExtra = [];
  assert.equal(el.shopFinishButton(data, () => 2), null);
  el._shopDone = { 1: { text: "x" }, 2: { text: "x" }, 3: { busy: true } };
  const sent = [];
  const base = hass.callWS;
  hass.callWS = async (msg) => (msg.type === `${D}/shopping_done` ? (sent.push(msg), {}) : base(msg));
  el.hass = hass;
  const finish = el.shopFinishButton(data, () => 2);
  assert.equal(finish.textContent, "🏁 Einkauf fertig");
  finish.click();
  await flush();
  const { request_id: id, ...clean } = sent[0];
  assert.deepEqual(clean, { type: `${D}/shopping_done`, count: 2, total: 2.58, store: "Rewe" });
  assert.ok(id === undefined || typeof id === "string");
  assert.match(el.shadowRoot.textContent, /Einkauf fertig: 2 Einträge · ca\. 2,58/);
  el.remove();
});
