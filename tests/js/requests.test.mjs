// 6.34 (#333): bookings survive a lost connection – request ids, time limit, plain messages.
process.env.TZ = "Europe/Berlin";

import assert from "node:assert/strict";
import test from "node:test";
import { $, DOSES, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

const { wrapHass, friendlyError, BOOKINGS } = await import("../../custom_components/larder/frontend/larder-requests.js");

function fakeHass(answers) {
  const sent = [];
  return {
    sent,
    language: "de",
    callWS: async (msg) => {
      sent.push(msg);
      const next = answers.shift();
      if (next instanceof Error || (next && next.code !== undefined)) throw next;
      if (next === "hang") return new Promise(() => {});
      return next;
    },
  };
}

test("6.34: a booking carries a request id; the same tap after a lost connection reuses it", async () => {
  const raw = fakeHass([{ code: 3, message: "Connection lost" }, { ok: 1 }, { ok: 2 }]);
  const lost = [];
  const hass = wrapHass(raw, { open: new Map(), onLost: (m) => lost.push(m) });
  const msg = { type: "larder/pack_take", device_id: "d1" };
  await assert.rejects(hass.callWS(msg), (err) => err.kind === "connection" && /Keine Verbindung zu Home Assistant/.test(err.message));
  assert.equal(lost.length, 1);
  assert.deepEqual(await hass.callWS(msg), { ok: 1 });
  assert.ok(raw.sent[0].request_id);
  assert.equal(raw.sent[1].request_id, raw.sent[0].request_id); // the same booking again: the same id
  await hass.callWS(msg); // done – a new tap is a new booking
  assert.notEqual(raw.sent[2].request_id, raw.sent[0].request_id);
});

test("6.34: no answer counts as no connection; reads are left alone; offline says so", async () => {
  const raw = fakeHass(["hang", { stock: [] }]);
  const hass = wrapHass(raw, { open: new Map(), answerMs: 20 });
  await assert.rejects(hass.callWS({ type: "larder/shopping_check", item: "Milch" }), (err) => err.kind === "connection");
  await hass.callWS({ type: "larder/stock" });
  assert.equal("request_id" in raw.sent[1], false);
  assert.ok(BOOKINGS.has("larder/create_items") && !BOOKINGS.has("larder/stock"));
  const online = Object.getOwnPropertyDescriptor(dom.window.navigator, "onLine");
  Object.defineProperty(globalThis.navigator, "onLine", { value: false, configurable: true });
  try {
    await assert.rejects(hass.callWS({ type: "larder/empty", device_id: "d1" }), /offline – nichts gebucht/);
  } finally {
    if (online) Object.defineProperty(globalThis.navigator, "onLine", online);
    else delete globalThis.navigator.onLine;
  }
});

test("6.34: error codes become plain messages, Larder's own messages stay", () => {
  assert.equal(friendlyError({ code: "unauthorized", message: "Unauthorized" }, "de").message, "Das dürfen nur Administratoren.");
  assert.equal(friendlyError({ code: "invalid_format", message: "expected str for dictionary value @ data['content']" }, "en").message, "An entry does not fit – please check.");
  assert.equal(friendlyError({ code: "unknown_error", message: "Unknown error" }, "fr").kind, "other");
  assert.equal(friendlyError({ code: "no_interval", message: "weeks, months or a sensor" }, "de").message, "weeks, months or a sensor");
});

test("6.34: in the dashboard a lost connection shows the message in the open dialog, which stays open", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  hass.callWS = ((base) => async (msg) => {
    if (msg.type === "larder/create_items") throw { code: 3, message: "Connection lost" };
    return base(msg);
  })(hass.callWS);
  const el = mount(hass);
  await flush();
  el.openItemsDialog("pack");
  const form = $(el, "form.dialog");
  form.querySelector('[data-i="content"]').value = "Milch";
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  await flush();
  assert.equal($(el, ".overlay").hidden, false);
  assert.match(form.querySelector(".error").textContent, /Keine Verbindung zu Home Assistant/);
});
