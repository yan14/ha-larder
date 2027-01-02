// Block 148 (7.63, #517): easier to set up
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, D, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const role = (el, name) => $(el, `[data-role="${name}"]`);
const type = (node, value, event = "input") => {
  node.value = value;
  node.dispatchEvent(new dom.window.Event(event, { bubbles: true }));
};
const YAN = "notify.mobile_app_yan";
const ANNA = "notify.mobile_app_anna";

const start = async ({ admin = true, answers = {}, phones = true } = {}) => {
  document.body.innerHTML = "";
  window.localStorage.clear();
  const hass = makeHass(DOSES, {});
  hass.user = { ...(hass.user || {}), is_admin: admin };
  hass.services = { ...(hass.services || {}), notify: phones ? { mobile_app_yan: {}, mobile_app_anna: {} } : {} };
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    sent.push(msg);
    const what = msg.type.slice(D.length + 1);
    if (what in answers) return answers[what](msg);
    return base(msg);
  };
  const el = mount(hass);
  await settle();
  return { el, sent, hass };
};
const last = (sent, what) => sent.filter((m) => m.type === `${D}/${what}`).pop();
const daily = (first = [], automations = []) => {
  const phones = new Map(first);
  const list = () => ({ reminders: [...phones].map(([phone, time]) => ({ phone, time })), automations });
  return {
    daily_reminder: list,
    daily_reminder_set: (msg) => {
      if (msg.time) phones.set(msg.phone, msg.time);
      else phones.delete(msg.phone);
      return list();
    },
    daily_reminder_test: () => ({ sent: true, nothing: true }),
  };
};

test("daily reminder: phone, time, test and off again, without an administrator", async () => {
  const { el, sent } = await start({ admin: false, answers: daily([[ANNA, "18:00"]]) });
  assert.ok(role(el, "notify-reminder-open"), "the start page offers it to everyone");
  el.openNotifySetup();
  await settle();
  const box = role(el, "daily-reminder");
  const tick = box.querySelector('[data-f="daily-on"]');
  const time = box.querySelector('[data-f="daily-time"]');
  const pick = role(el, "notify-phone");
  assert.equal(pick.value, ANNA);
  assert.equal(tick.checked, true);
  assert.equal(time.value, "18:00");
  type(pick, YAN, "change");
  assert.equal(tick.checked, false);
  assert.equal(time.closest("label, .field").hidden, true);
  assert.match(box.textContent, /anna · 18:00/);
  tick.checked = true;
  tick.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.equal(last(sent, "daily_reminder_set").phone, YAN);
  type(time, "07:30", "change");
  await settle();
  assert.equal(last(sent, "daily_reminder_set").time, "07:30");
  assert.match(role(el, "daily-status").textContent, /07:30/);
  role(el, "daily-test").click();
  await settle();
  assert.equal(last(sent, "daily_reminder_test").phone, YAN);
  assert.match(role(el, "daily-status").textContent, /nichts bald ab/);
  role(el, "daily-off").click();
  await settle();
  const off = last(sent, "daily_reminder_set");
  assert.deepEqual([off.phone, off.time], [ANNA, null]);
  tick.checked = false;
  tick.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.equal(last(sent, "daily_reminder_set").time, null);
  assert.equal(el.notifyReminder(), null, "set up once: not asked any more");
});

test("daily reminder: names an automation that sends the same, both ways", async () => {
  const { el } = await start({ answers: daily([], [{ entity_id: "automation.a", name: "Abends", on: true }]) });
  el.openNotifySetup();
  await settle();
  assert.match(role(el, "daily-both").textContent, /: Abends\. .*doppelt/);
  assert.ok(role(el, "daily-automations"));
  const line = role(el, "daily-blueprint");
  assert.equal(line.hidden, true);
  const tick = $(el, '[data-f="daily-on"]');
  tick.checked = true;
  tick.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.equal(line.hidden, false);
  const off = await start({ answers: daily([], [{ entity_id: "automation.a", name: "Abends", on: false }]) });
  off.el.openNotifySetup();
  await settle();
  assert.match(role(off.el, "daily-both").textContent, /ausgeschaltet/);
});

