// Block 125 (7.40, #188): too warm, power cut, silent sensor – and what to do with the food
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
import { SOURCES, spanOf, temperatureTexts } from "../../custom_components/larder/frontend/larder-dashboard-temperature.js";

const ago = (h) => new Date(Date.now() - h * 36e5 - 5000).toISOString();
const WARM = { area_id: "freezer", name: "Gefrierschrank", storage: "freezer", limit: -12, since: ago(3), peak: 5.5, minutes: 200, temperature: -3, ended: null, outage: false };
const COLD = { ...WARM, temperature: -18, ended: ago(1), outage: true };
const ITEMS = [
  { device_id: "a", content: "Hack", name: "Dose 1", kind: "container", level: "discard", reason: "thawed_long" },
  { device_id: "b", content: "Eis", name: "Packung 1", kind: "pack", level: "discard", reason: "ice_cream" },
  { device_id: "c", content: "Dings", name: "Packung 2", kind: "pack", level: "today", reason: "thawed", unknown: true, compartment: "Unten" },
];

async function world({ page = { places: [], outage: null, silent: [] }, fail = {}, areas = [{ area_id: "k", name: "Keller" }] } = {}) {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    if (/temperature|shelf_move/.test(msg.type)) hass.sent.push(msg);
    if (fail[msg.type]) throw Object.assign(new Error("x"), { code: fail[msg.type] });
    if (msg.type === "larder/temperature") return page;
    if (msg.type === "larder/temperature_items") return { place: page.places[0], items: ITEMS, areas };
    if (/temperature_(done|outage)/.test(msg.type)) return { places: [], outage: null, silent: [] };
    if (msg.type === "larder/temperature_discard") return { thrown: msg.device_ids.length };
    if (msg.type === "larder/shelf_move") return { moved: msg.items.length };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await go(el, "start");
  await flush();
  await flush();
  return { el, hass };
}
const role = (el, r) => $(el, `[data-role="${r}"]`);
const sent = (hass, type) => hass.sent.filter((m) => m.type === `larder/${type}`);
const tick = (box) => {
  box.checked = !box.checked;
  box.dispatchEvent(new Event("change"));
};

test("durations", () => {
  const t = temperatureTexts({ language: "de" });
  assert.deepEqual([0, 1, 90, 125, 60 * 50].map((m) => spanOf(m, t.span)), ["1 Minute", "1 Minute", "90 Minuten", "2 Stunden", "2 Tage"]);
});

test("nothing wrong, or an older backend: the start page is as before", async () => {
  assert.equal(role((await world()).el, "temperature"), null);
  assert.equal(role((await world({ fail: { "larder/temperature": "unknown_command" } })).el, "temperature"), null);
});

test("too warm right now is on top; it cannot be ticked off before it is cold", async () => {
  const { el } = await world({ page: { places: [WARM], outage: null, silent: [] } });
  const box = role(el, "temperature");
  assert.equal(box.previousElementSibling.className, "hello");
  assert.match(box.textContent, /Gefrierschrank: −3 °C – erlaubt sind höchstens −12 °C/);
  assert.match(box.textContent, /seit 3 Stunden/);
  assert.equal(role(el, "temperature-done"), null);
});

test("cold again is not simply fine: the highest temperature stays until somebody is done", async () => {
  const { el, hass } = await world({ page: { places: [COLD], outage: null, silent: [] } });
  assert.match(role(el, "temperature").textContent, /wieder kalt \(−18 °C\)war 3 Stunden zu warm, höchstens 5,5 °C/);
  role(el, "temperature-done").click();
  await flush();
  assert.deepEqual(sent(hass, "temperature_done").map((m) => m.area_id), ["freezer"]);
  assert.equal(role(el, "temperature"), null);
});

test("the question after a gap, and a sensor that says nothing", async () => {
  const page = { places: [], outage: { from: ago(9), to: ago(2), areas: [{ area_id: "freezer", name: "Gefrierschrank", before: -18.5 }] }, silent: [{ area_id: "f", name: "Kühlschrank", since: ago(30) }] };
  const { el, hass } = await world({ page });
  assert.match(role(el, "outage").textContent, /War der Strom weg\?.*\(7 Stunden\).*vorher −18,5 °C, danach unbekannt/);
  assert.match(role(el, "sensor-silent").textContent, /Kühlschrank: Der Temperatursensor meldet seit 30 Stunden nichts/);
  role(el, "outage-no").click();
  await flush();
  assert.deepEqual(sent(hass, "temperature_outage").map((m) => m.power_cut), [false]);
});

test("the list: grouped, with reasons, sources and no all-clear", async () => {
  const { el } = await world({ page: { places: [COLD], outage: null, silent: [] } });
  role(el, "temperature-open").click();
  await flush();
  assert.deepEqual($$(el, "[data-level]").map((g) => g.dataset.level), ["discard", "today"]);
  assert.match($(el, '[data-id="a"]').textContent, /HackDose 1 · aufgetaut und über 2 Stunden zu warm/);
  assert.match($(el, '[data-id="c"]').textContent, /DingsUnten · .*kennt Larder nicht, deshalb streng bewertet/);
  assert.match(role(el, "temperature-caution").textContent, /keine Entwarnung.*Im Zweifel wegwerfen/);
  assert.match(role(el, "temperature-basis").textContent, /höchstens 5,5 °C.*Stromausfall/);
  assert.deepEqual($$(el, "form.dialog a").map((a) => a.href), SOURCES.map(([, url]) => url));
  assert.equal(role(el, "temperature-discard"), null); // nothing is ticked beforehand
});

test("several at once only after a question", async () => {
  const { el, hass } = await world({ page: { places: [COLD], outage: null, silent: [] } });
  await el.openTemperature("freezer");
  tick($(el, '[data-level="discard"] .temperaturehead input'));
  role(el, "temperature-discard").click();
  assert.match($(el, ".temperatureacts").textContent, /2 Einträge wirklich als weggeworfen buchen\?/);
  assert.deepEqual(sent(hass, "temperature_discard"), []);
  role(el, "temperature-discard-no").click();
  role(el, "temperature-discard").click();
  role(el, "temperature-discard-yes").click();
  await flush();
  await flush();
  assert.deepEqual(sent(hass, "temperature_discard").map((m) => m.device_ids), [["a", "b"]]);
  assert.ok(role(el, "notice-undo"));
});

test("move to another place", async () => {
  const { el, hass } = await world({ page: { places: [COLD], outage: null, silent: [] } });
  await el.openTemperature("freezer");
  tick($(el, '[data-id="c"] input'));
  role(el, "temperature-move").click();
  role(el, "temperature-move-go").click();
  await flush();
  assert.deepEqual(sent(hass, "shelf_move").map((m) => [m.items, m.area_id]), [[[{ device_id: "c" }], "k"]]);
});

test("the link of the push opens the list when there is one place", async () => {
  const { el } = await world({ page: { places: [WARM], outage: null, silent: [] } });
  await el.openTemperatureLink();
  assert.ok(role(el, "temperature-items"));
});
