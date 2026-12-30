// Block 140 (7.55, #509): set it where you need it, and a push for one product
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, D, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";
import { daysBetween } from "../../custom_components/larder/frontend/larder-dashboard-inplace.js";

const settle = async (n = 8) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const role = (el, name) => $(el, `[data-role="${name}"]`);
const f = (el, name) => $(el, `form.dialog [data-f="${name}"]`);
const submit = async (el) => {
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
};
const iso = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const PHONE = "notify.mobile_app_iphone_yan";
function kitchen(answers = {}, opts = {}) {
  dom.window.localStorage.clear();
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, opts);
  hass.services = { ...hass.services, notify: { mobile_app_iphone_yan: {}, mobile_app_anna: {}, persistent_notification: {} } };
  const base = hass.callWS;
  const sent = [];
  hass.callWS = async (msg) => {
    const { request_id: _id, ...clean } = msg;
    sent.push(clean);
    const what = msg.type.replace(`${D}/`, "");
    return what in answers ? answers[what](msg) : base(msg);
  };
  return { hass, sent, last: (what) => sent.filter((m) => m.type === `${D}/${what}`).at(-1) };
}

test("the settings of a page: read, checked against the limits, saved for the household", async () => {
  const { hass, last } = kitchen({
    page_settings: () => ({ values: { waste_goal: 0, monthly_budget: 100 }, currency: "EUR" }),
    page_settings_save: (m) => ({ values: m.values }),
  });
  const el = mount(hass);
  await settle();
  await el.openPageSettings("money");
  f(el, "set-waste_goal").value = "80";
  f(el, "set-monthly_budget").value = "400";
  await submit(el);
  assert.deepEqual(last("page_settings_save"), { type: `${D}/page_settings_save`, group: "money", values: { waste_goal: 50, monthly_budget: 400 } });
  assert.match($(el, ".notice").textContent, /Gespeichert/);
});

test("the shopping lists: a list that is gone for the moment stays chosen, an error stays in the dialog", async () => {
  const { hass, last } = kitchen({
    page_settings: () => ({ values: { todo_entity: "todo.weg", todo_household: null, shopping_details: true }, lists: [{ entity_id: "todo.bring", name: "Bring" }] }),
    page_settings_save: () => {
      throw new Error("nein");
    },
  });
  const el = mount(hass);
  await settle();
  await el.openPageSettings("shopping");
  assert.equal(f(el, "set-todo_entity").value, "todo.weg");
  f(el, "set-todo_household").value = "todo.bring";
  await submit(el);
  assert.deepEqual(last("page_settings_save").values, { todo_entity: "todo.weg", todo_household: "todo.bring", shopping_details: true });
  assert.match($(el, "form.dialog .error").textContent, /nein/);
});

test("only administrators see ⚙", async () => {
  for (const admin of [true, false]) {
    const el = mount(kitchen({}, { admin }).hass);
    await settle();
    assert.equal(!!role(el, "urgent-settings"), admin);
    await go(el, "containers");
    assert.equal(!!role(el, "settings-dates"), admin);
    await go(el, "shopping");
    await settle();
    role(el, "shop-more").click();
    assert.equal(!!role(el, "shop-settings"), admin);
  }
});

test("tell me when it runs low: a tick per phone, for everyone, and back when saving failed", async () => {
  let fail = false;
  const { hass, last } = kitchen({
    product_history: () => ({ name: "Milch", records: [], summary: { count: 0 }, product: { name: "Milch", key: "milch", count: 1, min: 0, places: [], kind: "pack" }, low_alert: [], lead_days: 5 }),
    low_alert_set: (m) => {
      if (fail) throw new Error("x");
      return { phones: m.phones, low: true, alerts: [] };
    },
  }, { admin: false });
  const el = mount(hass);
  await settle();
  await el.openProduct("Milch");
  const box = role(el, "low-alert");
  assert.match(box.textContent, /nur noch eins da ist.*5 Tage/);
  const ticks = [...box.querySelectorAll("input")];
  assert.deepEqual(ticks.map((i) => i.dataset.phone).sort(), ["notify.mobile_app_anna", PHONE]);
  const mine = ticks.find((i) => i.dataset.phone === PHONE);
  mine.checked = true;
  mine.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.deepEqual(last("low_alert_set").phones, [PHONE]);
  assert.match(box.textContent, /bekommt Bescheid.*schon knapp/);
  fail = true;
  mine.checked = false;
  mine.dispatchEvent(new dom.window.Event("change"));
  await settle();
  assert.equal(mine.checked, true);
});

test("the notifications list what was chosen, and a tap ends it", async () => {
  const { hass, last } = kitchen({
    low_alerts: () => ({ alerts: [{ name: "Milch", phones: [PHONE] }] }),
    low_alert_set: () => ({ phones: [], low: false, alerts: [] }),
  });
  const el = mount(hass);
  await settle();
  el.openNotifySetup();
  await settle();
  assert.match(role(el, "low-alert-open").textContent, /Milch.*iphone yan/);
  assert.doesNotMatch($(el, "form.dialog > .hint").textContent, /Blueprint/);
  role(el, "low-alert-off").click();
  await settle();
  assert.deepEqual(last("low_alert_set"), { type: `${D}/low_alert_set`, content: "Milch", phones: [] });
  assert.equal(role(el, "low-alert-open"), null);
});

