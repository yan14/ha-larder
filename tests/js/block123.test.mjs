// Block 123 (7.38, #267): own fields – define, fill in at the product, search and filter; without fields nothing changes
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";
import { fieldHit, fieldsFit, valuesOf } from "../../custom_components/larder/frontend/larder-dashboard-fields.js";

const DATA = () => ({
  fields: [{ id: "a", name: "Bio", type: "bool" }, { id: "b", name: "Herkunft", type: "choice", options: ["Regional", "Italien"] }, { id: "c", name: "Notiz", type: "text" }],
  values: {
    "süsskartoffel": { name: "Süßkartoffel", values: { a: true, b: "Regional" } },
    penne: { name: "Penne", values: { a: false, b: "Italien", c: "vom Markt" } },
  },
});
const product = (name) => ({ key: name.toLowerCase(), name, count: 1, min: 0, places: [], packs: 1 });

async function world({ data = DATA(), admin = true, fail = {} } = {}) {
  const hass = makeHass(DOSES, { admin });
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    hass.sent.push(msg);
    if (fail[msg.type] && !msg.force) throw Object.assign(new Error("x"), { code: fail[msg.type] });
    if (msg.type === "larder/fields_import") return { ...data, result: { fields: 1, values: 2, kept: 0, skipped: 0 } };
    if (/^larder\/field/.test(msg.type)) return data;
    if (msg.type === "larder/stock") return { products: ["Penne", "Reis", "Süßkartoffel"].map(product), groups: [], shopping_list: true };
    if (msg.type === "larder/product_history") return { name: msg.content, records: [], summary: { count: 0 }, product: product(msg.content) };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  return { el, hass };
}
const role = (el, r) => $(el, `[data-role="${r}"]`);
const names = (el) => $$(el, '.stocklist [data-role="stock-product"]').map((n) => n.textContent);
const stock = async (el) => {
  el.setView("stock");
  await flush();
  await flush();
};
const choose = (select, value) => {
  select.value = value;
  select.dispatchEvent(new Event("change"));
};

test("values, search and filter", () => {
  const data = DATA();
  assert.deepEqual(valuesOf(data, " SÜßKARTOFFEL "), { a: true, b: "Regional" });
  assert.deepEqual(valuesOf(null, "Penne"), {});
  assert.equal(fieldHit(data, "Süßkartoffel", "bio"), "Bio");
  assert.equal(fieldHit(data, "Penne", "bio"), null); // "no" is no hit
  assert.equal(fieldHit(data, "Penne", "markt"), "Notiz: vom Markt");
  assert.equal(fieldHit(data, "Penne", " "), null);
  assert.ok(fieldsFit(data, "Penne", { a: "false", b: "italien" }));
  assert.ok(!fieldsFit(data, "Reis", { a: "false" }));
  assert.ok(fieldsFit(data, "Reis", { a: "\u0000", gone: "x" }));
});

test("without own fields nothing is to be seen", async () => {
  const { el } = await world({ data: { fields: [], values: {} } });
  await stock(el);
  assert.deepEqual(names(el), ["Penne", "Reis", "Süßkartoffel"]);
  assert.equal(role(el, "field-filter"), null);
  assert.equal(role(el, "own-fields"), null);
  await el.openProduct("Penne");
  assert.equal(role(el, "field-inputs"), null);
});

test("an older backend without the command does not disturb", async () => {
  const { el } = await world({ fail: { "larder/fields": "unknown_command" } });
  await stock(el);
  assert.deepEqual(names(el), ["Penne", "Reis", "Süßkartoffel"]);
});

test("the stock view shows, filters and searches", async () => {
  const { el } = await world();
  await stock(el);
  assert.deepEqual($$(el, '[data-role="own-fields"]').map((n) => n.textContent), ["Bio: Nein · Herkunft: Italien · Notiz: vom Markt", "Bio · Herkunft: Regional"]);
  const filter = (id) => $(el, `[data-role="field-filter"] [data-field="${id}"]`);
  assert.equal(role(el, "field-filter-reset").hidden, true);
  choose(filter("a"), "true");
  assert.deepEqual(names(el), ["Süßkartoffel"]);
  choose(filter("b"), "Italien");
  assert.deepEqual(names(el), []);
  assert.match($(el, "main > .note:last-child").textContent, /Filter/);
  role(el, "field-filter-reset").click();
  assert.deepEqual(names(el), ["Penne", "Reis", "Süßkartoffel"]);
  choose(filter("a"), "\u0000");
  assert.deepEqual(names(el), ["Reis"]);
  choose(filter("a"), "");
  const search = role(el, "stock-search");
  search.value = "regio";
  search.dispatchEvent(new Event("input"));
  assert.deepEqual(names(el), ["Süßkartoffel"]);
});

