// Block 133 (7.48, #502): one scan, one dialog – new containers and bags
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, dom, flush, go, makeHass, mount } from "./dashboard-setup.mjs";

const settle = async (n = 10) => {
  for (let i = 0; i < n; i += 1) await flush();
};
const set = (node, value) => {
  node.value = value;
  node.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  node.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
};
const submit = async (el) => {
  $(el, "form.dialog").dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
};

function home(options = {}, answers = {}) {
  dom.window.localStorage.clear();
  document.body.innerHTML = "";
  const hass = makeHass(DOSES, options);
  const base = hass.callWS;
  const made = [];
  hass.callWS = async (msg) => {
    const what = msg.type.replace("larder/", "");
    if (what in answers) return answers[what](msg);
    if (what === "vessel_create") {
      made.push(msg);
      return { device_id: "neu", cc: "NEU", name: msg.name || (msg.kind === "bag" ? "Beutel 1" : "Dose NEU"), kind: msg.kind, problems: [] };
    }
    if (what === "area_storage") return { areas: [{ area_id: "cellar", recognised: "freezer" }, { area_id: "kitchen", recognised: "fridge" }] };
    if (what === "settings") return { vacuum_default: false, shopping_list: true };
    return base(msg);
  };
  return { hass, made };
}

test("an unknown tag: new container first, filled in one dialog, the tag goes along", async () => {
  const { hass, made } = home();
  const el = mount(hass);
  await settle();
  el.openAssignTag("tag-neu");
  const choices = $$(el, "form.dialog .choices .choice").map((b) => b.dataset.role);
  assert.deepEqual(choices.slice(0, 2), ["assign-new-container", "assign-new-bag"]);
  $(el, '[data-role="assign-new-container"]').click();
  await settle();
  assert.match($(el, '[data-role="sticker"]').textContent, /erkannt/);
  await submit(el);
  assert.equal(made.length, 0);
  assert.match($(el, ".error").textContent, /was hineinkommt/);
  set($(el, '[data-f="vessel-content"]'), "Gulasch");
  set($(el, '[data-f="vessel-quantity"]'), "3");
  set($(el, '[data-f="vessel-area"]'), "cellar");
  set($(el, '[data-f="vessel-compartment"]'), "Schublade 2");
  set($(el, '[data-f="vessel-tare"]'), "420,5");
  await submit(el);
  const { request_id: id, ...msg } = made[0];
  assert.ok(id);
  assert.deepEqual(msg, { type: "larder/vessel_create", kind: "container", vacuum: false, content: "Gulasch", quantity: 3, unit: "portions", area_id: "cellar", compartment: "Schublade 2", tag_id: "tag-neu", tare: 420.5, shopping: false, flexible: false });
  assert.equal($(el, ".overlay").hidden, true);
  assert.match($(el, ".notice").textContent, /Dose NEU angelegt: Gulasch/);
  assert.equal(el.readDraft(), null);
  el.remove();
});

test("only the content is needed; empty is still possible; a problem afterwards is named", async () => {
  const { hass, made } = home({}, {});
  const el = mount(hass);
  await settle();
  await go(el, "containers");
  $(el, '[data-role="add"]').click();
  $(el, '[data-role="add-container"]').click();
  await settle();
  set($(el, '[data-f="vessel-content"]'), "Reis");
  await submit(el);
  assert.equal(made[0].content, "Reis");
  assert.ok(!("tag_id" in made[0]) && !("area_id" in made[0]) && !("quantity" in made[0]));
  assert.ok($(el, '.notice [data-role="notice-action"]'), "without a tag: print a label");
  await el.openVessel();
  $(el, '[data-role="vessel-empty"]').click();
  await settle();
  assert.ok(!("content" in made[1]));
  el.remove();
  const other = home({}, { vessel_create: () => ({ device_id: "n", cc: "N", name: "Dose N", kind: "container", problems: ["Der Tag ging nicht."] }) });
  const el2 = mount(other.hass);
  await settle();
  await el2.openVessel({ code: "NEU7" });
  assert.match($(el2, '[data-role="sticker"]').textContent, /Code erkannt/);
  set($(el2, '[data-f="vessel-content"]'), "Reis");
  await submit(el2);
  assert.match($(el2, ".notice").textContent, /Angelegt, aber: Der Tag ging nicht/);
  el2.remove();
});

test("a tag held to the phone while the dialog is open; one in use is refused; closing stops listening", async () => {
  const held = [];
  const { hass, made } = home({}, { tag_hold: (m) => held.push(m.tag_id) });
  const el = mount(hass);
  await settle();
  await el.openVessel();
  el._classic._nfcLinks = { d1: "alt" };
  await el._classic._tagScanned("alt");
  assert.match($(el, '[data-role="sticker"]').textContent, /gehört schon/);
  await el._classic._tagScanned("frisch");
  await el._classic._tagScanned("frisch-2"); // the last one counts
  assert.deepEqual(held, ["frisch", "frisch-2"]);
  set($(el, '[data-f="vessel-content"]'), "Suppe");
  await submit(el);
  assert.equal(made[0].tag_id, "frisch-2");
  assert.equal(el._classic._capture, null);
  el.remove();
});

