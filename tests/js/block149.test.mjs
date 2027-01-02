// Block 149 (7.64, #518): away
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, D, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const role = (el, name) => $(el, `[data-role="${name}"]`);
const day = (plus) => {
  const d = new Date();
  d.setDate(d.getDate() + plus);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const ROWS = [
  { id: "p1", content: "Milch", kind: "pack", count: 2, days: 1, areaName: "Küche" },
  { id: "c1", content: "Gulasch", kind: "container", count: 4, days: 3, areaName: "Küche" },
  { id: "p2", content: "Joghurt", kind: "pack", count: 1, days: -1, areaName: "Küche" },
  { id: "p3", content: "Nudeln", kind: "pack", count: 1, days: 200 },
  { id: "p4", content: "Erbsen", kind: "pack", count: 1, days: 2, frozen: true },
  { id: "v1", content: "Gutschein", kind: "voucher", days: 2 },
  { id: "n1", content: "Salz", kind: "pack", days: null },
];

const start = async (first = null, { admin = true, fail = [] } = {}) => {
  document.body.innerHTML = "";
  window.localStorage.clear();
  const hass = makeHass(DOSES, {});
  hass.user = { ...(hass.user || {}), is_admin: admin };
  const base = hass.callWS;
  const sent = [];
  let current = first;
  const phase = () => current && { ...current, phase: day(0) < current.start ? "planned" : day(0) < current.back ? "away" : "back" };
  const answer = () => {
    const h = phase();
    return {
      holiday: h, basics: ["Brot"], automations: ["Abends"],
      ...(h && h.phase === "planned" ? { recipes: [{ recipe_id: "r1", title: "Auflauf", have: 4, total: 5, soon: 2 }] } : {}),
      ...(h && h.phase !== "back" ? { freezable: ["c1"] } : {}),
      ...(h && h.phase !== "planned" ? { needed: [{ name: "Brot", why: "basic" }, { name: "Milch", why: "expired" }] } : {}),
    };
  };
  hass.callWS = async (msg) => {
    sent.push(msg);
    const what = msg.type.slice(D.length + 1);
    if (fail.includes(what)) throw new Error("no");
    if (what === "holiday_set") current = { start: msg.start, back: msg.back };
    if (what === "holiday_end") current = phase().phase === "away" ? { ...current, back: day(0) } : null;
    if (what.startsWith("holiday")) return answer();
    if (what === "settings") return { ...(await base(msg)), ...(current ? { holiday: phase() } : {}) };
    if (["pack_take", "empty", "freeze", "undo_recent"].includes(what)) return {};
    if (what === "shopping_add_many") return { added: msg.items.slice(0, 1), already: [], failed: msg.items.slice(1) };
    return base(msg);
  };
  const el = mount(hass);
  el._homeRows = () => ROWS;
  await settle();
  return { el, sent };
};
const last = (sent, what) => sent.filter((m) => m.type === `${D}/${what}`).pop();

test("no period: nothing on the start page, More opens the form; wrong dates are said", async () => {
  const { el, sent } = await start();
  assert.equal(el.holidayLine(), null);
  await go(el, "more");
  role(el, "menu-holiday").click();
  await settle();
  const from = $(el, '[data-f="holiday-start"]');
  const back = $(el, '[data-f="holiday-back"]');
  assert.equal(from.value, day(1));
  assert.equal($(el, '[data-f="holiday-basics"]').value, "Brot");
  back.value = day(1);
  await el._submit();
  assert.match($(el, ".error").textContent, /nach „Weg ab“/);
  assert.equal(last(sent, "holiday_set"), undefined);
  back.value = day(6);
  $(el, '[data-f="holiday-basics"]').value = "Milch, Brot ,, Milch";
  await el._submit();
  await settle();
  const { request_id, ...msg } = last(sent, "holiday_set");
  assert.deepEqual(msg, { type: `${D}/holiday_set`, start: day(1), back: day(6), basics: ["Milch", "Brot"] });
  assert.ok(role(el, "holiday-before"));
  assert.match(el.holidayLine().textContent, /Morgen geht es los: 3 Sachen laufen vorher ab/);
});

test("before: what expires, used up, frozen, taken along, undone; recipes", async () => {
  const { el, sent } = await start({ start: day(3), back: day(10) });
  await el.openHoliday();
  const rows = $$(el, ".holidayrow");
  assert.deepEqual(rows.map((r) => r.dataset.id), ["p2", "p1", "c1"]);
  const [old, milk, stew] = rows;
  assert.ok(old.querySelector('[data-role="holiday-thrown"]') && !old.querySelector('[data-role="holiday-take"]'));
  assert.equal(milk.querySelector('[data-role="holiday-freeze"]'), null);
  milk.querySelector('[data-role="holiday-used"]').click();
  await settle();
  assert.equal(last(sent, "pack_take").outcome, "eaten");
  assert.equal(milk.classList.contains("done"), false, "one is left");
  milk.querySelector('[data-role="holiday-take"]').click();
  await settle();
  assert.equal(last(sent, "empty").device_id, "p1");
  assert.ok(milk.classList.contains("done"));
  role(el, "notice-undo").click();
  await settle();
  assert.equal(last(sent, "undo_recent").device_id, "p1");
  assert.equal(milk.classList.contains("done"), false);
  stew.querySelector('[data-role="holiday-freeze"]').click();
  await settle();
  assert.equal(last(sent, "freeze").device_id, "c1");
  assert.match(role(el, "holiday-automation").textContent, /Abends/);
  const opened = [];
  el.openBookRecipe = (id) => opened.push(id);
  role(el, "holiday-recipe").click();
  assert.deepEqual(opened, ["r1"]);
  await el.openHoliday();
  role(el, "holiday-cancel").click();
  await settle();
  assert.equal(el._holiday, null);
  assert.equal(el._overlay.hidden, true);
});

test("meanwhile and back again: needed things with one tap, then done", async () => {
  const { el, sent } = await start({ start: day(-4), back: day(2) }, { admin: false });
  assert.match(el.holidayLine().textContent, /Urlaub bis .*Erinnerungen warten/);
  await el.openHoliday();
  role(el, "holiday-home").click();
  await settle();
  assert.ok(role(el, "holiday-expired"));
  assert.match(el.holidayLine().textContent, /Willkommen zurück/);
  assert.deepEqual($$(el, ".holidayrow").map((r) => r.dataset.id), ["p2"]);
  const go_ = role(el, "holiday-to-list");
  assert.equal(go_.textContent, "🛒 2 auf die Einkaufsliste");
  go_.click();
  await settle();
  assert.deepEqual(last(sent, "shopping_add_many").items, ["Brot", "Milch"]);
  assert.match(role(el, "holiday-needed").querySelector('[role="status"]').textContent, /1 auf der Einkaufsliste\. Dafür ist keine/);
  assert.equal(go_.textContent, "🛒 1 auf die Einkaufsliste");
  role(el, "holiday-done").click();
  await settle();
  assert.equal(el.holidayLine(), null);
});

test("far away or a failure: no line, a message", async () => {
  const far = await start({ start: day(30), back: day(40) });
  assert.equal(far.el.holidayLine(), null);
  const { el } = await start({ start: day(1), back: day(4) }, { fail: ["pack_take", "holiday_end"] });
  await el.openHoliday();
  const used = $(el, '[data-id="p1"] [data-role="holiday-used"]');
  used.click();
  await settle();
  assert.equal(used.disabled, false);
  role(el, "holiday-cancel").click();
  await settle();
  assert.match($(el, ".error").textContent, /nicht geklappt/);
});
