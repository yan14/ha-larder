// Block 119 (7.34, #266/#106): appliances and warranties
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
import { applianceTexts, parsePrice } from "../../custom_components/larder/frontend/larder-dashboard-appliances.js";

const WASHER = { id: "w1", name: "Waschmaschine", brand: "Miele", model: "WWD 120", area: "Bad", area_id: "bad", bought: "2025-01-10", warranty_months: 24, remind_days: 30, until: "2027-01-10", days_left: 16, status: "soon", price: 899, manual_url: "https://example.com/m.pdf", receipt_place: "Ordner", photos: { receipt: "/api/larder/appliance_photo/w1-receipt.jpg?v=1&authSig=x" } };
const DRILL = { id: "d1", name: "Bohrmaschine", remind_days: 30, until: null, days_left: null, status: "none", photos: {}, manual_url: "javascript:alert(1)" };

async function world(options = {}, extra = {}) {
  const hass = makeHass(DOSES, options);
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    if (msg.type.startsWith("larder/appliance")) hass.sent.push(msg);
    if (msg.type === "larder/appliances") return { appliances: [DRILL, WASHER] };
    if (msg.type === "larder/appliance_save") return { appliance: { ...DRILL, ...WASHER, id: msg.appliance_id || "n1", name: msg.name, status: "ok", days_left: 700, photos: {} } };
    if (msg.type === "larder/appliance_photo") return { appliance: { ...WASHER, photos: {} } };
    if (msg.type === "larder/settings") return { ...(await base(msg)), warranties: [{ id: "w1", name: "Waschmaschine", until: "2027-01-10", days_left: 16 }], ...extra };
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

test("prices are read the way people type them", () => {
  for (const [text, want] of [["", null], ["1.299,00 €", 1299], ["1,299.50", 1299.5], ["1299,5", 1299.5], ["1.299", 1299], ["899", 899], ["12.5", 12.5]]) assert.equal(parsePrice(text), want, text);
  assert.ok(Number.isNaN(parsePrice("teuer")));
});

test("the start page says when a warranty ends and opens the appliance", async () => {
  const { el } = await world();
  await go(el, "start");
  const line = role(el, "warranty-line");
  assert.equal(line.textContent, "🛡 Waschmaschine: Garantie endet in 16 Tagen");
  line.click();
  await flush();
  assert.match(role(el, "appliance-warranty").textContent, /Garantie endet in 16 Tagen \(10\. Jan\.? 2027\)/);
  assert.equal(role(el, "appliance-manual").href, "https://example.com/m.pdf");
  assert.ok($(el, ".appliancephoto img"));
});

test("the list: what ends soon first; no unsafe link", async () => {
  const { el } = await world({ admin: false });
  await el.openAppliances();
  assert.deepEqual($$(el, '[data-role="appliance-row"] .name').map((n) => n.textContent), ["Waschmaschine 🧾", "Bohrmaschine"]);
  assert.match(role(el, "appliance-counts").textContent, /^2 Geräte · Kaufpreise zusammen 899/);
  $(el, '[data-id="d1"][data-role="appliance-row"]').click();
  assert.equal(role(el, "appliance-manual"), null);
  assert.equal(role(el, "appliance-warranty").textContent, "Keine Garantie eingetragen");
});

test("adding: name, purchase date and two years are enough", async () => {
  const { el, hass } = await world();
  await el.openAppliances();
  role(el, "appliance-add").click();
  await el._submit();
  assert.equal($(el, ".dialog .error").textContent, "Bitte einen Namen eingeben.");
  input(el, "name").value = "Kühlschrank";
  await el._submit();
  assert.equal($(el, ".dialog .error").textContent, "Für die Garantie ab Kauf fehlt das Kaufdatum.");
  input(el, "bought").value = "2026-12-01";
  input(el, "price").value = "abc";
  await el._submit();
  assert.equal($(el, ".dialog .error").textContent, "Der Preis ist keine Zahl.");
  input(el, "price").value = "649,90";
  await el._submit();
  const sent = hass.sent.find((m) => m.type === "larder/appliance_save");
  assert.ok(sent.request_id, "a second tap must not add it twice");
  assert.deepEqual([sent.name, sent.bought, sent.warranty_months, sent.warranty_until, sent.remind_days, sent.price, sent.brand], ["Kühlschrank", "2026-12-01", 24, null, 30, 649.9, null]);
});

test("changing keeps the values, a date replaces the months; deleting asks first", async () => {
  const { el, hass } = await world();
  await el.openAppliances("", "w1");
  role(el, "appliance-edit").click();
  assert.equal(input(el, "brand").value, "Miele");
  assert.equal(input(el, "warranty").value, "24");
  assert.ok(input(el, "warranty_until").closest("label").hidden);
  input(el, "warranty").value = "date";
  input(el, "warranty").dispatchEvent(new window.Event("change"));
  assert.ok(!input(el, "warranty_until").closest("label").hidden);
  input(el, "warranty_until").value = "2030-01-01";
  await el._submit();
  const sent = hass.sent.find((m) => m.type === "larder/appliance_save");
  assert.deepEqual([sent.appliance_id, sent.warranty_months, sent.warranty_until, sent.price], ["w1", null, "2030-01-01", 899]);
  assert.deepEqual(el._warranties, []); // no longer ending soon
  role(el, "appliance-edit").click();
  role(el, "appliance-remove").click();
  assert.ok(!hass.sent.some((m) => m.type === "larder/appliance_remove"));
  role(el, "appliance-remove").click();
  await flush();
  assert.ok(hass.sent.some((m) => m.type === "larder/appliance_remove"));
});

test("switched off: no entry under More, no line", async () => {
  const { el } = await world({}, { features: { appliances: false } });
  await go(el, "start");
  assert.equal(role(el, "warranty-line"), null);
  await go(el, "more");
  assert.equal(role(el, "menu-appliances"), null);
});

test("all languages speak of one and of many", () => {
  for (const language of ["de", "en", "fr", "nl"]) {
    const t = applianceTexts({ language });
    assert.match(t.line("X", 1), /1 /);
    assert.match(t.ok("d", 800), /2 /);
    assert.ok(t.line("X", 0) !== t.line("X", 1));
  }
});
