// Block 137 (7.52, #506): share a recipe as a QR code and a link, read it, export
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { $, $$, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
import { shareLinkIn } from "../../custom_components/larder/frontend/larder-dashboard-share.js";
import { plain, read, show, sourceUrl } from "../../docs/share/share.js";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const LINK = "https://yan14.github.io/ha-larder/r/#1abc-_9";
const RECIPES = [
  { id: "r1", title: "Suppe", ingredients: ["1 Karotte"], steps: ["Kochen"], created: "2", servings: 2 },
  { id: "r2", title: "Auflauf", ingredients: ["1 Ei"], steps: [], created: "1" },
];
const pack = (data) => `1${deflateRawSync(Buffer.from(typeof data === "string" ? data : JSON.stringify(data))).toString("base64url")}`;

function kitchen(answers = {}, { admin = true } = {}) {
  dom.window.localStorage.clear();
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { recipes: RECIPES, admin });
  hass.user = { ...hass.user, is_admin: admin };
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    const { request_id: _id, ...clean } = msg;
    const what = msg.type.replace("larder/", "");
    if (/^recipe_(share|from_|export)|resolve_code/.test(what)) sent.push(clean);
    if (what in answers) return answers[what](msg);
    if (what === "recipes") return { recipes: RECIPES, cookbooks: [{ id: "c1", name: "Sonntag", recipe_ids: ["r2"] }] };
    if (what === "recipe_share") return { link: LINK, qr: '<svg xmlns="http://www.w3.org/2000/svg"></svg>', logo: true };
    if (what === "recipe_from_url") return { recipe: { title: "Geteilt", ingredients: ["2 Eier"], steps: ["Braten"], servings: 3, source: "link", shared: true } };
    if (what === "recipe_export") return { path: "/api/larder/recipe_export/t?authSig=x", count: msg.recipe_ids ? msg.recipe_ids.length : 2 };
    return base(msg);
  };
  return { hass, sent };
}
async function open(el, id = "r1") {
  await go(el, "recipes");
  await settle();
  $(el, `main .recipe[data-id="${id}"] h3`).click();
  await settle();
}
const submit = async (el) => {
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
};

test("share: QR code and link first, text as before, the choice is remembered", async () => {
  const { hass, sent } = kitchen({}, { admin: false });
  const el = mount(hass);
  await settle();
  await open(el);
  el._recipePersons = { r1: 4 };
  $(el, '[data-role="recipe-share"]').click();
  await settle();
  assert.deepEqual(sent.at(-1), { type: "larder/recipe_share", recipe_id: "r1", servings: 4 });
  const img = $(el, '[data-role="recipe-share-qr"]');
  assert.match(img.src, /^data:image\/svg\+xml,/);
  assert.equal(img.alt, "QR-Code: Suppe");
  assert.match($(el, '[data-role="recipe-share-code"]').textContent, /Suppe.*Mit der Kamera scannen.*nichts hochgeladen/s);
  assert.equal($(el, '[data-f="recipe-share-link"]').value, LINK);
  const text = $(el, '[data-f="recipe-share-text"]');
  assert.match(text.value, /^Suppe/);
  assert.equal(text.closest(".shareway").hidden, true);
  $(el, '[data-role="recipe-share-as-text"]').click();
  assert.equal(text.closest(".shareway").hidden, false);
  assert.equal($(el, '[data-role="recipe-share-code"]').hidden, true);
  $(el, "form.dialog .cancel").click();
  $(el, '[data-role="recipe-share"]').click();
  await settle();
  assert.equal($(el, '[data-role="recipe-share-as-text"]').getAttribute("aria-pressed"), "true");
});

test("a very long recipe has only the link", async () => {
  const { hass } = kitchen({ recipe_share: () => ({ link: LINK, qr: null, logo: false }) });
  const el = mount(hass);
  await settle();
  await open(el);
  $(el, '[data-role="recipe-share"]').click();
  await settle();
  assert.equal($(el, '[data-role="recipe-share-qr"]'), null);
  assert.match($(el, '[data-role="recipe-share-long"]').textContent, /zu lang/);
  assert.ok($(el, '[data-role="recipe-share-link-copy"]'));
});

test("a scanned recipe opens in the dialog, nothing is saved; other codes go on as before", async () => {
  assert.equal(shareLinkIn(`Hallo ${LINK} !`), LINK);
  assert.equal(shareLinkIn("https://example.org/r/#1abc"), null);
  const { hass, sent } = kitchen();
  const el = mount(hass);
  await settle();
  assert.equal(await el._resolveSingle(LINK), true);
  await settle();
  assert.deepEqual(sent, [{ type: "larder/recipe_from_url", url: LINK }]);
  assert.equal($(el, 'form.dialog [data-f="title"]').value, "Geteilt");
  assert.equal($(el, 'form.dialog [data-f="servings"]').value, "3");
  el._closeDialog();
  await el._resolveSingle("HA-ABCDEFGH");
  assert.equal(sent.at(-1).type, "larder/resolve_code");
});

