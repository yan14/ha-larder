// 7.24.2: the "Genuss" tab is there with the first drawing – remembered per user, corrected by the answer.
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, D, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

test("asked first; remembered per user; corrected when the answer differs", async () => {
  const store = dom.window.localStorage;
  store.setItem("larder-leisure-u1", JSON.stringify({ areas: ["bar"], allowed: true, everyone: false }));
  const hass = makeHass(DOSES);
  hass.user = { ...hass.user, id: "u1" };
  const base = hass.callWS;
  const asked = [];
  let answer;
  hass.callWS = (msg) => {
    asked.push(msg.type);
    return msg.type === `${D}/leisure` ? new Promise((resolve) => (answer = resolve)) : base(msg);
  };
  const el = mount(hass);
  assert.equal(asked.indexOf(`${D}/recipes`), -1); // 7.36: comes in a later wave
  assert.ok(asked.includes(`${D}/leisure`));
  assert.equal(el.leisureShown(), true); // no answer yet
  await flush();
  await go(el, "containers");
  assert.ok($(el, '[data-scope="leisure"]'));
  answer({ areas: ["bar"], allowed: false, everyone: false });
  await flush();
  assert.equal(el.leisureShown(), false);
  assert.equal(JSON.parse(store.getItem("larder-leisure-u1")).allowed, false);
  assert.equal(store.getItem("larder-leisure-u2"), null);
});
