// Block 122 (7.37, #492): receipt and name plate read, maintenance at the appliance, appliances in the search
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";
import { applianceMatches } from "../../custom_components/larder/frontend/larder-dashboard-appliances.js";

const CARE = [{ key: "sieb", name: "Flusensieb", days: -2, due: "2026-12-24", months: 3 }, { key: "sensor", name: "Filter", days: null, due: null, sensor: "sensor.x" }];
const WASHER = { id: "w1", name: "Waschmaschine", brand: "Miele", model: "WWD 120", area: "Bad", remind_days: 30, until: "2027-01-10", days_left: 16, status: "soon", photos: {}, maintenance: CARE };

async function world({ ai = true, answer = {}, ok = true, features = {} } = {}) {
  const hass = makeHass(DOSES);
  hass.services = { ...hass.services, ...(ai ? { ai_task: { generate_data: {} } } : {}) };
  if (!ai) delete hass.services.ai_task;
  const base = hass.callWS;
  hass.sent = [];
  hass.posted = [];
  hass.fetchWithAuth = async (url, init) => {
    hass.posted.push([url, init.body.get("name")]);
    return { ok, json: async () => answer };
  };
  hass.callWS = async (msg) => {
    hass.sent.push(msg);
    if (msg.type === "larder/appliances") return { appliances: [WASHER] };
    if (msg.type === "larder/appliance_save") return { appliance: { ...WASHER, id: msg.appliance_id || "n1", name: msg.name } };
    if (msg.type === "larder/appliance_photo") return { appliance: WASHER };
    if (msg.type === "larder/changes") return { changes: [{ key: "entkalken", name: "Entkalken" }, { key: "sieb", name: "Flusensieb", appliance_id: "w1" }] };
    if (msg.type.startsWith("larder/change_")) return { changes: [] };
    if (msg.type === "larder/settings") return { ...(await base(msg)), features };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.loadSettings();
  await flush();
  return { el, hass };
}
const role = (el, r) => $(el, `[data-role="${r}"]`);
const input = (el, f) => $(el, `[data-f="appliance-${f}"]`);
const pick = async (el, slot, type) => {
  const file = input(el, `read-${slot}`);
  Object.defineProperty(file, "files", { value: [new Blob(["x"], { type })], configurable: true });
  file.dispatchEvent(new Event("change"));
  await flush();
  await flush();
};

test("the receipt fills empty fields only; nothing is saved by itself", async () => {
  const { el, hass } = await world({ answer: { name: "Mixer", brand: "Bosch", bought: "2026-12-20", shop: "Huber", price: 79.5, serial: "S1" } });
  el.editAppliance(null);
  input(el, "name").value = "Standmixer";
  input(el, "serial").value = "S2";
  await pick(el, "receipt", "application/pdf");
  assert.deepEqual(hass.posted, [["/api/larder/appliance_read?slot=receipt", "Standmixer"]]);
  assert.deepEqual(["name", "brand", "bought", "shop", "price", "serial"].map((k) => input(el, k).value), ["Standmixer", "Bosch", "2026-12-20", "Huber", "79,50", "S2"]);
  assert.equal(role(el, "appliance-read-status").textContent, "Eingetragen: Marke, Gekauft am, Laden, Preis. Bitte prüfen. Anders gelesen, nicht übernommen: Seriennummer S1.");
  assert.ok(role(el, "appliance-more").open);
  assert.ok(!hass.sent.some((m) => m.type === "larder/appliance_save"));
  await el._submit();
  assert.equal(hass.sent.find((m) => m.type === "larder/appliance_save").price, 79.5);
  assert.ok(!hass.sent.some((m) => m.type === "larder/appliance_photo")); // a PDF is not kept
});

test("an error of the AI is shown, the form stays", async () => {
  const { el } = await world({ ok: false, answer: { message: "Nichts zu lesen." } });
  el.editAppliance(null);
  await pick(el, "receipt", "application/pdf");
  assert.equal(role(el, "appliance-read-status").textContent, "Nichts zu lesen.");
  assert.equal(role(el, "appliance-read-receipt").disabled, false);
});

test("without an AI there is no button", async () => {
  const { el } = await world({ ai: false });
  el.editAppliance(null);
  assert.equal(role(el, "appliance-read-receipt"), null);
});

test("maintenance at the appliance: due, done, taken off, added", async () => {
  const { el, hass } = await world();
  await el.openAppliances("", "w1");
  const rows = $$(el, '[data-role="appliance-care"] .batteryrow');
  assert.deepEqual(rows.map((r) => r.querySelector(".sub").textContent), ["⚠️ seit 2 Tagen fällig", "nach Sensor"]);
  role(el, "care-done").click();
  await flush();
  assert.ok(hass.sent.some((m) => m.type === "larder/change_done" && m.key === "sieb"));
  $$(el, '[data-role="care-loose"]')[1].click();
  await flush();
  assert.deepEqual(hass.sent.find((m) => m.type === "larder/change_save"), { type: "larder/change_save", key: "sensor", name: "Filter", appliance_id: null });
  // an existing one, not those of another appliance
  role(el, "care-add").click();
  await flush();
  const what = $(el, '[data-f="care-what"]');
  assert.deepEqual([...what.options].map((o) => o.value), ["", "entkalken"]);
  role(el, "care-save").click();
  assert.match($(el, '[data-role="care-form"] .error').textContent, /Name und Abstand/);
  $(el, '[data-f="care-name"]').value = "Trommel reinigen";
  $(el, '[data-f="care-amount"]').value = "2";
  role(el, "care-save").click();
  await flush();
  assert.deepEqual(hass.sent.filter((m) => m.type === "larder/change_save").pop(), { type: "larder/change_save", name: "Trommel reinigen", months: 2, appliance_id: "w1" });
});

test("no maintenance without the household feature", async () => {
  const { el } = await world({ features: { household: false } });
  await el.openAppliances("", "w1");
  assert.ok(role(el, "appliance-warranty"));
  assert.equal(role(el, "appliance-care"), null);
});

test("the search finds appliances by brand, model and room", async () => {
  assert.ok(applianceMatches(WASHER, "miele bad") && !applianceMatches(WASHER, "miele keller"));
  const { el, hass } = await world();
  const field = el.openSearch("wwd");
  await flush();
  const row = role(el, "search-appliance");
  assert.equal(row.querySelector(".name").textContent, "Waschmaschine");
  field.value = "miele";
  field.dispatchEvent(new Event("input"));
  await flush();
  assert.equal(hass.sent.filter((m) => m.type === "larder/appliances").length, 1);
  role(el, "search-appliance").click();
  assert.ok(role(el, "appliance-warranty"));
});

test("the search leaves them out when the feature is off", async () => {
  const { el, hass } = await world({ features: { appliances: false } });
  el.openSearch("wwd");
  await flush();
  assert.equal(role(el, "search-appliance"), null);
  assert.ok(!hass.sent.some((m) => m.type === "larder/appliances"));
});
