// 7.7 (Block 92, #388/#390–#393): recipe photos, ⭐/♥, cookbooks, tags, ingredient sections.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, D, dom, makeHass, mount, go, flush, $, $$ } from "./dashboard-setup.mjs";

const book = await import("../../custom_components/larder/frontend/larder-dashboard-recipebook.js");

const RECIPES = () => [
  { id: "r1", title: "Pizza", ingredients: ["Für den Teig:", "200 g Mehl", "Belag:", "Käse"], steps: ["Backen"], source: "link", image: "https://x.de/p.jpg", own_image: false, rating: 4, tags: ["Pasta", "Kinder"] },
  { id: "r2", title: "Suppe", ingredients: ["Kürbis"], steps: [], source: "manual", favorite: true, tags: ["pasta"] },
  { id: "r3", title: "Brot", ingredients: ["Mehl"], steps: [], source: "manual", rating: 5 },
];

function bookHass(opts = {}) {
  const hass = makeHass(DOSES, { recipes: RECIPES(), ...opts });
  const base = hass.callWS;
  hass.sent = [];
  hass.cookbooks = [{ id: "c1", name: "Winter", kind: "picked", recipe_ids: ["r2"] }];
  hass.callWS = async (msg) => {
    const { request_id: _id, ...clean } = msg;
    if (msg.type === `${D}/recipes`) return { recipes: hass.recipes, cookbooks: hass.cookbooks };
    if (msg.type === `${D}/recipe_rate`) {
      hass.sent.push(clean);
      return { rating: clean.rating || null, favorite: !!clean.favorite };
    }
    if (msg.type === `${D}/recipe_picture`) {
      hass.sent.push(clean);
      return clean.data ? { image: "/api/larder/recipe_picture/r2.jpg?authSig=x", own_image: true } : { image: null, own_image: false };
    }
    if (msg.type === `${D}/cookbook_save`) {
      hass.sent.push(clean);
      return { cookbook: { id: "c2", name: clean.name, recipe_ids: clean.recipe_ids || ["r1", "r3"], ...(clean.filter ? { filter: clean.filter } : {}) } };
    }
    if ([`${D}/cookbook_delete`, `${D}/recipe_tags`].includes(msg.type)) {
      hass.sent.push(clean);
      return { deleted: true, changed: 1 };
    }
    return base(msg);
  };
  return hass;
}

test("sections and tag counts", () => {
  assert.equal(book.sectionOf("Für den Teig:"), "Für den Teig");
  assert.equal(book.sectionOf("200 g Mehl:"), null);
  assert.equal(book.sectionOf("Mehl"), null);
  assert.deepEqual(book.tagCounts(RECIPES()), [{ tag: "Pasta", count: 2 }, { tag: "Kinder", count: 1 }]);
});

