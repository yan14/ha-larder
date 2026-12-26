// 7.39.1: move a part of a pack or container into a container
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";
import { journalLine, journalTexts } from "../../custom_components/larder/frontend/larder-dashboard-journal.js";
import { parseAmount } from "../../custom_components/larder/frontend/larder-dashboard-portion.js";

const INFO = { product: "Mint", amount: 380.5, unit: "g", counted: false, targets: [
  { device_id: "d1", name: "Reisedose", area: "Humidor", compartment: "Reisetasche", held: 20 }, { device_id: "d5", name: "Dose 5", area: "Bar", compartment: null, held: 0 }] };

async function world({ info = INFO, admin = true, fail = null, answer = {} } = {}) {
  const hass = makeHass([...DOSES, { id: "p1", name: "Packung 1", area: "cellar", content: "Mint", days: 200, category: "produce" }], { admin });
  hass.states["text.p1_inhalt"].attributes.kind = "pack";
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    hass.sent.push(msg);
    if (msg.type === "larder/transfer_info") {
      if (!info) throw new Error("no amount");
      return info;
    }
    if (msg.type === "larder/transfer_amount") {
      if (fail) throw new Error(fail);
      return { amount: msg.amount, unit: "g", source: { left: 1, emptied: false }, ...answer };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  return { el, hass };
}
const role = (el, r) => $(el, `[data-role="${r}"]`);
const open = async (el, id) => {
  el._classic.dispatchEvent(new dom.window.CustomEvent("larder-transfer", { detail: { deviceId: id } }));
  await flush();
  await flush();
};
const moved = (hass) => hass.sent.filter((m) => m.type === "larder/transfer_amount").map(({ device_id, target, amount }) => [device_id, target, amount]);

test("amounts as people type them", () => {
  assert.deepEqual(["20", " 12,5 ", "0.04", "0", "-5", "abc", "", "1e3", "7.26"].map(parseAmount), [20, 12.5, null, null, null, null, null, null, 7.3]);
});

test("a pack: the whole one as before, a part next to it", async () => {
  const { el, hass } = await world();
  await open(el, "p1");
  assert.deepEqual($$(el, '[data-f="target"] option').map((o) => o.value), ["d5"]); // unchanged
  role(el, "transfer-part").click();
  assert.deepEqual($$(el, '[data-f="transfer-target"] option').map((o) => o.textContent), ["Reisedose · Humidor · Reisetasche · 20 g drin", "Dose 5 · Bar · leer"]);
  const amount = $(el, '[data-f="transfer-amount"]');
  for (const [text, says] of [["", /Menge eingeben/], ["400", /höchstens 380,5 g/]]) {
    amount.value = text;
    await el._submit();
    assert.match($(el, ".error").textContent, says);
  }
  assert.deepEqual(moved(hass), []);
  amount.value = "20,5";
  await el._submit();
  assert.deepEqual(moved(hass), [["p1", "d1", 20.5]]);
  assert.match($(el, ".notice").textContent, /20,5 g umgefüllt in Reisedose/);
  assert.ok(role(el, "notice-undo"));
});

test("without a known amount only the whole pack is offered", async () => {
  const { el } = await world({ info: null });
  await open(el, "p1");
  assert.equal(role(el, "transfer-part"), null);
  assert.ok($(el, '[data-f="target"]'));
});

test("a pack counted in grams, and a container: always an amount", async () => {
  const pack = await world({ info: { ...INFO, counted: true } });
  await open(pack.el, "p1");
  assert.ok($(pack.el, '[data-f="transfer-amount"]'));
  const box = await world();
  await open(box.el, "d2");
  assert.ok($(box.el, '[data-f="transfer-amount"]'));
  assert.equal($(box.el, '[data-f="target"]'), null);
});

test("refused: the reason stays in the dialog", async () => {
  const { el } = await world({ fail: "Zu wenig" });
  await open(el, "d2");
  $(el, '[data-f="transfer-amount"]').value = "5";
  await el._submit();
  assert.equal($(el, ".error").textContent, "Zu wenig");
  assert.equal(el._overlay.hidden, false);
});

test("no target: a new container for administrators", async () => {
  const { el, hass } = await world({ info: { ...INFO, targets: [] } });
  await open(el, "d2");
  assert.equal($(el, "button.submit").disabled, true);
  $(el, '[data-f="transfer-amount"]').value = "5";
  let options = null;
  el._classic.openAddDialog = (_code, o) => (options = o);
  role(el, "transfer-new").click();
  await options.onCreated("d5");
  assert.deepEqual(moved(hass), [["d2", "d5", 5]]);
  const member = (await world({ admin: false, info: { ...INFO, targets: [] } })).el;
  await open(member, "d2");
  assert.equal(role(member, "transfer-new"), null);
});

test("the journal names the amount and both places, without a minus", () => {
  const line = journalLine({ kind: "transfer", portion: true, content: "Mint", n: 0, grams: 20, from: { area: "Humidor", compartment: "Oben" }, to: { area: "Humidor", compartment: "Reisetasche" }, ts: "2026-12-26T20:00:00Z" }, journalTexts({ language: "de" }), "de");
  assert.equal(line.title, "Mint 20 g");
  assert.match(line.sub, /Humidor · Oben → Humidor · Reisetasche/);
});

test("the card offers it for a container counted in grams, not for portions", async () => {
  const { el, hass } = await world();
  const unit = Object.keys(hass.states).find((id) => id.startsWith("select.d2_"));
  assert.ok(unit);
  const shown = async (value) => {
    hass.states = { ...hass.states, [unit]: { ...hass.states[unit], state: value } };
    el._classic.hass = { ...hass };
    await flush();
    const card = [...el._classic.shadowRoot.querySelectorAll("*")].map((n) => n.querySelector && n.dataset && n.dataset.id === "d2" ? n : null).find(Boolean);
    return card;
  };
  el.openDetail("d2");
  await flush();
  await shown("grams");
  const button = el._classic.shadowRoot.querySelector("button.transfer");
  assert.equal(button.hidden, false);
  await shown("portions");
  assert.equal(button.hidden, true);
});