test("the minimum stock, starting from what is set", async () => {
  const { hass, last } = kitchen({ product_history: () => ({ product: { min: 3 } }), stock_min: () => ({}) });
  const el = mount(hass);
  await settle();
  await el.openMinimum("Kaffee");
  assert.equal(f(el, "minimum").value, "3");
  f(el, "minimum").value = "0";
  await submit(el);
  assert.deepEqual(last("stock_min"), { type: `${D}/stock_min`, content: "Kaffee", min: 0 });
  assert.match($(el, ".notice").textContent, /kein Mindestbestand/);
});

test("a dish on any other day, also over the end of the month", async () => {
  assert.equal(daysBetween("2026-12-30", "2027-01-02"), 3);
  assert.equal(daysBetween("2027-03-29", "2027-03-27"), -2); // over the change of the clocks
  const { hass, last } = kitchen({ plan_move: () => ({}) });
  const el = mount(hass);
  await settle();
  el.openPlanDay({ id: "p", title: "Lasagne", date: iso(1) });
  const chips = $$(el, '[data-role="plan-day"]');
  assert.equal(chips.length, 7);
  assert.ok(chips[1].classList.contains("active"));
  chips[0].click();
  await settle();
  assert.equal(last("plan_move").days, -1);
  el.openPlanDay({ id: "p", title: "Lasagne", date: iso(1) });
  f(el, "plan-day").value = iso(40); // further than possible
  await submit(el);
  assert.equal($(el, ".overlay").hidden, false);
  f(el, "plan-day").value = iso(9);
  await submit(el);
  assert.equal(last("plan_move").days, 8);
});

test("ready at: when to start, without planning it", async () => {
  const el = mount(kitchen().hass);
  await settle();
  el.openReadyAt({ id: "r", title: "Pulled Pork", minutes: 60, total_minutes: 780 });
  const at = (time) => {
    f(el, "ready-at").value = time;
    f(el, "ready-at").dispatchEvent(new dom.window.Event("input"));
    return role(el, "ready-start").textContent;
  };
  assert.match(at("12:00"), /zu spät.*Morgen: Fang (heute|gestern) um 23:00/);
  el.openReadyAt({ id: "r", title: "Suppe" });
  assert.match(role(el, "ready-start").textContent, /Dauer fehlt/);
});

test("own substitutes without a recipe, and the same product twice joins", async () => {
  const { hass, last } = kitchen({ substitute_save: (m) => ({ substitutes: [{ id: "s1", for: m.for, use: m.use }] }) });
  const el = mount(hass);
  await settle();
  el._substitutes = [{ id: "s1", for: "Sahne", use: ["Haferdrink"], note: "" }];
  el.openSubstitutes(null);
  assert.equal(f(el, "swap-only"), null);
  f(el, "swap-for").value = "sahne";
  f(el, "swap-use").value = "Cashewsahne, haferdrink";
  await submit(el);
  assert.deepEqual([last("substitute_save").substitute_id, last("substitute_save").use], ["s1", ["Haferdrink", "Cashewsahne"]]);
  assert.match($(el, "form.dialog .error").textContent, /Gab es schon.*Cashewsahne/);
});

test("already on the list: it says so", async () => {
  const { hass } = kitchen({ shopping_add: () => ({ created: false }) });
  const el = mount(hass);
  await settle();
  assert.equal(await el.putOnList("Milch"), true);
  assert.match($(el, ".notice").textContent, /steht schon/);
});

test("a container moves as a whole, and leftovers can go somewhere else", async () => {
  const { hass, last } = kitchen({ pack_move: () => ({ moved: 1 }) });
  const el = mount(hass);
  await settle();
  const row = el._rows().find((r) => r.kind === "container" && r.content);
  el.openMoveDialog(row.id);
  assert.equal(f(el, "count"), null);
  await submit(el);
  assert.equal(last("pack_move").device_id, row.id);
  const opened = [];
  el._classic.openFillDialog = (id) => opened.push(id);
  el.openLeftovers("Lasagne");
  const place = f(el, "leftover-place");
  const empty = el._rows().find((r) => r.kind === "container" && !r.content);
  const other = [...place.options].map((o) => o.value).find((v) => v && v !== empty.areaId);
  place.value = other;
  $(el, `[data-role="leftover-container"][data-id="${empty.id}"]`).click();
  await settle();
  assert.deepEqual([last("pack_move").device_id, last("pack_move").area_id], [empty.id, other]);
  assert.deepEqual(opened, [empty.id]);
  const anna = mount(kitchen({}, { admin: false }).hass); // only administrators move containers
  await settle();
  anna.openLeftovers("Lasagne");
  assert.equal(f(anna, "leftover-place"), null);
});

test("export: how to back up everything", async () => {
  const el = mount(kitchen().hass);
  await settle();
  el.openDataDialog();
  assert.match(role(el, "backup-all").textContent, /Backup von Home Assistant enthält alles/);
});
