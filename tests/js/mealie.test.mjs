// 7.10 (Block 95, #374–#377): Mealie bridge, recipe import, Mealie ideas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, D, dom, makeHass, mount, go, flush, $, $$ } from "./dashboard-setup.mjs";

const mod = await import("../../custom_components/larder/frontend/larder-dashboard-mealie.js");

const HITS = () => [
  { mealie_id: "r-1", slug: "tomaten-pasta", title: "Tomaten-Pasta", have: 1, total: 3, missing: ["0,5 l Sahne"], soon_names: [], minutes: 35 },
  { mealie_id: "r-2", slug: "curry", title: "Curry", have: 2, total: 2, missing: [], soon_names: ["Reis"], book_id: "r9" },
];

function mealieHass({ available = true, admin = true } = {}) {
  const hass = makeHass(DOSES, { recipes: [] });
  if (!admin) hass.user = { ...hass.user, is_admin: false };
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    const { request_id: _id, ...clean } = msg;
    if (msg.type === `${D}/mealie_status`) return { available, plan: false };
    if (msg.type === `${D}/mealie_search`) {
      hass.sent.push(clean);
      return { recipes: HITS() };
    }
    if (msg.type === `${D}/mealie_ideas`) {
      hass.sent.push(clean);
      return { recipes: HITS().slice(1) };
    }
    if (msg.type === `${D}/mealie_take`) {
      hass.sent.push(clean);
      return { recipe: { id: "r10", title: "Tomaten-Pasta" } };
    }
    if (msg.type === `${D}/recipe_import`) {
      hass.sent.push(clean);
      return { added: clean.skip_duplicates ? 1 : 2, skipped: clean.skip_duplicates ? 1 : 0, full: false };
    }
    return base(msg);
  };
  return hass;
}

test("🥘 Mealie: search with the stock check and take over", async () => {
  const hass = mealieHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  await flush();
  const btn = $(el, '[data-role="mealie"]');
  assert.ok(btn, "button in the recipe book bar");
  btn.click();
  await flush();
  assert.deepEqual(hass.sent[0], { type: `${D}/mealie_search`, query: "" });
  const rows = $$(el, '[data-role="mealie-hit"]');
  assert.equal(rows.length, 2);
  assert.match(rows[0].textContent, /Tomaten-Pasta · 35 Min\..*✓ 1\/3 da.*⚠ fehlt: 0,5 l Sahne/);
  assert.match(rows[1].textContent, /⏳ bald weg: Reis/);
  assert.ok(rows[1].querySelector('[data-role="mealie-open"]'), "already in the book: open it");
  rows[0].querySelector('[data-role="mealie-take"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/mealie_take`, recipe_id: "tomaten-pasta" });
  assert.ok($(el, '[data-role="mealie-hit"] [data-role="mealie-open"]'));
  el.remove();
});

test("without Mealie or for non-admins: no button; ideas for everyone with Mealie", async () => {
  for (const [opts, button, ideas] of [[{ available: false }, false, false], [{ admin: false }, false, true]]) {
    const hass = mealieHass(opts);
    const el = mount(hass);
    await flush();
    await go(el, "recipes");
    await flush();
    await flush();
    assert.equal(!!$(el, '[data-role="mealie"]'), button, JSON.stringify(opts));
    assert.equal(!!$(el, '[data-role="mealie-ideas"]'), ideas, JSON.stringify(opts));
    el.remove();
  }
});

test("#377 ideas from Mealie on request", async () => {
  const hass = mealieHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  await flush();
  $(el, '[data-role="mealie-ideas-load"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/mealie_ideas` });
  const box = $(el, '[data-role="mealie-ideas"]');
  assert.match(box.textContent, /Curry.*✓ 2\/2 da.*⏳ bald weg: Reis/);
  el.remove();
});

test("#376 import: preview, skip duplicates, take over", async () => {
  const hass = mealieHass();
  hass.fetched = [];
  hass.fetchWithAuth = async (url, init) => {
    hass.fetched.push({ url, method: init.method });
    return {
      ok: true,
      status: 200,
      json: async () => ({ count: 2, duplicates: 1, formats: ["paprika"], recipes: [{ title: "Suppe", format: "paprika" }, { title: "Kuchen", format: "paprika", duplicate: true }] }),
    };
  };
  const el = mount(hass);
  await flush();
  el.openRecipeImport();
  await flush();
  const file = $(el, '[data-f="recipe-import-file"]');
  assert.equal(file.accept, mod.IMPORT_ACCEPT);
  Object.defineProperty(file, "files", { value: [new dom.window.File(["x"], "export.paprikarecipes")] });
  file.dispatchEvent(new dom.window.Event("change"));
  await flush();
  await flush();
  assert.deepEqual(hass.fetched, [{ url: `/api/${D}/recipe_import?name=export.paprikarecipes`, method: "POST" }]);
  assert.match(el.shadowRoot.textContent, /2 Rezepte gefunden, 1 schon im Rezeptbuch/);
  const go2 = $(el, '[data-role="import-go"]');
  assert.equal(go2.textContent, "1 übernehmen");
  const skip = $(el, '[data-f="import-skip"]');
  skip.checked = false;
  skip.dispatchEvent(new dom.window.Event("change"));
  assert.equal(go2.textContent, "2 übernehmen");
  go2.click();
  await flush();
  await flush();
  assert.equal(hass.sent.at(-1).type, `${D}/recipe_import`);
  assert.equal(hass.sent.at(-1).skip_duplicates, false);
  assert.equal(hass.sent.at(-1).recipes.length, 2);
  el.remove();
});

test("#375 the Mealie mark on a plan", () => {
  const t = mod.mealieTexts({ language: "de" });
  assert.equal(t.mark, "Mealie");
  assert.equal(mod.mealieTexts({ language: "en" }).importGo(3), "Take over 3");
});