test("photo, stars, sections in the recipe book", async () => {
  const hass = bookHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  const first = $(el, 'main .recipe[data-id="r1"]');
  const img = first.querySelector('[data-role="recipe-image"]');
  assert.equal(img.getAttribute("src"), "https://x.de/p.jpg");
  assert.equal(img.referrerPolicy, "no-referrer");
  assert.match(first.querySelector('[data-role="recipe-rating-mark"]').textContent, /★★★★☆/);
  assert.match($(el, 'main .recipe[data-id="r2"] [data-role="recipe-rating-mark"]').textContent, /♥/);
  first.querySelector("h3").click();
  await flush();
  await flush();
  const open = $(el, 'main .recipe[data-id="r1"]');
  assert.deepEqual([...open.querySelectorAll('[data-role="recipe-section"]')].map((li) => li.textContent), ["Für den Teig", "Belag"]);
  assert.ok(![...open.querySelectorAll(".body li")].some((li) => li.textContent.includes("Für den Teig:")));
  // the household rates: 5 stars
  open.querySelector('[data-role="recipe-star"][data-n="5"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/recipe_rate`, recipe_id: "r1", rating: 5 });
  await flush();
  assert.match($(el, 'main .recipe[data-id="r1"] [data-role="recipe-rating-mark"]').textContent, /★★★★★/);
  $(el, 'main .recipe[data-id="r1"] [data-role="recipe-favorite"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/recipe_rate`, recipe_id: "r1", favorite: true });
  // photo remove (admin)
  await flush();
  $(el, 'main .recipe[data-id="r1"] [data-role="recipe-photo-remove"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/recipe_picture`, recipe_id: "r1", data: null, drop_link_image: true });
  await flush();
  assert.equal($(el, 'main .recipe[data-id="r1"] [data-role="recipe-image"]'), null);
});

test("sort by rating, favourites and cookbooks as chips", async () => {
  const hass = bookHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  const sort = $(el, ".bar select");
  sort.value = "rating";
  sort.dispatchEvent(new dom.window.Event("change"));
  await flush();
  const titles = () => $$(el, "main .recipe h3").map((h) => h.firstChild.textContent);
  assert.deepEqual(titles(), ["Suppe", "Brot", "Pizza"]);
  const chips = $$(el, '[data-role="cookbooks"] .chip').map((c) => c.textContent);
  assert.deepEqual(chips, ["Alle", "♥ Favoriten", "📚 Winter"]);
  $(el, '[data-role="cookbook-favorites"]').click();
  await flush();
  assert.deepEqual(titles(), ["Suppe"]);
  $(el, '[data-cookbook="c1"]').click();
  await flush();
  assert.deepEqual(titles(), ["Suppe"]);
  assert.ok($(el, '[data-role="cookbook-edit"]'));
  $(el, '[data-role="cookbook-all"]').click();
  await flush();
  assert.equal(titles().length, 3);
});

test("a cookbook by filter, and one hand-picked", async () => {
  const hass = bookHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, '[data-role="cookbook-new"]').click();
  let form = $(el, "form.dialog");
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  assert.match(form.querySelector(".error").textContent, /Namen/);
  form.querySelector('[data-f="cookbook-name"]').value = "Gut";
  form.querySelector('[data-f="cookbook-kind"]').value = "filter";
  form.querySelector('[data-f="cookbook-kind"]').dispatchEvent(new dom.window.Event("change"));
  assert.equal(form.querySelector('[data-role="cookbook-recipes"]').hidden, true);
  form.querySelector('[data-f="filter-rating"]').value = "4";
  form.querySelector('[data-f="filter-tags"]').value = "Pasta, ";
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/cookbook_save`, name: "Gut", filter: { tags: ["Pasta"], ingredient: "", min_rating: 4, favorites: false, diets: [] } });
  assert.deepEqual($$(el, "main .recipe h3").map((h) => h.firstChild.textContent).sort(), ["Brot", "Pizza"]);
  // edit the hand-picked one
  $(el, '[data-cookbook="c1"]').click();
  await flush();
  $(el, '[data-role="cookbook-edit"]').click();
  form = $(el, "form.dialog");
  const boxes = [...form.querySelectorAll('[data-role="cookbook-recipes"] input')];
  assert.deepEqual(boxes.filter((b) => b.checked).map((b) => b.value), ["r2"]);
  boxes[0].checked = true;
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/cookbook_save`, name: "Winter", cookbook_id: "c1", recipe_ids: ["r1", "r2"] });
});

test("tags: list with counts, rename, delete, give several", async () => {
  const hass = bookHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, '[data-role="tags-manage"]').click();
  let form = $(el, "form.dialog");
  assert.match(form.querySelector('[data-role="tag-list"]').textContent, /#Pasta.*2 Rezepte.*#Kinder.*1 Rezept/s);
  dom.window.prompt = () => "Nudeln";
  form.querySelector('[data-role="tag-rename"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/recipe_tags`, action: "rename", tag: "Pasta", new: "Nudeln" });
  await flush();
  form = $(el, "form.dialog");
  dom.window.confirm = () => true;
  form.querySelectorAll('[data-role="tag-delete"]')[1].click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/recipe_tags`, action: "delete", tag: "Kinder" });
  await flush();
  form = $(el, "form.dialog");
  form.querySelector('[data-f="tag-add-name"]').value = "Schnell";
  form.querySelector('[data-role="tag-add"]').click();
  await flush();
  assert.match(form.querySelector('[role="status"]').textContent, /mindestens ein Rezept/);
  const picks = [...form.querySelectorAll('[data-role="tag-add-recipes"] input')];
  picks[1].checked = true;
  picks[2].checked = true;
  form.querySelector('[data-role="tag-add"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/recipe_tags`, action: "add", tag: "Schnell", recipe_ids: ["r2", "r3"] });
});

test("household member: rates, no photo, cookbook or tag buttons", async () => {
  const hass = bookHass({ admin: false });
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  assert.equal($(el, '[data-role="cookbook-new"]'), null);
  assert.equal($(el, '[data-role="tags-manage"]'), null);
  $(el, 'main .recipe[data-id="r3"] h3').click();
  await flush();
  assert.equal($(el, '[data-role="recipe-photo"]'), null);
  $(el, 'main .recipe[data-id="r3"] [data-role="recipe-star"][data-n="3"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/recipe_rate`, recipe_id: "r3", rating: 3 });
});