test("daily reminder: an older backend or a failure keeps the dialog usable", async () => {
  const fail = () => Promise.reject(new Error("unknown"));
  const { el } = await start({ answers: { daily_reminder: fail, daily_reminder_set: fail, daily_reminder_test: fail } });
  el.openNotifySetup();
  await settle();
  const tick = $(el, '[data-f="daily-on"]');
  tick.checked = true;
  tick.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.equal(tick.checked, false);
  assert.match(role(el, "daily-status").textContent, /nicht geklappt/);
  const none = await start({ phones: false });
  none.el.openNotifySetup();
  await settle();
  assert.equal(role(none.el, "daily-reminder"), null);
  assert.equal(none.el.notifyReminder(), null);
});

test("product page: rarely used values in one fold at the end, what is set in its line", async () => {
  const { el } = await start();
  const item = el._stockItem({ name: "Milch", kind: "pack", places: [], packs: 1, opened_after: 3, storage_days: { fridge: 5 }, group: "Milchprodukte" }, () => {}, true);
  const fold = item.querySelector('[data-role="product-rare"]');
  assert.equal(fold.open, false);
  assert.equal(item.lastElementChild, fold);
  assert.match(fold.querySelector("summary").textContent, /nach dem Öffnen 3 Tage · eigene Lagerdauer · Gruppe Milchprodukte/);
  assert.ok(fold.querySelector('[data-role="opened-after"]') && fold.querySelector('[data-role="product-group"]'));
  fold.open = true;
  fold.dispatchEvent(new dom.window.Event("toggle"));
  assert.equal(el.rareFold({ name: "Milch" }, []).open, true, "stays open after saving");
  assert.equal(el.rareFold({ name: "Brot" }, []).open, false);
  assert.equal(el._stockItem({ name: "Milch", kind: "pack", places: [], packs: 1 }, () => {}, false).querySelector('[data-role="product-rare"]'), null);
});

test("reserved for administrators: named, not offered", async () => {
  const { el } = await start({ admin: false });
  await go(el, "more");
  const box = role(el, "more-reserved");
  assert.match(box.querySelector("summary").textContent, /Nur für Administratoren \(\d+\)/);
  assert.equal(box.querySelector("button"), null);
  type(role(el, "more-search"), "haltbarkeiten (gel");
  assert.match(role(el, "more-reserved").textContent, /nur ein Administrator/);
  assert.equal($$(el, ".moreitem").length, 0);
  el.openAddMenu();
  assert.match(el._form.textContent, /Neue Behälter legt ein Administrator an/);
  await go(el, "recipes");
  await settle();
  assert.ok($(el, '[data-role="admin-note"]'));
  const admin = await start();
  await go(admin.el, "more");
  assert.equal(role(admin.el, "more-reserved"), null);
  admin.el.openAddMenu();
  assert.equal(admin.el._form.querySelector('[data-role="admin-note"]'), null);
});

test("search: always at home, and the word goes along to Genuss", async () => {
  const { el } = await start();
  el.leisureShown = () => true;
  el.openSearch();
  const input = el._form.querySelector("input");
  type(input, "Kapern");
  await settle();
  role(el, "search-always").click();
  await settle();
  assert.equal($(el, '[data-f="watch-name"]').value, "Kapern");
  el.openSearch();
  type(el._form.querySelector("input"), "Kapern");
  await settle();
  role(el, "search-leisure").click();
  await settle();
  assert.equal(el._query, "Kapern");
});

test("search: only a recipe matches – the product can still be added", async () => {
  const { el } = await start();
  el.recipeSearchRows = () => [document.createElement("button")];
  el.openSearch();
  type(el._form.querySelector("input"), "Kapern");
  await settle();
  assert.match(el._form.textContent, /Nicht im Vorrat/);
  assert.ok(role(el, "search-add") && role(el, "search-always"));
});
