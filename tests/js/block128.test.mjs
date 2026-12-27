// Block 128 (7.43, #497): claims, contacts of maker and shop, one receipt for several appliances
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";
import { phoneLink } from "../../custom_components/larder/frontend/larder-dashboard-claims.js";

const CLAIM = { id: "c1", status: "reported", problem: "<b>Piept</b>", to: "shop", number: "R-1", reported: "2026-12-01", remind_on: "2026-12-20" };
const NAS = { id: "n1", name: "NAS", brand: "Netz", model: "N4", serial: "S-9", shop: "Huber", bought: "2026-01-05", remind_days: 30, until: "2030-01-01", days_left: 900, status: "ok", photos: {}, claims: [CLAIM, { id: "c0", status: "done", result: "repaired", reported: "2026-02-01", done: "2026-02-09" }],
  contacts: { shop: { kind: "shop", name: "Huber", phone: "+49 (0)821 12-3", email: "a@example.com", url: "https://example.com", address: "Weg 1\n86150 Augsburg" } } };
const PLAIN = { id: "p1", name: "Bohrer", remind_days: 30, until: null, days_left: null, status: "none", photos: {} };
const WITH = { ...PLAIN, id: "w1", name: "Säge", shop: "Huber", bought: "2026-03-01", photos: { receipt: "/r.jpg" } };

async function world({ fail, ai = false } = {}) {
  const hass = makeHass(DOSES);
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    if (msg.type.startsWith("larder/appliance")) hass.sent.push(msg);
    if (fail && msg.type === fail.type) throw Object.assign(new Error("x"), { code: fail.code });
    if (msg.type === "larder/settings") return { ...(await base(msg)), claims_due: [{ id: "n1", name: "NAS", since: "2026-12-20" }, { id: "p1", name: "Bohrer", since: "2026-12-21" }] };
    if (msg.type === "larder/appliances") return { appliances: [NAS, PLAIN, WITH] };
    if (/appliance_(claim|contact|receipt)_/.test(msg.type)) return { appliance: { ...NAS, claims: [] }, claims_due: [] };
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.loadSettings();
  await flush();
  if (ai) el._aiAllowed = () => true;
  return { el, hass };
}
const role = (el, r) => $(el, `[data-role="${r}"]`);
const input = (el, f) => $(el, `[data-f="${f}"]`);
const last = (hass) => {
  const { request_id, id, ...msg } = hass.sent.at(-1);
  return msg;
};
const choose = (node, value) => {
  node.value = value;
  node.dispatchEvent(new Event("change"));
};

test("phone numbers as links", () => {
  assert.equal(phoneLink("+49 (0)821 12-3"), "tel:+49821123");
  assert.equal(phoneLink("0821 / 123"), "tel:0821123");
  assert.equal(phoneLink("-"), null);
});

test("start page: ask again, a tap opens the appliance", async () => {
  const { el } = await world();
  const line = el.claimLine();
  assert.match(line.textContent, /NAS: bei der Reklamation nachfragen und 1 weitere/);
  line.querySelector("button").click();
  await flush();
  assert.match(role(el, "appliance-claims").textContent, /gemeldet/);
  el.setClaimsDue([]);
  assert.equal(el.claimLine(), null);
});

test("an open claim with its text, finished ones as history", async () => {
  const { el } = await world();
  assert.match(el.claimState(NAS), /🛠 gemeldet · 1\. Dez\. 2026/);
  assert.equal(el.claimState(PLAIN), "");
  el.openAppliance(NAS);
  const box = role(el, "appliance-claims");
  assert.equal(box.querySelector("b"), null);
  assert.match(role(el, "claim-history").textContent, /Erledigt \(1\)erledigt: repariert/);
  const text = role(el, "claim-text").querySelector("textarea").value;
  for (const part of ["NAS, Netz, N4", "Seriennummer: S-9", "5. Jan. 2026, Huber", "Vorgangsnummer: R-1", "<b>Piept</b>"]) assert.ok(text.includes(part), part);
  assert.match(role(el, "claim-mail").href, /^mailto:a@example\.com\?subject=Reklamation/);
});

