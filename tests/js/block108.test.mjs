// Block 108 (7.20): product groups on one page, translate a recipe.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, D, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const { guessLanguage, languageName } = await import("../../custom_components/larder/frontend/larder-dashboard-translate.js");
const PRODUCTS = ["Vollmilch", "Kokosmilch", "Penne"].map((name) => ({ key: name.toLowerCase(), name, count: 2, min: 0, places: [] }));
const page = (extra = {}) => ({
  groups: [{ key: "käse", name: "Käse", count: 3, min: 2, members: [{ name: "Gouda", count: 2 }, { name: "Käse", count: 1, fixed: true }], absent: ["feta"], elsewhere: 0 }],
  products: [{ name: "Gouda", group: "Käse" }, { name: "Käse", group: "Käse" }, ...PRODUCTS.map((p) => ({ name: p.name, group: null }))],
  suggestions: [{ key: "milch", group: "Milch", members: ["Kokosmilch", "Vollmilch"], exists: false }],
  declined: [{ key: "saft", group: "saft" }, { key: "milch|sojamilch", group: "milch", product: "sojamilch" }],
  ai: true,
  ...extra,
});

function setup(options = {}) {
  const hass = makeHass(DOSES, options);
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    if (msg.type.startsWith(`${D}/groups_`)) {
      const { request_id, ...rest } = msg;
      sent.push(rest);
      if (msg.type === `${D}/groups_suggest_ai`) return { suggestions: [{ key: "ai:nudeln", group: "Nudeln", members: ["Penne", "Vollmilch"], ai: true }] };
      if (msg.type === `${D}/groups_change`) return page({ undo: "u1", ...(msg.key ? { suggestions: [] } : {}) });
      return page(options.page);
    }
    if (msg.type === `${D}/stock`) return { products: PRODUCTS, groups: [{ key: "käse", name: "Käse", count: 3, min: 2, members: [] }], shopping_list: true, value: 0, valued: 0 };
    return base(msg);
  };
  return { hass, sent };
}
const role = (el, name) => $(el, `form.dialog [data-role="${name}"]`);

test("#447/#448: groups with products, dissolve asks because of the minimum, undo", async () => {
  const { hass, sent } = setup();
  const el = mount(hass);
  await flush();
  await el.openGroups();
  const card = () => $(el, 'form.dialog .groupcard[data-group="käse"]');
  assert.match(card().textContent, /3 Produkte · 3 im Bestand · Mindestbestand 2/);
  assert.equal(card().querySelectorAll('[data-role="group-remove"]').length, 2); // not for the one named like the group
  card().querySelector('[data-role="group-dissolve"]').click();
  assert.equal(sent.length, 1, "asks first");
  assert.match(card().textContent, /Der Mindestbestand der Gruppe \(2\) fällt damit weg/);
  card().querySelector('[data-role="group-dissolve-yes"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/groups_change`, action: "dissolve", group: "Käse" });
  role(el, "groups-undo").click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/groups_undo`, undo: "u1" });
  // rename, take out, add
  card().querySelector('[data-role="group-rename"]').click();
  card().querySelector('[data-role="group-new-name"]').value = "Hartkäse";
  card().querySelector('[data-role="group-rename-save"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/groups_change`, action: "rename", group: "Käse", name: "Hartkäse" });
  card().querySelector('[data-role="group-remove"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/groups_change`, action: "assign", group: null, members: ["Gouda"] });
  card().querySelector('[data-role="group-add"]').click();
  const input = card().querySelector('[data-role="group-add-name"]');
  input.value = "Penne";
  input.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/groups_change`, action: "assign", group: "Käse", members: ["Penne"] });
  el.remove();
});

test("#449/#450/#452: change a suggestion, ask the AI, bring back a declined one", async () => {
  const { hass, sent } = setup();
  const el = mount(hass);
  await flush();
  await el.openGroups();
  role(el, "groups-ai").click();
  await flush();
  assert.equal($$(el, "form.dialog .suggestion").length, 2);
  const milk = $(el, 'form.dialog .suggestion[data-key="milch"]');
  milk.querySelector('input[value="Kokosmilch"]').click();
  const name = milk.querySelector('[data-role="suggest-name"]');
  name.value = "Kuhmilch";
  name.dispatchEvent(new dom.window.Event("input"));
  milk.querySelector('[data-role="suggest-yes"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/groups_change`, action: "accept", key: "milch", group: "Kuhmilch", members: ["Vollmilch"], left_out: ["Kokosmilch"] });
  $(el, 'form.dialog .suggestion[data-key="ai:nudeln"] [data-role="suggest-no"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/groups_change`, action: "decline", key: "ai:nudeln" });
  assert.equal($$(el, "form.dialog .suggestion").length, 0);
  assert.match(role(el, "groups-declined").textContent, /Abgelehnte Vorschläge \(2\).*sojamilch → milch/);
  role(el, "declined-again").click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/groups_declined`, keys: ["saft"] });
  role(el, "declined-all").click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/groups_declined` });
  el.remove();
});

test("#447: everyone else only sees the groups", async () => {
  const { hass } = setup({ admin: false, page: { suggestions: [], declined: [], products: [], ai: undefined } });
  const el = mount(hass);
  await flush();
  await el.openGroups();
  assert.deepEqual($$(el, "form.dialog .groupspage button").length, 0);
  assert.match($(el, "form.dialog").textContent, /Gouda/);
  el.remove();
});

