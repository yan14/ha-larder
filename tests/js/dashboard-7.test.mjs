// Dashboard tests, part 7 (shared setup: dashboard-setup.mjs): Block 74 (6.31) change intervals.
process.env.TZ = "Europe/Berlin";

import assert from "node:assert/strict";
import test from "node:test";
import { $, D, dom, flush, go, makeHass, DOSES, mount } from "./dashboard-setup.mjs";

test.beforeEach(() => {
  document.body.innerHTML = "";
  dom.window.localStorage.clear();
});

const today = new Date().toISOString().slice(0, 10);
const batteries = (changes) => ({ threshold: 20, options: ["AA"], devices: [], types: [], rechargeables: [], changes });

test("6.31: Batteries, rechargeables & changes – a change without stock in months, with a sensor", async () => {
  let changes = [
    { key: "wasserfilter", name: "Wasserfilter", weeks: 8, last: "2026-10-01", due: "2026-11-26", days: -3, due_by: "date", stock: 2, count: 3, average_days: 56, code: true },
  ];
  const hass = makeHass(DOSES);
  hass.states["sensor.robi_filter"] = { entity_id: "sensor.robi_filter", state: "40", attributes: {} };
  hass.callWS = ((base) => async (msg) => {
    if (msg.type.includes("change")) hass.wsCalls.push(msg);
    if (msg.type === `${D}/batteries`) return batteries(changes);
    if (msg.type === `${D}/change_done`) {
      changes = [{ ...changes[0], days: 56, last: today, count: 4 }];
      return { changes };
    }
    if (msg.type === `${D}/change_save`) {
      changes = [...changes, { key: "robi filter", name: msg.name, months: msg.months, last: today, days: 182, stock: 0, sensor: msg.sensor, sensor_mode: msg.sensor_mode, sensor_value: msg.sensor_value, sensor_now: 40 }];
      return { saved: "robi filter", changes };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  await el.openBatteries();
  let form = $(el, "form.dialog");
  assert.match(form.querySelector("h2").textContent, /Batterien, Akkus & Wechsel/);
  const box = form.querySelector('[data-role="battery-changes"]');
  assert.match(box.textContent, /Wasserfilter/);
  assert.match(box.textContent, /seit 3 Tagen fällig · alle 8 Wochen/);
  assert.match(box.textContent, /3× gewechselt, im Schnitt alle 56 Tage · 2 im Vorrat · 📷 Code/);
  box.querySelector('[data-role="change-done"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/change_done`), { type: `${D}/change_done`, key: "wasserfilter" });
  assert.match($(el, ".notice").textContent, /Wasserfilter gewechselt/);
  // a new one: every 6 months, due earlier when the robot's filter is at 5 %
  form = $(el, "form.dialog");
  form.querySelector('[data-role="change-add"]').click();
  const edit = form.querySelector('[data-role="change-edit"]');
  edit.querySelector('[data-f="change-name"]').value = "Robi Filter";
  edit.querySelector('[data-f="change-amount"]').value = "6";
  assert.equal(edit.querySelector('[data-f="change-unit"]').value, "months");
  const sensor = edit.querySelector('[data-f="change-sensor"]');
  assert.equal(edit.querySelector(".sensorpart").hidden, true);
  sensor.value = "sensor.robi_filter";
  sensor.dispatchEvent(new dom.window.Event("input"));
  assert.equal(edit.querySelector(".sensorpart").hidden, false);
  assert.ok([...edit.querySelectorAll("datalist option")].some((o) => o.value === "sensor.robi_filter"));
  edit.querySelector('[data-f="change-sensor-value"]').value = "5";
  edit.querySelector('[data-role="change-save"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/change_save`), {
    type: `${D}/change_save`, name: "Robi Filter", months: 6, weeks: null, sensor: "sensor.robi_filter", sensor_mode: "below", sensor_value: 5,
  });
  assert.match($(el, '[data-role="battery-changes"]').textContent, /jetzt 40 \(fällig bei 5\)/);
});

test("6.31: a scanned code opens the change item (Changed today?) or the rechargeable before the product lookup", async () => {
  const hass = makeHass(DOSES);
  hass.callWS = ((base) => async (msg) => {
    if (msg.type === `${D}/code_lookup` || msg.type === `${D}/change_done` || msg.type === `${D}/rechargeable_charged`) hass.wsCalls.push(msg);
    if (msg.type === `${D}/code_lookup`) {
      if (msg.code === "KAFFEE-1") return { kind: "change", item: { key: "kaffee", name: "Kaffeemaschine entkalken", weeks: 7, last: "2026-10-01", days: 2, count: 2, average_days: 49 } };
      if (msg.code.startsWith("Art.-Nr.")) return { kind: "rechargeable", item: { id: "a1", name: "Einhell 4 Ah", last: null, cycles: 0 } };
      return {};
    }
    if (msg.type === `${D}/change_done`) return { changes: [] };
    if (msg.type === `${D}/rechargeable_charged`) return batteries([]);
    if (msg.type === `${D}/batteries`) return batteries([]);
    if (msg.type === `${D}/stock_code`) {
      hass.wsCalls.push(msg);
      return { found: false };
    }
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  assert.equal(await el._resolveSingle("KAFFEE-1"), true);
  let form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "🔁 Kaffeemaschine entkalken");
  assert.match(form.textContent, /in 2 Tagen · Zuletzt gewechselt .* · 2× gewechselt, im Schnitt alle 49 Tage/);
  assert.match(form.textContent, /Heute gewechselt\?/);
  form.querySelector('[data-role="code-changed"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/change_done`), { type: `${D}/change_done`, key: "kaffee" });
  // the Data Matrix code of a battery
  assert.equal(await el._resolveSingle("Art.-Nr. 45.113.99 Ser.-Nr. 4WUMFZX"), true);
  form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "🔌 Einhell 4 Ah");
  form.querySelector('[data-role="code-charged"]').click();
  await flush();
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/rechargeable_charged`), { type: `${D}/rechargeable_charged`, key: "a1" });
  // an EAN that belongs to nothing: on to the product lookup
  hass.wsCalls.length = 0;
  await el.takeByCode("4006381333931");
  assert.deepEqual(hass.wsCalls.map((m) => m.type), [`${D}/code_lookup`, `${D}/stock_code`]);
});

test("6.31: the change interval right in the add dialog of household items", async () => {
  const hass = makeHass(DOSES);
  hass.callWS = ((base) => async (msg) => {
    if (msg.type === `${D}/create_items` || msg.type === `${D}/change_save`) hass.wsCalls.push(msg);
    if (msg.type === `${D}/create_items`) return { items: [{ device_id: "h1", cc: "HA-1", name: "Haushalt 1" }] };
    if (msg.type === `${D}/change_save`) return { changes: [] };
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  el.openItemsDialog("household");
  const form = $(el, "form.dialog");
  assert.match(form.textContent, /Wechseln alle \(optional\)/);
  form.querySelector('[data-i="content"]').value = "Wasserfilter Brita";
  form.querySelector('[data-f="replace-amount"]').value = "2";
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  await flush();
  assert.ok(hass.wsCalls.find((m) => m.type === `${D}/create_items`));
  assert.deepEqual(hass.wsCalls.find((m) => m.type === `${D}/change_save`), { type: `${D}/change_save`, name: "Wasserfilter Brita", months: 2 });
});

test("6.33: dialogs for screen readers – role, name, focus on the heading and back, Escape closes", async () => {
  const hass = makeHass(DOSES);
  hass.callWS = ((base) => async (msg) => (msg.type === `${D}/batteries` ? batteries([]) : base(msg)))(hass.callWS);
  const el = mount(hass);
  await flush();
  const opener = el.shadowRoot.querySelector("#search");
  opener.focus();
  await el.openBatteries();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal(form.getAttribute("role"), "dialog");
  assert.equal(form.getAttribute("aria-modal"), "true");
  const heading = form.querySelector("h2");
  assert.equal(form.getAttribute("aria-labelledby"), heading.id);
  assert.equal(el.shadowRoot.activeElement, heading);
  form.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  await flush();
  assert.equal($(el, ".overlay").hidden, true);
  assert.equal(el.shadowRoot.activeElement, opener);
});

test("6.33: fields without a visible label have one for screen readers", async () => {
  const hass = makeHass(DOSES);
  hass.callWS = ((base) => async (msg) =>
    msg.type === `${D}/batteries` ? { ...batteries([]), devices: [{ device_id: "b1", name: "Rauchmelder", level: 15, low: true, type: "AA", count: 2 }] } : base(msg))(hass.callWS);
  const el = mount(hass);
  await flush();
  await el.openBatteries();
  await flush();
  let form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-f="battery-type"]').getAttribute("aria-label"), "Typ: Rauchmelder");
  assert.equal(form.querySelector('[data-f="battery-count"]').getAttribute("aria-label"), "Anzahl: Rauchmelder");
  el._closeDialog();
  el.openItemsDialog("pack");
  form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-i="unit"]').getAttribute("aria-label"), "Einheit");
});

test("6.35: 🥡 Store leftovers without a recipe – name first, then a container, a bag or a box", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const el = mount(hass);
  await flush();
  assert.ok($(el, 'main .quick [data-role="leftovers"]'));
  $(el, 'main .quick [data-role="leftovers"]').click();
  let form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "🥡 Reste einlagern");
  // without a name nothing happens
  form.querySelector('[data-role="leftover-bag"]').click();
  assert.match(form.querySelector(".error").textContent, /zuerst eintragen/);
  form.querySelector('[data-f="leftover-name"]').value = "Gulasch";
  let filled = null;
  el._classic.openFillDialog = (id, preset) => (filled = { id, preset });
  form.querySelector('[data-role="leftover-container"]').click();
  assert.equal(filled.id, "d5");
  assert.match(filled.preset.content, /^Gulasch/);
  assert.ok(filled.preset.bestBefore);
  // into a bag: the add dialog with the leftovers prefilled
  el.openLeftovers();
  form = $(el, "form.dialog");
  form.querySelector('[data-f="leftover-name"]').value = "Chili";
  form.querySelector('[data-role="leftover-bag"]').click();
  form = $(el, "form.dialog");
  assert.match(form.querySelector('[data-i="content"]').value, /^Chili/);
  assert.ok(form.querySelector('[data-i="date"]').value);
  assert.equal(form.querySelector('[data-i="unit"]').value, "portions");
});

test("6.35: without AI the AI buttons are hidden, administrators get one hint how to set it up", async () => {
  document.body.innerHTML = "";
  let el = mount(makeHass(DOSES, { ai: false }));
  await flush();
  assert.equal($(el, 'main .quick [data-role="recipes"]'), null);
  await go(el, "more");
  assert.match($(el, '[data-role="ai-setup"]').textContent, /Mit KI kann Larder mehr/);
  assert.match($(el, '[data-role="ai-setup"] a').href, /best-before\.md#ki-optional/);
  await go(el, "recipes");
  assert.equal($(el, '[data-role="ai-box"]'), null);
  assert.ok($(el, '[data-role="ai-setup"]'));
  // with AI: no hint; not an administrator: no hint either (nothing to set up for them)
  document.body.innerHTML = "";
  el = mount(makeHass(DOSES));
  await flush();
  await go(el, "more");
  assert.equal($(el, '[data-role="ai-setup"]'), null);
  document.body.innerHTML = "";
  el = mount(makeHass(DOSES, { ai: false, admin: false }));
  await flush();
  await go(el, "more");
  assert.equal($(el, '[data-role="ai-setup"]'), null);
  for (const role of ["menu-areas", "menu-data", "menu-grocy", "menu-estimates", "menu-settings"]) assert.equal($(el, `[data-role="${role}"]`), null, role);
});
