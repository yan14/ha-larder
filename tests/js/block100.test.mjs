// 7.15 (Block 100, #404, #405, #406, #428): the weight dialog – fill level, two of three weights, a scale.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DOSES, D, makeHass, mount, flush, $, $$ } from "./dashboard-setup.mjs";

const { grams } = await import("../../custom_components/larder/frontend/larder-dashboard-weights.js");

function weighHass(info) {
  const hass = makeHass(DOSES, {});
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    if (msg.type === `${D}/pack_weight_info`) return info;
    if (msg.type === `${D}/pack_weight` || msg.type === `${D}/min_amount`) {
      sent.push(msg);
      return { product: info.product, left_grams: 600, fill_level: 60 };
    }
    return base(msg);
  };
  return { hass, sent };
}

test("grams: kg above 1000, the comma by language", () => {
  assert.equal(grams(1600, { language: "de" }), "1,6 kg");
  assert.equal(grams(600, { language: "en" }), "600 g");
  assert.equal(grams(1500, { language: "en" }, "ml"), "1.5 l");
});

test("#404/#428 a share fills in what is left, only changed weights are sent, the scale and the minimum", async () => {
  const info = {
    product: "Mehl", kind: "pack", device_id: "dev1",
    tare_grams: 40, net_grams: 1000, gross_grams: 1040, weights_source: { tare: "remembered", net: "package", gross: "calculated" },
    sensors: [{ entity_id: "sensor.waage", name: "Küchenwaage", grams: 640 }], sensor: "",
  };
  const { hass, sent } = weighHass(info);
  const el = mount(hass);
  await flush();
  await el.openWeightDialog("dev1");
  await flush();
  const form = el._form;
  assert.match(form.querySelector("h2").textContent, /Gewicht & Füllstand/);
  // a remembered / calculated value shows as a hint, the field stays free
  assert.equal(form.querySelector('[data-role="weight-tare"]').value, "");
  assert.equal(form.querySelector('[data-role="weight-tare"]').placeholder, "40");
  assert.equal(form.querySelector('[data-role="weight-source-gross"]').textContent, "berechnet");
  assert.deepEqual([...form.querySelectorAll(".weightshares button")].map((b) => b.textContent), ["voll", "¾", "½", "¼"]);
  form.querySelector('[data-share="50"]').click();
  assert.equal(form.querySelector('[data-role="weight-left"]').value, "500");
  form.querySelector('[data-role="weight-sensor"]').value = "sensor.waage";
  form.querySelector('[data-role="weight-min-amount"]').value = "300";
  await el._submit();
  await flush();
  assert.deepEqual(sent[0], { type: `${D}/pack_weight`, device_id: "dev1", left: 500, sensor: "sensor.waage" });
  assert.deepEqual(sent[1], { type: `${D}/min_amount`, content: "Mehl", amount: 300 });
  el.remove();
});

test("#428 entering two weights sends them; weighing wins over a share", async () => {
  const info = { product: "Reis", kind: "pack", device_id: "dev2", weights_source: {}, sensors: [], sensor: "" };
  const { hass, sent } = weighHass(info);
  const el = mount(hass);
  await flush();
  await el.openWeightDialog("dev2");
  await flush();
  const form = el._form;
  form.querySelector('[data-role="weight-tare"]').value = "30";
  form.querySelector('[data-role="weight-gross"]').value = "530";
  form.querySelector('[data-role="weight-weighed"]').value = "330";
  await el._submit();
  await flush();
  assert.deepEqual(sent[0], { type: `${D}/pack_weight`, device_id: "dev2", tare: 30, gross: 530, weighed: 330 });
  el.remove();
});

test("#428 a container: its own empty weight and the content, no shares", async () => {
  const info = { product: "Bolognese", kind: "container", device_id: "dev3", tare_grams: 320, net_grams: 800, gross_grams: 1120, left_grams: 800, weights_source: { tare: "remembered", net: "amount", gross: "calculated" }, sensors: [], sensor: "" };
  const { hass } = weighHass(info);
  const el = mount(hass);
  await flush();
  await el.openWeightDialog("dev3");
  await flush();
  const form = el._form;
  assert.equal(form.querySelector(".weightshares"), null);
  assert.equal(form.querySelector('[data-role="weight-tare"]').value, "320");
  assert.equal(form.querySelector('[data-role="weight-gross"]'), null);
  assert.equal(form.querySelector('[data-role="weight-left"]').value, "800");
  assert.match(form.querySelector('[data-role="weight-now"]').textContent, /Noch ≈ 800 g/);
  el.remove();
});

