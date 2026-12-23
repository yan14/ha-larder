// Block 105 (7.22): reasons after taking, "used in", own mixes.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, D, DOSES, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

const { journalLine, journalTexts } = await import("../../custom_components/larder/frontend/larder-dashboard-journal.js");
const role = (el, name) => $(el, `[data-role="${name}"]`);
const EMPTY = { id: "box", name: "Dose 9", area: "kitchen", content: "" };
const MIX = { id: "m1", name: "Müsli", unit: "percent", parts: [{ product: "Hafer", amount: 60, percent: 60 }, { product: "Nüsse", amount: 40, percent: 40 }], left: 0, boxes: [], low: false };

async function open({ doses = DOSES, mixes = [MIX], admin = true, features = null } = {}) {
  const hass = makeHass(doses, { admin });
  const base = hass.callWS;
  const sent = [];
  hass.answers = {
    why_recent: { recent: [{ text: "für Oma", thrown: false }, { text: "Hund", thrown: true }] },
    take_why: {},
    mixes: { mixes },
    mix_save: { mixes },
    mix_delete: { mixes: [] },
    mix_check: { grams: 500, max: 900, parts: [{ product: "Hafer", need: 300, have: 540, short: false }, { product: "Nüsse", need: 200, have: 400, short: false }] },
    mix_make: { mixes, grams: 500, total: 500, cost: 3.2, undo: "tok" },
    mix_undo: { mixes },
  };
  hass.callWS = async (msg) => {
    const key = msg.type.replace(`${D}/`, "");
    if (key in hass.answers) {
      const { request_id, ...rest } = msg;
      if (!["mixes", "why_recent"].includes(key)) sent.push(rest);
      const a = hass.answers[key];
      if (a instanceof Error) throw a;
      return JSON.parse(JSON.stringify(a));
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  if (features) el.feature = (f) => !features.includes(f);
  return { hass, el, sent };
}
const input = (node, value) => {
  node.value = value;
  node.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
};
const submit = (el) => $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));

test("thrown away: the reasons are in the message, one tap notes it", async () => {
  const { el, sent } = await open();
  el.onTaken({ deviceId: "d4", content: "Reis", outcome: "thrown" });
  assert.deepEqual($$(el, '[data-role^="why-"]').map((b) => b.dataset.role), ["why-mouldy", "why-too_much", "why-forgotten", "why-taste", "why-open"]);
  role(el, "why-too_much").click();
  await flush();
  assert.deepEqual(sent, [{ type: `${D}/take_why`, why: "too_much", device_id: "d4" }]);
  assert.match(el._notice.textContent, /Notiert – Reis: 🛒 zu viel gekauft/);
});

