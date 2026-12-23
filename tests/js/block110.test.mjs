// Block 110 (7.25): one row for the stocktake and the compartment view.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, D, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const PACKS = [
  { id: "p1", name: "Packung 1", area: "cellar", content: "Tomaten", days: 200, category: "produce" },
  { id: "p2", name: "Packung 2", area: "cellar", content: "Mehl", days: -3, category: "grain" },
  { id: "k1", name: "Packung 3", area: "kitchen", content: "Senf", days: 90, category: "condiment" },
];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function open({ codes = {}, admin = true, scanner = false } = {}) {
  const hass = makeHass([...DOSES, ...PACKS]);
  for (const p of PACKS) {
    const key = Object.keys(hass.states).find((k) => k.startsWith("text.") && hass.states[k].state === p.content);
    hass.states[key].attributes = { ...hass.states[key].attributes, kind: "pack" };
    const id = key.split(".")[1].replace(/_inhalt$/, "");
    hass.states[`select.${id}_einheit`].state = p.id === "p2" ? "grams" : "pieces";
    hass.states[`number.${id}_portionen`].state = { p1: "3", p2: "800", k1: "2" }[p.id];
  }
  hass.user.is_admin = admin;
  const sent = [];
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    const { type, request_id, ...rest } = msg;
    const key = type.replace(`${D}/`, "");
    if (key.startsWith("shelf_")) {
      sent.push([key, rest]);
      return { undo_id: "u1", device_ids: ["k1"], device_id: "new" };
    }
    if (key === "place_tags") return { links: [] };
    if (key === "resolve_code") return { device_id: null };
    if (key === "stock_code") return codes[msg.code] || { entries: [], code: msg.code };
    if (key === "pack_weight_info") return { product: "Mehl", kind: "pack", left_grams: 800, fill_level: 80, net_grams: 1000 };
    return base(msg);
  };
  const el = mount(hass);
  if (scanner) el._classic._hasBarcodeScanner = () => true;
  await flush();
  return { el, hass, sent };
}
const at = (el, id) => $(el, `.shelfrow[data-id="${id}"]`);
const role = (node, name) => node.querySelector(`[data-role="${name}"]`);
const change = (node, value, type = "change") => {
  node.value = value;
  node.dispatchEvent(new dom.window.Event(type, { bubbles: true }));
};
const submit = async (el) => {
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  await flush();
  await flush();
};
const place = async (el) => {
  await el.openPlace("cellar", "");
  await flush();
};
const take = async (el) => {
  el.startStocktake("cellar", "");
  await flush();
};

