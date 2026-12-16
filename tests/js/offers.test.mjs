// 7.11 (Block 96, #378–#382): offers on the shopping list, coupons at the checkout.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, D, makeHass, mount, flush, $, $$ } from "./dashboard-setup.mjs";

const mod = await import("../../custom_components/larder/frontend/larder-dashboard-offers.js");

const BUTTER = { title: "Kerrygold Süßrahmbutter 250 g", shop: "REWE", price: 1.79, regular: 2.49, valid_until: "2026-12-21" };
const ITEMS = [
  { list: "todo.einkaufen", list_name: "Einkaufen", uid: "u1", summary: "Butter", section: "fridge", known: true, stores: [], offer: BUTTER },
  { list: "todo.einkaufen", list_name: "Einkaufen", uid: "u2", summary: "Salz", section: "dry", known: false, stores: [] },
];

function offerHass({ coupons = [] } = {}) {
  const hass = makeHass(DOSES, {});
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    const { request_id: _id, ...clean } = msg;
    if (msg.type === `${D}/shopping_suggest`) return { chips: [], known: [] };
    if (msg.type === `${D}/shopping_mode`) return { order: ["fridge", "dry"], items: ITEMS.map((i) => ({ ...i })), stores: [], offers: 12 };
    if (msg.type === `${D}/offers`) {
      return { configured: true, offers: 12, matches: [
        { key: "butter", name: "Butter", reason: "list", count: 0, offer: BUTTER },
        { key: "spaghetti", name: "Spaghetti", reason: "low", count: 1, offer: { title: "Barilla Spaghetti", shop: "Lidl", price: 0.89 }, stock_up: { amount: 7, months: 3 } },
      ] };
    }
    if (msg.type === `${D}/checkout`) return { store: "Lidl", cards: [], vouchers: [], coupons };
    if (msg.type === `${D}/loyalty_cards`) return { cards: [] };
    if ([`${D}/offer_dismiss`, `${D}/shopping_add`].includes(msg.type)) {
      hass.sent.push(clean);
      return { ok: true };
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
  await flush();
  return el;
}

test("offer line in four languages", () => {
  assert.equal(mod.offerLine({ language: "de" }, BUTTER), "🏷 bei REWE 1,79 € statt 2,49 €");
  assert.equal(mod.offerLine({ language: "en" }, BUTTER), "🏷 at REWE €1.79 instead of €2.49");
  assert.equal(mod.offerLine({ language: "fr" }, { shop: "Lidl" }), "🏷 chez Lidl");
});

test("#379 shopping list: the offer, only offers, dismiss, box for low stock", async () => {
  const hass = offerHass();
  const el = await shopping(hass);
  const line = $(el, '[data-role="shop-offer"]');
  assert.ok(line, "offer under Butter");
  assert.match(line.textContent, /🏷 bei REWE 1,79 € statt 2,49 €/);
  assert.equal($$(el, '[data-role="shop-offer"]').length, 1);
  const only = $(el, '[data-role="shop-only-offers"]');
  assert.equal(only.textContent, "🏷 Nur Angebote (1)");
  only.click();
  await flush();
  assert.deepEqual($$(el, ".boughtrow[data-uid]").map((r) => r.dataset.uid), ["u1"]);
  $(el, '[data-role="shop-only-offers"]').click();
  await flush();
  const box = $(el, '[data-role="shop-offers"]');
  assert.match(box.textContent, /Spaghetti.*🏷 bei Lidl 0,89 €.*knapp · noch 1 da.*Vorrat lohnt sich: 7 reichen ~3 Mon\./);
  assert.ok(!/Butter/.test(box.textContent), "the list entry is not repeated in the box");
  box.querySelector('[data-role="shop-offer-add"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/shopping_add`, item: "Spaghetti" });
  $(el, '[data-role="shop-offer-dismiss"]').click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/offer_dismiss`, product: "Butter", shop: "REWE", title: BUTTER.title });
  assert.ok(!$(el, "dialog[open], .overlay:not([hidden]) form h2"), "dismiss does not open the note");
  el.remove();
});

test("#381 coupons of other integrations at the checkout", async () => {
  const hass = offerHass({ coupons: [{ title: "2 € Rabatt", shop: "Lidl", activated: true, valid_until: "2026-12-20" }, { title: "10 % auf Obst", description: "ab 5 €", activated: false }] });
  const el = mount(hass);
  await flush();
  await el.openCheckout("Lidl");
  await flush();
  const coupons = $$(el, '[data-role="checkout-coupon"]');
  assert.equal(coupons.length, 2);
  assert.match(coupons[0].textContent, /🏷 2 € Rabatt.*gültig bis 2026-12-20 · ✓ aktiviert/);
  assert.match(coupons[1].textContent, /ab 5 € · nicht aktiviert/);
  el.remove();
});
