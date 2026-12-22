// 7.18 (Block 103): notes (#416), dishes on the shopping list (#417), learned store order (#418).
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, D, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
import { recipeMatches } from "../../custom_components/larder/frontend/larder-dashboard-recipes2.js";

const RECIPE = () => ({ id: "r1", title: "Chili", ingredients: ["Bohnen"], steps: ["Kochen"], note: "Mit Reis", cooked_count: 1, cooked: [{ at: "2026-12-01T18:00:00+01:00", by: "Yan", note: "weniger Salz" }] });

function noteHass() {
  const hass = makeHass(DOSES, { recipes: [RECIPE()] });
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    if (msg.type !== `${D}/recipe_note`) return base(msg);
    hass.sent.push(msg);
    return { note: msg.note, ...(msg.cooked ? { at: msg.at || "2026-12-01T18:00:00+01:00" } : {}) };
  };
  return hass;
}

test("notes: on the recipe, on a cooking; a draft survives a redraw", async () => {
  const hass = noteHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, 'main .recipe[data-id="r1"] h3').click();
  await flush();
  const node = () => $(el, 'main [data-role="recipe-note"]');
  assert.match(node().textContent, /📝 Mit Reis/);
  assert.match($(el, 'main [data-role="cooked-note"]').textContent, /weniger Salz/);
  node().querySelector('[data-role="note-edit"]').click();
  let area = node().querySelector("textarea");
  assert.equal(area.value, "Mit Reis");
  area.value = "Mit Brot";
  area.dispatchEvent(new dom.window.Event("input"));
  el._sig = "";
  el._update();
  area = node().querySelector("textarea");
  assert.equal(area.value, "Mit Brot");
  node().querySelector('[data-role="note-save"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/recipe_note`, recipe_id: "r1", note: "Mit Brot" });
  assert.match(node().textContent, /📝 Mit Brot/);
  assert.equal(node().querySelector("textarea"), null);
  // after cooking: to the newest one
  const box = el.cookedFeedback("r1")[0];
  box.querySelector('[data-f="recipe-note"]').value = "länger kochen";
  box.querySelector('[data-role="note-save"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/recipe_note`, recipe_id: "r1", note: "länger kochen", cooked: true });
  assert.match($(el, 'main [data-role="cooked-note"]').textContent, /länger kochen/);
  el.remove();
});

test("the search finds notes, the cooking mode shows them at the first step", async () => {
  assert.deepEqual(recipeMatches([RECIPE()], "salz").map((m) => m.where), ["notes"]);
  const el = mount(noteHass());
  await flush();
  const notes = el.cookingNotes({ note: "Mit Reis", last_note: { at: "2026-12-01T18:00:00+01:00", by: "Yan", note: "weniger Salz" } });
  assert.match(notes.textContent, /📝 Mit Reis📝 Letztes Mal \(1\. Dez\.?, Yan\): weniger Salz/);
  assert.equal(el.cookingNotes({}), null);
  el.remove();
});

test("shopping: for which dish, the learned order, the store goes along", async () => {
  const hass = makeHass(DOSES, {});
  const base = hass.callWS;
  const sent = [];
  let view = {
    store: "Rewe", stores: [{ name: "Rewe" }], configured: true, lists: [],
    items: [{ uid: "1", list: "todo.x", summary: "Sahne", section: "dairy", description: "300 ml", for: [{ title: "Lasagne", date: "2026-12-23" }, { title: "Suppe", date: "2026-12-25" }] }],
    order_suggestion: { sections: ["bread", "produce"], order: [], trips: 3 },
  };
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/shopping_mode`) return view;
    if ([`${D}/store_order_answer`, `${D}/shopping_check`].includes(msg.type)) {
      sent.push(msg);
      if (msg.accept) view = { ...view, order_suggestion: undefined };
      return { status: "added", content: "Sahne", added: 1 };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  el._shopStore = "Rewe";
  await go(el, "shopping");
  await flush();
  await flush();
  assert.match($(el, 'main .boughtrow[data-uid="1"]').textContent, /🍽 für Lasagne \(Mi\), Suppe \(Fr\)/);
  const box = $(el, 'main [data-role="shop-order-learned"]');
  assert.match(box.textContent, /Bei Rewe .*3 Einkäufe/);
  assert.match(box.textContent, / → /);
  box.querySelector('[data-role="shop-order-yes"]').click();
  await flush();
  await flush();
  assert.deepEqual(sent[0], { type: `${D}/store_order_answer`, store: "Rewe", accept: true });
  assert.equal($(el, 'main [data-role="shop-order-learned"]'), null);
  $(el, 'main [data-role="shop-check"]').click();
  await flush();
  assert.equal(sent[1].store, "Rewe");
  assert.equal(el.planShoppingNotice({ removed: ["Möhren"], updated: ["Sahne"] }), "🛒 Nicht mehr auf der Liste: Möhren. 🛒 Menge angepasst: Sahne.");
  assert.equal(el.planShoppingNotice(undefined), null);
  el.remove();
});
