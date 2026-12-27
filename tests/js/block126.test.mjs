// Block 126 (7.41, #495): price curve, then and now, smaller package, "Good price?", the box in the statistics
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";
import { chartLayout, sizeText } from "../../custom_components/larder/frontend/larder-dashboard-prices.js";

const P = (day, price, store, g = 200) => ({ day, price, store, package: `${g} g`, unit_price: Math.round((price / g) * 1e5) / 100, per: "kg" });
const POINTS = [P("2025-12-03", 2.0, "Rewe"), P("2026-06-01", 1.8, "Aldi"), P("2026-12-20", 2.4, "Rewe", 180)];
const TREND = {
  points: POINTS, basis: "kg",
  compare: { percent: 33, year: true, basis: "kg", then: POINTS[0], now: POINTS[2] },
  smaller: { then: { ...POINTS[0], amount: 200, unit: "g" }, now: { ...POINTS[2], amount: 180, unit: "g" }, less: 10, percent: 33 },
};
const RATING = { level: "good", basis: "kg", value: 9, usual: 10, low: 8.5, lowest: POINTS[1], last: POINTS[2], count: 3, percent: -10 };
const OVERVIEW = {
  known: 9, days: 365, up: [{ name: "Kaffee", ...TREND.compare }], down: [], smaller: [{ name: "Schinken", ...TREND.smaller }],
  basket: { count: 5, priced: 4, total: 80, missing: ["<b>Brot</b>"], earlier: { months: 6, day: "2026-06-27", count: 3, then: 40, now: 44, percent: 10, size_unknown: 1 },
    stores: [{ store: "Aldi", known: 4, of: 4, compared: 3, here: 30, elsewhere: 36, percent: -17 }, { store: "Edeka", known: 1, of: 4 }] },
};
const plain = (node) => node.textContent.replace(/\u00a0|\u202f/g, " ");
const role = (el, r) => $(el, `[data-role="${r}"]`);

async function world({ trend = TREND, overview = OVERVIEW, check = RATING, prices = true, fail } = {}) {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    if (/larder\/price_/.test(msg.type)) hass.sent.push(msg);
    if (msg.type === fail) throw new Error("x");
    if (msg.type === "larder/product_history") return { name: "Schinken", records: [], summary: { count: 0 }, price_history: [{ price: 2 }, { price: 2.4 }], ...(trend ? { trend } : {}) };
    if (msg.type === "larder/statistics") return { containers: { filled: 1, empty: 0, soon: 0, expired: 0 }, emptied: 0, months: [] };
    if (msg.type === "larder/price_overview") return overview;
    if (msg.type === "larder/price_check") return msg.price ? check : { known: 3, size: { amount: 1500, unit: "ml" } };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  const before = el.feature.bind(el);
  el.feature = (name) => (name === "prices" ? prices : before(name));
  return { el, hass };
}
const type = async (input, value) => {
  input.value = value;
  input.dispatchEvent(new Event("input"));
  await new Promise((r) => setTimeout(r, 330));
  await flush();
};

test("a price holds until the next one, one price only is a line in the middle", () => {
  const { x, y, line } = chartLayout(POINTS, "kg");
  assert.ok(x[0] < x[1] && x[1] < x[2] && y[1] > y[0] && y[2] < y[0]);
  assert.match(line, /^M[\d.]+ [\d.]+H[\d.]+V[\d.]+H[\d.]+V[\d.]+$/);
  assert.ok(chartLayout([POINTS[0], POINTS[0]], "pack").y.every(Number.isFinite));
  assert.deepEqual([[1500, "ml"], [180, "g"], [6, "pcs"]].map(([amount, unit]) => sizeText({ language: "de" }, { amount, unit })), ["1,5 l", "180 g", "6×"]);
});

test("product view: curve, then and now, less in it, all prices – instead of the short line", async () => {
  const { el } = await world();
  await el.openProduct("Schinken");
  assert.equal(role(el, "history-prices"), null);
  const svg = $(el, ".pricechart svg");
  assert.match(svg.getAttribute("aria-label"), /Schinken: Preis je kg, 3 Preise/);
  assert.equal(svg.querySelectorAll("circle").length, 3);
  assert.match(plain(role(el, "price-point")), /20\. Dez\. 2026, Rewe · 180 g · 2,40 € · 13,33 €\/kg/);
  svg.getBoundingClientRect = () => ({ left: 0, width: 320 });
  svg.dispatchEvent(Object.assign(new Event("pointerdown"), { clientX: 5 }));
  assert.match(plain(role(el, "price-point")), /3\. Dez\. 2025, Rewe/);
  assert.match(plain(role(el, "price-change")), /33 % teurer als vor einem Jahr13,33 €\/kg statt 10,00 €\/kg \(3\. Dez\. 2025, Rewe\)/);
  assert.match(plain(role(el, "price-smaller")), /Weniger drin: 180 g statt 200 g \(−10 %\)/);
  assert.equal(role(el, "price-table").querySelectorAll("td").length, 12);
});

