// 7.47.1: nothing gets lost when putting away – not a product known by its minimum stock only, not by a reload
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

const settle = async (n = 12) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const type = (node, value) => {
  node.value = value;
  node.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  node.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
};
const CODES = { 4000000000001: "Ketchup", 4000000000002: "Senf", 4000000000003: "Mayo" };

function home({ known = null, slow = 0 } = {}) {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    const what = msg.type.split("/")[1];
    if (["put_away", "create_items", "put_away_save"].includes(what)) sent.push(msg);
    if (what === "put_away") {
      if (slow) await new Promise((r) => setTimeout(r, slow));
      return { status: "unknown", code: msg.code || "", name: CODES[msg.code] || msg.content };
    }
    if (what === "put_away_plan") return { items: msg.items.map((i) => ({ name: i.name, kind: "pack", area_id: "kitchen", area: "Küche", compartment: "", ...(i.name === known ? { known: true } : {}) })) };
    if (what === "create_items") return { items: msg.items.map((i) => ({ device_id: `n-${i.content}`, cc: "x", name: i.content })) };
    if (what === "put_away_recent") return { rows: sent.filter((m) => m.type.endsWith("create_items")).flatMap((m) => m.items).map((i) => ({ device_id: `n-${i.content}`, content: i.content, kind: "pack", day: "2026-12-28", added: 1, count: 1, area_id: "kitchen", area: "Küche", compartment: "", best_before: null, price: null })) };
    if (what === "put_away_save") return { saved: msg.rows.length };
    return base(msg);
  };
  return { hass, sent, made: () => sent.filter((m) => m.type.endsWith("create_items")).flatMap((m) => m.items.map((i) => i.content)).sort() };
}

test("three scanned, three put away – also when one is known by its minimum stock only", async () => {
  dom.window.localStorage.clear();
  const { hass, made } = home({ known: "Ketchup" });
  const el = mount(hass);
  await settle();
  const scan = el.openPutAway({ noScan: true });
  for (const code of Object.keys(CODES)) await scan(code);
  $(el, '[data-role="putaway-done"]').click();
  await settle();
  assert.deepEqual(made(), ["Ketchup", "Mayo", "Senf"]);
  assert.equal(el.readDraft(), null, "nothing is left over");
  el.remove();
});

test("a scan still waiting for its answer when Done is tapped is not lost", async () => {
  dom.window.localStorage.clear();
  const { hass, made } = home({ slow: 15 });
  const el = mount(hass);
  await settle();
  const scan = el.openPutAway({ noScan: true });
  await scan("4000000000001");
  scan("4000000000002");
  $(el, '[data-role="putaway-done"]').click();
  await new Promise((r) => setTimeout(r, 40));
  await settle();
  assert.deepEqual(made(), ["Ketchup", "Senf"]);
  el.remove();
});

test("scanned, then the page reloads: the start page offers to go on", async () => {
  dom.window.localStorage.clear();
  const { hass, made } = home();
  let el = mount(hass);
  await settle();
  const scan = el.openPutAway({ noScan: true });
  for (const code of Object.keys(CODES)) await scan(code);
  assert.equal(el.readDraft().count, 3);
  el.remove(); // reloaded: nobody closed the dialog
  el = mount(hass);
  await settle();
  const box = $(el, '[data-role="draft"]');
  assert.match(box.textContent, /Noch nicht gespeichert: 3 Einträge von/);
  box.querySelector('[data-role="draft-open"]').click();
  await settle();
  assert.equal($$(el, ".putrow.unknown").length, 3);
  // ✕ keeps them too: they are booked nowhere yet
  el._closeDialog();
  el._sig = "";
  el._update();
  assert.ok($(el, '[data-role="draft"]'));
  el.openDraft();
  $(el, '[data-role="putaway-done"]').click();
  await settle();
  assert.equal(made().length, 3);
  el._closeDialog();
  el._sig = "";
  el._update();
  assert.equal($(el, '[data-role="draft"]'), null);
  el.remove();
});

test("price and date typed into the list come back after a reload", async () => {
  dom.window.localStorage.clear();
  const { hass, sent } = home();
  let el = mount(hass);
  await settle();
  const scan = el.openPutAway({ noScan: true });
  await scan("4000000000002");
  $(el, '[data-role="putaway-done"]').click();
  await settle();
  type($(el, '[data-f="pa-price"]'), "1,99");
  type($(el, '[data-f="pa-date"]'), "2027-03-01");
  await settle();
  assert.equal(el.readDraft().type, "putlist");
  el.remove();
  el = mount(hass);
  await settle();
  $(el, '[data-role="draft-open"]').click();
  await settle();
  assert.equal($(el, '[data-f="pa-price"]').value, "1,99");
  assert.equal($(el, '[data-f="pa-date"]').value, "2027-03-01");
  $(el, '[data-role="putaway-save"]').click();
  await settle();
  const saved = sent.find((m) => m.type.endsWith("put_away_save")).rows[0];
  assert.equal(saved.price, 1.99);
  assert.equal(saved.best_before, "2027-03-01");
  el.remove();
});

test("packs typed into the add dialog: kept on a reload, gone with Cancel, discarded on the start page", async () => {
  dom.window.localStorage.clear();
  const { hass } = home();
  let el = mount(hass);
  await settle();
  el.openItemsDialog("pack");
  type($(el, '[data-i="content"]'), "Nudeln");
  $(el, '[data-role="item-more"]').click();
  type($$(el, '[data-i="content"]')[1], "Reis");
  type($$(el, '[data-i="quantity"]')[1], "4");
  await settle();
  el.remove();
  el = mount(hass);
  await settle();
  $(el, '[data-role="draft-open"]').click();
  await settle();
  assert.deepEqual($$(el, '[data-i="content"]').map((i) => i.value), ["Nudeln", "Reis"]);
  assert.equal($$(el, '[data-i="quantity"]')[1].value, "4");
  $(el, "button.cancel").click();
  assert.equal(el.readDraft(), null);
  // another user of the same tablet does not see it
  el.openItemsDialog("bag");
  type($(el, '[data-i="content"]'), "Lachs");
  await settle();
  assert.equal(el.readDraft().count, 1);
  hass.user = { ...hass.user, id: "somebody-else" };
  assert.equal(el.readDraft(), null);
  el.remove();
  dom.window.localStorage.clear();
});

test("a receipt list keeps what was changed in it", async () => {
  dom.window.localStorage.clear();
  const { hass } = home();
  let el = mount(hass);
  await settle();
  await el.openPlacedCreate([{ name: "Btr", line: "BTR 250", count: 1, price: 1.79 }], { receipt: true, store: "Rewe" });
  type($(el, '[data-f="placed-name"]'), "Butter");
  type($(el, '[data-f="placed-area"]'), "cellar");
  await settle();
  el.remove();
  el = mount(hass);
  await settle();
  $(el, '[data-role="draft-open"]').click();
  await settle();
  assert.equal($(el, '[data-f="placed-name"]').value, "Butter");
  assert.equal($(el, '[data-f="placed-area"]').value, "cellar");
  assert.equal($(el, '[data-f="placed-store"]').value, "Rewe");
  el._closeDialog();
  el.remove();
});
