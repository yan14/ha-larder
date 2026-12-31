// Block 141 (7.56, #510): containers move for everyone in the household
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, DOSES, D, dom, flush, makeHass, mount } from "./dashboard-setup.mjs";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const role = (el, name) => $(el, `[data-role="${name}"]`);

test("without administrator rights: several entries, full or empty, and where leftovers go", async () => {
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, { admin: false });
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    sent.push(msg);
    return msg.type === `${D}/pack_move` ? { moved: 1 } : base(msg);
  };
  const el = mount(hass);
  await settle();
  const rows = el._rows().filter((r) => r.kind === "container");
  const ids = [rows.find((r) => r.content).id, rows.find((r) => !r.content).id];
  el.startSelecting(ids);
  await settle();
  assert.equal(role(el, "move-selected").disabled, false);
  el.openMovePlaces(ids);
  const area = $(el, 'form.dialog [data-f="move-area"]');
  const used = rows.filter((r) => ids.includes(r.id)).map((r) => r.areaId);
  area.value = [...area.options].map((o) => o.value).find((v) => v && !used.includes(v)) || "";
  $(el, 'form.dialog [data-f="move-compartment"]').value = "oben";
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  const moves = sent.filter((m) => m.type === `${D}/pack_move`);
  assert.deepEqual(moves.map((m) => m.device_id).sort(), [...ids].sort());
  assert.ok(moves.every((m) => m.compartment === "oben" && m.count === 9999));
  assert.ok(!sent.some((m) => m.type === "config/device_registry/update"));
  assert.equal(el._canMove({ kind: "voucher" }), false);
  el.openLeftovers("Lasagne");
  assert.ok($(el, 'form.dialog [data-f="leftover-place"]'));
});
