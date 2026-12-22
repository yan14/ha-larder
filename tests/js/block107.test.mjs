// Block 107 (7.21): check the photo of the shopping before it is put away.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, D, DOSES, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

globalThis.File = dom.window.File;
globalThis.FormData = dom.window.FormData;
const revoked = [];
URL.createObjectURL = () => "blob:photo";
URL.revokeObjectURL = (u) => revoked.push(u);
const { listEntry } = await import("../../custom_components/larder/frontend/larder-dashboard-photocheck.js");

const ANSWER = {
  direct: false,
  expected: [{ name: "Milch", open: true }, { name: "Butter", open: true }, { name: "Senf", open: false }],
  items: [
    { name: "Vollmilch", count: 2, listed: "Milch", best_before: "2026-12-30", boxes: [[0, 0, 300, 900]] },
    { name: "Yoghurt", count: 1, check: true, maybe: ["Skyr", "Quark"], boxes: [[400, 0, 600, 500]] },
    { name: "Tüte", count: 1, check: true, dropped: true },
  ],
};

async function open(answer = ANSWER, options = {}) {
  const hass = makeHass(DOSES, options);
  hass.services.ai_task = { generate_data: {} };
  hass.fetchWithAuth = async () => ({ ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(answer)) });
  const base = hass.callWS;
  const sent = [];
  hass.fail = null;
  hass.callWS = async (msg) => {
    const { request_id, ...rest } = msg;
    if ([`${D}/put_away`, `${D}/photo_learn`, `${D}/stock_code`, `${D}/create_items`, `${D}/photo_forget`, `${D}/photo_direct`].includes(msg.type)) sent.push(rest);
    if (msg.type === `${D}/put_away`) {
      if (hass.fail === msg.content) throw new Error("kaputt");
      if (["Vollmilch", "Skyr"].includes(msg.content)) return { status: "added", device_id: msg.content, content: msg.content, kind: "pack", area: "Küche", count: 3, added: msg.packs || 1 };
      return { status: "unknown", name: msg.content, ...(msg.best_before ? { best_before: msg.best_before } : {}) };
    }
    if (msg.type === `${D}/stock_code`) return { code: "4006381333931", name: "Skyr Natur", known: null, entries: [], product: { brand: "Arla" }, product_type: "food" };
    if (msg.type === `${D}/photo_learn`) return { saved: true };
    if ([`${D}/photo_check`, `${D}/photo_forget`, `${D}/photo_direct`].includes(msg.type)) {
      return { direct: false, corrections: msg.type === `${D}/photo_forget` ? [] : [{ read: "Yoghurt", meant: "Skyr", source: "photo" }], dropped: [{ read: "Tüte", n: 2 }] };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  let finished = null;
  el.openPutAwayList = (ids) => (finished = ids);
  el.openPutAway({ noScan: true });
  await el._putAwayPhotos([new File(["x"], "a.jpg", { type: "image/jpeg" })]);
  await flush();
  const rowOf = (name) => $$(el, "form.dialog .checkrow").find((r) => r.querySelector('[data-role="check-name"]').value === name);
  const role = (r, name) => r.querySelector(`[data-role="${name}"]`);
  return { hass, el, sent, rowOf, role, book: () => $(el, 'form.dialog [data-role="photocheck-book"]'), done: () => finished };
}
const type = (input, value, kind = "input") => {
  input.value = value;
  input.dispatchEvent(new dom.window.Event(kind, { bubbles: true }));
};
const wait = () => new Promise((r) => setTimeout(r, 5));

test("#442/#444/#445/#446: nothing is booked before; then name, count, date and what was learned", async () => {
  const { el, sent, rowOf, role, book, done } = await open();
  const form = $(el, "form.dialog");
  assert.deepEqual(sent, []);
  assert.equal(form.querySelector('[data-role="putaway-done"]').hidden, true, "Done would drop the list");
  assert.deepEqual($$(el, "form.dialog .checkrow").map((r) => role(r, "check-on").checked), [false, false, true], "unsure ones first, not ticked");
  assert.equal(book().textContent, "📥 1 Produkt einräumen");
  assert.match(rowOf("Vollmilch").textContent, /auf der Einkaufsliste \(Milch\)/);
  assert.match(rowOf("Yoghurt").textContent, /⚠️ unsicher · nicht auf der Einkaufsliste/);
  assert.match(rowOf("Tüte").textContent, /schon öfter entfernt/);
  assert.match(form.querySelector('[data-role="photocheck-missing"]').textContent, /\(1\)Butter/, "Senf was ticked off already");
  // the date from the photo only counts by a tap
  assert.equal(role(rowOf("Vollmilch"), "check-date").value, "");
  role(rowOf("Vollmilch"), "date-suggest").click();
  role(rowOf("Vollmilch"), "check-more").click();
  role(rowOf("Yoghurt"), "check-maybe").click();
  assert.equal(book().textContent, "📥 2 Produkte einräumen");
  role(rowOf("Tüte"), "check-remove").click();
  book().click();
  await wait();
  await flush();
  assert.deepEqual(sent, [
    { type: `${D}/put_away`, content: "Skyr" },
    { type: `${D}/put_away`, content: "Vollmilch", packs: 3, best_before: "2026-12-30" },
    { type: `${D}/photo_learn`, corrections: [{ read: "Yoghurt", meant: "Skyr" }], dropped: ["Tüte"], kept: [] },
  ]);
  assert.deepEqual([...done()].sort(), ["Skyr", "Vollmilch"]);
  assert.ok(revoked.includes("blob:photo"), "the photo is gone");
  el.remove();
});

test("#442: discard and closing drop the list, nothing booked or learned", async () => {
  const { el, sent, rowOf, role } = await open();
  role(rowOf("Tüte"), "check-remove").click();
  $(el, 'form.dialog [data-role="photocheck-drop"]').click();
  assert.equal($$(el, "form.dialog .checkrow").length, 0);
  assert.equal($(el, 'form.dialog [data-role="putaway-done"]').hidden, false);
  await el._putAwayPhotos([new File(["x"], "a.jpg", { type: "image/jpeg" })]);
  revoked.length = 0;
  el._overlay.click(); // a tap beside the dialog does not drop the list
  assert.equal(el._overlay.hidden, false);
  el._closeDialog();
  assert.equal(revoked.length, 1);
  assert.deepEqual(sent, []);
  el.remove();
});

test("#442: what fails stays in the list, the rest is not booked twice", async () => {
  const { hass, el, sent, rowOf, role, book, done } = await open();
  hass.fail = "Vollmilch";
  role(rowOf("Yoghurt"), "check-maybe").click();
  book().click();
  await wait();
  await flush();
  assert.deepEqual($$(el, 'form.dialog [data-role="check-name"]').map((i) => i.value).sort(), ["Tüte", "Vollmilch"]);
  assert.match($(el, 'form.dialog [data-role="putaway-status"]').textContent, /kaputt.*Rest steht noch hier/);
  assert.equal(done(), null);
  hass.fail = null;
  sent.length = 0;
  book().click();
  await wait();
  await flush();
  assert.deepEqual(sent.filter((m) => m.type === `${D}/put_away`).map((m) => m.content), ["Vollmilch"]);
  assert.equal(sent[0].best_before_read, "2026-12-30", "untouched date: only offered later");
  el.remove();
});

test("#443: marks and zoom; several photos in one list", async () => {
  const { el, rowOf, role } = await open();
  const marks = () => $$(el, "form.dialog .photomark");
  assert.equal(marks().length, 2);
  assert.equal(marks()[0].style.left, "40%");
  role(rowOf("Vollmilch"), "check-show").click();
  assert.equal(marks().filter((m) => m.classList.contains("on")).length, 1);
  marks()[0].click();
  assert.ok(rowOf("Yoghurt").classList.contains("on"));
  $(el, 'form.dialog [data-role="photo-zoom-in"]').click();
  assert.equal($(el, "form.dialog .photoinner").style.width, "200%");
  await el._putAwayPhotos([new File(["x"], "b.jpg", { type: "image/jpeg" })]);
  assert.equal($$(el, "form.dialog .checkrow").length, 3);
  assert.equal($$(el, "form.dialog .photoview").length, 2);
  assert.equal(role(rowOf("Vollmilch"), "check-count").value, "4");
  assert.match(rowOf("Vollmilch").textContent, /auf mehreren Fotos/);
  el.remove();
});

test("#444: a barcode for exactly this row", async () => {
  const { el, sent, rowOf, role, book } = await open();
  el._classic._hasBarcodeScanner = () => true;
  let onCode = null;
  el._classic.scanBarcodeRaw = (fn) => (onCode = fn);
  await el._putAwayPhotos([new File(["x"], "b.jpg", { type: "image/jpeg" })]); // drawn again, now with a scanner
  role(rowOf("Yoghurt"), "check-scan").click();
  await onCode("4006381333931");
  const row = rowOf("Skyr Natur");
  assert.equal(role(row, "check-on").checked, true);
  assert.match(row.textContent, /per Strichcode/);
  role(rowOf("Vollmilch"), "check-on").click();
  sent.length = 0;
  book().click();
  await wait();
  await flush();
  assert.deepEqual(sent[0], { type: `${D}/put_away`, code: "4006381333931", packs: 2 });
  assert.deepEqual(sent.find((m) => m.type === `${D}/photo_learn`).corrections, [{ read: "Yoghurt", meant: "Skyr Natur" }]);
  el.remove();
});

test("#442/#445: put away right away as before when the household chose it; renaming is remembered", async () => {
  const { el, sent } = await open({ ...ANSWER, direct: true });
  assert.deepEqual(sent.map((m) => m.content), ["Vollmilch", "Vollmilch"]);
  assert.equal($$(el, "form.dialog .checkrow").length, 0);
  const row = $$(el, "form.dialog .putrow.unknown")[0];
  row.querySelector('[data-role="row-rename"]').click();
  row.querySelector('[data-role="row-name"], .rowrename input').value = "Skyr";
  row.querySelector('[data-role="row-rename-save"]').click();
  await flush();
  assert.deepEqual(sent.find((m) => m.type === `${D}/photo_learn`), { type: `${D}/photo_learn`, corrections: [{ read: "Yoghurt", meant: "Skyr" }] });
  el.remove();
});

test("#445: More → photo recognition", async () => {
  const { el, sent } = await open();
  await el.openPhotoMemory();
  const form = $(el, "form.dialog");
  assert.match(form.textContent, /📸 Yoghurt → Skyr/);
  assert.match(form.textContent, /Tüte \(2×\)/);
  form.querySelector('[data-role="photo-forget"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/photo_forget`, read: "Yoghurt", source: "photo" });
  form.querySelector('[data-role="photo-direct"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/photo_direct`, on: true });
  el.remove();
  const other = await open(ANSWER, { admin: false });
  await other.el.openPhotoMemory();
  assert.equal($(other.el, 'form.dialog [data-role="photo-direct"]').disabled, true);
  other.el.remove();
});

test("#446: which entry of the list a name fulfils", () => {
  const list = [{ name: "Milch" }, { name: "Rote Linsen" }, { name: "Ei" }];
  assert.equal(listEntry("Fettarme Milch", list), "Milch");
  assert.equal(listEntry("Hafermilch 1 l", list), "Milch");
  assert.equal(listEntry("Brei", list), null);
  assert.equal(listEntry("rote  linsen", list), "Rote Linsen");
});

test("#445: a changed name on the receipt is remembered for its line", async () => {
  const { hass, el, sent } = await open();
  const base = hass.callWS;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/put_away_plan`) return { items: msg.items.map(() => ({ kind: "pack" })) };
    if (msg.type === `${D}/receipt_add`) return { added: [], created: [{ device_id: "x" }] };
    return base(msg);
  };
  await el.openPlacedCreate([{ name: "Haferdrink", line: "HAFERDR. 1L", count: 1 }, { name: "Skyr", read: "Quark", corrected: true, count: 1 }], { receipt: true });
  assert.match($(el, "form.dialog").textContent, /aus eurer Korrektur \(gelesen: Quark\)/);
  $(el, 'form.dialog [data-f="placed-name"]').value = "Hafermilch";
  await el._submit();
  assert.deepEqual(sent.filter((m) => m.type === `${D}/photo_learn`), [{ type: `${D}/photo_learn`, corrections: [{ read: "HAFERDR. 1L", meant: "Hafermilch", source: "receipt" }] }]);
  el.remove();
});
