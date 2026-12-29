// 7.8 (Block 93, #394–#398, #403): cooked history, equipment, step ingredients, fractions, place pictures.
process.env.TZ = "Europe/Berlin";

import { test } from "node:test";
import assert from "node:assert/strict";
import { AREAS, DOSES, D, dom, makeHass, mount, go, flush, $, $$ } from "./dashboard-setup.mjs";

const mod = await import("../../custom_components/larder/frontend/larder-dashboard-cooking2.js");
const panel = await import("../../custom_components/larder/frontend/larder-panel.js");

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const RECIPES = () => [
  {
    id: "r1", title: "Pizza", ingredients: ["0.5 TL Salz", "250 g Mehl"], steps: ["Im Backofen backen"], source: "manual",
    cooked_count: 7, cooked: [{ at: daysAgo(21), by: "Yan", servings: 4, plate: "r1-plate-1", plate_url: "/api/larder/recipe_picture/r1-plate-1.jpg?authSig=x" }, { at: daysAgo(40) }],
    needs: ["oven", "thermomix"], missing_equipment: ["thermomix"],
  },
  { id: "r2", title: "Suppe", ingredients: ["Kürbis"], steps: [], source: "manual", cooked_count: 1, cooked: [{ at: daysAgo(2) }], needs: ["blender"] },
  { id: "r3", title: "Brot", ingredients: ["Mehl"], steps: [], source: "manual" },
];

function cookHass(opts = {}) {
  const hass = makeHass(DOSES, { recipes: RECIPES(), ...opts });
  const base = hass.callWS;
  hass.sent = [];
  hass.places = [{ area_id: "kitchen", compartment: "Schublade 1", url: "/api/larder/place_picture/k.jpg?authSig=y" }];
  hass.callWS = async (msg) => {
    const { request_id: _id, ...clean } = msg;
    if (msg.type === `${D}/recipes`) return { recipes: hass.recipes, cookbooks: [], equipment: hass.equipment || null };
    if (msg.type === `${D}/place_pictures`) return { places: hass.places };
    if ([`${D}/recipe_plate`, `${D}/equipment_save`, `${D}/place_picture`, `${D}/cook_done`].includes(msg.type)) {
      hass.sent.push(clean);
      if (msg.type === `${D}/recipe_plate`) return { at: hass.recipes[0].cooked[0].at, plate_url: "/p.jpg" };
      if (msg.type === `${D}/equipment_save`) return { equipment: (hass.equipment = clean.equipment) };
      if (msg.type === `${D}/place_picture`) return { url: clean.data ? "/api/larder/place_picture/new.jpg" : null };
      return { emptied: 0, taken: 0 };
    }
    if (msg.type === `${D}/cook_check`) return { title: "Pizza", ingredients: [], for: 4 };
    return base(msg);
  };
  return hass;
}

test("fractions where they read better, decimals for g and ml", () => {
  assert.equal(mod.amountLine("1.5 EL Öl"), "1½ EL Öl");
  assert.equal(mod.amountLine("0,5 TL Salz"), "½ TL Salz");
  assert.equal(mod.amountLine("0.33 Tasse Milch"), "⅓ Tasse Milch");
  assert.equal(mod.amountLine("1,5 Eier"), "1½ Eier");
  assert.equal(mod.amountLine("2,5 kg Kartoffeln"), "2,5 kg Kartoffeln");
  assert.equal(mod.amountLine("1/2 l Milch"), "0,5 l Milch");
  assert.equal(mod.amountLine("½ TL Salz", "decimals"), "0,5 TL Salz");
  assert.equal(mod.amountLine("1 1/2 cups flour", "decimals", false), "1.5 cups flour");
  assert.equal(mod.amountLine("1.7 EL Öl"), "1.7 EL Öl"); // no fraction close to it
  assert.equal(mod.amountLine("Salz"), "Salz");
  assert.equal(mod.amountLine("3 Eier"), "3 Eier");
  assert.equal(mod.daysSinceCooked({ cooked: [{ at: daysAgo(3) }] }), 3);
  assert.equal(mod.daysSinceCooked({}), null);
});

test("cooked: how often, last time, history with the plate; sorting; ½ toggle", async () => {
  const hass = cookHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  const pizza = () => $(el, 'main .recipe[data-id="r1"]');
  assert.match(pizza().querySelector('[data-role="recipe-cooked"]').textContent, /7× gekocht · zuletzt vor 3 Wochen/);
  assert.match(pizza().querySelector('[data-role="recipe-equipment"]').textContent, /Fehlt: 🥣 Thermomix/);
  assert.match($(el, 'main .recipe[data-id="r2"] [data-role="recipe-equipment"]').textContent, /Braucht: 🌀 Mixer/);
  assert.equal($(el, 'main .recipe[data-id="r3"] [data-role="recipe-cooked"]'), null);
  pizza().querySelector("h3").click();
  await flush();
  await flush();
  const history = pizza().querySelector('[data-role="recipe-history"]');
  assert.match(history.querySelector("summary").textContent, /Gekocht \(7\)/);
  assert.match(history.textContent, /von Yan · 4 Port\./);
  assert.equal(history.querySelector('[data-role="recipe-plate"]').getAttribute("src"), "/api/larder/recipe_picture/r1-plate-1.jpg?authSig=x");
  assert.ok([...pizza().querySelectorAll(".body li")].some((li) => li.textContent.includes("½ TL Salz")));
  $(el, '[data-role="amounts-toggle"]').click();
  await flush();
  assert.ok([...pizza().querySelectorAll(".body li")].some((li) => li.textContent.includes("0.5 TL Salz")));
  const sort = $(el, ".bar select");
  const titles = () => $$(el, "main .recipe h3").map((h) => h.firstChild.textContent);
  sort.value = "cooked";
  sort.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(titles(), ["Pizza", "Suppe", "Brot"]);
  sort.value = "longago";
  sort.dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.deepEqual(titles(), ["Brot", "Pizza", "Suppe"]);
});

