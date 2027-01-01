// 7.3 (Block 88, #352, #359–#362): loyalty cards, checkout view, didn't get it, expected total, share the list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, D, makeHass, mount, go, flush, $, $$ } from "./dashboard-setup.mjs";

const shop = await import("../../custom_components/larder/frontend/larder-dashboard-checkout.js");

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
const ITEMS = [
  { list: "todo.einkaufen", list_name: "Einkaufen", uid: "u1", summary: "Senf", section: "dry", known: true, price: 1.5, description: "2×", here: true, stores: ["Aldi"], often_missing: { count: 2, try: "dm" } },
  { list: "todo.einkaufen", list_name: "Einkaufen", uid: "u2", summary: "Salz", section: "dry", known: false, price: null, here: null, stores: [] },
  { list: "todo.einkaufen", list_name: "Einkaufen", uid: "u3", summary: "Äpfel", section: "produce", known: false, price: null, description: "1 kg", stores: [] },
  { list: "todo.einkaufen", list_name: "Einkaufen", uid: "u4", summary: "Hefe", section: "fridge", known: true, price: 0.15, kept: true, stores: [] },
];

function shopHass({ admin = true, store = "Aldi", checkout = null, cards = [] } = {}) {
  const hass = makeHass(DOSES, { admin });
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/shopping_suggest`) return { chips: [], known: [] };
    if (msg.type === `${D}/shopping_mode`) return { order: ["produce", "dry", "fridge"], items: ITEMS.map((i) => ({ ...i })), store, stores: [{ name: "Aldi" }, { name: "dm" }] };
    if (msg.type === `${D}/checkout`) {
      hass.sent.push(msg);
      return checkout;
    }
    if (msg.type === `${D}/loyalty_cards`) return { cards };
    if ([`${D}/shopping_missed`, `${D}/voucher_redeem`, `${D}/loyalty_card_save`, `${D}/loyalty_card_delete`].includes(msg.type)) {
      const { request_id: _id, ...clean } = msg;
      hass.sent.push(clean);
      if (msg.type === `${D}/voucher_redeem`) return msg.amount ? { removed: false, value: 7 } : { removed: true, value: 0 };
      if (msg.type === `${D}/loyalty_card_save` && msg.number === "123") throw { code: "invalid_number", message: "x" };
      return { content: "Senf", missing: 1, cards: [] };
    }
    return base(msg);
  };
  return hass;
}

async function shopping(hass) {
  const el = mount(hass);
  await flush();
  el.setView("shopping");
  await flush();
  await flush();
  return el;
}

test("share text: by section in the shop's order, with amount and note", () => {
  const text = shop.shareText(ITEMS.slice(0, 3), { heading: "Einkaufsliste (Aldi)", sectionNames: { produce: "Obst & Gemüse", dry: "Trockenes" }, order: ["produce", "dry"] });
  assert.equal(text, "Einkaufsliste (Aldi)\n\nObst & Gemüse\n- Äpfel (1 kg)\n\nTrockenes\n- Senf (2×)\n- Salz");
  assert.match(shop.svgSource(SVG), /^data:image\/svg\+xml;charset=utf-8,%3Csvg/);
});

test("zone of a card: the person of the user is in it", () => {
  const hass = makeHass(DOSES);
  hass.user = { id: "u-yan", is_admin: true };
  hass.states["person.yan"] = { entity_id: "person.yan", state: "Lidl", attributes: { user_id: "u-yan" } };
  hass.states["zone.lidl"] = { entity_id: "zone.lidl", state: "0", attributes: { friendly_name: "Lidl" } };
  assert.equal(shop.zoneStore(hass, [{ name: "Payback", store: "Rewe", zone: "" }, { name: "Lidl Plus", store: "Lidl", zone: "zone.lidl" }]), "Lidl");
  hass.states["person.yan"].state = "home";
  assert.equal(shop.zoneStore(hass, [{ name: "Lidl Plus", store: "Lidl", zone: "zone.lidl" }]), null);
});

test("shopping mode: total names what has no price, didn't get it, kept for next time", async () => {
  const hass = shopHass();
  const el = await shopping(hass);
  const total = $(el, '[data-role="shop-total"]');
  assert.equal(total.tagName, "DETAILS");
  assert.match(total.textContent, /3,00\s€ offen · 2 ohne Preis/);
  assert.match(total.textContent, /Ohne Preis: Salz, Äpfel/);
  // often missing here
  assert.match($(el, '[data-uid="u1"]').textContent, /fehlt hier oft \(2×\) – dm\?/);
  // kept for the next trip: folded, with "bring back"
  const kept = $(el, '[data-role="shop-kept"]');
  assert.match(kept.textContent, /Nicht bekommen – nächstes Mal \(1\)/);
  assert.equal(kept.querySelector('[data-uid="u4"]') !== null, true);
  kept.querySelector('[data-role="shop-kept-back"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/shopping_missed`, summary: "Hefe", action: "clear" });
  // didn't get it: next trip or another shop
  $(el, '[data-uid="u1"] [data-role="shop-missed"]').click();
  let form = $(el, "form.dialog");
  assert.match(form.querySelector("h2").textContent, /„Senf“ nicht bekommen/);
  assert.deepEqual([...form.querySelectorAll('[data-role="missed-store-chip"]')].map((b) => b.textContent), ["dm"]);
  form.querySelector('[data-role="missed-next"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/shopping_missed`, summary: "Senf", action: "next", store: "Aldi" });
  $(el, '[data-uid="u1"] [data-role="shop-missed"]').click();
  form = $(el, "form.dialog");
  form.querySelector('[data-role="missed-store-chip"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/shopping_missed`, summary: "Senf", action: "store", store: "Aldi", target: "dm", once: true });
});

