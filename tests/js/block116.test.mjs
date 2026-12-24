// Block 116 (7.31): the own barcode list and what a barcode remembers
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, D, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
import { rememberedText } from "../../custom_components/larder/frontend/larder-dashboard-barcodes.js";

const CODE = "4000000000006";
const LIST = {
  total: 2, own: 1, imported: 1, found: 2, take_over: 3, double: [{ ean: "4000000000013", names: ["Lemon", "Orange"] }],
  items: [
    { ean: CODE, name: "Mint", brand: "Example", pack_grams: 200, tare: 35, list: "own", in_stock: 2 },
    { ean: "036000291452", name: "Cola", list: "imported", in_stock: 0 },
  ],
};
const PREVIEW = {
  new: 1, sample: [{ ean: "4000000000020", name: "Grape", pack_grams: 50 }], known: 4, conflict_count: 2, problem_count: 1,
  conflicts: [
    { ean: CODE, list: "own", have: { name: "Mint" }, file: { name: "Lemon", pack_grams: 50 } },
    { ean: "036000291452", list: "imported", have: { name: "Cola" }, file: { name: "Water" } },
  ],
  problems: [{ line: 7, ean: "123", name: "X", reason: "ean" }],
};

async function open(answers = {}, admin = true) {
  const hass = makeHass(DOSES, { admin });
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    const type = msg.type.replace(`${D}/`, "");
    if (type.startsWith("barcode") || answers[type]) sent.push(msg);
    if (type in answers) {
      if (answers[type] instanceof Error) throw answers[type];
      return answers[type];
    }
    if (type === "auth/sign_path") return { path: `${msg.path}?signed` };
    if (type === "barcodes") return LIST;
    if (type === "barcodes_preview") return PREVIEW;
    if (type === "barcodes_import") return { added: 1, changed: 1, kept: 1, known: 4, problems: 1 };
    if (type === "barcodes_take_over") return { added: 3 };
    if (type === "barcode_set" || type === "barcode_remove") return { ok: true };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  return { el, sent };
}

test("Barcode list: in the menu for administrators, entries, take over, doubles, export", async () => {
  const { el, sent } = await open();
  go(el, "more");
  await flush();
  $(el, '[data-role="menu-barcodes"]').click();
  await flush();
  const rows = $$(el, '[data-role="barcode-row"]');
  assert.equal(rows.length, 2);
  assert.match(rows[0].textContent, /Example · Mint · 200 g.*4000000000006 · leer 35 g · 2 im Vorrat/);
  assert.match(rows[1].textContent, /Cola.*036000291452 · importiert/);
  assert.match($(el, '[data-role="barcode-double"]').textContent, /Lemon \/ Orange/);
  assert.match($(el, '[data-role="barcode-export"]').href, /export\/barcodes\.csv/);
  $(el, '[data-role="barcode-take-over"]').click();
  await flush();
  assert.ok(sent.some((m) => m.type.endsWith("barcodes_take_over")));
  assert.match($(el, '[data-role="barcode-status"]').textContent, /3 Barcodes übernommen/);
  const other = await open({}, false);
  go(other.el, "more");
  await flush();
  assert.equal($(other.el, '[data-role="menu-barcodes"]'), null);
});

test("Barcode list: correct, enter, delete", async () => {
  const { el, sent } = await open();
  await el.openBarcodes();
  $(el, '[data-role="barcode-row"]').click();
  assert.equal($(el, '[data-f="barcode-ean"]').readOnly, true);
  $(el, '[data-f="barcode-grams"]').value = "62,5";
  await el._submit();
  assert.deepEqual(sent.find((m) => m.type.endsWith("barcode_set")), { type: `${D}/barcode_set`, ean: CODE, name: "Mint", brand: "Example", pack_grams: 62.5, tare: 35 });
  $(el, '[data-role="barcode-row"]').click();
  $(el, '[data-role="barcode-remove"]').click();
  await flush();
  assert.equal(sent.find((m) => m.type.endsWith("barcode_remove")).ean, CODE);
  const wrong = await open({ barcode_set: Object.assign(new Error("x"), { code: "invalid_code" }) });
  await wrong.el.openBarcodes();
  $(wrong.el, '[data-role="barcode-add"]').click();
  $(wrong.el, '[data-f="barcode-ean"]').value = "4000000000007";
  $(wrong.el, '[data-f="barcode-name"]').value = "X";
  await wrong.el._submit();
  assert.match($(wrong.el, ".error").textContent, /kein gültiger Barcode/);
});

test("Import: preview first, a contradiction is decided by the user, a wrong file is named", async () => {
  const { el, sent } = await open();
  await el.openBarcodes();
  const status = $(el, '[data-role="barcode-status"]');
  await el._previewBarcodes("ean,name\n…", status);
  assert.match($(el, '[data-role="barcode-preview"]').textContent, /1 neu · 4 schon bekannt · 2 widersprechen · 1 nicht lesbar/);
  assert.ok(!sent.some((m) => m.type.endsWith("barcodes_import")));
  const boxes = $$(el, '[data-role="barcode-conflict"]');
  assert.ok(boxes.every((b) => !b.checked));
  boxes[1].checked = true;
  await el._submit();
  assert.deepEqual(sent.find((m) => m.type.endsWith("barcodes_import")).replace, ["036000291452"]);
  assert.match($(el, '[data-role="barcode-status"]').textContent, /1 neu · 1 geändert · 1 unverändert gelassen/);
  const bad = await open({ barcodes_preview: Object.assign(new Error("x"), { code: "invalid_file" }) });
  await bad.el.openBarcodes();
  const line = $(bad.el, '[data-role="barcode-status"]');
  await bad.el._previewBarcodes("x", line);
  assert.match(line.textContent, /keine Barcode-Liste/);
});

const MEMORY = { list: "own", net: 200, unit: "g", counted: "g", tare: 35, kind: "pack" };

test("Bought again: size, unit and empty weight are there, in the scan and in the list after scanning", async () => {
  assert.equal(rememberedText({ language: "de" }, MEMORY), "💾 gemerkt: 200 g · leer 35 g");
  assert.equal(rememberedText({ language: "de" }, { kind: "pack" }), "");
  const { el } = await open();
  el.openItemsDialog("pack", { rows: [{ content: "Mint", quantity: 1, product: { ean: CODE }, remembered: MEMORY }] });
  assert.equal($(el, '[data-i="unit"]').value, "grams");
  assert.equal($(el, '[data-i="packSize"]').value, "200");
  assert.match($(el, '[data-role="item-remembered"]').textContent, /200 g/);

  const away = await open({
    put_away_plan: { items: [{ name: "Mint", kind: "pack", area_id: null, compartment: "", reason: "before", remembered: MEMORY }] },
    create_items: { items: [{ device_id: "new1", cc: "X1", name: "Packung 1" }] },
  });
  await away.el.openPlacedCreate([{ name: "Mint", code: CODE, count: 2, product: { ean: CODE } }]);
  assert.equal(away.sent.find((m) => m.type.endsWith("put_away_plan")).items[0].ean, CODE);
  assert.match($(away.el, '[data-role="placed-remembered"]').textContent, /leer 35 g/);
  await away.el._submit();
  await flush();
  const item = away.sent.find((m) => m.type.endsWith("create_items")).items[0];
  assert.deepEqual([item.quantity, item.unit, item.remembered], [2, "pieces", true]);
  assert.ok(dom);
});
