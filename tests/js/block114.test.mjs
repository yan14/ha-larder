// Block 114 (7.29): "Genuss / Hobby" suggested for a brand or product known from there.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, D, DOSES, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

const PLACE = { area_id: "shisha", area: "Shisha Keller", compartment: "Oben" };

async function open(answers = {}) {
  const hass = makeHass(DOSES);
  hass.areas = { ...hass.areas, shisha: { area_id: "shisha", name: "Shisha Keller", labels: Object.values(hass.areas)[0].labels } };
  const base = hass.callWS;
  const all = { leisure: { areas: ["shisha"], allowed: true }, create_items: { items: [] }, ...answers };
  hass.callWS = async (msg) => {
    const key = msg.type.replace(`${D}/`, "");
    if (!(key in all)) return base(msg);
    hass.wsCalls.push(msg);
    return all[key];
  };
  const el = mount(hass);
  await el.loadLeisureInfo(true);
  await flush();
  return { el, sent: (type) => hass.wsCalls.filter((m) => m.type === `${D}/${type}`) };
}

test("an unknown barcode of a known brand is added in the leisure area, not as a household item", async () => {
  const { el } = await open({ stock_code: { code: "4006381333931", name: "Grape 200g", entries: [], product: { brand: "Al Fakher", ean: "4006381333931" }, product_type: "product", leisure: PLACE } });
  await el.takeByCode("4006381333931");
  $(el, '[data-role="code-add"]').click();
  await flush();
  assert.equal($(el, '[data-f="area"]').value, "shisha");
  assert.equal($(el, '[data-f="compartment"]').value, "Oben");
  assert.equal($(el, '[data-i="content"]').value, "Grape 200g");
  assert.ok($(el, '[data-i="date"]')); // a pack, no household item
});

test("＋: one tap changes to the leisure area, what is typed stays", async () => {
  const { el, sent } = await open({ place_suggest: { suggestion: null, household: true, leisure: PLACE } });
  el.openItemsDialog("household", { rows: [{ content: "Grape 200g", quantity: 3, product: { brand: "Al Fakher", source: "openproductfacts" }, price: 12.5 }] });
  await flush();
  assert.deepEqual([sent("place_suggest")[0].brand, sent("place_suggest")[0].food], ["Al Fakher", false]);
  const hint = $(el, '[data-role="as-leisure"]');
  assert.equal(hint.hidden, false);
  assert.match(hint.textContent, /Shisha Keller/);
  hint.click();
  await flush();
  assert.equal($(el, '[data-f="area"]').value, "shisha");
  assert.equal($(el, '[data-i="content"]').value, "Grape 200g");
  assert.equal($(el, '[data-i="quantity"]').value, "3");
  assert.equal($(el, '[data-i="price"]').value.replace(",", "."), "12.50");
  assert.equal($(el, '[data-role="as-leisure"]'), null);
});

test("＋: no hint without a suggestion", async () => {
  const { el } = await open({ place_suggest: { suggestion: null, household: true } });
  el.openItemsDialog("pack", { rows: [{ content: "Zahnpasta", quantity: 1 }] });
  await flush();
  assert.equal($(el, '[data-role="as-leisure"]').hidden, true);
  assert.equal($(el, '[data-role="as-household"]').hidden, false);
});

test("put away with places: the area and the kind are chosen, the brand is sent", async () => {
  const { el, sent } = await open({ put_away_plan: { items: [{ name: "Grape 200g", kind: "pack", ...PLACE, reason: "leisure" }] } });
  await el.openPlacedCreate([{ name: "Grape 200g", code: "4006381333931", product: { brand: "Al Fakher" }, product_type: "product" }]);
  await flush();
  assert.equal(sent("put_away_plan")[0].items[0].brand, "Al Fakher");
  assert.equal($(el, '[data-f="placed-kind"]').value, "leisure");
  assert.equal($(el, '[data-f="placed-area"]').value, "shisha");
  assert.equal($(el, '[data-f="placed-compartment"]').value, "Oben");
  assert.match($(el, '[data-role="placed-why"]').textContent, /liegt schon hier/);
  void dom;
});