test("eaten: only a small 'Wofür?' with own words and the last ones", async () => {
  const { el, hass, sent } = await open();
  el.onTaken({ deviceId: "d4", content: "Reis", outcome: "eaten" });
  assert.equal(role(el, "why-mouldy"), null);
  role(el, "why-open").click();
  await flush();
  assert.deepEqual($$(el, '[data-role="whypick-recent"]').map((b) => b.textContent), ["für Oma"]);
  input(role(el, "why-own"), " Picknick ");
  submit(el);
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/take_why`, why: "own", device_id: "d4", note: "Picknick" });
  assert.equal(el._overlay.hidden, true);
  // refused: the dialog stays
  hass.answers.take_why = new Error("nein");
  await el.openWhy({ content: "Reis", outcome: "eaten" });
  role(el, "whypick-gift").click();
  await flush();
  assert.equal(el._overlay.hidden, false);
});

test("switched off: no question anywhere", async () => {
  const { el } = await open({ features: ["reasons"] });
  el.onTaken({ deviceId: "d4", content: "Reis", outcome: "thrown" });
  assert.equal($$(el, '[data-role^="why-"]').length, 0);
  assert.equal(el.whyJournalButton({ kind: "eaten", content: "Reis", id: "j1" }), null);
  assert.equal(el.reasonsBox({ thrown: [], tips: [] }), null);
});

test("journal: the reason stands in the line and can be changed", async () => {
  const line = journalLine({ kind: "thrown", content: "Käse", n: 1, why: "forgotten", ts: "2026-12-01T10:00:00+01:00" }, journalTexts({ language: "de" }), "de");
  assert.match(line.sub, /💭 vergessen/);
  const { el, sent } = await open();
  assert.equal(el.whyJournalButton({ kind: "moved", content: "Käse", id: "j1" }), null);
  el.whyJournalButton({ id: "j1", kind: "thrown", content: "Käse", why: "forgotten" }).click();
  await flush();
  assert.equal(role(el, "whypick-forgotten").getAttribute("aria-pressed"), "true");
  role(el, "why-none").click();
  await flush();
  assert.deepEqual(sent, [{ type: `${D}/take_why`, why: null, record_id: "j1" }]);
});

test("statistics box and 'used in'", async () => {
  const { el } = await open();
  const box = el.reasonsBox({ thrown: [{ why: "too_much", n: 4 }], taken: [], own: [{ text: "<b>Oma</b>", n: 1 }], tips: [{ product: "Brot", why: "too_much", n: 4 }] });
  assert.match(box.querySelector('[data-role="reason-tip"]').textContent, /Brot: 4× 🛒 zu viel gekauft – Kleiner kaufen\?/);
  assert.equal(box.querySelector("b"), null);
  assert.match(el.usedInLine([{ title: "Pfannkuchen", n: 4 }, { title: "Pizza", n: 2 }]).textContent, /Verwendet in: Pfannkuchen \(4×\), Pizza \(2×\)/);
  assert.equal(el.usedInLine(undefined), null);
});

test("mixes: create with parts, name of an ingredient is refused", async () => {
  const { el, sent } = await open();
  await el.openMixes();
  role(el, "mix-add").click();
  const set = (i, product, amount) => {
    input($$(el, '[data-f="part-product"]')[i], product);
    input($$(el, '[data-f="part-amount"]')[i], amount);
  };
  set(0, "Hafer", "62,5");
  set(1, "Nüsse", "37.5");
  assert.equal(role(el, "mix-sum").textContent, "Zusammen 100 %");
  input($(el, '[data-f="mix-name"]'), "hafer");
  submit(el);
  await flush();
  assert.equal(sent.length, 0);
  assert.match($(el, "form.dialog .error").textContent, /nicht wie eine Zutat/);
  input($(el, '[data-f="mix-name"]'), "Müsli");
  submit(el);
  await flush();
  assert.deepEqual(sent, [{ type: `${D}/mix_save`, name: "Müsli", unit: "percent", parts: [{ product: "Hafer", amount: 62.5 }, { product: "Nüsse", amount: 37.5 }] }]);
});

test("mixes: mix into an empty container, one undo", async () => {
  const { el, sent } = await open({ doses: [...DOSES, EMPTY] });
  await el.openMixes();
  role(el, "mix-start").click();
  await flush();
  const target = $(el, '[data-f="mix-target"]');
  assert.ok([...target.options].some((o) => o.value === "box"));
  target.value = "box";
  submit(el);
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/mix_make`, mix_id: "m1", grams: 500, device_id: "box" });
  assert.match(el._notice.textContent, /Müsli: 500 g gemischt\. Kosten ca\. 3,20/);
  role(el, "mix-undo").click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/mix_undo`, undo: "tok" });
});

test("mixes: too little in stock – nothing is mixed, as much as possible on request", async () => {
  const { el, hass, sent } = await open({ doses: [...DOSES, EMPTY] });
  hass.answers.mix_check = { grams: 500, max: 300, parts: [{ product: "Hafer", need: 300, have: 180, short: true }, { product: "Nüsse", need: 200, have: 0, short: true }] };
  el.openMix(MIX);
  await flush();
  assert.equal(role(el, "mix-go").disabled, true);
  assert.match(role(el, "mix-check").textContent, /300 g nötig, 180 g da.*Packungsgröße/);
  submit(el);
  await flush();
  assert.ok(!sent.some((m) => m.type.endsWith("mix_make")));
  $(el, '[data-f="mix-target"]').value = "box";
  assert.match(role(el, "mix-most").textContent, /300 g/);
  role(el, "mix-most").click();
  await flush();
  assert.equal(sent.at(-1).partial, true);
});

test("mixes: running low shows on the start page; without admin rights no editing", async () => {
  const { el } = await open({ admin: false, mixes: [{ ...MIX, low: true, left: 50, last_grams: 800, times: 1 }] });
  assert.match(role(el, "mix-low").textContent, /Geht zur Neige: Müsli/);
  await el.openMixes();
  assert.equal(role(el, "mix-add"), null);
  assert.equal(role(el, "mix-edit"), null);
  assert.match(role(el, "mix-start").textContent, /Nochmal/);
});
