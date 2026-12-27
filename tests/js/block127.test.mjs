// Block 127 (7.42, #496): animals, checks on the shopping list and while putting away, amounts, ingredients
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";
import { setPets } from "../../custom_components/larder/frontend/larder-dashboard-pets.js";
import { checkText } from "../../custom_components/larder/frontend/larder-dashboard-petfood.js";

const MIMI = { id: "a1", name: "<b>Mimi</b>", kind: "cat", avoid: ["chicken", "Lupine"] };
const HIT = { id: "a1", name: "<b>Mimi</b>", level: "contains", terms: ["chicken"] };
const role = (el, r) => $(el, `[data-role="${r}"]`);
const f = (el, name) => $(el, `[data-f="${name}"]`);
const plain = (node) => node.textContent.replace(/\u00a0|\u202f/g, " ");
const change = async (input, value) => {
  input.value = value;
  input.dispatchEvent(new Event("change"));
  await flush();
};

async function world({ on = true, product = {}, pets = {}, check = () => [], fail } = {}) {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    if (/larder\/(pet|opened_after)/.test(msg.type)) hass.sent.push({ ...msg });
    if (msg.type === fail) throw Object.assign(new Error("x"), { code: "exists" });
    if (msg.type === "larder/settings") return { ...((await base(msg)) || {}), ...(on ? { pets: { pattern: "katzen", own: {} } } : {}) };
    if (msg.type === "larder/pets") return { animals: [MIMI], avoid: ["chicken", "beef"], products: [], cost: null, ...pets };
    if (msg.type === "larder/pet_check") return { items: msg.items.map((i) => check(i.content)) };
    if (msg.type === "larder/pet_product" || msg.type === "larder/pet_product_save" || msg.type === "larder/pet_lookup") return { food: "wet", amounts: {}, animals: [MIMI], checks: [HIT], code: true, opened_default: 2, found: false, ...product };
    if (msg.type.startsWith("larder/pet_") || msg.type === "larder/opened_after") return {};
    return base(msg);
  };
  setPets(on ? { pattern: "katzen", own: {} } : null);
  const el = mount(hass);
  await flush();
  setPets(on ? { pattern: "katzen", own: {} } : null);
  return { el, hass };
}
const section = async (el, name = "Katzenfutter") => {
  const box = el.petFoodSection({ name, kind: "household" });
  if (box) el._form.replaceChildren(box);
  await flush();
  return box;
};

test("a check never says that something fits", () => {
  const de = { language: "de" };
  assert.equal(checkText(de, HIT), "🚫 <b>Mimi</b>: enthält Huhn");
  assert.equal(checkText(de, { ...HIT, level: "unknown" }), "❔ <b>Mimi</b>: Zutaten unbekannt");
  assert.equal(checkText(de, { ...HIT, level: "not_listed", terms: ["Lupine", "beef"] }), "<b>Mimi</b>: Lupine, Rind steht nicht in den Zutaten");
  assert.match(checkText({ language: "en" }, { ...HIT, level: "unclear" }), /chicken not ruled out/);
});

test("the shopping list warns; what is not in the ingredients stays quiet", async () => {
  const { el, hass } = await world({ check: (c) => (c === "Katzenfutter" ? [HIT, { ...HIT, level: "not_listed" }] : []) });
  await el.loadShopPets({ items: [{ summary: "Katzenfutter (Whiskas, 400 g)" }, { summary: "Milch" }] }, (s) => s.split(" (")[0]);
  assert.deepEqual(hass.sent.at(-1).items.map((i) => i.content), ["Katzenfutter", "Milch"]);
  const lines = el.shopPetLines("Katzenfutter");
  assert.equal(lines.length, 1);
  assert.ok(lines[0].classList.contains("contains"));
  assert.equal(lines[0].querySelector("b"), null);
  assert.deepEqual(el.shopPetLines("Milch"), []);
  const off = await world({ on: false });
  await off.el.loadShopPets({ items: [{ summary: "Katzenfutter" }] }, (s) => s);
  assert.equal(off.hass.sent.length, 0);
  const lost = await world({ fail: "larder/pet_check" });
  await lost.el.loadShopPets({ items: [{ summary: "Katzenfutter" }] }, (s) => s);
  assert.deepEqual(lost.el.shopPetLines("Katzenfutter"), []);
});

test("the dialog for new items warns while typing, and takes it back", async () => {
  const { el } = await world({ check: (c) => (/Huhn/.test(c) ? [HIT] : []) });
  el.openItemsDialog("household", { pets: true });
  const content = $(el, '[data-i="content"]');
  const type = async (value) => {
    content.value = value;
    content.dispatchEvent(new Event("input"));
    await new Promise((r) => setTimeout(r, 430));
    await flush();
  };
  await type("Katzenfutter Huhn");
  assert.match(role(el, "pet-check").textContent, /enthält Huhn/);
  await type("Katzenfutter Lachs");
  assert.equal(role(el, "pet-check"), null);
});

