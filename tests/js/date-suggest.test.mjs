// 7.19.2: suggested dates are never saved without a tap.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, D, DOSES, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

const ROW = { kind: "pack", day: "2026-12-22", added: 1, count: 1, compartment: "", best_before: null, price: null };

test("saving a price leaves the suggested dates alone", async () => {
  const hass = makeHass(DOSES, {});
  const base = hass.callWS;
  let saved = null;
  const rows = [
    { ...ROW, device_id: "a", content: "Milchreis", suggest: { best_before: "2028-12-21", days: 730, source: "history" } },
    { ...ROW, device_id: "b", content: "Milch", suggest: { best_before: "2026-12-27", days: 5, source: "photo" } },
  ];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/put_away_recent`) return { rows };
    if (msg.type === `${D}/put_away_save`) {
      saved = msg.rows;
      return { saved: msg.rows.length };
    }
    return base(msg);
  };
  const el = mount(hass);
  await flush();
  await el.openPutAwayList(["a", "b"]);
  const form = $(el, "form.dialog");
  const get = (id) => form.querySelector(`.putedit[data-id="${id}"]`);
  assert.match(get("b").textContent, /📸 Auf dem Foto gelesen – bitte mit der Packung vergleichen · 27\. Dez\.? 2026 übernehmen/);
  get("a").querySelector('[data-f="pa-price"]').value = "1,19";
  get("b").querySelector('[data-role="date-suggest"]').click();
  form.querySelector('[data-role="putaway-save"]').click();
  await flush();
  await flush();
  // the photo date was compared with the pack: no guess
  assert.deepEqual(saved, [{ device_id: "a", added: 1, price: 1.19 }, { device_id: "b", added: 1, best_before: "2026-12-27" }]);
  el.remove();
});

test("shopping mode: the same offer; a changed date is no guess any more", async () => {
  const hass = makeHass(DOSES, {});
  const el = mount(hass);
  await flush();
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => (msg.type === `${D}/shopping_details` ? (sent.push(msg), {}) : base(msg));
  el.hass = hass;
  const open = () => {
    const row = dom.window.document.createElement("div");
    el.shadowRoot.append(row);
    return el._shopDetails({ device_id: "a", suggest: { best_before: "2026-12-29", days: 7, source: "table" } }, row, () => {});
  };
  let box = open();
  const date = () => box.querySelector('[data-f="shop-date"]');
  assert.equal(date().value, "");
  box.querySelector('[data-role="date-suggest"]').click();
  box.querySelector('[data-role="shop-details-save"]').click();
  await flush();
  assert.equal(sent[0].guessed, true);
  box = open();
  box.querySelector('[data-role="date-suggest"]').click();
  date().value = "2027-01-02";
  date().dispatchEvent(new dom.window.Event("input"));
  box.querySelector('[data-role="shop-details-save"]').click();
  await flush();
  assert.equal(sent[1].best_before, "2027-01-02");
  assert.equal(sent[1].guessed, undefined);
  el.remove();
});

test("7.19.2: the area of last time gives way; a household item changes the kind with a tap", async () => {
  const hass = makeHass(DOSES, {});
  const el = mount(hass);
  await flush();
  const base = hass.callWS;
  const asked = [];
  let answer = { suggestion: null, clear_area: true, household: true };
  hass.callWS = async (msg) => (msg.type === `${D}/place_suggest` ? (asked.push(msg), answer) : base(msg));
  el.hass = hass;
  el.openItemsDialog("pack");
  const probe = [...$(el, "form.dialog").querySelector('[data-f="area"]').options].map((o) => o.value).filter(Boolean);
  el._opts.itemArea = { pack: probe[0] };
  const type = async (name) => {
    const content = $(el, "form.dialog").querySelector('[data-i="content"]');
    content.value = name;
    content.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
    await flush();
  };
  const area = () => $(el, "form.dialog").querySelector('[data-f="area"]');
  el.openItemsDialog("pack");
  assert.equal(area().value, probe[0]);
  await type("Klopapier");
  assert.equal(asked.at(-1).remembered, true);
  assert.equal(area().value, "");
  // chosen by hand: stays
  area().value = probe[0];
  area().dispatchEvent(new dom.window.Event("change"));
  await flush();
  assert.equal(asked.at(-1).remembered, undefined);
  assert.equal(area().value, probe[0]);
  const form = $(el, "form.dialog");
  form.querySelector('[data-i="quantity"]').value = "2";
  form.querySelector('[data-i="packSize"]').value = "8";
  const change = form.querySelector('[data-role="as-household"]');
  assert.equal(change.hidden, false);
  answer = { suggestion: null, household: true };
  change.click();
  await flush();
  const hh = $(el, "form.dialog");
  assert.equal(hh.querySelector('[data-role="as-household"]'), null);
  assert.deepEqual(["content", "quantity", "packSize"].map((n) => hh.querySelector(`[data-i="${n}"]`).value), ["Klopapier", "2", "8"]);
  // a normal food: no offer
  answer = { suggestion: null };
  el.openItemsDialog("pack");
  await type("Nudeln");
  assert.equal($(el, 'form.dialog [data-role="as-household"]').hidden, true);
  el.remove();
});
