// Block 145 (7.60, #514): lend containers and appliances
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, D, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const role = (el, name) => $(el, `[data-role="${name}"]`);
const iso = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const start = ({ lent = null, empty = false, due = [] } = {}) => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES);
  const first = Object.values(hass.states).find((s) => s.attributes && (s.attributes.kind || "container") === "container" && s.state && Object.values(hass.entities).some((e) => e.entity_id === s.entity_id) && /^text\./.test(s.entity_id) && "category" in s.attributes);
  const id = hass.entities[first.entity_id].device_id;
  if (lent) hass.states[first.entity_id] = { ...first, state: empty ? "" : first.state, attributes: { ...first.attributes, lent } };
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    sent.push(msg);
    const what = msg.type.slice(D.length + 1);
    if (what === "lent") return { lent: lent ? [{ kind: "container", device_id: id, name: "Box 1", content: first.state, days: -2, ...lent }] : [], due, names: ["Oma", "Ben"] };
    if (what === "lend") return { lent: [], due: [], names: ["Oma"] };
    if (what === "lend_back") return { lent: [], due: [], names: [], was: lent };
    if (what === "empty") return {};
    if (what === "appliances") return { appliances: [{ id: "a1", name: "Bohrmaschine", status: "none", photos: {} }, { id: "a2", name: "Raclette", status: "none", photos: {}, lent: { to: "Ben", since: iso(-3) } }] };
    if (what === "settings") return { ...(await base(msg)), lent_due: due };
    return base(msg);
  };
  return { el: mount(hass), sent, hass, id, content: first.state };
};
const last = (sent, what) => sent.filter((m) => m.type === `${D}/${what}`).pop();
const submit = (el) => $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));

test("lend: what, to whom, back by", async () => {
  const { el, sent, id } = start();
  await settle();
  await el.openLent();
  assert.match(role(el, "lent-list").textContent, /nichts verliehen/);
  role(el, "lent-add").click();
  await settle();
  const what = $(el, '[data-f="lend-what"]');
  assert.ok([...what.options].some((o) => o.textContent === "Bohrmaschine") && ![...what.options].some((o) => o.textContent === "Raclette"));
  submit(el);
  await settle();
  assert.match($(el, "form.dialog .error").textContent, /wähle/);
  what.value = id;
  submit(el);
  await settle();
  assert.match($(el, "form.dialog .error").textContent, /an wen/);
  $$(el, '[data-role="lend-name"]')[0].click();
  $(el, '[data-f="lend-until"]').value = iso(-1);
  submit(el);
  await settle();
  assert.match($(el, "form.dialog .error").textContent, /vor dem Verleihen/);
  $(el, '[data-f="lend-until"]').value = iso(5);
  submit(el);
  await settle();
  const msg = last(sent, "lend");
  assert.deepEqual([msg.device_id, msg.to, msg.since, msg.until], [id, "Oma", iso(0), iso(5)]);
});

test("away: on the tile and in the search, not among what is at home", async () => {
  const { el, id } = start({ lent: { to: "Oma", since: iso(-9), until: iso(-2) } });
  await settle();
  const row = el._rows().find((r) => r.id === id);
  assert.equal(row.days, null);
  assert.ok(!el._homeRows().some((r) => r.id === id));
  assert.equal($$(el, `.urgent [data-id="${id}"]`).length, 0);
  el.setView("containers");
  await settle();
  assert.match($(el, `[data-id="${id}"]`).textContent, /🤝 bei Oma/);
  const input = el.openSearch("oma");
  await settle();
  assert.match(role(el, "search-lent").textContent, /seit 2 Tagen überfällig/);
  input.value = "";
  role(el, "search-results");
});

test("back: with contents it asks, an empty one is back with the scan", async () => {
  const lent = { to: "Oma", since: iso(-9) };
  const full = start({ lent });
  await settle();
  const row = full.el._rows().find((r) => r.id === full.id);
  assert.equal(full.el.scannedLent(row), true);
  assert.equal(last(full.sent, "lend_back"), undefined);
  role(full.el, "lent-back-empty").click();
  await settle();
  assert.equal(last(full.sent, "lend_back").device_id, full.id);
  assert.equal(last(full.sent, "empty").outcome, "eaten");
  role(full.el, "lent-undo").click();
  await settle();
  assert.equal(last(full.sent, "undo_recent").device_id, full.id);
  assert.deepEqual([last(full.sent, "lend").to, last(full.sent, "lend").since], ["Oma", iso(-9)]);

  const bare = start({ lent, empty: true });
  await settle();
  assert.equal(bare.el.scannedLent(bare.el._rows().find((r) => r.id === bare.id)), true);
  await settle();
  assert.equal(last(bare.sent, "lend_back").device_id, bare.id);
  assert.equal(last(bare.sent, "empty"), undefined);
  assert.equal(bare.el.scannedLent(bare.el._rows().find((r) => !r.lent)), false);
});

test("the start page says what should be back, and the appliance knows it", async () => {
  const { el } = start({ due: [{ kind: "appliance", appliance_id: "a2", name: "Raclette", content: "", to: "Ben", since: iso(-9), until: iso(-1), days: -1 }] });
  await settle();
  assert.match(role(el, "lent-line").textContent, /Raclette sollte seit gestern von Ben zurück sein/);
  role(el, "lent-line").click();
  await settle();
  assert.ok(role(el, "lent-back") && !role(el, "lent-back-empty") && !role(el, "lent-card"));
  await el.openAppliances("", "a2");
  assert.match(role(el, "appliance-lent").textContent, /bei Ben/);
  await el.openAppliances("", "a1");
  role(el, "appliance-lend").click();
  await settle();
  assert.match($(el, "form.dialog h2").textContent, /Bohrmaschine verleihen/);
});