test("after cooking: always into the history, then stars and a photo of the plate", async () => {
  const hass = cookHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, 'main .recipe[data-id="r3"] h3').click();
  await flush();
  $(el, '.recipe [data-role="cook"]').click();
  await flush();
  $(el, 'form.dialog [data-role="cook-take"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.sent.find((m) => m.type === `${D}/cook_done`), { type: `${D}/cook_done`, device_ids: [], recipe_id: "r3", servings: 4 });
  const feedback = $(el, 'form.dialog [data-role="cooked-feedback"]');
  assert.match(feedback.textContent, /Wie war's\?/);
  assert.equal(feedback.querySelectorAll('[data-role="recipe-star"]').length, 5);
  assert.ok(feedback.querySelector('[data-role="plate-photo"]'));
});

test("equipment: household dialog, editor field", async () => {
  const hass = cookHass();
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  $(el, '[data-role="equipment-manage"]').click();
  let form = $(el, "form.dialog");
  const boxes = [...form.querySelectorAll('[data-role="equipment-household"] input')];
  boxes.find((b) => b.value === "airfryer").checked = true;
  form.querySelector('[data-f="equipment-own"]').value = "Entsafter, ";
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/equipment_save`, equipment: ["airfryer", "Entsafter"], cookware: [], asked: true });
  // the editor: prefilled with what the recipe needs, sent only when changed
  $(el, 'main .recipe[data-id="r2"] h3').click();
  await flush();
  $(el, 'main .recipe[data-id="r2"] [data-role="edit"]').click();
  form = $(el, "form.dialog");
  const field = form.querySelector('[data-role="recipe-equipment-field"]');
  assert.deepEqual([...field.querySelectorAll("input:checked")].map((b) => b.value), ["blender"]);
  assert.ok([...field.querySelectorAll("input")].some((b) => b.value === "Entsafter"));
  field.querySelector('input[value="microwave"]').checked = true;
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await flush();
  const saved = hass.wsCalls.filter((m) => m.type === `${D}/recipe_save`).at(-1);
  assert.deepEqual(saved.equipment, ["microwave", "blender"]);
});

test("household member: no equipment button", async () => {
  const hass = cookHass({ admin: false });
  const el = mount(hass);
  await flush();
  await go(el, "recipes");
  await flush();
  assert.equal($(el, '[data-role="equipment-manage"]'), null);
  assert.ok($(el, '[data-role="amounts-toggle"]'));
});

test("area pictures from Home Assistant, compartment photos in the dialog and on the chips", async () => {
  const hass = cookHass();
  hass.areas = { ...AREAS, kitchen: { ...AREAS.kitchen, picture: "/api/image/serve/abc/512x512" } };
  const el = mount(hass);
  await flush();
  await go(el, "areas");
  await flush();
  await flush();
  const tile = $(el, 'main [data-area="kitchen"]');
  assert.equal(tile.querySelector('[data-role="place-image"]').getAttribute("src"), "/api/image/serve/abc/512x512");
  assert.equal($(el, 'main [data-area="cellar"] [data-role="place-image"]'), null);
  // the compartment dialog: photo, change, remove
  await el.openPlace("kitchen", "Schublade 1");
  let form = $(el, "form.dialog");
  assert.equal(form.querySelector(".placephoto").getAttribute("src"), "/api/larder/place_picture/k.jpg?authSig=y");
  form.querySelector('[data-role="place-photo-remove"]').click();
  await flush();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/place_picture`, area_id: "kitchen", compartment: "Schublade 1", data: null });
  form = $(el, "form.dialog");
  assert.equal(form.querySelector(".placephoto"), null);
  assert.match(form.querySelector('[data-role="place-photo"]').textContent, /Foto vom Fach/);
  // an area without compartment: the hint where the picture is set
  await el.openPlace("cellar", "");
  assert.match($(el, "form.dialog").textContent, /Einstellungen → Bereiche/);
  // chips: the photo next to the compartment's name
  panel.setCompartmentPictures((areaId, name) => (areaId === "kitchen" && name === "Schublade 2" ? "/x.jpg" : null));
  const input = dom.window.document.createElement("input");
  dom.window.document.body.append(input);
  const list = ["Schublade 2", "Oben"];
  list.areaId = "kitchen";
  panel.attachCompartmentChips(input, () => list);
  const chips = [...input.nextElementSibling.querySelectorAll(".compchip")];
  assert.equal(chips[0].querySelector("img").getAttribute("src"), "/x.jpg");
  assert.equal(chips[1].querySelector("img"), null);
});

test("cooking mode: the ingredients of the step, as fractions", async () => {
  const hass = cookHass();
  const el = mount(hass);
  await flush();
  el._opts.amounts = "fractions"; // the toggle above is remembered
  const node = el.stepIngredientsNode({ text: "Salz und Mehl mischen", ingredients: ["0.5 TL Salz", "250 g Mehl"] });
  assert.equal(node.dataset.role, "cook-step-ingredients");
  assert.deepEqual([...node.querySelectorAll("li")].map((li) => li.textContent), ["½ TL Salz", "250 g Mehl"]);
  assert.equal(el.stepIngredientsNode({ text: "Rühren", ingredients: [] }), null);
});
