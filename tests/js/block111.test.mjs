// Block 111 (7.26): a stocktake Home Assistant keeps – together, pause, decide at once, summary with undo, overview.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, D, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const PACKS = [
  { id: "p1", name: "Packung 1", area: "cellar", content: "Tomaten", days: 200, category: "produce" },
  { id: "p2", name: "Packung 2", area: "cellar", content: "Mehl", days: 300, category: "grain" },
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VIEW = { id: "t1", area_id: "cellar", compartment: "", items: [], marks: {} };

async function open({ start = VIEW, tidy = {}, places = null } = {}) {
  const hass = makeHass([...DOSES, ...PACKS]);
  for (const p of PACKS) {
    const key = Object.keys(hass.states).find((k) => k.startsWith("text.") && hass.states[k].state === p.content);
    hass.states[key].attributes = { ...hass.states[key].attributes, kind: "pack" };
    const id = key.split(".")[1].replace(/_inhalt$/, "");
    hass.states[`select.${id}_einheit`].state = "pieces";
    hass.states[`number.${id}_portionen`].state = "3";
  }
  hass.user.id = "me";
  const sent = [];
  const base = hass.callWS;
  const summary = {
    id: "t1", place: "Keller", missing: 3, found: 0, unpriced: 1, due: null,
    lines: [
      { id: "r1", content: "Tomaten", kind: "removed", before: 3, after: 1, unit: "", value: -3, user: "Anna" },
      { id: "r2", content: "Reis", kind: "added", before: 500, after: 600, unit: "g" },
      { id: "r3", content: "Mehl", kind: "moved", n: 2, to: "Küche" },
    ],
  };
  hass.callWS = async (msg) => {
    const { type, request_id, ...rest } = msg;
    const key = type.replace(`${D}/`, "");
    if (key === "tidy") return { due: null, untouched: [], untouched_count: 0, ...tidy };
    if (key === "stocktake_places" && places) return places;
    if (key.startsWith("stocktake_") || key.startsWith("shelf_")) {
      sent.push([key, rest]);
      if (key === "stocktake_start") return { stocktake: structuredClone(start) };
      if (key === "stocktake_finish" || key === "stocktake_summary") return summary;
      if (key === "stocktake_undo") return { undone: 2, kept: ["Reis"] };
      return { undo_id: "u1", device_ids: [] };
    }
    if (key === "place_tags") return { links: [] };
    return base(msg);
  };
  let tell;
  hass.connection = {
    subscribeMessage: async (cb, msg) => {
      if (msg.type === `${D}/stocktake_subscribe`) tell = cb;
      return () => sent.push(["unsub", msg.type]);
    },
  };
  const el = mount(hass);
  await flush();
  return { el, hass, sent, tell: (ev) => tell(ev) };
}
const at = (el, id) => $(el, `.takerow[data-id="${id}"]`);
const role = (node, name) => node.querySelector(`[data-role="${name}"]`);
const of = (sent, key) => sent.filter(([k]) => k === key).map(([, m]) => m);
const choose = (node, value) => {
  node.value = value;
  node.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
};
const start = async (el) => {
  el.startStocktake("cellar", "");
  await flush();
  await flush();
};

test("#462: marks go to Home Assistant, the others' come back with their name; pause and go on", async () => {
  const { el, sent, tell } = await open();
  await start(el);
  assert.deepEqual(of(sent, "stocktake_start"), [{ area_id: "cellar", compartment: "" }]);
  role(at(el, "p1"), "take-ok").click();
  assert.deepEqual(of(sent, "stocktake_mark").at(-1), { stocktake: "t1", marks: { p1: { status: "ok", counted: null } } });
  tell({ stocktake: { ...VIEW, items: [{ device_id: "x9", content: "Senf", kind: "pack", area_id: "cellar", compartment: "" }], marks: { p1: { status: "ok", user: "Yan", user_id: "me" }, p2: { status: "ok", user: "Anna", user_id: "a" } } } });
  assert.match(at(el, "p2").textContent, /stimmt · Anna/);
  assert.doesNotMatch(at(el, "p1").textContent, /Yan/);
  assert.match($(el, '[data-role="take-company"]').textContent, /Anna/);
  assert.ok(at(el, "x9").classList.contains("gone")); // was there at the start, is no longer: nobody has to decide
  // a booking belongs to the stocktake
  role(at(el, "p1"), "shelf-again").click();
  role(at(el, "p1"), "shelf-less").click();
  role(at(el, "p1"), "take-never").click();
  await flush();
  assert.equal(of(sent, "shelf_set").at(-1).stocktake, "t1");
  $(el, '[data-role="take-pause"]').click();
  await flush();
  assert.ok(!el._take || !el._take.started);
  assert.ok(sent.some(([k]) => k === "unsub"));
  assert.equal(of(sent, "stocktake_discard").length, 0);
});

test("#462: going on brings the marks and what was counted back; finished elsewhere", async () => {
  const { el, tell } = await open({ start: { ...VIEW, marks: { p1: { status: "ok", user_id: "me" }, p2: { counted: 2, user_id: "me" } } } });
  await start(el);
  assert.ok(at(el, "p1").classList.contains("ok"));
  assert.match(at(el, "p2").textContent, /2 von 3 gezählt/);
  tell({ stocktake: VIEW, closed: "finished" });
  await flush();
  assert.ok(!el._take || !el._take.started);
  assert.match(el.shadowRoot.textContent, /auf einem anderen Gerät beendet/);
});

