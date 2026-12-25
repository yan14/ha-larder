// Block 117 (7.32, #484): the shopping page without a connection
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { $, $$, D, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const ITEM = (uid, summary) => ({ list: "todo.einkaufen", list_name: "Einkaufen", uid, summary, section: "dry", known: true });
const store = dom.window.localStorage;
const waiting = () => {
  const key = Object.keys(store).find((k) => k.startsWith("larder.shop_waiting"));
  return key ? JSON.parse(store.getItem(key)) : { waiting: [], report: [] };
};

/** A small Home Assistant: `net` on/off, `lose` = the answer gets lost after booking. */
function world() {
  const w = { net: true, lose: false, answers: {}, sent: [], items: [ITEM("u1", "Senf"), ITEM("u2", "Bananen")], booked: {} };
  w.make = () => {
    const hass = makeHass(DOSES);
    const base = hass.callWS;
    hass.connected = w.net;
    hass.callWS = async (msg) => {
      const type = msg.type.replace(`${D}/`, "");
      if (!w.net) throw Object.assign(new Error("Connection lost"), { code: 3 });
      if (type === "shopping_mode") return { order: [], stores: [], configured: true, lists: [], items: w.items.map((i) => ({ ...i })) };
      if (type === "shopping_check" || type === "shopping_undo") {
        w.sent.push(msg);
        const answer = w.answers[msg.uid] || { status: "added", area: "Vorrat", compartment: "Regal", added: 1, device_id: "p1" };
        if (answer instanceof Error) throw answer;
        if (!msg.probe) w.items = w.items.filter((i) => i.uid !== msg.uid);
        if (w.lose) throw Object.assign(new Error("Connection lost"), { code: 3 });
        return answer;
      }
      return base(msg);
    };
    return hass;
  };
  return w;
}
const settle = async () => {
  for (let i = 0; i < 6; i++) await flush();
};
async function open(w) {
  const el = mount(w.make());
  await settle();
  await go(el, "shopping");
  await settle();
  return el;
}
const tick = async (el, uid) => {
  $(el, `[data-uid="${uid}"] [data-role="shop-check"]`).click();
  await settle();
};

beforeEach(() => store.clear());

test("without a connection: ticks wait, can be taken back, and are sent once when it is back", async () => {
  const w = world();
  const el = await open(w);
  w.net = false;
  el.hass = w.make();
  await settle();
  assert.match($(el, '[data-role="shop-waiting"]').textContent, /Keine Verbindung/);
  await tick(el, "u1");
  await tick(el, "u2");
  assert.match($(el, '[data-role="shop-waiting"]').textContent, /2 Häkchen warten/);
  assert.equal($(el, '[data-uid="u1"] [data-role="shop-check"]').textContent, "⏳");
  await tick(el, "u2"); // untick
  assert.equal($(el, '[data-uid="u2"] [data-role="shop-check"]').textContent, "○");
  assert.deepEqual(waiting().waiting.map((e) => e.summary), ["Senf"]);
  assert.equal(w.sent.length, 0);
  w.net = true;
  el.hass = w.make();
  await settle();
  assert.equal(w.sent.length, 1);
  assert.deepEqual([w.sent[0].uid, w.sent[0].late, !!w.sent[0].request_id], ["u1", true, true]);
  assert.deepEqual(waiting().waiting, []);
  assert.equal($(el, '[data-role="shop-waiting"]'), null);
  assert.match($(el, '[data-uid="u1"]').textContent, /→ Vorrat · Regal/); // stays visible as ticked
  el.hass = w.make();
  await settle();
  assert.equal(w.sent.length, 1);
  el.remove();
});

test("kept when the page is closed; the list last seen comes back without a connection", async () => {
  const w = world();
  const el = await open(w);
  w.net = false;
  el.hass = w.make();
  await tick(el, "u1");
  el.remove();
  const again = await open(w); // Larder opened again, still no connection
  assert.match($(again, '[data-role="shop-waiting"]').textContent, /Liste vom .*1 Häkchen wartet/);
  assert.equal($(again, '[data-uid="u1"] [data-role="shop-check"]').textContent, "⏳");
  assert.ok($(again, '[data-uid="u2"]'));
  again.remove();
  // the next day, on another page: sent all the same
  w.net = true;
  const next = mount(w.make());
  await settle();
  assert.deepEqual(w.sent.map((m) => m.uid), ["u1"]);
  next.remove();
});

test("what could not be booked is named and stays until dismissed", async () => {
  const w = world();
  const el = await open(w);
  w.items.push(ITEM("u3", "Reis"), ITEM("u4", "Mehl"));
  await el.loadShopping();
  await settle();
  w.net = false;
  el.hass = w.make();
  for (const uid of ["u1", "u2", "u3", "u4"]) await tick(el, uid);
  w.answers = { u1: { status: "gone", name: "Senf" }, u2: { status: "unknown", name: "Bananen" }, u3: Object.assign(new Error("Liste gesperrt"), { code: "check_failed" }), u4: { status: "already", name: "Mehl" } };
  w.net = true;
  el.hass = w.make();
  await settle();
  const text = $(el, '[data-role="shop-report"]').textContent;
  assert.match(text, /Senf: stand nicht mehr auf der Liste/);
  assert.match(text, /Bananen: abgehakt, aber Larder kennt es noch nicht/);
  assert.match(text, /Reis: nicht gesendet \(Liste gesperrt\)/);
  assert.ok(!text.includes("Mehl")); // somebody else ticked it: no error
  assert.equal(waiting().report.length, 3);
  delete w.answers.u3;
  $(el, '[data-role="shop-report-again"]').click();
  await settle();
  assert.equal(w.sent.filter((m) => m.uid === "u3").length, 2);
  while ($(el, '[data-role="shop-report-ok"]')) $(el, '[data-role="shop-report-ok"]').click();
  assert.equal($(el, '[data-role="shop-report"]'), null);
  assert.deepEqual(waiting(), { waiting: [], report: [] });
  el.remove();
});

test("the answer got lost: same request id again; taken back meanwhile it is undone", async () => {
  const w = world();
  const el = await open(w);
  w.lose = true;
  await tick(el, "u1");
  assert.equal($(el, '[data-uid="u1"] [data-role="shop-check"]').textContent, "⏳");
  await tick(el, "u1"); // taken back
  assert.equal(waiting().waiting[0].cancel, true);
  w.lose = false;
  await el.sendWaiting();
  await settle();
  const [first, probe, undo] = w.sent;
  assert.equal(probe.probe, true);
  assert.equal(probe.request_id, first.request_id);
  assert.deepEqual([undo.type, undo.device_id, undo.request_id], [`${D}/shopping_undo`, "p1", `${first.request_id}-u`]);
  assert.deepEqual(waiting().waiting, []);
  assert.ok($$(el, "main").length);
  el.remove();
});
