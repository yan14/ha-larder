// 7.23.1: "Genuss / Hobby" as a choice when putting away and adding.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, D, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const change = (node, value) => {
  node.value = value;
  node.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
};
const options = (node) => [...node.options].map((o) => o.value);
const ROW = { device_id: "n1", content: "Stral Orang Tik Tak", kind: "household", day: "2026-12-23", added: 1, count: 1, area_id: "kitchen", area: "Küche", compartment: "", best_before: null, price: 29.9 };

async function open({ leisure = ["shisha"], rows = [ROW], plan = [] } = {}) {
  const hass = makeHass(DOSES);
  hass.areas = { ...hass.areas, shisha: { area_id: "shisha", name: "Shisha Keller", labels: Object.values(hass.areas)[0].labels }, bar: { area_id: "bar", name: "Bar", labels: Object.values(hass.areas)[0].labels } };
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    const answers = { leisure: { areas: leisure, allowed: true }, put_away_recent: { rows }, put_away_save: { saved: 1 }, put_away_plan: { items: plan }, create_items: { items: [] } };
    const key = msg.type.replace(`${D}/`, "");
    if (!(key in answers)) return base(msg);
    hass.wsCalls.push(msg);
    return answers[key];
  };
  const el = mount(hass);
  await el.loadLeisureInfo(true);
  await flush();
  const sent = (type) => hass.wsCalls.filter((m) => m.type === `${D}/${type}`);
  return { el, sent };
}

test("just put away: Genuss / Hobby chooses its only area and is saved there", async () => {
  const { el, sent } = await open();
  await el.openPutAwayList(["n1"], { newIds: ["n1"] });
  const kind = $(el, '[data-f="pa-kind"]');
  assert.deepEqual([...kind.options].map((o) => o.textContent), ["Lebensmittel", "Haushalt", "Medikament", "Genuss / Hobby"]);
  assert.equal(kind.value, "household");
  change(kind, "leisure");
  const area = $(el, '[data-f="pa-area"]');
  assert.deepEqual(options(area), ["", "shisha"]);
  assert.equal(area.value, "shisha");
  $(el, '[data-role="putaway-save"]').click();
  await flush();
  assert.deepEqual(sent("put_away_save")[0].rows, [{ device_id: "n1", added: 1, area_id: "shisha", compartment: "", kind: "pack" }]);
});

test("choosing a leisure area switches the kind along, no date is asked for; back to food leaves the area", async () => {
  const { el, sent } = await open({ rows: [{ ...ROW, kind: "pack", suggest: { source: "table", days: 30, best_before: "2027-01-22" } }] });
  await el.openPutAwayList(["n1"], { newIds: ["n1"] });
  const [kind, area, date] = ["pa-kind", "pa-area", "pa-date"].map((f) => $(el, `[data-f="${f}"]`));
  change(area, "shisha");
  assert.equal(kind.value, "leisure");
  assert.equal(date.hidden, true);
  assert.equal($(el, ".suggest").hidden, true);
  change(kind, "pack");
  assert.equal(area.value, "");
  assert.equal(date.hidden, false);
  assert.ok(options(area).includes("kitchen"));
  change(area, "kitchen");
  $(el, '[data-role="putaway-save"]').click();
  await flush();
  assert.equal(sent("put_away_save").length, 0); // nothing changed in the end
});

test("several leisure areas: the area has to be chosen; a new product there is a pack", async () => {
  const { el, sent } = await open({ leisure: ["shisha", "bar"] });
  await el.openPutAwayList(["n1"], { newIds: ["n1"] });
  change($(el, '[data-f="pa-kind"]'), "leisure");
  $(el, '[data-role="putaway-save"]').click();
  await flush();
  assert.equal(sent("put_away_save").length, 0);
  assert.match($(el, "form.dialog").textContent, /Bitte bei „Stral Orang Tik Tak“ noch den Genuss-Bereich wählen/);
  const there = await open({ rows: [{ ...ROW, area_id: "shisha", leisure: true }] });
  await there.el.openPutAwayList(["n1"], { newIds: ["n1"] });
  assert.equal($(there.el, '[data-f="pa-kind"]').value, "leisure");
  $(there.el, '[data-f="pa-price"]').value = "20";
  $(there.el, '[data-role="putaway-save"]').click();
  await flush();
  assert.deepEqual(there.sent("put_away_save")[0].rows, [{ device_id: "n1", added: 1, price: 20, kind: "pack" }]);
});

test("without a leisure area nothing changes", async () => {
  const { el } = await open({ leisure: [] });
  await el.openPutAwayList(["n1"], { newIds: ["n1"] });
  assert.deepEqual(options($(el, '[data-f="pa-kind"]')), ["pack", "household", "medicine"]);
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  assert.equal($(el, '[data-role="add-leisure"]'), null);
});

test("＋: Genuss / Hobby offers only those areas", async () => {
  const { el } = await open({ leisure: ["shisha", "bar"] });
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-leisure"]').click();
  assert.deepEqual(options($(el, 'form.dialog [data-f="area"]')), ["bar", "shisha"]);
  assert.equal($$(el, "form.dialog .itemrow").length, 1);
});

test("receipt and scan list: created as a pack in the leisure area", async () => {
  const { el, sent } = await open({ plan: [{ known: false, kind: "pack", area_id: "kitchen", compartment: "" }] });
  const name = Object.getOwnPropertyNames(Object.getPrototypeOf(el)).find((n) => /[pP]laced/.test(n) && typeof el[n] === "function");
  await el[name]([{ name: "Almassiva Blaulicht", count: 1 }]);
  const kind = $(el, '[data-f="placed-kind"]');
  change(kind, "leisure");
  assert.equal($(el, '[data-f="placed-area"]').value, "shisha");
  $(el, '[data-role="placed-all"]').click();
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  await flush();
  await flush();
  const made = sent("create_items")[0];
  assert.deepEqual([made.kind, made.area_id, made.items[0].content], ["pack", "shisha", "Almassiva Blaulicht"]);
});

test("7.24.2: a household item in a leisure area looks like the packs there; opened without a day", async () => {
  const { el } = await open();
  const row = { id: "x", name: "Packung 211", content: "Odinson Vitki", kind: "household", category: "hh_other", areaId: "shisha", days: null, allergens: [], opened: null, openedRest: true };
  const tile = el._tile(row, el._texts ? el._texts() : (await import("../../custom_components/larder/frontend/larder-dashboard.js")).texts({ language: "de" }));
  assert.equal(tile.querySelector(".ico").textContent, "📦");
  assert.equal(tile.querySelector(".kindmark").textContent, "📦🔓");
  assert.equal(tile.querySelector(".opened").textContent, "🫙 angebrochen");
});
