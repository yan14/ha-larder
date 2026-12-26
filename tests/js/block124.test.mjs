// Block 124 (7.39, #493): appliances linked to devices of Home Assistant
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";
import { applianceMatches } from "../../custom_components/larder/frontend/larder-dashboard-appliances.js";

const DEVICES = [
  { id: "cam", name: "Kamera", brand: "Netatmo", model: "NOC", serial: "S-1", area: "Bad", area_id: "bad", integration: "Netatmo" },
  { id: "nas", name: "DiskStation", brand: "Synology", model: "DS920+", integration: "Synology DSM", appliance: { id: "n1", name: "NAS" } },
  { id: "v1", name: "Volume 1", via: "nas", integration: "Synology DSM" },
];
const NAS = { id: "n1", name: "NAS", remind_days: 30, until: "2030-01-01", days_left: 900, status: "ok", photos: {}, devices: [{ id: "nas", name: "DiskStation" }] };
const GONE = { id: "g1", name: "Klingel", brand: "Ring", remind_days: 30, until: "2030-01-01", days_left: 900, status: "ok", photos: {}, devices: [{ id: "old", name: "Klingel alt", missing: true }, { id: "gong", name: "Gong" }] };
const DRILL = { id: "d1", name: "Bohrer", remind_days: 30, until: null, days_left: null, status: "none", photos: {} };

async function world({ admin = true } = {}) {
  const hass = makeHass(DOSES, { admin });
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    if (msg.type.startsWith("larder/appliance")) hass.sent.push(msg);
    if (msg.type === "larder/appliances") return { appliances: [DRILL, NAS, GONE] };
    if (msg.type === "larder/appliance_devices") return { devices: DEVICES };
    if (msg.type === "larder/appliance_save") return { appliance: { ...DRILL, id: msg.appliance_id || "x", name: msg.name } };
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
const rows = (el) => $$(el, '[data-role="device-row"]');
const saved = (hass) => hass.sent.filter((m) => m.type === "larder/appliance_save").pop();

test("an appliance without a link looks and saves as before", async () => {
  const { el, hass } = await world();
  el.openAppliance(DRILL);
  assert.equal(role(el, "appliance-devices"), null);
  el.editAppliance(DRILL);
  await el._submit();
  assert.ok(!("device_ids" in saved(hass)));
  assert.ok(!hass.sent.some((m) => m.type === "larder/appliance_devices")); // asked for only when tapped
});

test("link a device: empty fields are filled, typed ones stay", async () => {
  const { el, hass } = await world();
  el.editAppliance({ ...DRILL, brand: "Meine Marke" });
  role(el, "device-add").click();
  await flush();
  assert.deepEqual(rows(el).map((r) => [r.dataset.id, r.disabled]), [["cam", false], ["nas", true], ["v1", false]]);
  assert.match(rows(el)[1].textContent, /schon bei NAS/);
  assert.match(rows(el)[2].textContent, /Teil von DiskStation/);
  rows(el)[0].click();
  assert.deepEqual(["name", "brand", "model", "serial"].map((f) => input(el, f).value), ["Bohrer", "Meine Marke", "NOC", "S-1"]);
  assert.match(role(el, "appliance-link").textContent, /Übernommen: Modell, Seriennummer/);
  assert.equal(input(el, "price").value, "");
  await el._submit();
  assert.deepEqual(saved(hass).device_ids, ["cam"]);
});

test("a volume joins its NAS and fills nothing; a link can be removed", async () => {
  const { el, hass } = await world();
  el.editAppliance(NAS);
  role(el, "device-add").click();
  await flush();
  assert.equal(rows(el)[0].dataset.id, "v1"); // parts of a linked device first
  assert.match(rows(el)[0].textContent, /Teil von DiskStation/);
  rows(el)[0].click();
  assert.equal(input(el, "brand").value, "");
  await el._submit();
  assert.deepEqual(saved(hass).device_ids, ["nas", "v1"]);
  el.editAppliance(NAS);
  role(el, "device-drop").click();
  await el._submit();
  assert.deepEqual(saved(hass).device_ids, []);
});

test("to the device page: administrators only", async () => {
  const { el } = await world();
  const to = [];
  const push = globalThis.window.history.pushState;
  globalThis.window.history.pushState = (_a, _b, path) => to.push(path);
  try {
    el.openAppliance(NAS);
    role(el, "device-open").click();
  } finally {
    globalThis.window.history.pushState = push;
  }
  assert.deepEqual(to, ["/config/devices/device/nas"]);
  assert.equal(el._overlay.hidden, true);
  const member = (await world({ admin: false })).el;
  member.openAppliance(NAS);
  assert.equal(role(member, "device-open"), null);
  assert.match(role(member, "appliance-devices").textContent, /DiskStation/);
});

test("a device that is gone: warranty stays, the new one takes its place", async () => {
  const { el, hass } = await world();
  await el.openAppliances();
  assert.match($(el, '[data-id="g1"]').textContent, /Verknüpfung prüfen/);
  el.openAppliance(GONE);
  assert.match(role(el, "appliance-devices").textContent, /Klingel alt: gibt es in Home Assistant nicht mehr/);
  assert.match(role(el, "appliance-warranty").textContent, /Garantie bis/);
  role(el, "device-replace").click();
  await flush();
  rows(el)[0].click();
  await el._submit();
  assert.deepEqual(saved(hass).device_ids, ["gong", "cam"]);
});

test("suggestions: only what is missing, and only a tap opens the form", async () => {
  const { el, hass } = await world();
  await el.openAppliances();
  role(el, "appliance-suggest").click();
  await flush();
  assert.deepEqual(rows(el).map((r) => r.dataset.id), ["cam", "v1"]);
  const search = $(el, '[data-f="device-search"]');
  search.value = "neta noc";
  search.dispatchEvent(new Event("input"));
  assert.equal(rows(el).length, 1);
  rows(el)[0].click();
  assert.equal(saved(hass), undefined);
  assert.equal(input(el, "name").value, "Kamera");
  input(el, "bought").value = "2026-12-01";
  await el._submit();
  assert.deepEqual([saved(hass).name, saved(hass).brand, saved(hass).device_ids], ["Kamera", "Netatmo", ["cam"]]);
});

test("the search finds an appliance by its device", () => {
  assert.ok(applianceMatches(NAS, "diskst"));
  assert.ok(!applianceMatches(DRILL, "diskst"));
});