test("without the answer of a newer backend, or without prices, all is as before", async () => {
  const { el } = await world({ trend: null });
  await el.openProduct("Schinken");
  assert.equal(role(el, "price-trend"), null);
  assert.ok(role(el, "history-prices"));
  const off = await world({ prices: false });
  await off.el.openProduct("Schinken");
  assert.equal(role(off.el, "price-trend"), null);
  assert.equal(off.el.priceCheck("Senf"), null);
  assert.equal(off.el.priceRating({ rating: RATING }), null);
});

test("Good price?: the usual size is filled in, the answer comes by itself", async () => {
  const { el, hass } = await world();
  await el.openProduct("Schinken");
  const box = role(el, "price-check");
  box.open = true;
  box.dispatchEvent(new Event("toggle"));
  await flush();
  const [price, size] = box.querySelectorAll("input");
  assert.equal(size.value, "1,5 l");
  await type(price, "1,80");
  assert.deepEqual({ ...hass.sent.at(-1) }, { type: "larder/price_check", content: "Schinken", price: 1.8, package: "1,5 l" });
  assert.match(plain(role(el, "price-verdict")), /👍 Guter Preis10 % unter eurem üblichen Preis von 10,00 €\/kg · am billigsten bisher: 8,50 €\/kg \(1\. Juni 2026, Aldi\)/);
  await type(price, "");
  assert.equal(role(el, "price-verdict").textContent, "");
});

test("no verdict: said why, with the last price", async () => {
  const { el } = await world({ check: { level: "unknown", reason: "few", last: POINTS[2] } });
  await el.openProduct("Schinken");
  await type($(el, '[data-f="price-check-price"]'), "2");
  assert.match(plain(role(el, "price-verdict")), /Noch zu wenige Preise für ein Urteil\.Zuletzt 2,40 € \(20\. Dez\. 2026, Rewe, 180 g\)/);
});

test("an offer says whether it is a good one", async () => {
  const { el } = await world();
  const node = el.offerNode({ summary: "Gouda", offer: { title: "Gouda", shop: "Lidl", price: 2, rating: RATING } });
  assert.match(node.querySelector('[data-role="offer-rating"]').textContent, /Guter Preis/);
  assert.equal(el.offerNode({ summary: "Gouda", offer: { title: "Gouda", shop: "Lidl", price: 2 } }).querySelector('[data-role="offer-rating"]'), null);
});

test("statistics: basket, stores, changes; names are text and open the product", async () => {
  const { el } = await world();
  el.setView("stats");
  await flush();
  await flush();
  const box = role(el, "price-overview");
  assert.match(plain(role(el, "price-basket")), /Heute etwa 80,00 € für 4 oft gekaufte Produkte/);
  assert.match(plain(role(el, "price-basket-then")), /3 davon kosten zusammen 44,00 €, vor 6 Monaten waren es 40,00 € \(\+10 %\)/);
  assert.match(plain(role(el, "price-stores")), /Aldi−17 %3 gleiche Produkte: 30,00 €.*Edekaerst 1 von 4 Preisen bekannt/);
  assert.equal(box.querySelector("b"), null);
  role(el, "price-up").querySelector("button").click();
  await flush();
  assert.ok(role(el, "price-trend"));
});

test("statistics: too few prices say so; nothing known, switched off or an older backend: no box", async () => {
  const none = { known: 2, up: [], down: [], smaller: [], basket: null };
  const open = async (options) => {
    const { el } = await world(options);
    el.setView("stats");
    await flush();
    await flush();
    return role(el, "price-overview");
  };
  assert.match((await open({ overview: none })).textContent, /Noch zu wenige Preise/);
  for (const options of [{ overview: { ...none, known: 0 } }, { overview: { off: true } }, { prices: false }, { fail: "larder/price_overview" }]) assert.equal(await open(options), null);
});
