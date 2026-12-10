// Shared setup for the dashboard tests (split into several files so node --test runs them in parallel).
process.env.TZ = "Europe/Berlin";

import { JSDOM } from "jsdom";

export const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/", pretendToBeVisual: true });
for (const key of ["window", "document", "HTMLElement", "customElements", "Event", "CustomEvent"]) {
  globalThis[key] = dom.window[key];
}
dom.window.confirm = () => true;

export const mod = await import("../../custom_components/larder/frontend/larder-dashboard.js");
export const { TEXTS, CATEGORY_ICONS, describeDevices, sortRows, isSoon } = mod;
export const { collectDevices } = await import("../../custom_components/larder/frontend/larder-panel.js");

export const D = "larder";
export const AREAS = {
  kitchen: { area_id: "kitchen", name: "Küche" },
  cellar: { area_id: "cellar", name: "Keller" },
};

export function iso(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** doses: { id, name, area, content, days, category } */
/** 6.34 (#333): bookings carry a request id – kept apart (`requestIds`) so the tests compare the messages as before. */
export function callLog() {
  const log = [];
  const requestIds = [];
  Object.defineProperty(log, "requestIds", { value: requestIds });
  Object.defineProperty(log, "push", {
    value: (...items) =>
      Array.prototype.push.apply(
        log,
        items.map((msg) => {
          if (!msg || typeof msg !== "object" || !("request_id" in msg)) return msg;
          const { request_id: id, ...rest } = msg;
          requestIds.push(id);
          return rest;
        }),
      ),
  });
  return log;
}

export function makeHass(doses, { admin = true, language = "de", ai = true, recipes = [], name = "Yan" } = {}) {
  const entities = {};
  const devices = {};
  const states = {};
  for (const d of doses) {
    devices[d.id] = { id: d.id, name: d.name, area_id: d.area || null };
    const ids = {
      text: `text.${d.id}_inhalt`,
      date: `date.${d.id}_mhd`,
      datetime: `datetime.${d.id}_befuellt`,
      button: `button.${d.id}_leeren`,
      image: `image.${d.id}_qr`,
      switch: `switch.${d.id}_vacuum`,
      number: `number.${d.id}_portionen`,
      select: `select.${d.id}_einheit`,
    };
    for (const eid of Object.values(ids)) entities[eid] = { entity_id: eid, device_id: d.id, platform: D, area_id: null };
    states[ids.text] = {
      entity_id: ids.text,
      state: d.content ?? "",
      attributes: { category: d.content ? d.category ?? null : null },
    };
    states[ids.date] = { entity_id: ids.date, state: d.days === undefined || d.days === null ? "unknown" : iso(d.days), attributes: { estimates: false } };
    states[ids.datetime] = { entity_id: ids.datetime, state: "unknown", attributes: {} };
    states[ids.button] = { entity_id: ids.button, state: "unknown", attributes: {} };
    states[ids.image] = { entity_id: ids.image, state: "x", attributes: {} };
    states[ids.switch] = { entity_id: ids.switch, state: "on", attributes: {} };
    states[ids.number] = { entity_id: ids.number, state: "0", attributes: {} };
    states[ids.select] = { entity_id: ids.select, state: "portions", attributes: { options: ["portions"] } };
  }
  const hass = {
    entities,
    devices,
    areas: AREAS,
    states,
    language,
    user: { is_admin: admin, name },
    services: ai ? { ai_task: { generate_data: {} }, [D]: { suggest_recipes: {} } } : {},
    calls: [],
    wsCalls: callLog(),
    recipes: [...recipes],
    suggestions: [],
    callService: (domain, service, data) => hass.calls.push({ domain, service, data }),
    hassUrl: (p) => p,
  };
  hass.callWS = async (msg) => {
    if (msg.type === "config/label_registry/list") return [];
    if (msg.type === `${D}/nfc_tags`) return { by_device: {} };
    if (msg.type === "call_service" && msg.service === "get_monthly_report") return { response: hass.month || null }; // background fetch, do not count
    hass.wsCalls.push(msg);
    if (msg.type === `${D}/recipes`) return { recipes: hass.recipes };
    if (msg.type === `${D}/recipe_save`) {
      const { type, recipe_id, ...rest } = msg;
      const recipe = { id: recipe_id || `r${hass.recipes.length + 1}`, source: "manual", created: "x", ingredients: [], steps: [], minutes: null, ...rest };
      return { recipe };
    }
    if (msg.type === `${D}/recipe_delete`) return { deleted: true };
    if (msg.type === `${D}/settings`) return { recipe_days: hass.recipeDays ?? 3 };
    if (msg.type === "call_service") return { response: { recipes: hass.suggestions, days: msg.service_data.all_containers ? null : (msg.service_data.days ?? hass.recipeDays ?? 3) } };
    return {};
  };
  return hass;
}

export const DOSES = [
  { id: "d1", name: "Dose 1", area: "kitchen", content: "Lachs", days: 1, category: "fish" },
  { id: "d2", name: "Dose 2", area: "kitchen", content: "Gouda", days: 20, category: "dairy" },
  { id: "d3", name: "Dose 3", area: "cellar", content: "Chili", days: -1, category: "dish" },
  { id: "d4", name: "Dose 4", area: "cellar", content: "Reis", days: 3, category: "dry" },
  { id: "d5", name: "Dose 5", area: null },
];

export const flush = () => new Promise((r) => setTimeout(r, 0));
export const $ = (el, sel) => el.shadowRoot.querySelector(sel);
export const $$ = (el, sel) => [...el.shadowRoot.querySelectorAll(sel)];
export const names = (el) => $$(el, "main .tile .name, main .row .name").map((n) => n.textContent);

export function mount(hass) {
  const el = document.createElement("larder-dashboard");
  document.body.appendChild(el);
  el.hass = hass;
  return el;
}

export const go = async (el, view) => {
  const nav = $(el, `nav button[data-view="${view}"]`);
  if (nav) nav.click();
  else {
    // 5.0: areas and categories are groupings of the Larder page
    $(el, 'nav button[data-view="containers"]').click();
    await flush();
    $(el, `.groupbar button[data-group="${view}"]`).click();
  }
  await flush();
};

export function $el_cards(classic) {
  return [...classic.shadowRoot.querySelectorAll(".card")];
}

export const { buildItems, itemTexts } = await import("../../custom_components/larder/frontend/larder-dashboard-items.js");
export const { spanText, money } = await import("../../custom_components/larder/frontend/larder-dashboard-items.js");
export const cook = await import("../../custom_components/larder/frontend/larder-dashboard-cook.js");
export function householdHass() {
  const hass = makeHass([
    ...DOSES,
    { id: "h1", name: "Artikel 1", area: "cellar", content: "Klopapier", days: null, category: "hh_paper" },
  ]);
  hass.states["text.h1_inhalt"].attributes.kind = "household";
  hass.areas = {
    ...AREAS,
    bath: { area_id: "bath", name: "Bad", labels: ["l_hh", "l"] },
    fridge: { area_id: "fridge", name: "Kühlschrank", labels: ["l_food", "l"] },
  };
  hass.areas.kitchen = { ...AREAS.kitchen, labels: ["l"] };
  hass.areas.cellar = { ...AREAS.cellar, labels: ["l"] };
  const base = hass.callWS;
  hass.scopes = { bath: "household", fridge: "food", kitchen: "both", cellar: "both" };
  hass.plan = {};
  hass.callWS = async (msg) => {
    if (msg.type === "config/label_registry/list") {
      return [{ label_id: "l", name: "Larder" }, { label_id: "l_hh", name: "Larder: Haushalt" }, { label_id: "l_food", name: "Larder: Lebensmittel" }];
    }
    if (msg.type === `${D}/area_scopes`) return { scopes: hass.scopes, plan: hass.plan };
    if (msg.type === `${D}/area_scope_set`) {
      hass.wsCalls.push(msg);
      hass.scopes = { ...hass.scopes, [msg.area_id]: msg.scope };
      return {};
    }
    if (msg.type === `${D}/area_scopes_auto`) {
      hass.wsCalls.push(msg);
      hass.plan = {};
      return {};
    }
    if (msg.type === `${D}/create_items`) {
      hass.wsCalls.push(msg);
      return { items: msg.items.map((_, i) => ({ device_id: `n${i}`, cc: `HA-${i}`, name: `Artikel ${i + 2}` })) };
    }
    if (msg.type === "config/area_registry/update") {
      hass.wsCalls.push(msg);
      return {};
    }
    return base(msg);
  };
  return hass;
}

export const { changedRow, incomplete, parsePrice } = await import("../../custom_components/larder/frontend/larder-dashboard-putaway.js");
export const { journalLine, journalWhen, journalTexts } = await import("../../custom_components/larder/frontend/larder-dashboard-journal.js");
export const { piecesOfPackage } = await import("../../custom_components/larder/frontend/larder-dashboard-items.js");
export const { shortDay } = await import("../../custom_components/larder/frontend/larder-dashboard-putaway.js");