test("#451: select products in the stock view and put them into a group", async () => {
  const { hass, sent } = setup();
  const el = mount(hass);
  await flush();
  el.setView("stock");
  await flush();
  await flush();
  assert.ok($(el, 'main [data-role="stock-groups"]'));
  $(el, 'main [data-role="stock-select"]').click();
  const bar = () => $(el, 'main [data-role="stock-select-bar"]');
  assert.equal(bar().querySelector('[data-role="stock-to-group"]').disabled, true);
  for (const tick of $$(el, 'main [data-role="stock-tick"]').slice(0, 2)) tick.click();
  assert.match(bar().textContent, /2 ausgewählt/);
  bar().querySelector('[data-role="stock-to-group"]').click();
  role(el, "select-group-name").value = "Vorrat";
  await el._submit();
  await flush();
  const last = sent.at(-1);
  assert.equal(last.action, "assign");
  assert.equal(last.group, "Vorrat");
  assert.equal(last.members.length, 2);
  assert.equal(bar(), null);
  $(el, '.notice [data-role="groups-undo"]').click();
  await flush();
  assert.deepEqual(sent.at(-1), { type: `${D}/groups_undo`, undo: "u1" });
  el.remove();
});

const EN = { id: "r1", title: "Pancakes", ingredients: ["200 g flour", "2 eggs", "milk"], steps: ["Mix with the milk and bake."], source: "manual" };
const DE = { title: "Pfannkuchen", ingredients: ["200 g Mehl", "2 Eier", "Milch"], steps: ["Mit der Milch mischen und backen."] };

test("#441: language of a recipe and its name", () => {
  assert.equal(guessLanguage(EN), "en");
  assert.equal(guessLanguage(DE), "de");
  assert.equal(guessLanguage({ title: "Crêpes", ingredients: ["200 g de farine", "2 œufs"], steps: ["Mélanger avec le lait et cuire."] }), "fr");
  assert.equal(guessLanguage({ title: "Lasagne", ingredients: ["Pesto"] }), null);
  assert.equal(languageName("de", "de"), "Deutsch");
  assert.equal(languageName("fr", "en"), "French");
});

test("#441: a saved recipe – translate into the system language, original back", async () => {
  const { hass } = setup({ recipes: [EN] });
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/recipe_translate`) {
      sent.push(msg);
      return { recipe: { ...EN, ...DE, original: { title: EN.title, ingredients: EN.ingredients, steps: EN.steps } }, kept: 1 };
    }
    if (msg.type === `${D}/recipe_original`) {
      sent.push(msg);
      return { recipe: EN };
    }
    return base(msg);
  };
  hass.config = { ...(hass.config || {}), language: "de" };
  const el = mount(hass);
  await flush();
  el._recipes = [EN];
  await go(el, "recipes");
  el._openRecipe = "r1";
  el._sig = "";
  el._update();
  await flush();
  const button = () => $(el, 'main [data-role="recipe-translate"]');
  assert.equal(button().textContent, "🌐 Nach Deutsch übersetzen");
  button().click();
  await flush();
  await flush();
  assert.deepEqual(sent[0], { type: `${D}/recipe_translate`, recipe_id: "r1" });
  assert.equal(button(), null, "hidden: it is German now");
  assert.match($(el, ".notice").textContent, /Übersetzt\. 1 Zeile blieb/);
  assert.match($(el, 'main [data-role="recipe-original-text"]').textContent, /Pancakes/);
  $(el, 'main [data-role="recipe-original-back"]').click();
  await flush();
  assert.equal($(el, 'main [data-role="recipe-original-text"]'), null);
  assert.ok(button());
  el.remove();
});

test("#441: in the check dialog – translated fields, original goes along when saving", async () => {
  const { hass } = setup();
  const base = hass.callWS;
  let saved = null;
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/recipe_translate`) return { recipe: DE, kept: 0 };
    if (msg.type === `${D}/recipe_save`) {
      saved = msg;
      return { recipe: { id: "n", ...DE } };
    }
    return base(msg);
  };
  hass.config = { ...(hass.config || {}), language: "de" };
  const el = mount(hass);
  await flush();
  el.openRecipeDialog({ ...EN, id: undefined, source: "link", url: "https://example.org" });
  role(el, "translate-draft").click();
  await flush();
  const field = (f) => $(el, `form.dialog [data-f="${f}"]`);
  assert.equal(field("ingredients").value, DE.ingredients.join("\n"));
  assert.equal(role(el, "translate-draft").hidden, true);
  role(el, "translate-undo").click();
  assert.equal(field("title").value, "Pancakes");
  role(el, "translate-draft").click();
  await flush();
  await el._submitRecipe();
  assert.equal(saved.title, "Pfannkuchen");
  assert.deepEqual(saved.original, { title: EN.title, ingredients: EN.ingredients, steps: EN.steps });
  // without an AI or for a German recipe there is no button
  el.openRecipeDialog({ ...DE, source: "text" });
  assert.equal(role(el, "translate-draft").hidden, true);
  await el._submitRecipe();
  assert.equal(saved.original, undefined);
  el.remove();
});
