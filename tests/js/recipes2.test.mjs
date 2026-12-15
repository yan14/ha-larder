// 7.9 (Block 94, #389, #399, #400, #401): recipe search, text import, share, print.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, D, dom, makeHass, mount, go, flush, $, $$ } from "./dashboard-setup.mjs";

const mod = await import("../../custom_components/larder/frontend/larder-dashboard-recipes2.js");

const RECIPES = () => [
  { id: "r1", title: "Lasagne", ingredients: ["500 g Hackfleisch", "Lasagneplatten"], steps: ["Schichten und backen"], source: "manual", tags: ["Ofen"] },
  { id: "r2", title: "Kartoffelsuppe", ingredients: ["1 kg Kartoffeln", "Für die Einlage:", "2 Würstchen"], steps: ["Kochen"], source: "link", url: "https://x.de/s", minutes: 40 },
  { id: "r3", title: "Pfannkuchen", ingredients: ["200 g Mehl", "3 Eier"], steps: [], source: "manual", tags: ["Kinder"] },
];

function recipeHass(opts = {}) {
  const hass = makeHass(DOSES, { recipes: RECIPES(), ...opts });
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    const { request_id: _id, ...clean } = msg;
    if (msg.type === `${D}/recipe_from_text`) {
      hass.sent.push(clean);
      if (clean.text.includes("nichts")) throw Object.assign(new Error("no"), { code: "no_recipe" });
      return { recipe: { title: "Omas Kuchen", ingredients: ["250 g Mehl"], steps: ["Backen"], servings: 8, source: "text" } };
    }
    if (msg.type === "auth/sign_path") {
      hass.sent.push(clean);
      return { path: `${clean.path}&authSig=x` };
    }
    return base(msg);
  };
  return hass;
}

test("matching: typos, endings, ingredients and tags", () => {
  const ids = (q) => mod.recipeMatches(RECIPES(), q).map((m) => m.recipe.id);
  assert.deepEqual(ids("Lasange"), ["r1"]);
  assert.deepEqual(ids("kartoffel"), ["r2"]);
  assert.deepEqual(ids("eier"), ["r3"]);
  assert.deepEqual(ids("kinder"), ["r3"]);
  assert.deepEqual(ids("mehl kinder"), ["r3"]);
  assert.deepEqual(ids("Hackfleisch"), ["r1"]);
  assert.deepEqual(ids("xyz"), []);
  assert.equal(mod.recipeMatches(RECIPES(), "kartoffel")[0].where, "title");
  assert.equal(mod.recipeMatches(RECIPES(), "würstchen")[0].where, "ingredients");
  assert.equal(mod.distance("lasange", "lasagne"), 1);
});

test("share text: servings, sections, steps, source", () => {
  const t = mod.recipes2Texts({ language: "de" });
  const text = mod.recipeText(RECIPES()[1], t, { servings: 4 });
  assert.match(text, /^Kartoffelsuppe\nFür 4 Personen · 40 Min\.\n\nZutaten:\n• 1 kg Kartoffeln\n\nFür die Einlage:\n• 2 Würstchen\n\nZubereitung:\n1\. Kochen\n\nQuelle: https:\/\/x\.de\/s$/);
});

test("filter field above the book and recipes in the 🔍 search", async () => {
  const hass = recipeHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  const input = $(el, '[data-role="recipe-filter"]');
  assert.ok(input);
  input.value = "Lasange";
  input.dispatchEvent(new dom.window.Event("input"));
  await flush();
  assert.deepEqual($$(el, "main .recipe h3").map((h) => h.firstChild.textContent), ["Lasagne"]);
  assert.equal(el.shadowRoot.activeElement, $(el, '[data-role="recipe-filter"]'));
  input.value = "";
  input.dispatchEvent(new dom.window.Event("input"));
  await flush();
  assert.equal($$(el, "main .recipe").length, 3);
  // the search in the header
  el.openSearch("Kartofel");
  await flush();
  const rows = $$(el, '[data-role="search-recipe"]');
  assert.equal(rows.length, 1);
  assert.match(rows[0].textContent, /Kartoffelsuppe/);
  rows[0].click();
  await flush();
  assert.equal(el._openRecipe, "r2");
  assert.ok($(el, 'main .recipe[data-id="r2"] .body'));
});

test("📋 text: split, error, AI only with an AI task", async () => {
  const hass = recipeHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, '[data-role="recipe-text"]').click();
  let form = $(el, "form.dialog");
  form.querySelector('[data-f="recipe-text"]').value = "da steht nichts";
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  assert.match(form.querySelector('[role="status"]').textContent, /kein Rezept/);
  form.querySelector('[data-f="recipe-text"]').value = "Omas Kuchen\n250 g Mehl";
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/recipe_from_text`, text: "Omas Kuchen\n250 g Mehl" });
  form = $(el, "form.dialog");
  assert.equal(form.querySelector('[data-f="title"]').value, "Omas Kuchen");
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  const saved = hass.wsCalls.filter((m) => m.type === `${D}/recipe_save`).at(-1);
  assert.equal(saved.source, "text");
});

test("📤 share and 🖨 print in a recipe, a whole cookbook", async () => {
  const hass = recipeHass({ admin: false });
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, 'main .recipe[data-id="r2"] h3').click();
  await flush();
  $(el, 'main .recipe[data-id="r2"] [data-role="recipe-share"]').click();
  const area = $(el, 'form.dialog [data-f="recipe-share-text"]');
  assert.match(area.value, /^Kartoffelsuppe/);
  assert.match(area.value, /Quelle: https:\/\/x\.de\/s/);
  $(el, 'form.dialog .cancel').click();
  $(el, 'main .recipe[data-id="r2"] [data-role="recipe-print"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: "auth/sign_path", path: `/api/${D}/recipe.html?id=r2`, expires: 300 });
  const link = $(el, '[data-role="recipe-print-open"]');
  assert.equal(link.hidden, false);
  const qr = $(el, 'form.dialog [data-f="print-qr"]');
  qr.checked = true;
  qr.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.equal(hass.sent.at(-1).path, `/api/${D}/recipe.html?id=r2&qr=1`);
  // a cookbook
  el._cookbooks = [{ id: "c1", name: "Winter", kind: "picked", recipe_ids: ["r2"] }];
  el._cookbook = "c1";
  el._sig = "";
  el._update();
  await flush();
  $(el, '[data-role="cookbook-print"]').click();
  await flush();
  assert.equal(hass.sent.at(-1).path, `/api/${D}/recipe.html?cookbook=c1&qr=1`);
});

test("the QR code of a printed recipe opens it", async () => {
  dom.window.history.pushState(null, "", "/larder?view=recipes&recipe=r3");
  const hass = recipeHass();
  const el = mount(hass);
  await flush();
  await flush();
  assert.equal(el._view, "recipes");
  assert.equal(el._openRecipe, "r3");
  assert.equal(dom.window.location.search, "");
});