test("report, send in, done: only what belongs to the step is asked and sent", async () => {
  const { el, hass } = await world();
  el.openAppliance(PLAIN);
  role(el, "claim-add").click();
  assert.ok(input(el, "claim-sent").parentElement.hidden && input(el, "claim-result").parentElement.hidden);
  input(el, "claim-problem").value = "Kaputt";
  role(el, "claim-save").click();
  await flush();
  const made = last(hass);
  assert.equal(made.type, "larder/appliance_claim_save");
  assert.deepEqual([made.status, made.problem, made.sent, made.result, "claim_id" in made, "new_serial" in made], ["reported", "Kaputt", null, null, false, false]);

  el.openAppliance(NAS);
  role(el, "claim-edit").click();
  choose(input(el, "claim-status"), "done");
  assert.ok(input(el, "claim-done").value && input(el, "claim-remind_on").parentElement.hidden);
  const before = hass.sent.length;
  role(el, "claim-save").click();
  await flush();
  assert.equal(hass.sent.length, before); // a result is needed
  assert.match(role(el, "claim-form").textContent, /Ergebnis wählen/);
  choose(input(el, "claim-result"), "replaced");
  input(el, "claim-new_serial").value = "NEU";
  role(el, "claim-save").click();
  await flush();
  const done = last(hass);
  assert.deepEqual([done.claim_id, done.result, done.new_serial, done.new_until, done.remind_on], ["c1", "replaced", "NEU", null, null]);
  assert.deepEqual(el._claimsDue, []);
});

test("a claim is deleted only with the second tap", async () => {
  const { el, hass } = await world();
  el.openAppliance(NAS);
  role(el, "claim-edit").click();
  role(el, "claim-remove").click();
  assert.equal(hass.sent.filter((m) => m.type.endsWith("claim_remove")).length, 0);
  role(el, "claim-remove").click();
  await flush();
  assert.deepEqual(last(hass), { type: "larder/appliance_claim_remove", appliance_id: "n1", claim_id: "c1" });
});

test("contacts: links to call, write and find; a refused field is named", async () => {
  const { el, hass } = await world({ fail: { type: "larder/appliance_contact_save", code: "bad_url" } });
  el.openAppliance(PLAIN);
  assert.match(role(el, "appliance-contacts").textContent, /Trag Marke oder Laden ein/);
  el.openAppliance(NAS);
  assert.equal(role(el, "contact-phone").getAttribute("href"), "tel:+49821123");
  assert.match(role(el, "contact-map").href, /openstreetmap\.org\/search\?query=Weg%201%2C%2086150/);
  assert.equal(role(el, "contact-url").rel, "noopener noreferrer");
  assert.equal(role(el, "contact-add").textContent, "＋ Kontakt Netz");
  role(el, "contact-add").click();
  assert.equal(role(el, "contact-read"), null); // only for the shop, from its receipt
  input(el, "contact-phone").value = "0800 1";
  role(el, "contact-save").click();
  await flush();
  assert.deepEqual(last(hass), { type: "larder/appliance_contact_save", appliance_id: "n1", kind: "maker", url: null, phone: "0800 1", email: null, address: null, hours: null, note: null });
  assert.match(role(el, "contact-form").textContent, /muss mit https:\/\/ beginnen/);
});

test("the shop from the receipt: only when asked, typed text stays, nothing is saved", async () => {
  const { el, hass } = await world({ ai: true });
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, blob: async () => new Blob(["x"]) });
  const asked = [];
  hass.fetchWithAuth = async (url) => {
    asked.push(url);
    return { ok: true, json: async () => ({ phone: "0821 9", address: "Weg 2" }) };
  };
  el.openAppliance({ ...WITH, contacts: {} });
  role(el, "contact-add").click();
  assert.deepEqual(asked, []);
  input(el, "contact-phone").value = "110";
  role(el, "contact-read").click();
  await flush();
  await flush();
  globalThis.fetch = real;
  assert.deepEqual(asked, ["/api/larder/appliance_read?slot=shop"]);
  assert.deepEqual([input(el, "contact-phone").value, input(el, "contact-address").value], ["110", "Weg 2"]);
  assert.ok(!hass.sent.some((m) => m.type.endsWith("contact_save")));
});

test("the receipt of another appliance", async () => {
  const { el, hass } = await world();
  el.openAppliance({ ...WITH, receipt_shared: ["Bohrer"] });
  assert.match($(el, ".appliancephotos").textContent, /Derselbe Beleg wie bei Bohrer/);
  el.openAppliance(PLAIN);
  role(el, "receipt-share").click();
  await flush();
  assert.deepEqual($$(el, '[data-role="receipt-from"] .name').map((n) => n.textContent), ["Säge"]);
  role(el, "receipt-from").click();
  await flush();
  assert.deepEqual(last(hass), { type: "larder/appliance_receipt_share", appliance_id: "p1", from_id: "w1" });
});