test("animals: list, add with own words, errors in words, delete only after asking", async () => {
  const { el, hass } = await world({ fail: "larder/pet_animal_save" });
  await el.openPets();
  assert.match(role(el, "pet-edit").textContent, /<b>Mimi<\/b>kein: Huhn, Lupine/);
  role(el, "pet-edit").click();
  assert.deepEqual($$(el, '[data-role="pet-avoid"] input:checked').map((b) => b.value), ["chicken"]);
  assert.equal(f(el, "pet-own").value, "Lupine");
  f(el, "pet-own").value = "Lupine, Erbsen ,";
  await el._submit();
  assert.deepEqual(hass.sent.at(-1).avoid, ["chicken", "Lupine", "Erbsen"]);
  assert.equal(hass.sent.at(-1).animal_id, "a1");
  assert.match($(el, ".error").textContent, /gibt es schon/);
  role(el, "pet-delete").click();
  assert.ok(!hass.sent.some((m) => m.type === "larder/pet_animal_delete"));
  role(el, "pet-delete-yes").click();
  await flush();
  assert.ok(hass.sent.some((m) => m.type === "larder/pet_animal_delete" && m.animal_id === "a1"));
});

test("how long the food lasts and what it costs", async () => {
  const amounts = { a1: { amount: 1, unit: "pcs" } };
  const { el } = await world({ pets: { products: [
    { name: "Nassfutter", count: 5, days: 5, amounts, checks: [] }, { name: "Leer", count: 0, days: 0, amounts, checks: [] },
    { name: "Ohne Größe", count: 2, days: null, missing: "size", amounts, checks: [] }, { name: "Still", count: 1, checks: [] },
  ], cost: { total: 30.4, animals: { a1: 30.4 }, unpriced: ["Leer"] } } });
  await el.openPets();
  const rows = $$(el, '[data-role="pet-reach"] li').map(plain);
  assert.deepEqual(rows, ["Nassfutterreicht noch 5 Tage", "Leernichts mehr da", "Ohne GrößePackungsgröße fehlt"]);
  assert.match(plain(role(el, "pet-cost")), /etwa 30,40 € im Monat\.Ohne Preis und nicht mitgerechnet: Leer/);
});

test("product view: checks, amounts, days after opening", async () => {
  const { el, hass } = await world();
  assert.equal(await section(el, "Spülmittel"), null);
  const box = await section(el);
  assert.match(role(el, "pet-check").textContent, /enthält Huhn/);
  await change(f(el, "pet-amount"), "85,5");
  assert.deepEqual(hass.sent.at(-1).amounts, { a1: { amount: 85.5, unit: "g" } });
  assert.equal(f(el, "pet-opened").placeholder, "2");
  await change(f(el, "pet-opened"), "3");
  assert.deepEqual(hass.sent.at(-1), { type: "larder/opened_after", content: "Katzenfutter", days: 3, source: "label" });
  await change(f(el, "pet-food-kind"), "none");
  assert.equal(hass.sent.at(-1).food, "none");
  assert.ok(box.isConnected);
});

test("ingredients: read from the photo, kept only with Save", async () => {
  const { el, hass } = await world({ product: { food: null, opened_default: null } });
  el._canGenerate = () => true;
  hass.fetchWithAuth = async () => ({ ok: true, json: async () => ({ ingredients: "Huhn 20 %", food: "dry", opened_days: 21, analysis: { protein: 8.5 } }) });
  await section(el);
  const file = f(el, "pet-photo");
  Object.defineProperty(file, "files", { value: [new File(["x"], "a.jpg", { type: "text/plain" })] });
  Object.defineProperty(file, "value", { value: "", writable: true });
  file.dispatchEvent(new Event("change"));
  await flush();
  await flush();
  assert.equal(f(el, "pet-ingredients").value, "Huhn 20 %");
  assert.ok(!hass.sent.some((m) => m.type === "larder/pet_product_save"));
  role(el, "pet-label-save").click();
  await flush();
  const { id, ...saved } = hass.sent.at(-1);
  assert.deepEqual(saved, { type: "larder/pet_product_save", content: "Katzenfutter", ingredients: "Huhn 20 %", source: "photo", feed_type: null, food: "dry", analysis: { protein: 8.5 } });
  assert.ok(hass.sent.some((m) => m.type === "larder/opened_after" && m.days === 21));
  role(el, "pet-lookup").click();
  await flush();
  assert.match(role(el, "pet-status").textContent, /stehen keine Zutaten/);
});