test("share the list: preview, copy, share sheet", async () => {
  const hass = shopHass({ store: null });
  const el = await shopping(hass);
  let copied = null;
  Object.defineProperty(globalThis, "navigator", { value: { clipboard: { writeText: async (t) => (copied = t) }, share: async (d) => (globalThis.__shared = d) }, configurable: true });
  $(el, '[data-role="shop-more"]').click();
  $(el, 'form.dialog [data-role="shop-share"]').click();
  const form = $(el, "form.dialog");
  const text = form.querySelector('[data-f="share-text"]').value;
  assert.match(text, /^Einkaufsliste\n\n🥦 Obst & Gemüse\n- Äpfel \(1 kg\)/);
  assert.ok(!text.includes("Hefe")); // kept for next time
  form.querySelector('[data-role="share-copy"]').click();
  await flush();
  assert.equal(copied, text);
  assert.equal(form.querySelector('[data-role="share-status"]').textContent, "Kopiert.");
  form.querySelector('[data-role="share-send"]').click();
  await flush();
  assert.equal(globalThis.__shared.text, text);
  delete globalThis.navigator;
});

test("checkout view: card as barcode, vouchers closest first, mark used", async () => {
  const checkout = {
    store: "Aldi",
    cards: [{ id: "c1", name: "Aldi Card", store: "Aldi", number: "4006381333931", format: "ean13", svg: SVG }],
    vouchers: [
      { device_id: "v1", name: "Aldi", value: 5, valid_until: "2026-12-20", days: 3, code: "GUT-42", svg: SVG },
      { device_id: "v2", name: "Aldi Gutschein", value: 10, valid_until: "2027-03-01", days: 80 },
    ],
  };
  const hass = shopHass({ checkout });
  const el = await shopping(hass);
  $(el, '[data-role="shop-checkout"]').click();
  await flush();
  const form = $(el, "form.dialog");
  assert.equal(form.querySelector("h2").textContent, "💳 An der Kasse – Aldi");
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/checkout`, store: "Aldi" });
  const slides = [...form.querySelectorAll('[data-role="checkout-slides"] > section')];
  assert.equal(slides.length, 3);
  assert.match(slides[0].querySelector("img").src, /^data:image\/svg\+xml/);
  assert.match(slides[0].textContent, /4006381333931/);
  assert.match(slides[1].textContent, /🎟 Aldi.*5,00\s€.*noch 3 Tage.*Code: GUT-42/s);
  assert.match(form.textContent, /3 Karten und Gutscheine – wischen/);
  slides[1].querySelector('[data-role="voucher-used"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/voucher_redeem`, device_id: "v1" });
  assert.ok(slides[1].classList.contains("done"));
  slides[2].querySelector('[data-f="voucher-part"]').value = "3,50";
  slides[2].querySelector('[data-role="voucher-part-redeem"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/voucher_redeem`, device_id: "v2", amount: 3.5 });
  assert.match(slides[2].textContent, /Noch 7,00\s€ übrig/);
});