test("a blank sticker is written after creating", async () => {
  const { hass, made } = home();
  const el = mount(hass);
  await settle();
  el._classic.checkWriteSupport = async () => true;
  const written = [];
  el._classic._writeNewTag = async (id, name, done) => {
    written.push([id, name]);
    done();
  };
  await el.openVessel();
  await settle();
  const write = $(el, '[data-role="sticker-write"]');
  assert.equal(write.hidden, false);
  write.click();
  set($(el, '[data-f="vessel-content"]'), "Suppe");
  await submit(el);
  assert.equal(written[0][0], made[0].tag_id);
  assert.equal(written[0][1], "Dose NEU Suppe");
  el.remove();
});

test("household members: a new bag, no new container", async () => {
  const { hass, made } = home({ admin: false });
  const el = mount(hass);
  await settle();
  el.openAssignTag("t1");
  assert.equal($(el, '[data-role="assign-new-container"]'), null);
  $(el, '[data-role="assign-new-bag"]').click();
  await settle();
  assert.equal($(el, '[data-f="vessel-tare"]'), null);
  set($(el, '[data-f="vessel-content"]'), "Bolognese");
  await submit(el);
  assert.equal(made[0].kind, "bag");
  await el.openVessel({ kind: "container" });
  assert.equal($(el, ".overlay").hidden, true);
  el.remove();
});

test("bags: the sticker right in the dialog goes to the first one, the others follow", async () => {
  const linked = [];
  const { hass } = home({}, {
    create_items: (m) => ({ items: m.items.map((_, i) => ({ device_id: `b${i}`, cc: `B${i}`, name: `Beutel ${i + 1}` })) }),
    nfc_link: (m) => (linked.push(m), { by_device: {} }),
  });
  const el = mount(hass);
  await settle();
  el.openItemsDialog("bag");
  await el._classic._tagScanned("s1");
  set($(el, '[data-i="content"]'), "Hack");
  set($(el, '[data-i="count"]'), "2");
  await submit(el);
  assert.deepEqual(linked.map((m) => [m.tag_id, m.device_id]), [["s1", "b0"]]);
  assert.match($(el, "form.dialog h2").textContent, /1 von 1/); // the second bag
  el.remove();
});

test("leftovers: into a new container; frozen, the short date goes and comes back", async () => {
  const { hass, made } = home();
  const el = mount(hass);
  await settle();
  el.openLeftovers("Chili");
  $(el, '[data-role="leftover-new"]').click();
  await settle();
  const date = $(el, '[data-f="vessel-date"]');
  assert.match($(el, '[data-f="vessel-content"]').value, /^Chili \(Rest vom/);
  const short = date.value;
  assert.ok(short);
  set($(el, '[data-f="vessel-area"]'), "cellar");
  await settle();
  assert.equal(date.value, "");
  set($(el, '[data-f="vessel-area"]'), "kitchen");
  await settle();
  assert.equal(date.value, short);
  set(date, "2027-01-15"); // chosen by hand: stays
  set($(el, '[data-f="vessel-area"]'), "cellar");
  await settle();
  assert.equal(date.value, "2027-01-15");
  await submit(el);
  assert.equal(made[0].best_before, "2027-01-15");
  el.remove();
});

test("a reload keeps the dialog with its tag", async () => {
  const { hass, made } = home();
  let el = mount(hass);
  await settle();
  await el.openVessel({ tag: "t9" });
  set($(el, '[data-f="vessel-content"]'), "Linsen");
  set($(el, '[data-f="vessel-tare"]'), "300");
  await settle();
  el.remove();
  document.body.innerHTML = "";
  el = mount(hass);
  await settle();
  $(el, '[data-role="draft-open"]').click();
  await settle();
  assert.equal($(el, '[data-f="vessel-content"]').value, "Linsen");
  await submit(el);
  assert.deepEqual([made[0].tag_id, made[0].tare], ["t9", 300]);
  el.remove();
});

test("filling an empty container: opens by itself after adding, with area, compartment and empty weight", async () => {
  const weights = [];
  const { hass } = home({}, { vessel_info: () => ({ kind: "container", tare: null }), pack_weight: (m) => (weights.push(m), {}) });
  const el = mount(hass);
  await settle();
  const c = el._classic;
  c._pendingFill = { known: new Set(c._devices.map((d) => d.deviceId)), until: Date.now() + 20000, onCreated: null };
  const next = makeHass([...DOSES, { id: "neu", name: "Dose neu", area: null }]);
  next.callWS = hass.callWS;
  el.hass = next;
  await settle();
  const form = c.shadowRoot.querySelector("form.fillform");
  assert.equal(c.shadowRoot.querySelector(".overlay.fill").hidden, false, "no second scan");
  assert.equal(form.querySelector('[data-w="area"]').hidden, false);
  assert.equal(form.querySelector('[data-w="tare"]').hidden, false);
  form.querySelector('[data-f="content"]').value = "Reis";
  form.querySelector('[data-f="tare"]').value = "250";
  form.dispatchEvent(new dom.window.Event("submit", { cancelable: true }));
  await settle();
  assert.deepEqual(weights.map((m) => [m.device_id, m.tare]), [["neu", 250]]);
  el.remove();
});

test("search in the stock: loading own fields does not take the focus away", async () => {
  const { hass } = home();
  const el = mount(hass);
  await settle();
  await go(el, "containers");
  const input = $(el, '[data-role="search"]');
  el._fields = null;
  el.loadFields = async () => ({ fields: [{ id: "x", name: "Bio" }] });
  input.focus();
  set(input, "B");
  await settle();
  assert.equal(el.shadowRoot.activeElement, input);
  el.remove();
});
