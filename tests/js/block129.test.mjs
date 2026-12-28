// Block 129 (7.44, #268): print a label when putting away – off by default, then nothing of it is there
import assert from "node:assert/strict";
import { test } from "node:test";
import { $, $$, DOSES, flush, makeHass, mount } from "./dashboard-setup.mjs";

const INFO = { settings: { mode: "ask", kinds: ["container", "bag"], areas: [], size: "62x29" }, kinds: ["container", "bag", "pack"], areas: [{ id: "gs", name: "<b>Gefrierschrank</b>" }], listening: false, answers: true,
  sizes: [{ key: "62x29", width_mm: 62, height_mm: 29, preview: "/a.png" }, { key: "40x12", width_mm: 40, height_mm: 12, preview: "/b.png" }] };

async function world({ on = true, admin = true, now = {} } = {}) {
  const hass = makeHass(DOSES, { admin });
  const base = hass.callWS;
  hass.sent = [];
  hass.subs = [];
  hass.callWS = async (msg) => {
    if (msg.type === "larder/settings") return { ...(await base(msg)), features: { label_print: on } };
    if (!msg.type.startsWith("larder/label_print")) return base(msg);
    hass.sent.push(msg);
    if (msg.type.endsWith("_info")) return INFO;
    if (msg.type.endsWith("_now")) return { sent: [{ print_id: "p1", product: "Lachs" }], already: false, listening: true, ...now };
    return {};
  };
  hass.connection = { subscribeMessage: async (cb, msg) => {
    const sub = { cb, msg, open: true };
    hass.subs.push(sub);
    return () => { sub.open = false; };
  } };
  const el = mount(hass);
  await flush();
  await el.loadSettings();
  await flush();
  return { el, hass, sub: () => hass.subs.find((s) => s.msg.type === "larder/label_print_subscribe" && s.open) };
}
const role = (el, r) => $(el, `[data-role="${r}"]`);
const bar = (el) => $(el, ".labelbar");
const offer = (id, ...names) => ({ event: "offer", offer_id: id, count: names.length, items: names.map((product) => ({ product, device_id: product })) });

test("switched off there is nothing of it", async () => {
  const { el, hass, sub } = await world({ on: false });
  assert.equal(sub(), undefined);
  el.setView("more");
  await flush();
  assert.equal(role(el, "menu-label-print"), null);
  assert.ok(role(el, "menu-labels")); // the A4 sheet stays
  assert.equal(bar(el).hidden, true);
  assert.equal(el._classic.hasAttribute("label-print"), false);
  assert.deepEqual(hass.sent, []);
});

test("the question: one for all, print, no", async () => {
  const { el, hass, sub } = await world();
  assert.ok(el._classic.hasAttribute("label-print"));
  sub().cb(offer("o1", "<b>Lachs</b>"));
  assert.match(bar(el).textContent, /Etikett für <b>Lachs<\/b> drucken\?/);
  assert.equal(bar(el).querySelector("b"), null);
  sub().cb(offer("o2", "Suppe", "Reis"));
  assert.match(bar(el).textContent, /3 Etiketten drucken\? <b>Lachs<\/b>, Suppe, Reis/);
  sub().cb({ event: "offer_done", offer_id: "o1" }); // answered on another phone
  assert.match(bar(el).textContent, /2 Etiketten drucken\? Suppe, Reis/);
  role(el, "label-yes").click();
  await flush();
  assert.deepEqual(hass.sent.map((m) => [m.type, m.offer_id]), [["larder/label_print_now", "o2"]]);
  assert.ok(hass.sent[0].request_id); // sent again after a lost connection it prints once
  assert.match(bar(el).textContent, /an den Drucker gegeben/);
  sub().cb(offer("o3", "Brot"));
  role(el, "label-no").click();
  assert.equal(bar(el).hidden, true);
  assert.equal(hass.sent.length, 1);
});

test("nobody listens, already printed, nothing in it, the printer does not answer", async () => {
  for (const [now, text] of [[{ listening: false }, /Noch nimmt keine Automation/], [{ sent: [], already: true }, /anderen Gerät gedruckt/], [{ sent: [] }, /nichts mehr drin/]]) {
    const { el, sub } = await world({ now });
    sub().cb(offer("o1", "Lachs"));
    role(el, "label-yes").click();
    await flush();
    assert.match(bar(el).textContent, text);
  }
  const { el, sub } = await world();
  sub().cb({ event: "result", print_id: "x", product: "Lachs", ok: false, error: "timeout" });
  assert.match(bar(el).textContent, /Lachs nicht gedruckt\. Der Drucker hat nicht geantwortet\. Eingelagert ist trotzdem alles\./);
  role(el, "label-close").click();
  sub().cb({ event: "result", print_id: "x", product: "Lachs", ok: true });
  assert.equal(bar(el).hidden, true);
});

test("print an entry again, switching off ends everything", async () => {
  const { el, hass, sub } = await world({ admin: false });
  el._classic.dispatchEvent(new CustomEvent("larder-label-print", { detail: { deviceId: "d9" } }));
  await flush();
  assert.deepEqual(hass.sent[0].device_ids, ["d9"]);
  el.setView("more");
  await flush();
  assert.equal(role(el, "menu-label-print"), null); // administrators only
  sub().cb(offer("o1", "Lachs"));
  el.applyFeatures({ label_print: false });
  assert.equal(sub(), undefined);
  assert.equal(bar(el).hidden, true);
  assert.equal(el._classic.hasAttribute("label-print"), false);
});

test("settings: choose, preview, save, test", async () => {
  const { el, hass, sub } = await world();
  el.setView("more");
  await flush();
  role(el, "menu-label-print").click();
  await flush();
  assert.match(role(el, "label-listening").textContent, /Noch nimmt keine Automation/);
  assert.match(role(el, "label-import").href, /print_label\.yaml/);
  assert.equal($(el, ".labelgroup b"), null);
  const size = $(el, '[data-f="label-size"]');
  size.value = "40x12";
  size.dispatchEvent(new Event("change"));
  assert.match($(el, ".labelpreview").src, /b\.png$/);
  $$(el, '[data-f="label-kind"]')[0].checked = false;
  $$(el, '[data-f="label-area"]')[0].checked = true;
  $(el, '[data-f="label-mode"]').value = "auto";
  role(el, "label-save").click();
  await flush();
  const { type, mode, kinds, areas, size: chosen } = hass.sent.at(-1);
  assert.deepEqual([type, mode, kinds, areas, chosen], ["larder/label_print_set", "auto", ["bag"], ["gs"], "40x12"]);
  role(el, "label-test").click();
  await flush();
  assert.equal(hass.sent.at(-1).test, true);
  assert.match(role(el, "label-status").textContent, /Warte auf den Drucker/);
  sub().cb({ event: "result", print_id: "p1", product: "Testetikett", ok: true });
  assert.match(role(el, "label-status").textContent, /bestätigt/);
});
