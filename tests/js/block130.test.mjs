// Block 130 (7.45, #53): who put it away and who took it – off by default, then nothing of it is there
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

const NOW = "2026-12-28T10:00:00+01:00";
const PEOPLE = [{ user_id: "a", name: "<b>Anna</b>", shared: false, left_out: false, notify: "auto", suggested: "notify.mobile_app_anna" },
  { user_id: "t", name: "Tablet", shared: true, left_out: false, notify: "auto", suggested: null }, { user_id: "z", name: "Zoe", shared: false, left_out: true, notify: "auto", suggested: null }];
const STATS = { on: true, since: "2026-12-01", months: [{ month: "2026-12", people: [{ name: "<b>Anna</b>", put_away: 2, used: 9, thrown: 0 }, { name: "Yan", put_away: 7, used: 1, thrown: 1 }, { name: null, put_away: 1, used: 0, thrown: 0 }] }] };

async function world({ on = true, admin = true, info = {}, stats = STATS } = {}) {
  const hass = makeHass(DOSES, { admin });
  const base = hass.callWS;
  hass.sent = [];
  hass.callWS = async (msg) => {
    if (msg.type === "larder/settings") return { ...(await base(msg)), features: { people: on } };
    if (!msg.type.startsWith("larder/people")) return base(msg);
    hass.sent.push(msg);
    if (msg.type === "larder/people_info") return { put_away: null, bookings: [], ...info };
    return { left_out: msg.left_out || false, stats, ...(admin ? { people: PEOPLE, phones: ["notify.mobile_app_anna", "notify.mobile_app_yan"] } : {}) };
  };
  const el = mount(hass);
  await flush();
  await el.loadSettings();
  await flush();
  return { el, hass, id: DOSES[0].id };
}
const role = (el, r) => $(el, `[data-role="${r}"]`);
const line = (el, id) => el._classic._cards.get(id).q(".peopleline");

test("switched off there is nothing of it", async () => {
  const { el, hass, id } = await world({ on: false });
  el.openDetail(id);
  await flush();
  assert.equal(line(el, id).hidden, true);
  await el.openProduct("Lachs");
  assert.equal(role(el, "product-people"), null);
  el.setView("more");
  await flush();
  assert.equal(role(el, "menu-people"), null);
  assert.deepEqual(hass.sent, []);
});

test("at an entry: who put it away, who took from it, unknown stays unknown", async () => {
  const booking = { ts: NOW, kind: "eaten", content: "Lachs", item_kind: "pack", n: 1, who: null };
  let { el, id } = await world({ info: { put_away: { who: ["<b>Anna</b>", "Yan"], unknown: true, at: NOW }, bookings: [booking, { ...booking, kind: "added", who: "Yan" }] } });
  el.openDetail(id);
  await flush();
  assert.match(line(el, id).textContent, /Eingelagert von <b>Anna<\/b>, Yan und unbekannt · 28\.12\.2026/);
  assert.match(line(el, id).textContent, /Zuletzt: .*unbekannt/);
  assert.equal(line(el, id).querySelector("b"), null);
  ({ el, id } = await world({ info: { put_away: { who: [], unknown: true, at: NOW } } }));
  el.openDetail(id);
  await flush();
  assert.match(line(el, id).textContent, /von wem, ist nicht bekannt/);
});

test("in the product view: the last bookings", async () => {
  const { el } = await world({ info: { bookings: [{ ts: NOW, kind: "added", content: "Lachs", item_kind: "pack", n: 2, who: "Yan" }, { ts: NOW, kind: "thrown", content: "Lachs", item_kind: "pack", n: 1, who: null }] } });
  await el.openProduct("Lachs");
  const text = role(el, "product-people").textContent;
  assert.match(text, /Lachs \+2/);
  assert.match(text, /Yan/);
  assert.match(text, /unbekannt/);
  assert.doesNotMatch(text, /Automatik/);
});

test("people: phones, shared devices, figures by the alphabet", async () => {
  const { el, hass } = await world();
  el.setView("more");
  await flush();
  role(el, "menu-people").click();
  await flush();
  const boxes = $$(el, '[data-role="person"]');
  assert.equal(boxes.length, 3);
  assert.equal(boxes[0].querySelector("b"), null);
  assert.match(boxes[0].textContent, /automatisch: notify\.mobile_app_anna/);
  assert.equal(boxes[1].querySelector("select"), null); // a shared device has no phone
  assert.equal(boxes[2].querySelector("input"), null); // who is not named decides alone
  const cells = $$(el, ".peopletable tr").map((tr) => [...tr.children].map((c) => c.textContent));
  assert.deepEqual(cells, [["Person", "eingeräumt", "verbraucht", "weggeworfen"], ["<b>Anna</b>", "2", "9", "0"], ["Yan", "7", "1", "1"], ["unbekannt", "1", "0", "0"]]);
  const phone = role(el, "person-phone");
  phone.value = "notify.mobile_app_yan";
  phone.dispatchEvent(new Event("change"));
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: "larder/people_set", user_id: "a", person: { notify: "notify.mobile_app_yan" } });
  role(el, "people-stats").click();
  await flush();
  assert.equal(hass.sent.at(-1).stats, false);
  assert.match(role(el, "people-status").textContent, /Gespeichert/);
});

test("everybody may ask not to be named, and is asked first", async () => {
  const { el, hass } = await world({ admin: false, stats: { on: false, since: null } });
  await el.openPeople();
  assert.equal($$(el, '[data-role="person"]').length, 0);
  assert.equal(role(el, "people-stats"), null);
  dom.window.confirm = () => false;
  role(el, "people-me").click();
  await flush();
  assert.equal(role(el, "people-me").checked, false);
  assert.equal(hass.sent.length, 1);
  dom.window.confirm = () => true;
  role(el, "people-me").click();
  await flush();
  assert.deepEqual(hass.sent.at(-1), { type: "larder/people_me", left_out: true });
});
