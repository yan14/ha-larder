// 7.19.1: delete, one less and another name in both put away lists.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, D, DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";

function setup(recent = []) {
  const hass = makeHass(DOSES, { admin: false });
  const base = hass.callWS;
  hass.sent = [];
  hass.recent = recent;
  hass.callWS = async (msg) => {
    const { request_id: _id, ...clean } = msg;
    if (msg.type === `${D}/put_away`) {
      hass.sent.push(clean);
      return msg.content === "Milch" ? { status: "added", device_id: "m1", content: "Milch", kind: "pack", count: 3, added: 1, ticked: ["Milch"] } : { status: "unknown", name: msg.content };
    }
    if (msg.type === `${D}/put_away_remove`) {
      hass.sent.push(clean);
      return { removed: msg.count, left: 2 };
    }
    if ([`${D}/undo_recent`, `${D}/put_away_rename`].includes(msg.type)) {
      hass.sent.push(clean);
      return { device_id: "n9" };
    }
    if (msg.type === `${D}/put_away_recent`) return { rows: hass.recent };
    return base(msg);
  };
  return hass;
}
const settle = async () => { for (let i = 0; i < 4; i += 1) await flush(); };
const rename = async (row, name) => {
  row.querySelector('[data-role="row-rename"]').click();
  await settle();
  row.querySelector('[data-f="row-name"]').value = name;
  row.querySelector('[data-role="row-rename-save"]').click();
  await settle();
};

test("while putting away: known rows", async () => {
  const hass = setup([{ device_id: "m2", content: "Milch", count: 3, added: 2 }]);
  const el = mount(hass);
  await flush();
  const handle = el.openPutAway({ noScan: true });
  await handle(null, "Milch");
  await handle(null, "Milch");
  const form = $(el, "form.dialog");
  const row = () => form.querySelector(".putrow");
  assert.match(row().textContent, /Milch \+2/);
  row().querySelector('[data-role="row-less"]').click();
  await settle();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/put_away_remove`, device_id: "m1", count: 1 });
  assert.match(row().textContent, /Milch \+1/);
  assert.equal(row().querySelector('[data-role="row-less"]'), null);
  row().querySelector('[data-role="row-remove"]').click();
  await settle();
  // the last one: the shopping list item it ticked off is open again
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/put_away_remove`, device_id: "m1", count: 1, ticked: ["Milch"] });
  assert.equal(row(), null);
  form.querySelector('[data-role="row-undo"]').click();
  await settle();
  assert.equal(hass.sent.at(-1).type, `${D}/undo_recent`);
  assert.equal(row().dataset.id, "m2");
  el.remove();
});

test("while putting away: rows Larder does not know, before anything is made", async () => {
  const hass = setup();
  const el = mount(hass);
  await flush();
  const handle = el.openPutAway({ noScan: true });
  await handle(null, "Etwas Blaues");
  await handle(null, "Etwas Blaues");
  await handle(null, "Ding");
  const form = $(el, "form.dialog");
  const rows = () => [...form.querySelectorAll(".putrow.unknown")];
  rows()[0].querySelector('[data-role="row-less"]').click();
  await settle();
  assert.match(rows()[0].textContent, /^Etwas Blaues(?! 2×)/);
  rows()[0].querySelector('[data-role="row-remove"]').click();
  await settle();
  assert.equal(rows().length, 1);
  assert.equal(hass.sent.filter((m) => m.type !== `${D}/put_away`).length, 0);
  // the right name: a product Larder knows goes to its place
  await rename(rows()[0], "Milch");
  assert.equal(rows().length, 0);
  assert.match(form.querySelector(".putrow").textContent, /Milch \+1/);
  form.querySelector('[data-role="row-remove"]').click();
  await settle();
  assert.match(form.textContent, /Noch nichts gescannt/);
  el.remove();
});

test("Recently put away: delete, one less, rename", async () => {
  const row = { device_id: "a", content: "Saft", kind: "pack", day: "2026-12-22", added: 2, count: 5, compartment: "" };
  const hass = setup([row, { ...row, device_id: "b", content: "Käse", added: 1, count: 1 }]);
  const el = mount(hass);
  await flush();
  await el.openPutAwayList(["a", "b"]);
  const form = $(el, "form.dialog");
  const get = (id) => form.querySelector(`.putedit[data-id="${id}"]`);
  get("a").querySelector('[data-role="row-less"]').click();
  await settle();
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/put_away_remove`, device_id: "a", count: 1 });
  assert.match(get("a").textContent, /Saft \+1 \(jetzt 4\)/);
  get("a").querySelector('[data-role="row-remove"]').click();
  await settle();
  assert.equal(get("a"), null);
  assert.ok(get("b"));
  hass.recent = [{ ...row, device_id: "n9", content: "Gouda", added: 1, count: 1 }];
  await rename(get("b"), "Gouda");
  assert.deepEqual(hass.sent.at(-1), { type: `${D}/put_away_rename`, device_id: "b", content: "Gouda", count: 1 });
  assert.match(get("n9").textContent, /Gouda/);
  el.remove();
});