test("fill in at the product", async () => {
  const { el, hass } = await world();
  await el.openProduct("Penne");
  const input = (id) => $(el, `[data-f="field-${id}"]`);
  assert.deepEqual(["a", "b", "c"].map((id) => input(id).value), ["false", "Italien", "vom Markt"]);
  choose(input("a"), "true");
  await flush();
  choose(input("b"), "");
  await flush();
  assert.deepEqual(hass.sent.filter((m) => m.type === "larder/field_value").map((m) => [m.content, m.field_id, m.value]), [["Penne", "a", true], ["Penne", "b", null]]);
  assert.ok(role(el, "fields-manage"));
  assert.match($(el, "h2 + div").textContent, /^Bio: Nein · Herkunft/); // right below the name
});

test("a member fills in but does not manage; a refused value goes back", async () => {
  const { el } = await world({ admin: false, fail: { "larder/field_value": "not_found" } });
  await el.openProduct("Penne");
  assert.equal(role(el, "fields-manage"), null);
  const input = $(el, '[data-f="field-c"]');
  choose(input, "neu");
  await flush();
  assert.equal(input.value, "vom Markt");
  await el.openFields();
  assert.equal(role(el, "field-list"), null);
});

test("define: a new choice, a renamed choice, and a warning before something is lost", async () => {
  const { el, hass } = await world({ fail: { "larder/field_remove": "in_use" } });
  await el.openFields();
  assert.match(role(el, "field-list").textContent, /Bio.*bei 2 Produkten/);
  role(el, "field-add").click();
  assert.equal(role(el, "field-options").hidden, true);
  $(el, '[data-f="field-name"]').value = "Lagerung";
  choose($(el, '[data-f="field-kind"]'), "choice");
  assert.equal(role(el, "field-options").hidden, false);
  $$(el, '[data-role="field-options"] input')[0].value = "dunkel";
  await el._submit();
  assert.deepEqual(hass.sent.filter((m) => m.type === "larder/field_save").pop(), { type: "larder/field_save", name: "Lagerung", kind: "choice", options: [{ name: "dunkel" }] });
  $$(el, '[data-role="field-edit"]')[1].click();
  $$(el, '[data-role="field-options"] input')[0].value = "Aus der Region";
  await el._submit();
  assert.deepEqual(hass.sent.filter((m) => m.type === "larder/field_save").pop().options, [{ name: "Aus der Region", was: "Regional" }, { name: "Italien", was: "Italien" }]);
  $$(el, '[data-role="field-edit"]')[0].click();
  role(el, "field-remove").click();
  await flush();
  assert.match($(el, ".error").textContent, /2 Produkten.*verloren/);
  role(el, "field-force").click();
  await flush();
  assert.equal(hass.sent.filter((m) => m.type === "larder/field_remove").pop().force, true);
  assert.ok(role(el, "field-list"));
});

test("read a file", async () => {
  const { el, hass } = await world();
  await el.openFields();
  const file = $(el, '[data-f="fields-file"]');
  Object.defineProperty(file, "files", { value: [{ text: async () => "nope" }], configurable: true });
  file.dispatchEvent(new Event("change"));
  await flush();
  assert.match(role(el, "fields-status").textContent, /keine Datei/);
  Object.defineProperty(file, "files", { value: [{ text: async () => '{"kind":"fields"}' }], configurable: true });
  file.dispatchEvent(new Event("change"));
  await flush();
  await flush();
  assert.match(role(el, "fields-status").textContent, /1 Feld, 2 Angaben/);
  assert.equal(hass.sent.filter((m) => m.type === "larder/fields_import").length, 1);
});

test("the search in the header finds by a field", async () => {
  const { el } = await world();
  const content = el._rows().find((r) => r.content).content;
  el._takeFields({ fields: DATA().fields, values: { [content.toLowerCase()]: { name: content, values: { b: "Italien" } } } });
  assert.deepEqual(el.searchMatches("italien").map((m) => [m.name, m.via]), [[content, "Herkunft: Italien"]]);
});