test("checkout view: an image entity's picture; nothing there", async () => {
  const hass = shopHass({ checkout: { store: "Lidl", cards: [{ id: "c2", name: "Lidl Plus", store: "Lidl", entity: "image.lidl_card", number: "" }], vouchers: [] }, store: "Lidl" });
  hass.states["image.lidl_card"] = { entity_id: "image.lidl_card", state: "2026-12-13", attributes: { entity_picture: "/api/image_proxy/image.lidl_card?token=abc" } };
  const el = await shopping(hass);
  $(el, '[data-role="shop-checkout"]').click();
  await flush();
  assert.equal($(el, 'form.dialog [data-role="checkout-slides"] img').getAttribute("src"), "/api/image_proxy/image.lidl_card?token=abc");
  hass.callWS = async (msg) => (msg.type === `${D}/checkout` ? { store: "Edeka", cards: [], vouchers: [] } : { cards: [] });
  await el.openCheckout("Edeka");
  assert.match($(el, '[data-role="checkout-empty"]').textContent, /Für Edeka gibt es keine Kundenkarte/);
});

test("loyalty cards: list, add with a number or an image entity, wrong number", async () => {
  const cards = [{ id: "c1", name: "Payback", store: "Rewe", number: "4006381333931", format: "ean13", svg: SVG }];
  const hass = shopHass({ cards });
  hass.states["image.lidl_card"] = { entity_id: "image.lidl_card", state: "x", attributes: { friendly_name: "Lidl Plus Karte" } };
  const el = mount(hass);
  await flush();
  await go(el, "more");
  $(el, 'main button[data-role="menu-cards"]').click();
  await flush();
  let form = $(el, "form.dialog");
  assert.match(form.querySelector('[data-role="cards-list"]').textContent, /Payback.*Rewe · 4006381333931/);
  form.querySelector('[data-role="card-add"]').click();
  form = $(el, "form.dialog");
  form.querySelector('[data-f="card-name"]').value = "Aldi";
  form.querySelector('[data-f="card-number"]').value = "123";
  form.querySelector('[data-role="card-save"]').click();
  await flush();
  assert.match(form.querySelector('[data-role="card-status"]').textContent, /passt nicht zum Strichcode/);
  const source = form.querySelector('[data-f="card-source"]');
  source.value = "entity";
  source.dispatchEvent(new Event("change"));
  form.querySelector('[data-f="card-entity"]').value = "image.lidl_card";
  form.querySelector('[data-f="card-name"]').value = "Lidl Plus";
  form.querySelector('[data-f="card-store"]').value = "Lidl";
  form.querySelector('[data-f="card-number"]').value = "";
  form.querySelector('[data-role="card-save"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/loyalty_card_save`, name: "Lidl Plus", store: "Lidl", zone: "", entity: "image.lidl_card", format: "ean13", number: "" });
  // edit and delete
  $(el, 'form.dialog [data-role="card-delete"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/loyalty_card_delete`, card_id: "c1" });
  assert.equal($$(el, "form.dialog [data-card]").length, 1);
});