const role = (form, name) => form.querySelector(`[data-role="weight-${name}"]`);

test("7.23.1: a pack counted in grams – all weights at once, those of the full pack are marked as such", async () => {
  const info = { product: "Tabak", kind: "pack", net_grams: 200, left_grams: 200, weights_source: { net: "amount" }, sensors: [], sensor: "" };
  const { hass, sent } = weighHass(info);
  const el = mount(hass);
  await flush();
  await el.openWeightDialog("dev4");
  const form = el._form;
  assert.equal(role(form, "net").placeholder, "–"); // not what is in it now
  role(form, "weighed").value = "148";
  role(form, "tare").value = "50";
  role(form, "gross").value = "250";
  role(form, "net").value = "200";
  await el._submit();
  assert.deepEqual(sent[0], { type: `${D}/pack_weight`, device_id: "dev4", tare: 50, gross: 250, net: 200, full: true, weighed: 148 });
  el.remove();
  const later = weighHass({ ...info, net_grams: 98, left_grams: 98, tare_grams: 50, gross_grams: 148, full_net_grams: 200, full_gross_grams: 250, full_source: { net: "entered", gross: "entered" }, weights_source: { net: "amount", tare: "calculated" } });
  const again = mount(later.hass);
  await flush();
  await again.openWeightDialog("dev4");
  assert.equal(role(again._form, "gross").value, "250");
  assert.equal(role(again._form, "net").value, "200");
  again._form.querySelector('[data-share="50"]').click();
  assert.equal(role(again._form, "left").value, "100");
  again.remove();
});

test("7.23.1: far less than the size of a closed pack – asks whether it is the rest", async () => {
  const info = { product: "Tabak", kind: "pack", opened: false, size_grams: 200, tare_grams: 50, net_grams: 200, gross_grams: 250, weights_source: { tare: "remembered", net: "package", gross: "calculated" }, sensors: [], sensor: "" };
  const start = async (extra = {}) => {
    const { hass, sent } = weighHass({ ...info, ...extra });
    const el = mount(hass);
    await flush();
    await el.openWeightDialog("dev5");
    return { el, sent, form: el._form };
  };
  let { el, sent, form } = await start();
  role(form, "gross").value = "148";
  await el._submit();
  assert.equal(sent.length, 0);
  assert.match(form.querySelector(".error").textContent, /volle Packung hat 200 g. Sind 98 g der Rest/);
  role(form, "rest-yes").click();
  await flush();
  assert.deepEqual(sent, [{ type: `${D}/pack_weight`, device_id: "dev5", left: 98 }]);
  el.remove();
  ({ el, sent, form } = await start());
  role(form, "net").value = "100";
  await el._submit();
  role(form, "rest-no").click();
  await flush();
  assert.deepEqual(sent, [{ type: `${D}/pack_weight`, device_id: "dev5", net: 100 }]);
  el.remove();
  // nearly full, or opened already: no question
  for (const [extra, value] of [[{}, "190"], [{ opened: true }, "100"]]) {
    ({ el, sent, form } = await start(extra));
    role(form, "net").value = value;
    await el._submit();
    assert.equal(sent.length, 1);
    el.remove();
  }
});

test("7.23.2: unknown size of a pack counted in grams – asked once, one tap when it is still full", async () => {
  const { hass, sent } = weighHass({ product: "Tabak", kind: "pack", net_grams: 150, left_grams: 150, weights_source: { net: "amount" }, sensors: [], sensor: "" });
  const el = mount(hass);
  await flush();
  await el.openWeightDialog("dev6");
  assert.match(role(el._form, "size-ask").textContent, /weiß Larder hier noch nicht.*Sie ist noch voll \(150 g\)/);
  role(el._form, "size-full").click();
  await el._submit();
  assert.deepEqual(sent[0], { type: `${D}/pack_weight`, device_id: "dev6", net: 150, full: true });
  el.remove();
});