test("damaged, newer or without rights: said in words", async () => {
  const fail = (code) => ({ recipe_from_url: () => Promise.reject(Object.assign(new Error("x"), { code })) });
  for (const [code, words] of [["share_broken", /unvollständig/], ["share_version", /neueren Version/]]) {
    const el = mount(kitchen(fail(code)).hass);
    await settle();
    const notes = [];
    el.showNotice = (n) => notes.push(n);
    assert.equal(await el.openSharedRecipe(LINK), true);
    assert.match(notes[0], words);
    el.openRecipeLink();
    $(el, '[data-f="recipe-url"]').value = LINK;
    await submit(el);
    assert.match($(el, "form.dialog [role=status]").textContent, words);
  }
  const { hass, sent } = kitchen({}, { admin: false });
  const el = mount(hass);
  await settle();
  const notes = [];
  el.showNotice = (n) => notes.push(n);
  await el.openSharedRecipe(LINK);
  assert.match(notes[0], /nur Administratoren/);
  assert.equal(sent.length, 0);
});

test("export: all with the personal part, a cookbook and chosen ones without", async () => {
  const { hass, sent } = kitchen();
  const el = mount(hass);
  await settle();
  await el.openRecipeExport();
  const what = $(el, '[data-f="export-what"]');
  assert.deepEqual([...what.options].map((o) => o.textContent), ["Alle Rezepte (2)", "📚 Sonntag", "Ausgewählte …"]);
  assert.equal($(el, '[data-f="export-personal"]').checked, true);
  await submit(el);
  assert.deepEqual(sent.at(-1), { type: "larder/recipe_export", personal: true });
  const save = $(el, '[data-role="recipe-export-save"]');
  assert.equal(save.hidden, false);
  assert.match(save.textContent, /2 Rezepte speichern/);
  what.value = "chosen";
  what.dispatchEvent(new dom.window.Event("change"));
  assert.equal(save.hidden, true);
  assert.equal($(el, '[data-f="export-personal"]').checked, false);
  await submit(el);
  assert.match($(el, "form.dialog [role=status]").textContent, /mindestens ein/);
  $$(el, '[data-role="export-list"] input')[0].checked = true; // sorted by title: Auflauf
  await submit(el);
  assert.deepEqual(sent.at(-1), { type: "larder/recipe_export", personal: false, recipe_ids: ["r2"] });
  await el.openRecipeExport({ id: "c1", name: "Sonntag" });
  await submit(el);
  assert.deepEqual(sent.at(-1), { type: "larder/recipe_export", personal: false, cookbook: "c1" });
});

test("the page: a real code of the backend, and everything as text", async () => {
  const { SHARE } = await import("../../docs/demo/share-data.js");
  const lasagne = await read(SHARE["de:r2"].link.split("#")[1]);
  assert.equal(lasagne.title, "Lasagne");
  assert.ok(lasagne.ingredients.length);
  const root = document.createElement("main");
  const nasty = pack({ t: "<img src=x onerror=alert(1)>", i: ["Teig:", "<script>x</script>", "2 Eier"], s: ["<b>a</b>"], p: 4, m: 30, w: 10, u: "https://example.org/a?b=1&c=2" });
  show(root, await read(nasty), nasty, "de");
  assert.equal(root.querySelectorAll("img, script, b").length, 0);
  assert.equal(root.querySelector("h1").textContent, "<img src=x onerror=alert(1)>");
  assert.match(root.textContent, /Für 4 Personen · 30 Min\. · 10 Min\. Arbeit/);
  assert.equal(root.querySelector("h3").textContent, "Teig");
  assert.equal(root.querySelector(".source a").href, "https://example.org/a?b=1&c=2");
  assert.equal(root.querySelector(".box a").getAttribute("href"), `homeassistant://navigate/larder?share=${nasty}`);
  assert.match(root.textContent, /nicht geprüft/);
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "https://a@b.de/", "https://a\"b", 5, null]) assert.equal(sourceUrl(bad), null, String(bad));
  assert.equal(plain("a\u202eb\u0000\nc"), "ab c");
});

test("the page: damaged, too big, newer, empty", async () => {
  const good = pack({ t: "x", i: ["y"] });
  for (const [code, error] of [["", "none"], ["1", "broken"], ["1!!", "broken"], ["2abc", "version"], [good.slice(0, -5), "broken"], [pack("nope"), "broken"], [pack({ t: "x" }), "broken"], [pack({ t: "x", i: ["a".repeat(5e6)] }), "broken"], [`1${"A".repeat(13000)}`, "broken"]]) {
    assert.deepEqual(await read(code), { error }, code.slice(0, 20));
    for (const lang of ["de", "en", "fr", "nl", "xx"]) {
      const root = document.createElement("main");
      show(root, { error }, code, lang);
      assert.doesNotMatch(root.textContent, /undefined/);
    }
  }
});

test("the workflow publishes the page under the address in the codes", () => {
  assert.match(readFileSync(new URL("../../.github/workflows/pages.yml", import.meta.url), "utf8"), /cp -r docs\/share _site\/r/);
});