test("#462: hint on the start page while one is open", async () => {
  const { el, sent } = await open({ tidy: { due: { area_id: "kitchen", place: "Küche", days: null }, open: [{ id: "t1", area_id: "cellar", compartment: "", place: "Keller", checked: 2, total: 5, users: ["Anna", "Yan"] }] } });
  await go(el, "start");
  await flush();
  const line = $(el, '[data-role="stocktake-open"]');
  assert.match(line.textContent, /Keller · 2 von 5 geprüft \(Anna, Yan\)/);
  assert.equal($(el, '[data-role="stocktake-due"]'), null);
  line.click();
  await flush();
  assert.equal(of(sent, "stocktake_start").length, 1);
});

test("#461/#463: decide about the open ones at once, then the summary, and undo for all of it", async () => {
  const { el, sent } = await open({ start: { ...VIEW, marks: { p2: { counted: 2, user_id: "me" } } } });
  await start(el);
  role(at(el, "p1"), "take-ok").click();
  $(el, '[data-role="take-finish"]').click();
  const rows = $$(el, '[data-role="decide-row"]');
  assert.ok(rows.length >= 2 && rows.every((s) => s.value === "open"));
  assert.match($(el, "form.dialog").textContent, /2 von 3 da/);
  choose($(el, '[data-role="decide-all"]'), "here");
  assert.ok(rows.every((s) => s.value === "here"));
  rows.find((s) => s.getAttribute("aria-label") === "Mehl").value = "thrown";
  $(el, '[data-role="decide-go"]').click();
  await flush();
  await flush();
  assert.deepEqual(of(sent, "shelf_set"), [{ device_id: "p2", amount: 2, outcome: "thrown", stocktake: "t1" }]);
  assert.equal(of(sent, "stocktake_finish").length, 1);
  const lines = $$(el, '[data-role="take-lines"] .coderow').map((l) => l.textContent);
  assert.match(lines[0], /Tomaten3 → 1 · war nie da · Anna.*3,00/);
  assert.match(lines[1], /500 g → 600 g · mehr da/);
  assert.match(lines[2], /2× umgelagert: Küche/);
  assert.match($(el, "form.dialog").textContent, /Fehlt: 3,00.*1 ohne Preis/);
  const undo = $(el, '[data-role="take-undo-all"]');
  undo.click();
  assert.equal(of(sent, "stocktake_undo").length, 0); // asks once more
  undo.click();
  await flush();
  assert.deepEqual(of(sent, "stocktake_undo"), [{ stocktake: "t1" }]);
  assert.match(el.shadowRoot.textContent, /2 Buchungen rückgängig gemacht\. Inzwischen geändert und deshalb geblieben: Reis\./);
});

test("#461: what is elsewhere is moved, then it is finished", async () => {
  const { el, sent } = await open();
  await start(el);
  $(el, '[data-role="take-finish"]').click();
  choose($(el, '[data-role="decide-all"]'), "here");
  $$(el, '[data-role="decide-row"]').find((s) => s.getAttribute("aria-label") === "Mehl").value = "elsewhere";
  $(el, '[data-role="decide-go"]').click();
  await flush();
  $(el, 'form.dialog [data-f="area"]').value = "kitchen";
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  await wait(400);
  await flush();
  assert.equal(of(sent, "shelf_move").at(-1).area_id, "kitchen");
  assert.equal(of(sent, "stocktake_finish").length, 1);
});

test("#464: all compartments, due ones first; open ones to go on; the last ones to look at", async () => {
  const { el, sent } = await open({
    places: {
      places: [{ area_id: "cellar", compartment: "", place: "Keller", count: 4, days: null, due: true }, { area_id: "kitchen", compartment: "", place: "Küche", count: 1, days: 3, due: false }],
      open: [{ id: "t2", area_id: "kitchen", compartment: "", place: "Küche", checked: 1, total: 2, users: ["Anna"] }],
      done: [{ id: "t0", place: "Regal", finished: "2026-12-20T10:00:00+01:00" }],
    },
  });
  el.setView("stocktake");
  await flush();
  const places = $$(el, '[data-role="take-placerow"]').map((r) => r.textContent);
  assert.match(places[0], /Keller4 Einträge · noch nie geprüftfällig/);
  assert.match(places[1], /Küche1 Eintrag · vor 3 Tagen geprüft$/);
  const drop = $(el, '[data-role="take-discard"]');
  drop.click();
  drop.click();
  await flush();
  assert.deepEqual(of(sent, "stocktake_discard"), [{ stocktake: "t2" }]);
  $(el, '[data-role="take-donerow"]').click();
  await flush();
  assert.match($(el, "form.dialog").textContent, /Inventur fertig/);
  el._closeDialog();
  $(el, '[data-role="take-placerow"]').click();
  await flush();
  assert.deepEqual(of(sent, "stocktake_start"), [{ area_id: "cellar", compartment: "" }]);
});