test("#453/#454/#460: − asks why, ＋ is found more, on request with its own date and price", async () => {
  const { el, sent } = await open();
  await place(el);
  role(at(el, "p1"), "shelf-less").click();
  role(at(el, "p1"), "shelf-less").click();
  assert.match(role(at(el, "p1"), "shelf-ask").textContent, /3 → 1/);
  assert.equal(sent.length, 0); // nothing is booked before it is said
  role(at(el, "p1"), "take-thrown").click();
  await flush();
  assert.deepEqual(sent.at(-1), ["shelf_set", { device_id: "p1", amount: 1, outcome: "thrown" }]);
  $(el, '[data-role="shelf-undo"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), ["shelf_undo", { undo_id: "u1" }]);
  role(at(el, "p1"), "shelf-more").click();
  role(at(el, "p1"), "shelf-found").click();
  await flush();
  assert.deepEqual(sent.at(-1), ["shelf_set", { device_id: "p1", amount: 4 }]);
  role(at(el, "p1"), "shelf-more").click();
  role(at(el, "p1"), "shelf-found-more").click();
  role(at(el, "p1"), "shelf-new-date").value = "2027-05-01";
  role(at(el, "p1"), "shelf-new-price").value = "1,49";
  role(at(el, "p1"), "shelf-found").click();
  await flush();
  assert.deepEqual(sent.at(-1), ["shelf_set", { device_id: "p1", amount: 4, best_before: "2027-05-01", price: 1.49 }]);
  // grams: in steps of ten, or typed
  assert.equal(at(el, "p2").querySelector(".unit").textContent, "g");
  change(role(at(el, "p2"), "take-count"), "650");
  assert.equal(role(at(el, "p2"), "shelf-found-more"), null);
  role(at(el, "p2"), "take-never").click();
  await flush();
  assert.deepEqual(sent.at(-1), ["shelf_set", { device_id: "p2", amount: 650, outcome: "never" }]);
});

test("#460: one choice for the whole stocktake", async () => {
  const { el, sent } = await open();
  await take(el);
  change($(el, '[data-f="take-preset"]'), "never");
  await flush();
  role(at(el, "p1"), "shelf-less").click();
  assert.equal(role(at(el, "p1"), "take-eaten"), null);
  role(at(el, "p1"), "take-never").click();
  await flush();
  assert.equal(sent.at(-1)[1].outcome, "never");
  assert.ok(at(el, "p1").classList.contains("changed"));
  // a tick set by mistake goes again
  role(at(el, "p2"), "take-ok").click();
  assert.ok(at(el, "p2").classList.contains("ok"));
  role(at(el, "p2"), "shelf-again").click();
  assert.ok(!at(el, "p2").classList.contains("ok"));
});

test("#459: the date is in the row, expired ones are marked, a tap changes it", async () => {
  const { el, hass } = await open();
  await place(el);
  assert.ok(role(at(el, "p2"), "shelf-date").classList.contains("expired"));
  assert.ok(!role(at(el, "p1"), "shelf-date").classList.contains("expired"));
  role(at(el, "p1"), "shelf-date").click();
  role(at(el, "p1"), "shelf-date-input").value = "2027-08-01";
  role(at(el, "p1"), "shelf-date-save").click();
  await flush();
  const call = hass.calls.at(-1);
  assert.deepEqual([call.domain, call.service, call.data.date], ["date", "set_value", "2027-08-01"]);
});

test("#456: several at once to another place, a part of one of them", async () => {
  const { el, sent } = await open();
  await place(el);
  $(el, '[data-role="shelf-select"]').click();
  assert.equal($(el, '[data-role="shelf-move"]').disabled, true);
  for (const id of ["p1", "p2"]) {
    role(at(el, id), "shelf-pick").checked = true;
    role(at(el, id), "shelf-pick").dispatchEvent(new dom.window.Event("change"));
  }
  assert.match($(el, '[data-role="shelf-move"]').textContent, /2 umlagern/);
  $(el, '[data-role="shelf-move"]').click();
  assert.equal($$(el, '[data-role="shelf-move-count"]').length, 1);
  $(el, '[data-role="shelf-move-count"]').value = "2";
  $(el, 'form.dialog [data-f="area"]').value = "kitchen";
  $(el, 'form.dialog [data-f="compartment"]').value = "Regal";
  await submit(el);
  const [type, msg] = sent.at(-1);
  assert.equal(type, "shelf_move");
  assert.deepEqual([msg.area_id, msg.compartment], ["kitchen", "Regal"]);
  assert.deepEqual([...msg.items].sort((a, b) => a.device_id.localeCompare(b.device_id)), [{ device_id: "p1", count: 2 }, { device_id: "p2" }]);
  await wait(350);
  assert.equal($(el, "form.dialog h2").textContent, "Keller"); // back in the compartment
});

test("#456: containers are only for administrators", async () => {
  const { el } = await open({ admin: false });
  await place(el);
  $(el, '[data-role="shelf-select"]').click();
  assert.ok(role(at(el, "p1"), "shelf-pick"));
  assert.equal(role(at(el, "d3"), "shelf-pick"), null);
});

test("#455: a missing product – known ones by name, else a new one", async () => {
  const { el, sent } = await open();
  await place(el);
  $(el, '[data-role="take-add"]').click();
  change($(el, '[data-role="shelf-search"]'), "sen", "input");
  assert.deepEqual($$(el, '[data-role="shelf-hit"]').map((b) => b.textContent.replace(/^\S+ /, "")), ["Senf"]);
  $(el, '[data-role="shelf-hit"]').click();
  $(el, '[data-role="shelf-add-packs"]').value = "2";
  $(el, '[data-role="shelf-add-date"]').value = "2027-03-01";
  await submit(el);
  assert.deepEqual(sent.at(-1), ["shelf_add", { content: "Senf", packs: 2, area_id: "cellar", compartment: "", best_before: "2027-03-01" }]);
  await place(el);
  $(el, '[data-role="take-add"]').click();
  change($(el, '[data-role="shelf-search"]'), "Kapern", "input");
  $(el, '[data-role="shelf-add-new"]').click();
  assert.equal($(el, 'form.dialog [data-i="content"]').value, "Kapern");
  assert.equal($(el, 'form.dialog [data-f="area"]').value, "cellar");
});

test("#457: three scans are three; one more is found, one less has to be said", async () => {
  const { el } = await open({ codes: { 4000000000006: { entries: [{ device_id: "p1" }] } } });
  await take(el);
  await el.stocktakeScan("4000000000006");
  assert.match(at(el, "p1").textContent, /1 von 3 gezählt/);
  await el.stocktakeScan("4000000000006");
  assert.match(role(at(el, "p1"), "shelf-only").textContent, /Nur 2 da/);
  await el.stocktakeScan("4000000000006");
  assert.ok(at(el, "p1").classList.contains("ok"));
  await el.stocktakeScan("4000000000006");
  assert.match(role(at(el, "p1"), "shelf-ask").textContent, /3 → 4/);
});

test("#457/#458: the scanner stays open; questions about what lies elsewhere or is unknown come after it", async () => {
  const { el, sent } = await open({ scanner: true, codes: { 4000000000013: { entries: [{ device_id: "k1" }], known: { content: "Senf", kind: "pack" } }, 4000000000020: { entries: [], name: "Kapern", code: "4000000000020", product: { brand: "X" } } } });
  let onCode, onClose;
  el._classic.scanBarcodeSeries = (a, b) => ((onCode = a), (onClose = b), true);
  await place(el);
  $(el, '[data-role="take-scan"]').click();
  assert.match(await onCode("4000000000013"), /Senf liegt laut Larder woanders/);
  await onCode("4000000000020");
  assert.equal($(el, "form.dialog h2").textContent, "Keller"); // not interrupted
  onClose();
  assert.match($(el, "form.dialog h2").textContent, /Senf liegt laut Larder woanders/);
  $(el, '[data-role="shelf-here-count"]').value = "2";
  $(el, '[data-role="shelf-here"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), ["shelf_move", { items: [{ device_id: "k1", count: 2 }], area_id: "cellar", compartment: "" }]);
  await flush();
  assert.equal($(el, 'form.dialog [data-i="content"]').value, "Kapern"); // the next question
});

test("#470: ➖ take an amount shows what is left and never more than there is", async () => {
  const { el, sent } = await open();
  await el.openTakeAmount("p2");
  assert.match($(el, "form.dialog").textContent, /Noch 800 g \(80 %\)/);
  const go = $(el, "form.dialog button.submit");
  assert.equal(go.disabled, true);
  change($(el, '[data-role="take-amount"]'), "900", "input");
  assert.equal(go.disabled, true);
  $$(el, '[data-role="take-chip"]').find((b) => b.textContent === "10 g").click();
  assert.equal($(el, '[data-role="take-after"]').textContent, "Danach: 790 g");
  await submit(el);
  assert.deepEqual(sent.at(-1), ["shelf_take", { device_id: "p2", amount: 10, outcome: "eaten" }]);
  await go2(el);
});
const go2 = async (el) => {
  await go(el, "containers");
  el._classic.dispatchEvent(new dom.window.CustomEvent("larder-take-amount", { detail: { deviceId: "p2" } }));
  await flush();
  assert.match($(el, "form.dialog h2").textContent, /Menge entnehmen/);
};
