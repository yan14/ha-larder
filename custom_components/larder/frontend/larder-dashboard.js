/**
 * Larder dashboard (since 2.0): tile-based interface with start, storage, areas, categories and
 * recipes, with a bar at the bottom to switch.
 *
 * For dialogs (add, fill, NFC), the cards with all details and the estimates it embeds the
 * component <larder-panel-embedded embedded> from larder-panel.js (the former interface).
 */
// Load with the same version query as this module, so an older copy from the cache is never used.
const VERSION_QUERY = new URL(import.meta.url).search;
const { attachPlaceSuggestion, areaAllows, hassChanged, isLeisureArea, leisureInfo, loadLeisure, rememberedLeisure, scopeOfKind, setAreaScopes, setCompartmentPictures, todoLists, attachCompartmentChips, collectDevices, daysUntil, isLarderLabel, knownCompartments, listAreas, rememberCompartment, soonDaysOf, SOON_DAYS } = await import(
  `./larder-panel.js${VERSION_QUERY}`
);
const { installItems, fmtAmount } = await import(`./larder-dashboard-items.js${VERSION_QUERY}`);
const { wrapHass } = await import(`./larder-requests.js${VERSION_QUERY}`); // 6.34 (#333)
const { makeDialogAccessible } = await import(`./larder-a11y.js${VERSION_QUERY}`); // 7.14 (#347)
const { installStocktake } = await import(`./larder-dashboard-stocktake.js${VERSION_QUERY}`); // 7.26 (Block 111)
const { installShelf } = await import(`./larder-dashboard-shelf.js${VERSION_QUERY}`); // 7.25 (Block 110)
const { installCare, rowsAtPlace } = await import(`./larder-dashboard-care.js${VERSION_QUERY}`);
const { installCook } = await import(`./larder-dashboard-cook.js${VERSION_QUERY}`);
const { installSupply, supplyTexts } = await import(`./larder-dashboard-supply.js${VERSION_QUERY}`);
const { installVouchers, money } = await import(`./larder-dashboard-vouchers.js${VERSION_QUERY}`);
const { installShopping } = await import(`./larder-dashboard-shopping.js${VERSION_QUERY}`);
const { installDataCare, dataCareTexts } = await import(`./larder-dashboard-datacare.js${VERSION_QUERY}`);
const { sectionNames, setOwnSections } = await import(`./larder-dashboard-supply.js${VERSION_QUERY}`);
const { installSearch, searchTexts } = await import(`./larder-dashboard-search.js${VERSION_QUERY}`);
const { installHistory } = await import(`./larder-dashboard-history.js${VERSION_QUERY}`);
const { installPutAway, putAwayTexts } = await import(`./larder-dashboard-putaway.js${VERSION_QUERY}`);
const { installJournal, journalTexts } = await import(`./larder-dashboard-journal.js${VERSION_QUERY}`);
const { installBalance, balanceTexts } = await import(`./larder-dashboard-balance.js${VERSION_QUERY}`);
const { installCommunity } = await import(`./larder-dashboard-community.js${VERSION_QUERY}`);
const { installTogether, togetherTexts } = await import(`./larder-dashboard-together.js${VERSION_QUERY}`);
const { installBatteries, batteryTexts } = await import(`./larder-dashboard-batteries.js${VERSION_QUERY}`);
const { installPictures, shrinkPicture } = await import(`./larder-dashboard-pictures.js${VERSION_QUERY}`);
const { installSafety } = await import(`./larder-dashboard-safety.js${VERSION_QUERY}`);
const { installPets, isPet, petsOn, petTexts, setPets } = await import(`./larder-dashboard-pets.js${VERSION_QUERY}`); // 7.24 (#103)
const { installCalories } = await import(`./larder-dashboard-calories.js${VERSION_QUERY}`); // 7.24 (#43)
const { installReasons } = await import(`./larder-dashboard-reasons.js${VERSION_QUERY}`); // 7.22 (#434, #435)
const { installMixes } = await import(`./larder-dashboard-mixes.js${VERSION_QUERY}`); // 7.22 (#436)
const { installPhotoCheck, photoCheckTexts } = await import(`./larder-dashboard-photocheck.js${VERSION_QUERY}`); // 7.21 (Block 107)
const { installGroups } = await import(`./larder-dashboard-groups.js${VERSION_QUERY}`); // 7.20 (Block 108)
const { installTranslate } = await import(`./larder-dashboard-translate.js${VERSION_QUERY}`); // 7.20 (#441)
const { installTidy, tidyTexts } = await import(`./larder-dashboard-tidy.js${VERSION_QUERY}`);
const { installSimple, simpleTexts } = await import(`./larder-dashboard-simple.js${VERSION_QUERY}`);
const { installVoice, voiceTexts } = await import(`./larder-dashboard-voice.js${VERSION_QUERY}`); // 7.0 (#348)
const { installKitchen, kitchenTexts } = await import(`./larder-dashboard-kitchen.js${VERSION_QUERY}`); // 7.1 (#351, #55)
const { installCheckout, checkoutTexts } = await import(`./larder-dashboard-checkout.js${VERSION_QUERY}`); // 7.3 (Block 88)
const { installSeason, seasonTexts } = await import(`./larder-dashboard-season.js${VERSION_QUERY}`); // 7.4 (Block 89)
const { installRecipeBook, recipeBookTexts, sectionOf } = await import(`./larder-dashboard-recipebook.js${VERSION_QUERY}`); // 7.7 (Block 92)
const { installCooking2, cooking2Texts } = await import(`./larder-dashboard-cooking2.js${VERSION_QUERY}`); // 7.8 (Block 93)
const { installRecipes2, recipes2Texts } = await import(`./larder-dashboard-recipes2.js${VERSION_QUERY}`); // 7.9 (Block 94)
const { installMealie, mealieTexts } = await import(`./larder-dashboard-mealie.js${VERSION_QUERY}`); // 7.10 (Block 95)
const { installOffers } = await import(`./larder-dashboard-offers.js${VERSION_QUERY}`); // 7.11 (Block 96)
const { installRescue } = await import(`./larder-dashboard-rescue.js${VERSION_QUERY}`); // 7.12 (Block 97)
const { installWeights } = await import(`./larder-dashboard-weights.js${VERSION_QUERY}`); // 7.15 (Block 100)

const DOMAIN = "larder";
const STORAGE_KEY = `${DOMAIN}.dashboard`;
const OLD_STORAGE_KEY = `${DOMAIN}.experimental`; // up to 5.9: taken over once, then removed (6.0)

const { TEXTS } = await import(`./larder-dashboard-strings.js${VERSION_QUERY}`);
export { TEXTS };

const { foodIcon } = await import(`./larder-icons.js${VERSION_QUERY}`);
/** 6.29.1: the icon of the table row if there is one, else that of the category. */
export function iconOf(row) {
  if (row && row.content && row.kind === "household" && isLeisureArea(row.areaId)) return CATEGORY_ICONS.other; // 7.24.2: as its neighbours there
  const food = row && row.content && !["household", "medicine", "voucher"].includes(row.kind) ? foodIcon(row.content, row.food) : null;
  return food || CATEGORY_ICONS[row && row.category] || CATEGORY_ICONS.other;
}

export const CATEGORY_ICONS = {
  fish: "🐟",
  raw_meat: "🥩",
  deli: "🥓",
  plant: "🌱",
  condiment: "🧂",
  dairy: "🧀",
  egg: "🥚",
  produce: "🥦",
  bread: "🍞",
  dish: "🍲",
  dry: "🌾",
  sweet: "🍫",
  coffee: "☕",
  mixed: "🍱",
  other: "📦",
  hh_paper: "🧻",
  hh_laundry: "🧺",
  hh_cleaning: "🧽",
  hh_care: "🧴",
  hh_batteries: "🔋",
  hh_dental: "🪥",
  hh_tissues: "🤧",
  hh_tools: "🧰",
  hh_other: "🏷️",
  voucher: "🎟️",
  md_pain: "🌡️",
  md_cold: "🤧",
  md_digest: "🫖",
  md_wound: "🩹",
  md_allergy: "🌼",
  md_vitamin: "🍊",
  md_other: "💊",
  empty: "🫙",
};

// 5.0 (#117): the bar – Start · Larder · Shopping · Recipes · More; areas and categories are groupings of Larder
const VIEWS = ["start", "containers", "shopping", "recipes", "more"];
const LONG_PRESS_MS = 500;
const GROUP_VIEWS = ["containers", "areas", "compartments", "categories"];
const ALL_VIEWS = [...VIEWS, "areas", "compartments", "categories", "estimates", "stats", "stock", "stocktake", "supply", "kitchen"];
const MODES = ["grid", "list", "cards"];
// 6.8 (#209): boxes shown open on the start page below the tiles
const START_OPEN_BOXES = 2;
const STORAGE_ICONS = { fridge: "❄️", zero: "🧊", freezer: "🥶", pantry: "🗄️" };
const VIEW_ICONS = { start: "🏠", containers: "🥫", shopping: "🛒", recipes: "📖", more: "⋯", areas: "📍", compartments: "🗄️", categories: "🏷️" };

/** Recognise the QR label of a compartment (…/larder?place=<area>&compartment=<compartment>). */
export function placeFromCode(code) {
  const text = String(code || "").trim();
  const at = text.indexOf("?");
  if (at < 0 || !/larder$/.test(text.slice(0, at).replace(/\/+$/, ""))) return null;
  const params = new URLSearchParams(text.slice(at + 1));
  if (!params.has("place")) return null;
  const area = params.get("place");
  return { areaId: area === "-" ? "" : area, compartment: params.get("compartment") || "" };
}

const TEXT_CACHE = {};
// 6.15.1 (#291): diets of recipes
const DIET_KEYS = ["vegan", "vegetarian", "gluten_free", "lactose_free", "kosher", "halal"];
const DIET_ICONS = { vegan: "🌱", vegetarian: "🥕", gluten_free: "🌾", lactose_free: "🥛", kosher: "✡️", halal: "☪️" };
const dietsOf = (recipe) => (recipe && Array.isArray(recipe.diets) ? recipe.diets : []);

export function texts(hass) {
  const lang = String((hass && hass.language) || "en").toLowerCase().split("-")[0];
  if (lang === "en" || lang === "de" || !TEXTS[lang]) return TEXTS[lang] || TEXTS.en;
  // 6.0: French and Dutch, anything missing in English
  return TEXT_CACHE[lang] || (TEXT_CACHE[lang] = { ...TEXTS.en, ...TEXTS[lang] });
}

function isAdmin(hass) {
  return !!(hass && hass.user && hass.user.is_admin);
}

function isValid(state) {
  return !!state && state.state !== "unknown" && state.state !== "unavailable";
}

/** A container with content, days left and category, as the tiles need it. */
export function describeDevices(hass, devices, now = new Date()) {
  const states = hass.states || {};
  return devices.map((dev) => {
    const text = states[dev.entities.text];
    const date = states[dev.entities.date];
    const content = isValid(text) ? text.state.trim() : "";
    const days = isValid(date) ? daysUntil(date.state, now) : null;
    const category = content ? (text.attributes && text.attributes.category) || "other" : "empty";
    const comp = states[dev.entities.compartment];
    const compartment = isValid(comp) ? comp.state.trim() : "";
    const attrs = (content && text.attributes) || {};
    const kind = (text && text.attributes && text.attributes.kind) || "container"; // container, bag, pack or household item
    // 5.8 (#156): in the freezer the date is the end of the best quality; when it went in
    const frozen = !!(date && date.attributes && date.attributes.storage === "freezer");
    // 6.25 (#250, #189): use-by date (raw meat, fish) and the day it was thawed
    const useBy = !!(date && date.attributes && date.attributes.use_by);
    const thawed = (date && date.attributes && date.attributes.thawed) || null;
    const filled = states[dev.entities.datetime];
    const filledAt = isValid(filled) ? String(filled.state).slice(0, 10) : null;
    const kcal = attrs.kcal_portion !== undefined ? { value: attrs.kcal_portion, per: "portion" } : attrs.kcal_100g !== undefined ? { value: attrs.kcal_100g, per: "100g" } : null;
    return { dev, id: dev.deviceId, name: dev.name, content, food: (content && attrs.food) || null, days, value: kind === "voucher" && attrs.value !== undefined ? Number(attrs.value) : null, soon: soonDaysOf(date), category, areaId: dev.areaId, areaName: dev.areaName, compartment, kcal, nutriScore: attrs.nutri_score || null, allergens: Array.isArray(attrs.allergen_warning) ? attrs.allergen_warning : [], kind, opened: attrs.opened || null, openedRest: !attrs.opened && !!attrs.opened_rest, frozen, useBy, thawed, filledAt, size: (text && text.attributes && (content ? text.attributes.size : text.attributes.size_fixed)) || null };
  });
}

/** The side of the dashboard an entry or product belongs to; 7.24 (#103): pet supplies have their own when switched on. */
function sideOf(item) {
  return isPet(item) ? "pets" : scopeOfKind(item.kind);
}

export function isSoon(row) {
  return row.content !== "" && row.days !== null && row.days <= (row.soon ?? SOON_DAYS);
}

export function sortRows(rows, sort, lang = "en") {
  const cmp = (a, b) => String(a).localeCompare(String(b), lang, { numeric: true, sensitivity: "base" });
  const byDate = (a, b) => {
    if (a.days === null && b.days !== null) return 1;
    if (a.days !== null && b.days === null) return -1;
    if (a.days !== b.days && a.days !== null) return a.days - b.days;
    return cmp(a.content || a.name, b.content || b.name);
  };
  const out = [...rows];
  if (sort === "name") out.sort((a, b) => cmp(a.content || "￿" + a.name, b.content || "￿" + b.name));
  else if (sort === "area" || sort === "place") out.sort((a, b) => cmp(a.areaName || "￿", b.areaName || "￿") || cmp(a.compartment || "", b.compartment || "") || byDate(a, b));
  else if (sort === "category") out.sort((a, b) => cmp(a.category, b.category) || byDate(a, b));
  else out.sort(byDate);
  return out;
}

function el(tag, cls = "", text = "") {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function daysLabel(t, days, frozen = false, useBy = false) {
  if (days === null) return "";
  // 6.25 (#250): a use-by date – after it there is no "still good", only: do not eat any more
  if (useBy && !frozen) return days < 0 ? t.useByPast : t.useBy(days === 0 ? t.today : t.daysLong(days));
  // 6.7 (#198): "morgen", "in 3 Tagen", "seit gestern abgelaufen" instead of "1 T" / "abgelaufen (1 T)"
  if (days < 0 && frozen) return `${t.qualityPast} (${t.sinceLong(-days)})`; // 5.8: frozen – quality, not safety
  if (days < 0) return t.expiredLong(t.sinceLong(-days));
  if (days === 0) return t.today;
  return t.daysLong(days);
}

function dayClass(row) {
  if (row.content === "" || row.days === null) return "";
  if (row.days < 0) return row.frozen ? "soon" : "expired";
  if (row.days <= (row.soon ?? SOON_DAYS)) return "soon";
  return "";
}

/** "12.11." / "Nov 12" for an ISO date (opened since …). */
function fmtShort(iso, lang) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString(lang, lang.startsWith("de") ? { day: "2-digit", month: "2-digit" } : { month: "short", day: "numeric" });
}

function navigate(path) {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new Event("location-changed"));
}

/** Period for recipe ideas: setting of the integration, fixed days or "all" (no period). */
export const RECIPE_PERIODS = ["default", "1", "3", "7", "14", "30", "all"];

/** Data for the service `suggest_recipes` depending on the chosen period. */
export function recipeServiceData(period) {
  if (period === "all") return { all_containers: true };
  if (period === "default" || !RECIPE_PERIODS.includes(period)) return {};
  return { days: Number(period) };
}

export const PHOTO_MAX_FILES = 4;
const PHOTO_MAX_SIDE = 2000;

/**
 * Prepare a photo for the upload: scale down to at most 2000 px and send as JPEG (saves
 * data volume and AI cost, iPhone photos become JPEG this way). PDFs and everything the browser
 * cannot draw go unchanged.
 */
export async function preparePhoto(file) {
  if (!file || !String(file.type).startsWith("image/") || typeof createImageBitmap !== "function") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    if (bitmap.close) bitmap.close();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

/** Label sheets as in labels.py (fields per sheet for "skip"). */
const LABEL_LAYOUTS = {
  "3x8": { per: 24, size: "70 × 36 mm" },
  "3x7": { per: 21, size: "70 × 42,3 mm" },
  "2x4": { per: 8, size: "105 × 74 mm" },
  // label printer: one page per label
  "62x29": { per: 1, size: "Brother DK-11209", printer: true },
  "54x25": { per: 1, size: "Dymo 11352", printer: true },
  "89x36": { per: 1, size: "Dymo 99012", printer: true },
};
const LABEL_DESIGNS = ["plain", "frame", "notched", "handwritten"];

function loadOptions() {
  try {
    if (window.localStorage.getItem(STORAGE_KEY) === null && window.localStorage.getItem(OLD_STORAGE_KEY) !== null) {
      window.localStorage.setItem(STORAGE_KEY, window.localStorage.getItem(OLD_STORAGE_KEY));
    }
    window.localStorage.removeItem(OLD_STORAGE_KEY);
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}");
    return {
      mode: MODES.includes(raw.mode) ? raw.mode : "grid",
      sort: ["date", "area", "place", "name", "category"].includes(raw.sort) ? raw.sort : "date",
      areaSort: ["name", "count", "soon"].includes(raw.areaSort) ? raw.areaSort : "name",
      recipeSort: ["newest", "name", "fit", "rating", "cooked", "longago"].includes(raw.recipeSort) ? raw.recipeSort : "newest",
      recipePeriod: RECIPE_PERIODS.includes(raw.recipePeriod) ? raw.recipePeriod : "default",
      recipeServings: Number.isInteger(raw.recipeServings) && raw.recipeServings >= 0 && raw.recipeServings <= 12 ? raw.recipeServings : 0,
      labelLayout: LABEL_LAYOUTS[raw.labelLayout] ? raw.labelLayout : "3x8",
      labelDesign: raw.labelDesign === "vintage" ? "handwritten" : LABEL_DESIGNS.includes(raw.labelDesign) ? raw.labelDesign : "plain",
      labelParts: raw.labelParts && typeof raw.labelParts === "object" ? raw.labelParts : { qr: true, name: true, content: false },
      labelLook: raw.labelLook && typeof raw.labelLook === "object" ? raw.labelLook : { color: "black", inverted: false, logo: false },
      itemArea: raw.itemArea && typeof raw.itemArea === "object" ? raw.itemArea : {},
      scope: ["household", "pharmacy", "voucher", "pets"].includes(raw.scope) ? raw.scope : "food",
      dataCareSeen: typeof raw.dataCareSeen === "string" ? raw.dataCareSeen : "", // 4.12: month the data care box was dismissed
      amounts: raw.amounts === "decimals" ? "decimals" : "fractions", // 7.8 (#397)
    };
  } catch {
    return { mode: "grid", sort: "date", areaSort: "name", recipeSort: "newest", recipePeriod: "default" };
  }
}

function saveOptions(opts) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(opts));
  } catch {
    /* storage not available: settings only apply to this session */
  }
}

const { STYLE } = await import(`./larder-dashboard-style.js${VERSION_QUERY}`);

/** Views that show either food or household items. */
const SCOPED_VIEWS = ["containers", "areas", "compartments", "categories"];
const SCOPE_LABELS = ["haushalt", "household", "lebensmittel", "food", "apotheke", "pharmacy", "hausapotheke", "medicine"];

/** "Larder: Household" / "Larder: Food" (and the German names): extra labels that only set the scope. */
export function isScopeLabel(label) {
  const name = String((label && label.name) || "").trim().toLowerCase();
  return SCOPE_LABELS.includes(name.replace(/^larder\s*:\s*/, "")) && name.startsWith("larder");
}

export class LarderDashboard extends HTMLElement {
  /** Title on the start page. */
  static appTitle = "Larder";

  constructor() {
    super();
    this._hass = null;
    this._view = "start";
    this._detail = null;
    this._filter = { area: null, category: null, state: null, problem: null };
    this._opts = loadOptions();
    this._recipeDays = SOON_DAYS; // until the setting is loaded
    this._sig = "";
    this._recipes = null;
    this._recipesLoading = false;
    this._suggestions = null; // null = not requested, "busy", list or { error }
    this._savedSuggestions = new Set();
    this._openRecipe = null;
    this._photo = null; // null, "busy" or { error }
    this._selecting = false; // selection mode in the storage view
    this._recipeTab = "recipes"; // 5.5: Recipes · Week
    this._features = {}; // 6.16 (#263): features switched off in the settings (false); missing = on
    this._aiEveryone = false; // 6.38 (#343): "AI for everyone in the household" (from the settings)
    this._selected = new Set(); // device IDs
    this._scan = null; // running series scan
    this._chosenFor = null; // device IDs the current suggestions come from
    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = `
      <style>${STYLE}</style>
      <header><button id="menu" type="button" aria-label="Menu">☰</button><h1></h1><button id="search" type="button">🔍</button><button id="scan" type="button" hidden>📷</button></header>
      <div class="notice" role="alert" hidden></div>
      <main></main>
      <nav></nav>
      <div class="overlay" hidden><form class="dialog" novalidate></form></div>
      <input type="file" id="photo" accept="image/*,application/pdf" multiple hidden>
      <larder-panel-embedded embedded></larder-panel-embedded>`;
    this._header = this.shadowRoot.querySelector("header");
    this._title = this.shadowRoot.querySelector("h1");
    this._main = this.shadowRoot.querySelector("main");
    this._nav = this.shadowRoot.querySelector("nav");
    this._overlay = this.shadowRoot.querySelector(".overlay");
    this._form = this.shadowRoot.querySelector("form.dialog");
    this._classic = this.shadowRoot.querySelector("larder-panel-embedded");
    this._searchBtn = this.shadowRoot.querySelector("#search");
    this._scanBtn = this.shadowRoot.querySelector("#scan");
    this._photoInput = this.shadowRoot.querySelector("#photo");
    this._photoInput.addEventListener("change", () => {
      const files = [...(this._photoInput.files || [])];
      this._photoInput.value = "";
      if (files.length) this.readRecipePhotos(files);
    });
    this.shadowRoot.querySelector("#menu").addEventListener("click", () => {
      this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true }));
    });
    this._notice = this.shadowRoot.querySelector(".notice");
    this._notice.addEventListener("click", () => (this._notice.hidden = true));
    // 5.0 (#118): a search on every page and one scan button that recognises what was scanned
    this._searchBtn.addEventListener("click", () => this.openSearch());
    this._scanBtn.addEventListener("click", () => this.scanOne());
    // The embedded classic view sits between content and bar (for cards and estimates)
    this._nav.before(this._classic);
    this._classic.addEventListener("larder-detail-closed", () => this._closeDetail());
    // 5.3.1 (#147): writing a new sticker as a step with a button (tap → the app's writer, "again", "done")
    this._classic.addEventListener("larder-write-tag", (ev) => {
      const d = ev.detail || {};
      d.handled = true;
      this.openWriteStep(d.tagId, d.name, d.done);
    });
    // 5.3: the compartment view from a card (🏷 next to the compartment)
    this._classic.addEventListener("larder-open-place", (ev) => {
      const d = ev.detail || {};
      this.openPlace(d.areaId || "", d.compartment || "");
    });
    // 5.1: "History of this product" on a card
    // 6.29 (#324): −1 on a pack books "used" at once – the toast offers undo and "thrown away"
    this._classic.addEventListener("larder-taken", (ev) => {
      if (this.onTaken) this.onTaken(ev.detail || {});
    });
    this._classic.addEventListener("larder-product-history", (ev) => {
      if (ev.detail && ev.detail.content) this.openProductHistory(ev.detail.content);
    });
    this._classic.addEventListener("larder-filled", (ev) => {
      if (this._selecting) this.stopSelecting();
      // label right after filling (e.g. for freezer bags): one tap opens the label dialog
      const ids = (ev.detail && ev.detail.deviceIds) || [];
      const t = texts(this._hass);
      if (ids.length) this.showNotice(t.filledNotice(ids.length), { label: t.labelNow, run: () => this.openLabelDialog(ids) });
    });
    this._classic.addEventListener("larder-transfer", (ev) => this.openTransferDialog(ev.detail.deviceId));
    this._classic.addEventListener("larder-move", (ev) => this.openMoveDialog(ev.detail.deviceId));
    this._classic.addEventListener("larder-open-pack", (ev) => this.openOpenDialog(ev.detail.deviceId));
    this._classic.addEventListener("larder-take-amount", (ev) => this.openTakeAmount(ev.detail.deviceId)); // 7.25 (#470)
    this._classic.addEventListener("larder-weigh", (ev) => this.openWeightDialog(ev.detail.deviceId)); // 7.15 (#428)
    // 6.9.1 (#240): "Only move (keep empty)" in the fill dialog
    this._classic.addEventListener("larder-move-places", (ev) => this.openMovePlaces(ev.detail.deviceIds || []));
    this._form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      if (this._submit) this._submit();
    });
    this._overlay.addEventListener("click", (ev) => {
      if (ev.target !== this._overlay) return;
      if (this._photoCheck && this._photoCheck.open()) return; // 7.21: a tap beside it does not drop a checked list
      this._closeDialog();
    });
    // 6.11.2: every dialog gets a ✕ in the top right corner that stays visible while a long dialog scrolls
    const addClose = () => {
      if (!this._form.firstElementChild || this._form.querySelector(":scope > .dialogclose")) return;
      const close = document.createElement("button");
      close.type = "button";
      close.className = "dialogclose";
      close.dataset.role = "dialog-close";
      close.textContent = "✕";
      const label = texts(this._hass).close;
      close.title = label;
      close.setAttribute("aria-label", label);
      close.addEventListener("click", () => this._closeDialog());
      this._form.prepend(close);
    };
    const Observer = globalThis.MutationObserver || (typeof window !== "undefined" && window.MutationObserver);
    if (Observer) new Observer(addClose).observe(this._form, { childList: true });
    this._addDialogClose = addClose;
    // 6.33 (#332), 7.14 (#347): a real dialog for screen readers – the shared helper of the cards (larder-a11y.js)
    makeDialogAccessible(this._overlay, this._form, () => this._closeDialog(), this.shadowRoot, {
      watchContent: true,
      headingId: "larder-dialog-title",
    });
  }

  /**
   * On reloading the page Home Assistant may create the panel element before this
   * module has finished loading (it waits for the classic dashboard). Then hass, narrow,
   * route and panel end up as plain properties on the not yet upgraded element and shadow
   * the setters of this class; the page would stay empty. Here they are applied afterwards.
   */
  connectedCallback() {
    if (this._take && this._take.id && this._hass) this._watchTake(); // 7.26 (#462)
    for (const prop of ["narrow", "route", "panel", "hass"]) {
      if (Object.prototype.hasOwnProperty.call(this, prop)) {
        const value = this[prop];
        delete this[prop];
        this[prop] = value;
      }
    }
    this._update();
    this._fitHeight();
    // Home Assistant may still move the panel into place right after attaching it
    if (window.requestAnimationFrame) window.requestAnimationFrame(() => this._fitHeight());
    setTimeout(() => this.isConnected && this._fitHeight(), 400);
    if (!this._onResize) {
      this._onResize = () => this._fitHeight();
      window.addEventListener("resize", this._onResize);
      window.addEventListener("orientationchange", this._onResize);
    }
  }

  /**
   * Minimum height = the space Home Assistant really leaves below our top edge, so the navigation sits at the
   * bottom of a short page. 6.11.2: only a minimum – the page itself scrolls (pull to refresh in the app and a
   * tap on the status bar work everywhere); header and navigation are sticky. `100dvh` alone is too tall in the
   * app on iOS: the panel starts below the status bar (safe area).
   */
  _fitHeight() {
    const top = this.getBoundingClientRect().top + (window.scrollY || 0);
    // a scrolled container of Home Assistant gives a negative top: keep the last good value
    if (top >= 0) this._top = top;
    const viewport = window.innerHeight || document.documentElement.clientHeight || 0;
    if (!viewport) return;
    this.style.minHeight = `${Math.max(240, Math.floor(viewport - (this._top || 0)))}px`;
    this.style.height = "";
    // the selection bar sticks right above the navigation
    const nav = this.shadowRoot && this.shadowRoot.querySelector("nav");
    if (nav && nav.offsetHeight) this.style.setProperty("--larder-nav-h", `${nav.offsetHeight}px`);
  }

  disconnectedCallback() {
    if (this.unwatchCooking) this.unwatchCooking(); // 7.1 (#351)
    if (this._take && typeof this._take.unsub === "function") {
      this._take.unsub(); // 7.26: joined again when the page is back
      this._take.unsub = null;
    }
    if (this._onResize) {
      window.removeEventListener("resize", this._onResize);
      window.removeEventListener("orientationchange", this._onResize);
      this._onResize = null;
    }
    this.stopScan();
    if (this._scanUnsub) {
      try {
        this._scanUnsub();
      } catch {
        /* connection already gone */
      }
      this._scanUnsub = null;
    }
    if (this._placeUnsub) {
      try {
        this._placeUnsub();
      } catch {
        /* connection already gone */
      }
      this._placeUnsub = null;
    }
    if (this._unknownUnsub) {
      try {
        this._unknownUnsub();
      } catch {
        /* connection already gone */
      }
      this._unknownUnsub = null;
    }
  }

  get hass() {
    return this._hass;
  }

  set hass(raw) {
    const first = !this._hass;
    const prev = this._hass;
    // 6.34 (#333): bookings with a request id, a time limit and plain error messages
    if (!this._requests) this._requests = { open: new Map(), onLost: (message) => this._connectionProblem(message) };
    const hass = wrapHass(raw, this._requests);
    this._hass = hass;
    this._classic.hass = hass;
    if (!this._hassMemo) this._hassMemo = {};
    if (first) rememberedLeisure(hass); // 7.24.2: before the first drawing
    if (hassChanged(prev, hass, this._hassMemo)) this._update();
    if (first) {
      this.loadLeisureInfo(); // 7.8.1 (#419); 7.24.2: first, it decides which tabs there are
      this.loadRecipes();
      this.loadPlans();
      this.loadBought();
      this.loadCookAgain();
      this.loadRunningLow();
      this.loadRecalls();
      this.loadScopes();
      this.loadReplaceDue();
      this.loadDataGaps();
      this.loadSettings();
      this.loadPlacePictures(); // 7.8 (#403): photos of the compartments (tiles, chips)
      if (this.watchCooking) this.watchCooking(); // 7.1 (#351): a cooking mode started elsewhere
      this.loadShopLists();
      this.loadMonth();
      this.loadSpending(); // 7.19 (#114)
      this.loadMixes(); // 7.22 (#436)
      this.loadRotation(); // 7.24 (#109)
      if (this.loadPutAwayOpen) this.loadPutAwayOpen(); // 6.18 (#298)
      if (this.loadBatteries) this.loadBatteries(); // 6.22 (Block 70)
      if (this.loadTidy) this.loadTidy(); // 6.26 (#182)
      this._handleViewParam();
      this._subscribeScans();
    }
  }

  /**
   * Own QR code scanned (`?cc=<container ID>`): open the container as with NFC (an empty one for filling)
   * and report the scan (event `larder_dose_scanned`); unknown codes lead to adding.
   */
  async _openScanned(cc) {
    const hass = this._hass;
    this.setView("containers");
    let deviceId = null;
    try {
      const res = await hass.callWS({ type: `${DOMAIN}/resolve_code`, code: cc });
      deviceId = res && res.device_id;
      if (res && res.retired) {
        this.showNotice(res.retired); // label of a bag that was already emptied
        return;
      }
    } catch {
      deviceId = null;
    }
    if (!deviceId) {
      if (isAdmin(hass)) this._classic.openAddDialog(cc);
      else this.showNotice(texts(hass).adminOnly(cc));
      return;
    }
    hass.callWS({ type: `${DOMAIN}/report_scan`, cc }).catch(() => {});
    const row = this._rows().find((r) => r.id === deviceId);
    if (row) this.openContainer(row);
  }

  /** Short notice below the header (tapping closes it). */
  /** 6.34 (#333): a booking without an answer – say so where the user looks (the open dialog, else the notice). */
  _connectionProblem(message) {
    this._connectionUntil = Date.now() + 3000;
    const box = !this._overlay.hidden && this._form.querySelector(".error");
    if (box) {
      box.textContent = message;
      box.dataset.connection = "1";
    } else this._showNotice(message);
  }

  showNotice(text, action = null) {
    // right after "no connection" a generic "did not work" of the dialog would hide the clearer message
    if (text && this._connectionUntil && Date.now() < this._connectionUntil && !action) return;
    this._showNotice(text, action);
  }

  _showNotice(text, action = null) {
    this._notice.textContent = text || "";
    this._notice.hidden = !text;
    // e.g. "🖨 Label" right after filling; 6.29 (#324): several, e.g. "↩ Undo" and "🗑 It was thrown away"
    const actions = !text || !action ? [] : Array.isArray(action) ? action : [action];
    for (const a of actions) {
      const btn = el("button", "", a.label);
      btn.type = "button";
      btn.dataset.role = a.role || "notice-action";
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        this._notice.hidden = true;
        a.run();
      });
      this._notice.append(" ", btn);
    }
  }

  /** Scanned NFC tag of a container while the dashboard is open: open the container (empty ones for filling). */
  async _subscribeScans() {
    const hass = this._hass;
    if (this._scanUnsub || !isAdmin(hass) || !hass.connection || !hass.connection.subscribeEvents) return;
    try {
      this._scanUnsub = await hass.connection.subscribeEvents((ev) => {
        const id = ev && ev.data && ev.data.device_id;
        if (this._view === "stocktake" && this._take && this._take.started && ev && ev.data && ev.data.device_id) {
          this.stocktakeTick(ev.data.device_id); // stocktake: an NFC scan ticks off instead of opening
          return;
        }
        if (ev && ev.data && ev.data.retired && this.isConnected) {
          this.showNotice(ev.data.message); // NFC sticker of a bag that was already emptied
          return;
        }
        if (!id || this._scan || this._selecting || !this.isConnected) return; // series scan only selects
        const row = this._rows().find((r) => r.id === id);
        if (!row) return;
        if (this._view !== "containers") this.setView("containers");
        this.openContainer(row);
      }, `${DOMAIN}_dose_scanned`);
      // NFC tag of a compartment (not reported through the dashboard: source nfc)
      this._placeUnsub = await hass.connection.subscribeEvents((ev) => {
        const d = (ev && ev.data) || {};
        if (!d.place || d.source !== "nfc" || this._scan || this._selecting || !this.isConnected) return;
        this.openPlace(d.area_id || "", d.compartment || "");
      }, `${DOMAIN}_compartment_scanned`);
      // 5.3: a tag Larder does not know yet (not while a tag is being linked in a dialog)
      this._unknownUnsub = await hass.connection.subscribeEvents((ev) => {
        const tagId = ev && ev.data && ev.data.tag_id;
        if (!tagId || this._scan || !this.isConnected || this._classic._capture) return;
        this.openAssignTag(tagId);
      }, `${DOMAIN}_unknown_tag`);
    } catch {
      this._scanUnsub = null;
    }
  }

  /** `?view=recipes` etc. (e.g. button "Recipes" in the daily notification). */
  _handleViewParam() {
    const params = new URLSearchParams(window.location.search);
    const view = params.get("view");
    const open = params.get("open");
    const add = params.get("add");
    const cc = params.get("cc");
    const problem = params.get("problem");
    const place = params.get("place");
    const assignTag = params.get("assign_tag");
    const quick = params.get("scan");
    // 7.1 (#55): a wall tablet without header and bar
    if (params.get("kiosk") === "1") this.setAttribute("kiosk", "");
    if (["putaway", "take", "add"].includes(quick)) {
      // 6.20 (#303): quick access – a widget, tile, Shortcut or NFC tag opens the step right away
      window.history.replaceState(null, "", window.location.pathname);
      this.openQuickParam(quick);
      return;
    }
    if (params.get("code")) {
      // 6.31 (#318): the scan webhook found a rechargeable or a change item
      const code = params.get("code");
      window.history.replaceState(null, "", window.location.pathname);
      if (this.openByCode) this.openByCode(code);
      return;
    }
    if (params.get("batteries") === "1") {
      // 6.23 (#314): the push after scanning the tag of a rechargeable
      window.history.replaceState(null, "", window.location.pathname);
      if (this.openBatteries) this.openBatteries();
      return;
    }
    if (params.get("putaway") === "1") {
      // 6.6 (#177): the delivery day push – put away right away
      window.history.replaceState(null, "", window.location.pathname);
      if (this.openPutAwayChoice) this.openPutAwayChoice();
      return;
    }
    if (!view && !open && !add && !cc && !problem && !place && !assignTag && !params.has("recipes")) return;
    window.history.replaceState(null, "", window.location.pathname);
    const openRecipe = view === "recipes" ? params.get("recipe") : null; // 7.9 (#401): the QR code of a printed recipe
    if (openRecipe) this._recipeTab = "recipes";
    if (params.has("recipes")) this.setView("recipes");
    else if (view === "recipes" && params.get("week") === "1") {
      // 6.5 (#180): "Into the meal plan" of the rescue list – the week tab with the suggestion
      this._recipeTab = "week";
      this.setView("recipes");
      if (this.openWeekSuggest) this.openWeekSuggest();
    }
    else if (problem && ["noarea", "nodate", "longexpired"].includes(problem)) this.setView("containers", { problem });
    else if (view && ALL_VIEWS.includes(view)) this.setView(view);
    if (openRecipe) {
      this._openRecipe = openRecipe;
      this._sig = "";
      this._update();
      if (params.get("cook") === "1") this._cookFromLink(openRecipe, Number(params.get("servings")) || null); // 7.16 (#411)
    }
    if (assignTag) {
      // 5.3 (#133): a new NFC tag was scanned – what is it?
      this.openAssignTag(assignTag);
    } else if (place && params.get("stocktake") === "1" && this.startStocktake) {
      // 6.26 (#182): the "stocktake of the week" push – straight into the stocktake of the compartment
      this.startStocktake(place === "-" ? "" : place, params.get("compartment") || "");
    } else if (place) {
      // NFC tag or QR label of a compartment: compartment view
      this.setView("containers");
      this.openPlace(place === "-" ? "" : place, params.get("compartment") || "");
    } else if (cc) {
      this._openScanned(cc);
    } else if (open) {
      // scan (shortcut, NFC notification): open the container, fill an empty one right away
      this.setView("containers");
      const row = this._rows().find((r) => r.id === open);
      if (row) this.openContainer(row);
    } else if (add) {
      // unknown container scanned: dialog "Add container" with the code
      this.setView("containers");
      if (isAdmin(this._hass)) this._classic.openAddDialog(add);
      else this.showNotice(texts(this._hass).adminOnly(add));
    }
  }

  /** 7.16 (#411): "Cooking mode" on the card of today's dish. */
  async _cookFromLink(recipeId, servings) {
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/recipes` });
      const recipe = ((res && res.recipes) || []).find((r) => r.id === recipeId);
      if (recipe) this.openCooking(recipe, servings);
    } catch {
      /* the recipe is open, its button starts the cooking mode */
    }
  }

  set narrow(value) {
    if (value) this.setAttribute("narrow", "");
    else this.removeAttribute("narrow");
  }

  set route(_value) {}
  set panel(_value) {}

  // ----- Navigation -----

  setView(view, filter = null) {
    if (!ALL_VIEWS.includes(view)) return;
    if (view !== this._view && document.scrollingElement) document.scrollingElement.scrollTop = 0; // a new page starts at the top
    if (view === "estimates" && !isAdmin(this._hass)) return;
    if (view !== "areas") this._areaEdit = false;
    if (view !== "containers") {
      this.stopScan();
      this._selecting = false;
    }
    this._view = view;
    if (view === "stats") this.loadStats();
    if (view === "stock") this.loadStock();
    if (view === "stocktake" && !(this._take && this._take.started)) this.loadTakePlaces(); // 7.26 (#464)
    if (view === "compartments") this.loadPlaceLinks();
    if (["compartments", "areas"].includes(view) && !this._placePictures) this.loadPlacePictures(); // 7.8 (#403)
    if (view === "supply") this.loadSupply();
    if (view === "shopping") this.loadShopping();
    if (view === "containers" && this._opts.scope === "voucher") this.loadVoucherStats();
    if (view === "containers") this.loadSizes();
    if (view === "start" || view === "recipes") this.loadPlans();
    if (view === "start") {
      this.loadBought();
      this.loadCookAgain();
      this.loadRunningLow();
      this.loadRecalls();
      this.loadReplaceDue();
      this.loadDataGaps();
      this.loadMonth();
      this.loadSpending(); // 7.19 (#114)
      this.loadMixes(); // 7.22 (#436)
      this.loadRotation(); // 7.24 (#109)
      if (this.loadPutAwayOpen) this.loadPutAwayOpen(); // 6.18 (#298)
      if (this.loadBatteries) this.loadBatteries(); // 6.22 (Block 70)
      if (this.loadTidy) this.loadTidy(); // 6.26 (#182)
    }
    if (view === "stats") this.loadReport();
    if (view === "kitchen") this.enterKitchen(); // 7.1 (#55)
    const { soon, ...rest } = filter || {};
    this._filter = { area: null, category: null, state: soon ? "soon" : null, problem: null, ...rest };
    this._openRecipe = null;
    if (this._detail) this._closeDetail();
    this._sig = "";
    this._update();
  }

  openDetail(deviceId) {
    this._detail = deviceId;
    this._classic.removeAttribute("show");
    this.toggleAttribute("classic-view", false);
    this._classic.setAttribute("only", deviceId);
    this._sig = "";
    this._update();
  }

  _closeDetail() {
    this._detail = null;
    this._classic.removeAttribute("only");
    this._sig = "";
    this._update();
  }

  /** Tapping a container: fill empty ones right away, open filled ones in the detail view. */
  openContainer(row) {
    if (this._selecting) {
      this.toggleSelected(row.id);
      return;
    }
    if (row.kind === "voucher") this.openVoucher(row);
    else if (row.content === "" && isAdmin(this._hass)) this._classic.openFillDialog(row.id);
    else this.openDetail(row.id);
  }

  // ----- Daten -----

  _rows() {
    const hass = this._hass;
    if (!this._devicesCache || ![hass.entities, hass.devices, hass.areas].every((r, i) => r === this._regs[i])) {
      this._regs = [hass.entities, hass.devices, hass.areas];
      this._devicesCache = collectDevices(hass);
    }
    const rows = describeDevices(hass, this._devicesCache);
    // 7.8.1 (#419): "Genuss / Hobby" only on its own tab (and only for those allowed, see collectDevices)
    if (!leisureInfo().areas.size) return rows;
    for (const r of rows) if (isLeisureArea(r.areaId)) r.leisure = true;
    return this._opts.scope === "leisure" ? rows : rows.filter((r) => !r.leisure);
  }

  /** Only the rows of the chosen tab: food, household, pharmacy, vouchers or "Genuss / Hobby" (#419). */
  _scopeRows(rows) {
    const scope = this._opts.scope;
    return rows.filter((r) => (scope === "leisure" ? !!r.leisure : !r.leisure && sideOf(r) === scope));
  }

  /** #419: may this user see "Genuss / Hobby", and is there such an area? */
  leisureShown() {
    const info = leisureInfo();
    return info.allowed && info.areas.size > 0;
  }

  async loadLeisureInfo(again = false) {
    await loadLeisure(this._hass, again);
    this._devicesCache = null; // the devices are collected again
    if (this._opts.scope === "leisure" && !this.leisureShown()) this._opts.scope = "food";
    this._sig = "";
    this._update();
  }

  _lang() {
    return String((this._hass && this._hass.language) || "en").toLowerCase();
  }

  /** 6.38 (#343): may this user use the AI? Administrators always, everyone else with "AI for everyone in the household". */
  _aiAllowed() {
    const hass = this._hass;
    return !!(hass && hass.services && hass.services.ai_task && (isAdmin(hass) || this._aiEveryone));
  }

  _canGenerate() {
    const hass = this._hass;
    return !!(this._aiAllowed() && hass.services[DOMAIN] && hass.services[DOMAIN].suggest_recipes);
  }

  // ----- Darstellung -----

  _update() {
    const hass = this._hass;
    if (!hass) return;
    const t = texts(hass);
    if (this._detail && !this._rows().some((r) => r.id === this._detail)) {
      // emptied bag or empty pack: the device no longer exists
      this._detail = null;
      this._classic.removeAttribute("only");
    }
    const detail = !!this._detail;
    this._header.hidden = detail;
    this._main.hidden = detail;
    this._nav.hidden = detail;
    if (detail) return;

    this._title.textContent =
      this._view === "start"
        ? this.constructor.appTitle
        : this._view === "estimates"
          ? t.estimates
          : this._view === "stats"
            ? t.menuStats
            : this._view === "stock"
              ? this.stockTitle()
              : this._view === "stocktake"
                ? this.stocktakeTitle()
                : this._view === "supply"
                  ? this.supplyTitle()
                  : this._view === "shopping"
                    ? this.shoppingTitle()
                    : this._view === "kitchen"
                      ? this.kitchenTitle()
                      : t.views[this._view];
    const search = searchTexts(hass);
    this._searchBtn.setAttribute("aria-label", search.button);
    this._searchBtn.title = search.button;
    this._scanBtn.hidden = !this._hasQrScanner() || !!this._scan;
    this._scanBtn.dataset.role = "scan-one";
    this._scanBtn.setAttribute("aria-label", search.scan);
    this._scanBtn.title = search.scan;

    // storage, areas and categories show either food or household items (the switch is remembered)
    const everything = this._rows();
    const rows = SCOPED_VIEWS.includes(this._view) ? this._scopeRows(everything) : everything;
    const sig = JSON.stringify([
      this._scopes,
      this._scopePlan,
      this._view,
      this._filter,
      this._opts,
      t.title,
      rows.map((r) => [r.id, r.name, r.content, r.days, r.category, r.areaId, r.areaName, r.compartment, r.kcal, r.allergens, r.kind, r.opened, r.openedRest]),
      hass.user && hass.user.name,
      isAdmin(hass),
      this._canGenerate(),
      this._recipes,
      this._suggestions,
      [...this._savedSuggestions],
      this._openRecipe,
      this._photo,
      this._selecting,
      [...this._selected],
      !!this._scan,
      this._inventory,
      !!(this._scan && this._scan.external),
      this._scan && this._scan.mode,
      this._chosenFor,
      this._areaEdit,
      this._listChosen,
      this._view === "start" && !rows.length ? this._areaSig() : null,
      this._plans,
      this._bought,
      this._again,
      this._view === "containers" ? this._sizes : null,
      this._low,
      this._replaceDue,
      this._dataGaps,
      this._recalls,
      this._view === "stats" ? this._report : null,
      this._view === "stats" ? [this._stats, this._statsDays, this._hhStats, this._year] : null,
      this._view === "stock" ? this._stock : null,
      this._view === "supply" ? this._supply : null,
      this._view === "shopping" ? this.shoppingSig() : null,
      this._opts.scope === "voucher" ? this._voucherStats : null,
      this._supplyCheck,
      this._shopCount(),
      this._view === "more" ? [this.canBatch(), this.canReadReceipt(), this._dataGaps] : null,
      this._view === "stocktake" ? this.stocktakeSig() : null,
      this._view === "areas" ? this._areaSig() : null,
      this._view === "compartments" ? this._placeLinks : null,
      ["compartments", "areas"].includes(this._view) ? this._placePictures || null : null,
      this._view === "start" ? [this._month, this._putAwayOpen, this._batteries, this._tidy && [this._tidy.due, this._tidy.open]] : null,
      this._view === "recipes" ? this._recipeTab : null,
      this._view === "kitchen" ? this.kitchenSig() : null,
      this._view === "start" || this._view === "recipes" ? !!this._cooking : null,
    ]);
    if (sig === this._sig) return;
    this._sig = sig;
    this._renderNav(t);
    this._classicShow = null;
    this._classicIds = null;
    switch (this._view) {
      case "containers":
        this._renderContainers(t, rows);
        break;
      case "areas":
        this._renderAreas(t, rows);
        break;
      case "compartments":
        this._renderCompartments(t, rows);
        break;
      case "categories":
        this._renderCategories(t, rows);
        break;
      case "recipes":
        this._renderRecipes(t);
        break;
      case "estimates":
        this._main.replaceChildren();
        break;
      case "stats":
        this._renderStats(t);
        break;
      case "stock":
        this._renderStock();
        break;
      case "stocktake":
        this._renderStocktake();
        break;
      case "supply":
        this._renderSupply();
        break;
      case "shopping":
        this._renderShopping();
        break;
      case "more":
        this._renderMore();
        break;
      case "kitchen":
        this._renderKitchen(everything);
        break;
      default:
        this._renderStart(t, rows);
    }
    if (this._view === "estimates") this._classicShow = "estimates";
    if (GROUP_VIEWS.includes(this._view)) this._main.prepend(this._groupBar());
    this._syncClassic();
  }

  /** The embedded classic view shows cards (all details) or the estimates, else only its dialogs. */
  _syncClassic() {
    const c = this._classic;
    const show = this._detail ? null : this._classicShow;
    if (this._classicIds !== null && show === "cards") {
      if (c.getAttribute("ids") !== this._classicIds) c.setAttribute("ids", this._classicIds);
    } else if (c.hasAttribute("ids")) {
      c.removeAttribute("ids");
    }
    if (show) {
      if (c.getAttribute("show") !== show) c.setAttribute("show", show);
    } else if (c.hasAttribute("show")) {
      c.removeAttribute("show");
    }
    this.toggleAttribute("classic-view", !!show);
  }

  _renderNav(t) {
    // areas and categories belong to Larder, the pages reached through More to More
    const current = GROUP_VIEWS.includes(this._view) || this._view === "stock" ? "containers" : VIEWS.includes(this._view) ? this._view : "more";
    const open = this._shopCount();
    // 6.16 (#263): without recipes and meal plan there is no recipe page
    const buttons = VIEWS.filter((view) => view !== "recipes" || this.feature("recipes") || this.feature("meal_plan")).map((view) => {
      const btn = el("button");
      btn.type = "button";
      btn.dataset.view = view;
      btn.classList.toggle("active", view === current);
      const ico = el("span", "ico", VIEW_ICONS[view]);
      if (view === "shopping" && open > 0) {
        const badge = el("span", "navbadge", open > 99 ? "99+" : String(open));
        badge.dataset.role = "shop-badge";
        ico.append(badge);
      }
      btn.append(ico, el("span", "", t.views[view]));
      btn.addEventListener("click", () => this.setView(view));
      return btn;
    });
    this._nav.replaceChildren(...buttons);
  }

  /** Open items on the shopping lists Larder uses (badge on "Shopping"); the to-do state is the count. */
  _shopCount() {
    const states = (this._hass && this._hass.states) || {};
    return (this._shopLists || []).reduce((sum, id) => sum + (Number((states[id] || {}).state) || 0), 0);
  }

  async loadShopLists() {
    try {
      this._shopLists = ((await this._hass.callWS({ type: `${DOMAIN}/shopping_lists` })) || {}).lists || [];
    } catch {
      this._shopLists = [];
    }
    this._sig = "";
    this._update();
  }

  /** Larder page: list, by area or by category (5.0: instead of two places in the bar). */
  _groupBar() {
    const t = texts(this._hass);
    const bar = el("div", "groupbar");
    bar.setAttribute("role", "tablist");
    // 6.7 (#195): "Grouped by: Nothing | Area | Compartment | Category" instead of a ☰ that means grouping
    bar.setAttribute("aria-label", t.groupedBy);
    for (const view of GROUP_VIEWS) {
      const icon = view === "containers" ? "" : `${VIEW_ICONS[view]} `;
      const btn = el("button", view === this._view ? "active" : "", `${icon}${t.groupBy[view]}`);
      btn.type = "button";
      btn.dataset.group = view;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(view === this._view));
      btn.addEventListener("click", () => this.setView(view));
      bar.append(btn);
    }
    const wrap = el("div", "groupwrap");
    wrap.append(el("span", "grouplabel", `${t.groupedBy}:`), bar);
    return wrap;
  }

  /** What used to be in ⋮, in three sections; "Setup" for administrators only (5.0, #117). */
  _moreItems() {
    const hass = this._hass;
    const t = texts(hass);
    const admin = isAdmin(hass);
    const st = supplyTexts(hass);
    const cook = this.cookMenuTexts();
    return [
      ["everyday", [
        ["menu-putaway", putAwayTexts(hass).choiceTitle, true, () => this.openPutAwayChoice()],
        ["menu-putaway-list", putAwayTexts(hass).menu, true, () => this.openPutAwayList()],
        ["menu-photo-check", photoCheckTexts(hass).menu, !!(this.canReadReceipt && this.canReadReceipt()), () => this.openPhotoMemory()], // 7.21 (#445)
        ["menu-leftovers", t.leftStore, true, () => this.openLeftovers()], // 6.35 (#339)
        ["menu-stocktake", `📋 ${this.stocktakeTitle()}`, true, () => this.setView("stocktake")],
        ["menu-batch", cook.batch, this.canBatch(), () => this.openBatchDialog()],
        ["menu-quick", togetherTexts(hass).quickMenu, true, () => this.openQuickAccess()], // 6.20 (#303)
        ["menu-notify", simpleTexts(hass).menu, true, () => this.openNotifySetup()], // 6.28 (#321)
        ["menu-voice", voiceTexts(hass).menu, true, () => this.openVoiceSetup()], // 7.0 (#348)
        ["menu-kitchen", kitchenTexts(hass).menuKitchen, true, () => this.setView("kitchen")], // 7.1 (#55)
        ["menu-cards", checkoutTexts(hass).menuCards, true, () => this.openLoyaltyCards()], // 7.3 (#352)
        ["menu-season", seasonTexts(hass).menu, true, () => this.openSeason()], // 7.4 (#354)
      ]],
      // 6.29 (#328): everything on paper together, the household on its own
      ["print", [
        ["menu-labels", `🖨 ${t.menuLabels}`, true, () => this.openLabelDialog()],
        ["menu-contents-print", tidyTexts(hass).printMenu, true, () => this.openContentsPrint()], // 6.26 (#183)
        ["menu-week-print", `🗓 ${t.printWeekMenu}`, this.feature("meal_plan"), () => this.openWeekPrint()],
      ]],
      ["household", [
        ["menu-batteries", batteryTexts(hass).menu, this.feature("household"), () => this.openBatteries()], // 6.22 (Block 70)
      ]],
      ["overview", [
        ["menu-stock", `🗃️ ${this.stockTitle()}`, true, () => this.setView("stock")],
        ["menu-stats", `📊 ${t.menuStats}`, true, () => this.setView("stats")],
        ["menu-journal", journalTexts(hass).menu, true, () => this.openJournal()], // 6.16 (#262)
        ["menu-freezer", t.menuFreezer, this._rows().some((r) => r.frozen && r.content), () => this.openFreezer()],
        ["menu-rescue", t.rescueMenu, true, () => this.openRescue()],
        ["menu-supply", st.menu, this._supplyCheck !== false, () => this.setView("supply")],
        ["menu-datacare", dataCareTexts(hass).menu, true, () => {
          this._dataGaps = null;
          this.openDataCare();
        }],
      ]],
      ["setup", [
        ["menu-places", `🏷 ${t.menuPlaces}`, true, () => this.openPlacesOverview()],
        ["menu-areas", `📍 ${t.menuAreas}`, admin, () => {
          this.setView("areas");
          this._areaEdit = true;
          this._sig = "";
          this._update();
        }],
        ["menu-sections", st.sectionsMenu, admin, () => this.openSectionsDialog()],
        ["menu-sizes", cook.sizes, admin && this.feature("containers"), () => this.openSizesDialog()],
        ["menu-data", `📦 ${t.menuData}`, admin, () => this.openDataDialog()],
        // 6.7 (#201): one icon per entry (no second 📥, 📋 or 🛟)
        ["menu-grocy", `🔄 ${t.grocyMenu}`, admin, () => this.openGrocyImport()],
        ["menu-recipe-import", `📚 ${mealieTexts(this._hass).importMenu}`, admin && this.feature("recipes"), () => this.openRecipeImport(), mealieTexts(this._hass).importSub], // 7.10 (#376)
        ["menu-estimates", `🧠 ${t.menuEstimates}`, admin, () => this.setView("estimates"), t.menuEstimatesSub],
        ["menu-settings", `⚙ ${t.menuSettings}`, admin, () => navigate(`/config/integrations/integration/${DOMAIN}`)],
      ]],
    ];
  }

  _renderMore() {
    const t = texts(this._hass);
    const frag = document.createDocumentFragment();
    for (const [section, items] of this._moreItems()) {
      const shown = items.filter(([, , visible]) => visible);
      if (!shown.length) continue;
      const box = el("section", "more");
      box.dataset.section = section;
      box.append(el("h3", "", t.moreSections[section]));
      for (const [role, label, , run, sub] of shown) {
        const btn = el("button", "moreitem", sub ? "" : label);
        if (sub) btn.append(el("span", "", label), el("span", "sub", sub));
        btn.type = "button";
        btn.dataset.role = role;
        btn.addEventListener("click", run);
        box.append(btn);
      }
      frag.append(box);
    }
    const hint = this._aiSetupHint();
    if (hint) frag.append(hint);
    this._main.replaceChildren(frag);
  }

  /**
   * 6.35 (#340): without AI the AI buttons are hidden (they need admin rights and an AI anyway). Administrators get
   * one quiet hint what an AI would add and how to set it up – under More and where the recipe ideas would be.
   */
  _aiSetupHint() {
    const hass = this._hass;
    if (!isAdmin(hass) || (hass.services && hass.services.ai_task)) return null;
    const t = texts(hass);
    const lang = String(hass.language || "en").slice(0, 2);
    const box = el("section", "stat aisetup");
    box.dataset.role = "ai-setup";
    const link = el("a", "", t.aiSetupLink);
    link.href = `https://github.com/yan14/ha-larder/blob/main/docs/${lang === "de" ? "de/best-before.md#ki-optional" : "en/best-before.md#ai-optional"}`;
    link.target = "_blank";
    link.rel = "noopener";
    const p = el("p", "hint", `${t.aiSetupHint} `);
    p.append(link);
    box.append(el("h3", "", t.aiSetupTitle), p);
    return box;
  }

  _tile(row, t, { showArea = false } = {}) {
    const empty = row.content === "";
    const tile = el("button", `tile${empty ? " empty" : ""}`);
    tile.type = "button";
    tile.dataset.id = row.id;
    tile.append(el("span", "ico", iconOf(row)));
    const open = row.opened || row.openedRest; // 7.24.2: less than a full pack, the day is not known
    const asPack = row.kind === "pack" || (row.kind === "household" && isLeisureArea(row.areaId));
    if (row.kind === "bag" || asPack) tile.append(el("span", "kindmark", row.kind === "bag" ? "🛍" : open ? "📦🔓" : "📦"));
    // 6.7 (#203): up to three lines with proper hyphenation, the full name as tooltip
    tile.lang = this._lang();
    tile.append(el("span", "name", empty ? t.empty : row.content));
    if (!empty) tile.title = row.content;
    // 6.9 (#231): the size belongs to the container – "Dose 8 (2 l)", not an amount
    tile.append(el("span", "sub", [row.size ? `${row.name} (${row.size})` : row.name, showArea ? row.areaName : null].filter(Boolean).join(" · ")));
    // 6.7 (#204): the compartment marked, so it does not read like a category
    if (row.compartment) tile.append(el("span", "sub place", `📍 ${row.compartment}`));
    if (!empty && row.days !== null) tile.append(el("span", `badge ${dayClass(row)}`, daysLabel(t, row.days, row.frozen, row.useBy)));
    if (!empty && row.kcal) tile.append(el("span", "kcal", t.kcal(row.kcal, this._lang())));
    if (row.value) tile.append(el("span", "kcal", money(row.value, this._lang().startsWith("de"))));
    if (!empty && open) tile.append(el("span", "kcal opened", row.opened ? t.openedSince(fmtShort(row.opened, this._lang())) : t.openedRest));
    if (!empty && row.allergens.length) tile.append(el("span", "allergen", `⚠ ${row.allergens.join(", ")}`));
    this._markSelected(tile, row);
    this._longPress(tile, row);
    tile.addEventListener("click", () => this._pressed(tile) || this.openContainer(row));
    return tile;
  }

  _listRow(row, t) {
    const empty = row.content === "";
    const btn = el("button", `row${empty ? " empty" : ""}`);
    btn.type = "button";
    btn.dataset.id = row.id;
    const text = el("span", "text");
    text.append(el("span", "name", empty ? t.empty : row.content));
    if (!empty) btn.title = row.content; // 6.7 (#203)
    text.append(el("span", "sub", [row.name, row.opened ? t.openedSince(fmtShort(row.opened, this._lang())) : row.openedRest ? t.openedRest : null, row.value ? money(row.value, this._lang().startsWith("de")) : null, row.areaName || row.compartment ? `📍 ${[row.areaName, row.compartment].filter(Boolean).join(" · ")}` : null, row.size, !empty && row.kcal ? t.kcal(row.kcal, this._lang()) : null, !empty && row.allergens.length ? `⚠ ${row.allergens.join(", ")}` : null].filter(Boolean).join(" · ")));
    btn.append(el("span", "ico", iconOf(row)), text);
    if (!empty && row.days !== null) btn.append(el("span", `badge ${dayClass(row)}`, daysLabel(t, row.days, row.frozen, row.useBy)));
    this._markSelected(btn, row);
    this._longPress(btn, row);
    btn.addEventListener("click", () => this._pressed(btn) || this.openContainer(row));
    return btn;
  }

  /** Long press on a tile in the Larder list starts the selection with it (5.5, #143; before only ☑). */
  _longPress(node, row) {
    if (this._view !== "containers" || this._selecting) return;
    let timer = null;
    const cancel = () => {
      clearTimeout(timer);
      timer = null;
    };
    const fire = () => {
      cancel();
      node._longPressed = true;
      this.startSelecting([row.id]);
    };
    node.addEventListener("pointerdown", (ev) => {
      if (ev.button !== undefined && ev.button !== 0) return;
      cancel();
      timer = setTimeout(fire, LONG_PRESS_MS);
    });
    for (const type of ["pointerup", "pointerleave", "pointercancel"]) node.addEventListener(type, cancel);
    node.addEventListener("contextmenu", (ev) => {
      ev.preventDefault(); // long press on phones, right click on computers
      fire();
    });
  }

  /** True once after a long press, so that the following click does not open the container. */
  _pressed(node) {
    const pressed = !!node._longPressed;
    node._longPressed = false;
    return pressed;
  }

  _markSelected(node, row) {
    if (!this._selecting) return;
    const on = this._selected.has(row.id);
    node.classList.toggle("selected", on);
    node.setAttribute("aria-pressed", on ? "true" : "false");
    if (on) node.append(el("span", "check", "✓"));
  }

  // ----- Selection (fill several containers, recipe ideas from chosen containers, series scan) -----

  startSelecting(preselect = []) {
    if (this._view !== "containers") this.setView("containers");
    this._selecting = true;
    for (const id of preselect) this._selected.add(id);
    this._update();
  }

  stopSelecting() {
    this.stopScan(false);
    this._inventory = null;
    this._selecting = false;
    this._selected = new Set();
    this._update();
  }

  toggleSelected(id, on = null) {
    const next = new Set(this._selected);
    if (on === true || (on === null && !next.has(id))) next.add(id);
    else next.delete(id);
    this._selected = next;
    this._update();
  }

  fillSelected() {
    const rows = this._rows().filter((r) => this._selected.has(r.id) && r.content === "");
    if (rows.length) this._classic.openFillDialog(rows.map((r) => r.id));
  }

  /** Recipe ideas from the chosen containers: switch to the recipe page and ask the AI. */
  recipesFromSelected() {
    const ids = this._rows().filter((r) => this._selected.has(r.id) && r.content !== "").map((r) => r.id);
    if (!ids.length) return;
    this.stopSelecting();
    this.setView("recipes");
    this.generateRecipes(ids);
  }

  /** Series scan: NFC scans (event larder_dose_scanned) and, in the Companion app, its QR scanner. */
  async startScan() {
    const hass = this._hass;
    if (!hass || this._scan || !isAdmin(hass)) return;
    const scan = { unsub: null, external: null, mode: this._hasQrScanner() ? "qr" : "nfc", scanned: new Set() };
    this._scan = scan;
    this._inventory = null;
    this._update();
    const add = (id) => {
      if (id && this._scan === scan) {
        scan.scanned.add(id);
        this.toggleSelected(id, true);
      }
    };
    try {
      if (hass.connection && hass.connection.subscribeMessage) {
        // Own subscription: reports NFC scans and suppresses the notification to the phone meanwhile
        scan.unsub = await hass.connection.subscribeMessage((data) => add(data && data.device_id), {
          type: `${DOMAIN}/scan_session`,
        });
      } else if (hass.connection && hass.connection.subscribeEvents) {
        scan.unsub = await hass.connection.subscribeEvents((ev) => add(ev && ev.data && ev.data.device_id), `${DOMAIN}_dose_scanned`);
      }
      if (this._scan !== scan && scan.unsub) scan.unsub();
    } catch {
      /* without a subscription the app's QR scanner remains */
    }
    if (this._scan === scan && scan.mode === "qr") this.openQrScanner();
  }

  /** Switch between QR code and NFC: QR opens the app's scanner, NFC closes it (otherwise the iPhone reads no tags). */
  setScanMode(mode) {
    const scan = this._scan;
    if (!scan || (mode !== "qr" && mode !== "nfc") || scan.mode === mode) return;
    if (mode === "qr" && !this._hasQrScanner()) return;
    scan.mode = mode;
    if (mode === "qr") this.openQrScanner();
    else this._closeQrScanner(scan);
    this._update();
  }

  _closeQrScanner(scan) {
    if (!scan || !scan.external) return;
    const { external, original } = scan.external;
    scan.external = null;
    external.addCommandHandler(original);
    external.fireMessage({ type: "bar_code/close" });
  }

  /** Can the app open a QR scanner (Home Assistant app with camera)? */
  _hasQrScanner() {
    const external = this._hass && this._hass.auth && this._hass.auth.external;
    return !!(external && external.config && external.config.hasBarCodeScanner && typeof external._commandHandler === "function");
  }

  openQrScanner() {
    const scan = this._scan;
    if (scan && !scan.external) this._startExternalScanner(scan);
    this._update();
  }

  /**
   * Open the QR scanner of the Home Assistant app (iOS/Android). It stays open until it is closed;
   * every hit selects the container and shows a short note in the scanner. The app's commands run
   * through a single receiver of the frontend that is only extended here (and restored afterwards).
   */
  _startExternalScanner(scan) {
    const external = this._hass && this._hass.auth && this._hass.auth.external;
    if (!external || !external.config || !external.config.hasBarCodeScanner || typeof external.addCommandHandler !== "function") return;
    const original = external._commandHandler;
    if (typeof original !== "function") return;
    const t = texts(this._hass);
    const notify = (message) => external.fireMessage({ type: "bar_code/notify", payload: { message } });
    const handler = (msg) => {
      if (this._scan === scan && msg && msg.command === "bar_code/scan_result") {
        this._handleScannedCode(String((msg.payload && msg.payload.rawValue) || ""), notify, t);
      } else if (this._scan === scan && msg && msg.command === "bar_code/aborted") {
        // QR scanner closed or "NFC" chosen in the scanner: go on with NFC until "Stop scan"
        scan.external = null;
        scan.mode = "nfc";
        external.addCommandHandler(original);
        this._update();
      }
      return original(msg);
    };
    external.addCommandHandler(handler);
    scan.external = { external, original };
    external.fireMessage({
      type: "bar_code/scan",
      payload: { title: t.scanTitle, description: t.scanDescription, alternative_option_label: t.scanToNfc },
    });
  }

  async _handleScannedCode(code, notify, t) {
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/resolve_code`, code });
      if (!res || !res.valid) notify(t.scanInvalid);
      else if (res.retired) notify(res.retired);
      else if (!res.device_id) notify(t.scanUnknown);
      else {
        if (this._scan && this._scan.scanned) this._scan.scanned.add(res.device_id);
        this.toggleSelected(res.device_id, true);
        notify(t.scanAdded(res.name || res.cc, this._selected.size));
      }
    } catch {
      notify(t.scanInvalid);
    }
  }

  /**
   * Single scan with the QR scanner of the Home Assistant app (iOS and Android): own codes and
   * Zwilling codes. Open a known container (an empty one right away for filling), add an unknown one.
   */
  scanOne() {
    const external = this._hass && this._hass.auth && this._hass.auth.external;
    if (this._scan || this._single || !this._hasQrScanner() || typeof external.addCommandHandler !== "function") return;
    const t = texts(this._hass);
    const original = external._commandHandler;
    const single = { busy: false };
    this._single = single;
    const finish = () => {
      if (this._single !== single) return;
      this._single = null;
      external.addCommandHandler(original);
    };
    const handler = (msg) => {
      if (this._single === single && msg && msg.command === "bar_code/scan_result") {
        const code = String((msg.payload && msg.payload.rawValue) || "");
        if (!single.busy) {
          single.busy = true;
          this._resolveSingle(code).then((ok) => {
            single.busy = false;
            if (this._single !== single) return;
            if (ok) {
              finish();
              external.fireMessage({ type: "bar_code/close" });
            } else {
              // not a Larder code: the scanner stays open for the next try
              external.fireMessage({ type: "bar_code/notify", payload: { message: t.scanInvalid } });
            }
          });
        }
      } else if (this._single === single && msg && msg.command === "bar_code/aborted") {
        finish();
      }
      return original(msg);
    };
    external.addCommandHandler(handler);
    external.fireMessage({
      type: "bar_code/scan",
      payload: { title: t.scanOne, description: t.scanOneDescription, alternative_option_label: t.cancel },
    });
  }

  /** Evaluate a scanned code; false if it is not a Larder code. */
  async _resolveSingle(code) {
    const hass = this._hass;
    const place = placeFromCode(code);
    if (place) {
      hass.callWS({ type: `${DOMAIN}/report_place_scan`, area_id: place.areaId, compartment: place.compartment }).catch(() => {});
      this.openPlace(place.areaId, place.compartment);
      return true;
    }
    // 6.31 (#318): a rechargeable or a change item (own label, the device's own code) before the product lookup
    if (this.openByCode && (await this.openByCode(code))) return true;
    let res;
    try {
      res = await hass.callWS({ type: `${DOMAIN}/resolve_code`, code });
    } catch {
      return false;
    }
    // Barcode of bought goods (EAN, 8–14 digits): look for the pack in the stock instead of "Add container".
    // To Larder an EAN also looks like a valid container ID, so only a known container counts.
    const ean = /^\d{8,14}$/.test(String(code).trim());
    if (ean && !(res && (res.device_id || res.retired))) {
      await this.takeByCode(String(code).trim());
      return true;
    }
    if (!res || !res.valid) return false;
    this.setView("containers");
    if (res.retired) {
      this.showNotice(res.retired); // label of a bag that was already emptied
      return true;
    }
    if (!res.device_id) {
      // unknown: add, with the whole code (Zwilling codes contain type and size)
      if (isAdmin(hass)) this._classic.openAddDialog(code.trim());
      else this.showNotice(texts(hass).adminOnly(res.cc));
      return true;
    }
    hass.callWS({ type: `${DOMAIN}/report_scan`, cc: res.cc }).catch(() => {});
    const row = this._rows().find((r) => r.id === res.device_id);
    if (row) this.openContainer(row);
    return true;
  }

  stopScan(inventory = true) {
    const scan = this._scan;
    if (!scan) return;
    this._scan = null;
    // stocktake: which filled containers were not scanned (already eaten but not emptied?)
    if (inventory && scan.scanned && scan.scanned.size) {
      const missing = this._rows().filter((r) => r.content !== "" && !scan.scanned.has(r.id));
      this._inventory = { scanned: scan.scanned.size, missing: missing.map((r) => r.id) };
    }
    if (scan.unsub) {
      try {
        scan.unsub();
      } catch {
        /* connection already gone */
      }
    }
    this._closeQrScanner(scan);
    this._update();
  }

  /** Toggle QR code / NFC (tap or swipe) with short instructions. */
  _scanPanel(t) {
    const scan = this._scan;
    const box = el("div", "scanpanel");
    if (this._hasQrScanner()) {
      const seg = el("div", "segment");
      seg.setAttribute("role", "tablist");
      seg.setAttribute("aria-label", t.scanModeLabel);
      for (const [mode, label] of [["qr", `📷 ${t.scanQr}`], ["nfc", `📶 ${t.scanNfc}`]]) {
        const b = el("button", scan.mode === mode ? "on" : "", label);
        b.type = "button";
        b.dataset.role = `scan-mode-${mode}`;
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", scan.mode === mode ? "true" : "false");
        b.addEventListener("click", () => {
          if (scan.mode === mode && mode === "qr" && !scan.external) this.openQrScanner();
          else this.setScanMode(mode);
        });
        seg.append(b);
      }
      let startX = null;
      seg.addEventListener("touchstart", (ev) => (startX = ev.touches && ev.touches[0] ? ev.touches[0].clientX : null), { passive: true });
      seg.addEventListener("touchend", (ev) => {
        const touch = ev.changedTouches && ev.changedTouches[0];
        if (startX === null || !touch) return;
        const dx = touch.clientX - startX;
        startX = null;
        if (Math.abs(dx) > 30) this.setScanMode(dx > 0 ? "nfc" : "qr");
      });
      box.append(seg);
    }
    box.append(el("p", "note", t.scanHint));
    box.append(el("p", "note", scan.mode === "qr" ? t.scanQrHint : t.scanNfcHint));
    return box;
  }

  _inventoryPanel(t) {
    const inv = this._inventory;
    const box = el("div", "scanpanel inventory");
    const byId = new Map(this._rows().map((r) => [r.id, r]));
    const missing = inv.missing.map((id) => byId.get(id)).filter((r) => r && r.content !== "");
    box.append(el("p", "lead", t.inventoryTitle(inv.scanned)));
    if (!missing.length) {
      box.append(el("p", "note", t.inventoryAll));
    } else {
      box.append(el("p", "note", t.inventoryMissing(missing.length)));
      const list = el("ul", "missing");
      for (const r of missing) list.append(el("li", "", `${r.content} (${r.name})`));
      box.append(list);
      const pick = el("button", "", t.inventorySelect);
      pick.type = "button";
      pick.dataset.role = "inventory-select";
      pick.addEventListener("click", () => {
        this._selected = new Set(missing.map((r) => r.id));
        this._update();
      });
      box.append(pick);
    }
    const close = el("button", "", t.inventoryClose);
    close.type = "button";
    close.dataset.role = "inventory-close";
    close.addEventListener("click", () => {
      this._inventory = null;
      this._update();
    });
    box.append(close);
    return box;
  }

  /** Empty the chosen filled containers; ask first whether eaten or thrown away. */
  openEmptyDialog(ids) {
    const t = texts(this._hass);
    const form = this._form;
    this._editing = null;
    const byId = new Map(this._rows().map((r) => [r.id, r]));
    const rows = ids.map((id) => byId.get(id)).filter((r) => r && r.content !== "");
    if (!rows.length) return;
    const buttons = el("div", "buttons outcome");
    const choose = (outcome, text, role, primary = false) => {
      const b = el("button", primary ? "submit" : "", text);
      b.type = "button";
      b.dataset.role = role;
      b.addEventListener("click", () => this._emptyMany(rows.map((r) => r.id), outcome));
      buttons.append(b);
    };
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    buttons.append(cancel);
    choose("thrown", t.thrown, "empty-thrown");
    // 6.13 (#282): only household items and medicines chosen → used up, not eaten
    const usedUpOnly = rows.every((r) => ["household", "medicine"].includes(r.kind));
    choose("eaten", usedUpOnly ? t.usedUp : t.eaten, "empty-eaten", true);
    const list = el("ul", "missing");
    for (const r of rows) list.append(el("li", "", `${r.content} (${r.name})`));
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    form.replaceChildren(el("h2", "", t.emptyTitle(rows.length)), el("p", "hint", t.emptyQuestion), list, error, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  }

  async _emptyMany(ids, outcome) {
    const t = texts(this._hass);
    const only = this._rows().find((r) => r.id === ids[0]);
    let failed = 0;
    for (const id of ids) {
      try {
        await this._hass.callWS({ type: `${DOMAIN}/empty`, device_id: id, outcome });
      } catch {
        failed += 1;
      }
    }
    if (failed) {
      this._form.querySelector(".error").textContent = t.emptyFailed(failed);
      return;
    }
    this._closeDialog();
    if (ids.length === 1 && only) this.showNotice((outcome === "thrown" ? t.tileThrownDone : ["household", "medicine"].includes(only.kind) ? t.tileUsedUpDone : t.tileEatenDone)(only.content), this.whyActions(only.content, outcome, only.id)); // 7.22 (#434)
    this._selected = new Set();
    if (this._inventory) this._inventory = { ...this._inventory, missing: this._inventory.missing.filter((id) => !ids.includes(id)) };
    this._update();
  }

  _selectBar(t, rows) {
    const bar = el("div", "selbar");
    bar.append(el("span", "count", this._selected.size ? t.selected(this._selected.size) : t.selectHint));
    const chosen = rows.filter((r) => this._selected.has(r.id));
    const button = (role, text, onClick, { primary = false, disabled = false } = {}) => {
      const b = el("button", primary ? "primary" : "", text);
      b.type = "button";
      b.dataset.role = role;
      b.disabled = disabled;
      b.addEventListener("click", onClick);
      bar.append(b);
      return b;
    };
    const allIds = rows.map((r) => r.id);
    const allOn = allIds.length && allIds.every((id) => this._selected.has(id));
    button("select-all", allOn ? t.selectNone : t.selectAll, () => {
      this._selected = allOn ? new Set() : new Set(allIds);
      this._update();
    });
    if (isAdmin(this._hass)) {
      const empty = chosen.filter((r) => r.content === "").length;
      button("fill-selected", t.selectFill(empty), () => this.fillSelected(), { disabled: !empty });
    }
    if (this._canGenerate()) {
      const filled = chosen.filter((r) => r.content !== "").length;
      button("recipes-selected", `✨ ${t.selectRecipes}`, () => this.recipesFromSelected(), { disabled: !filled });
    }
    if (isAdmin(this._hass)) {
      const filled = chosen.filter((r) => r.content !== "").length;
      button("empty-selected", `🗑 ${t.selectEmpty(filled)}`, () => this.openEmptyDialog([...this._selected]), { disabled: !filled });
    }
    if (isAdmin(this._hass)) {
      // 6.9.1 (#240): move several entries – empty or filled – to another area and compartment
      button("move-selected", `📍 ${t.moveSelected}`, () => this.openMovePlaces([...this._selected]), { disabled: !chosen.length });
    }
    button("labels-selected", `🖨 ${t.selectLabels}`, () => this.openLabelDialog([...this._selected]), { disabled: !chosen.length });
    button("select-done", t.selectDone, () => this.stopSelecting(), { primary: true });
    return bar;
  }

  /** 6.9.1 (#240): area and compartment for several entries at once, without filling or emptying them. */
  openMovePlaces(ids) {
    const hass = this._hass;
    const t = texts(hass);
    if (!isAdmin(hass) || !ids.length) return;
    const rows = this._rows().filter((r) => ids.includes(r.id));
    if (!rows.length) return;
    const area = el("select");
    area.dataset.f = "move-area";
    for (const a of [{ id: "", name: t.noArea }, ...listAreas(hass, null)]) {
      const o = el("option", "", a.name);
      o.value = a.id;
      area.append(o);
    }
    const sameArea = rows.every((r) => (r.areaId || "") === (rows[0].areaId || ""));
    area.value = sameArea ? rows[0].areaId || "" : "";
    const compartment = el("input");
    compartment.type = "text";
    compartment.maxLength = 60;
    compartment.dataset.f = "move-compartment";
    compartment.placeholder = t.moveCompartmentHint;
    const field = (label, control) => {
      const wrap = el("label", "", label);
      wrap.append(control);
      return wrap;
    };
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const names = rows.map((r) => (r.content ? `${r.content} (${r.name})` : `${t.empty} (${r.name})`));
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", t.moveSave);
    submit.type = "submit";
    submit.dataset.role = "move-save";
    const buttons = el("div", "buttons");
    buttons.append(cancel, submit);
    this._form.replaceChildren(
      el("h2", "", t.moveTitle(rows.length)),
      el("p", "hint", names.join(", ")),
      field(t.moveArea, area),
      field(t.moveCompartment, compartment),
      el("p", "hint", t.moveHint),
      error,
      buttons,
    );
    // 6.9.2 (#241): the used compartments as chips – attached once the field is in the dialog
    const refresh = attachCompartmentChips(compartment, () => knownCompartments(hass, this._classic._devices, area.value), () => {});
    area.addEventListener("change", refresh);
    this._submit = async () => {
      submit.disabled = true;
      const comp = compartment.value.trim();
      try {
        for (const row of rows) {
          if ((row.areaId || "") !== area.value) {
            await hass.callWS({ type: "config/device_registry/update", device_id: row.id, area_id: area.value || null });
          }
          const compId = row.dev && row.dev.entities && row.dev.entities.compartment;
          if (compId && (row.compartment || "") !== comp) {
            await hass.callService("text", "set_value", { entity_id: compId, value: comp });
          }
        }
        if (comp) rememberCompartment(area.value, comp);
        this._closeDialog();
        this.showNotice(t.moveDone(rows.length));
        if (this._selecting) this.stopSelecting();
      } catch (err) {
        error.textContent = (err && err.message) || String(err);
        submit.disabled = false;
      }
    };
    this._overlay.hidden = false;
  }

  _select(options, value, onChange, label) {
    const select = el("select");
    select.setAttribute("aria-label", label);
    for (const [key, text] of options) {
      const option = el("option", "", text);
      option.value = key;
      option.selected = key === value;
      select.append(option);
    }
    select.addEventListener("change", () => onChange(select.value));
    return select;
  }

  _modeButton(t) {
    // tiles → list → cards with all details → tiles; the button shows the next view
    const next = MODES[(MODES.indexOf(this._opts.mode) + 1) % MODES.length];
    const icons = { grid: "▦", list: "☰", cards: "🗂" };
    const labels = { grid: t.viewGrid, list: t.viewList, cards: t.viewCards };
    // 6.7 (#195): the current view with a word; a tap switches to the next one
    const now = MODES.includes(this._opts.mode) ? this._opts.mode : MODES[0];
    const btn = el("button", "", `${icons[now]} ${t.viewNow[now]}`);
    btn.type = "button";
    btn.dataset.role = "mode";
    btn.setAttribute("aria-label", `${t.viewSwitch}: ${labels[next]}`);
    btn.title = `${t.viewSwitch}: ${labels[next]}`;
    btn.addEventListener("click", () => {
      this._opts.mode = next;
      saveOptions(this._opts);
      this._sig = "";
      this._update();
    });
    return btn;
  }

  /** "＋": container, bag, pack or household item (containers for administrators only, see larder-dashboard-items.js). */
  _addButton(t) {
    const btn = el("button", "", `＋ ${t.addWord}`);
    btn.type = "button";
    btn.dataset.role = "add";
    btn.setAttribute("aria-label", t.add);
    btn.addEventListener("click", () => this.openAddMenu());
    return btn;
  }

  _saveOptions() {
    saveOptions(this._opts);
  }

  _chips(t, rows) {
    const chips = [];
    const chip = (text, clear) => {
      const node = el("span", "chip");
      node.append(el("span", "", text));
      const btn = el("button", "", "✕");
      btn.type = "button";
      btn.setAttribute("aria-label", t.close);
      btn.addEventListener("click", () => {
        clear();
        this._sig = "";
        this._update();
      });
      node.append(btn);
      chips.push(node);
    };

    if (this._filter.area !== null) {
      const known = rows.find((r) => (r.areaId || "") === this._filter.area);
      chip(t.filterArea(known && known.areaName ? known.areaName : t.noArea), () => (this._filter.area = null));
      const pic = this.placeImage(this.areaPicture(this._filter.area), known && known.areaName ? known.areaName : "", "chippic"); // 7.8 (#403)
      if (pic) chips[chips.length - 1].prepend(pic);
    }
    if (this._filter.category !== null) {
      chip(t.filterCategory(t.categories[this._filter.category] || this._filter.category), () => (this._filter.category = null));
    }
    if (this._filter.problem) {
      chip(t.problems[this._filter.problem] || this._filter.problem, () => (this._filter.problem = null));
    }
    if (!chips.length) return null;
    const box = el("div", "chips");
    box.append(...chips);
    return box;
  }

  _countText(t, shown, all) {
    return this._opts.scope === "food" ? t.count(shown, all) : t.countItems(shown, all);
  }

  /** Containers after filters (state, area, category, search) and sorting. */
  _containerRows(allRows) {
    let rows = allRows;
    const state = this._filter.state;
    if (state === "soon") rows = rows.filter(isSoon);
    else if (state === "expired") rows = rows.filter((r) => r.content !== "" && r.days !== null && r.days < 0);
    else if (state === "filled") rows = rows.filter((r) => r.content !== "");
    else if (state === "empty") rows = rows.filter((r) => r.content === "");
    else if (state === "bags") rows = rows.filter((r) => r.kind === "bag");
    else if (state === "packs") rows = rows.filter((r) => r.kind === "pack");
    if (this._filter.area !== null) rows = rows.filter((r) => (r.areaId || "") === this._filter.area);
    if (this._filter.category !== null) rows = rows.filter((r) => r.category === this._filter.category);
    // from the repair hints (link "Learn more")
    const problem = this._filter.problem;
    if (problem === "noarea") rows = rows.filter((r) => !r.areaId);
    else if (problem === "nodate") rows = rows.filter((r) => r.content !== "" && r.days === null);
    else if (problem === "longexpired") rows = rows.filter((r) => r.content !== "" && r.days !== null && r.days <= -7);
    const q = (this._query || "").trim().toLowerCase();
    if (q) rows = rows.filter((r) => [r.name, r.content, r.areaName || "", r.compartment || ""].some((v) => v.toLowerCase().includes(q)));
    return sortRows(rows, this._opts.sort, this._lang());
  }

  /** Search field and state filter (as in the former dashboard). */
  _searchRow(t, allRows) {
    const row = el("div", "bar search");
    if (!this._searchInput) {
      const input = el("input");
      input.type = "search";
      input.dataset.role = "search";
      input.autocomplete = "off";
      input.addEventListener("input", () => {
        this._query = input.value;
        this._refreshResults();
      });
      this._searchInput = input;
    }
    this._searchInput.placeholder = t.search;
    this._searchInput.setAttribute("aria-label", t.search);
    if (this._searchInput.value !== (this._query || "")) this._searchInput.value = this._query || "";
    const state = this._select(
      this._opts.scope !== "food"
        ? [["all", t.filterAll], ["soon", t.filterSoon], ["expired", t.filterExpired]] // household and pharmacy: dates only
        : [["all", t.filterAll], ["soon", t.filterSoon], ["expired", t.filterExpired], ...(this.feature("containers") ? [["filled", t.filterFilled], ["empty", t.filterEmpty]] : []), ["bags", t.filterBags], ["packs", t.filterPacks]], // 6.28 (#320)
      this._filter.state || "all",
      (value) => {
        this._filter.state = value === "all" ? null : value;
        this._sig = "";
        this._update();
      },
      t.filterLabel,
    );
    state.dataset.role = "state";
    row.append(this._clearable(this._searchInput), state);
    return row;
  }

  /** Redraw only the result list (while typing into the search, without losing focus). */
  _refreshResults() {
    if (!this._results || this._view !== "containers") return;
    const t = texts(this._hass);
    const allRows = this._scopeRows(this._rows()); // 7.19.3: searching stays on the chosen tab
    const rows = this._containerRows(allRows);
    this._classicShow = null;
    this._classicIds = null;
    this._results.replaceChildren(this._renderResults(t, allRows, rows));
    if (this._countEl) this._countEl.textContent = this._countText(t, rows.length, allRows.length);
    this._syncClassic();
  }

  /** Area scopes (food, household, both) from the Larder labels, see household.py. */
  async loadScopes() {
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/area_scopes` });
      this._scopes = (res && res.scopes) || null;
      this._scopePlan = (res && res.plan) || {};
    } catch {
      this._scopes = null;
      this._scopePlan = {};
    }
    setAreaScopes(this._scopes);
    this._sig = "";
    this._update();
  }

  /** Switch "Food | Household" above storage, areas, categories and stock. */
  _scopeSwitch(t = texts(this._hass)) {
    const box = el("div", "scope");
    box.setAttribute("role", "tablist");
    const scopes = [["food", "🍎"], ["household", "🧻"], ["pharmacy", "💊"], ["pets", "🐾"]].filter(([scope]) => this.scopesInUse().includes(scope)); // 6.16 (#263)
    // vouchers (4.8): only once there is one (not in the stock view and the statistics: no stock)
    if (this.feature("vouchers") && !["stock", "stats"].includes(this._view) && (this._opts.scope === "voucher" || this._rows().some((r) => r.kind === "voucher"))) scopes.push(["voucher", "🎟️"]);
    if (this.leisureShown() && this._view !== "stats") scopes.push(["leisure", "🍷"]); // 7.8.1 (#419): hidden until tapped
    if (scopes.length > 3) box.classList.add("compact");
    for (const [scope, icon] of scopes) {
      // four sides do not fit on a phone: the others show their symbol only
      // 6.7 (#195): no symbol-only buttons – with four sides the word goes small under the symbol
      const stacked = scopes.length > 3;
      const btn = el("button", scope === this._opts.scope ? "on" : "", stacked ? "" : `${icon} ${t.scopes[scope]}`);
      if (stacked) btn.append(el("span", "ico", icon), el("span", "word", t.scopes[scope]));
      btn.type = "button";
      btn.dataset.scope = scope;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", scope === this._opts.scope ? "true" : "false");
      btn.addEventListener("click", () => this.setScope(scope));
      box.append(btn);
    }
    return box;
  }

  setScope(scope) {
    const next = ["household", "pharmacy", "voucher"].includes(scope) || (scope === "pets" && petsOn()) || (scope === "leisure" && this.leisureShown()) ? scope : "food";
    if (next === "voucher") this.loadVoucherStats();
    if (next === this._opts.scope) return;
    this._opts.scope = next;
    saveOptions(this._opts);
    if (this._view === "stats" && ["household", "pets"].includes(next)) this.loadHouseholdStats(next);
    this._devicesCache = null; // #419: rows with or without "Genuss / Hobby"
    if (this._view === "stock" && (next === "leisure") !== !!this._stockLeisure) this.loadStock();
    // filters belong to the other scope (its areas and categories)
    this._filter = { area: null, category: null, state: null, problem: null };
    this._sig = "";
    this._update();
  }

  _renderContainers(t, allRows) {
    const lang = this._lang();
    const rows = this._containerRows(allRows);

    const bar = el("div", "bar");
    bar.append(
      this._select(
        [["date", t.sortDate], ["area", t.sortArea], ["place", t.sortPlace], ["name", t.sortName], ["category", t.sortCategory]],
        this._opts.sort,
        (value) => {
          this._opts.sort = value;
          saveOptions(this._opts);
          this._sig = "";
          this._update();
        },
        t.sort,
      ),
      el("span", "grow"),
    );
    const add = this._addButton(t);
    if (add && !this._selecting) bar.append(add);
    if (this._selecting && isAdmin(this._hass)) {
      const scan = el("button", this._scan ? "on" : "", this._scan ? `⏹ ${t.scanStop}` : `📡 ${t.scanStart}`);
      scan.type = "button";
      scan.dataset.role = "scan";
      scan.addEventListener("click", () => (this._scan ? this.stopScan() : this.startScan()));
      bar.append(scan);
    }
    if (!this._selecting) {
      const select = el("button", "", `☑ ${t.selectStart}`);
      select.type = "button";
      select.dataset.role = "select";
      select.setAttribute("aria-label", t.selectStart);
      select.title = t.selectStart;
      select.addEventListener("click", () => this.startSelecting());
      bar.append(select, this._modeButton(t));
    }

    // 6.29 (#328): the stock (all packs by product, minimum, prices) is a view of this page
    if (["food", "household", "pets"].includes(this._opts.scope)) {
      const toStock = el("button", "", `🗃️ ${this.stockTitle()}`);
      toStock.type = "button";
      toStock.dataset.role = "to-stock";
      toStock.addEventListener("click", () => this.setView("stock"));
      bar.append(toStock);
    }
    const frag = document.createDocumentFragment();
    frag.append(this._scopeSwitch(t), bar);
    const voucherStats = this._opts.scope === "voucher" ? this._voucherStatsBox() : null;
    if (voucherStats) frag.append(voucherStats);
    if (this._scan) frag.append(this._scanPanel(t));
    if (this._inventory && this._selecting) frag.append(this._inventoryPanel(t));
    const chips = this._chips(t, allRows);
    if (chips) frag.append(chips);

    frag.append(this._searchRow(t, allRows));
    this._countEl = el("p", "count", this._countText(t, rows.length, allRows.length));
    frag.append(this._countEl);
    const free = this._opts.scope !== "food" ? null : this._freeLine(); // free containers belong to food
    if (free) frag.append(free);
    this._results = el("div", "results");
    this._results.append(this._renderResults(t, allRows, rows));
    frag.append(this._results);
    if (this._selecting) frag.append(this._selectBar(t, rows));
    this._main.replaceChildren(frag);
  }

  _renderResults(t, allRows, rows) {
    const frag = document.createDocumentFragment();
    if (!allRows.length) {
      frag.append(el("p", "note", t.noneYet));
    } else if (!rows.length) {
      frag.append(el("p", "note", t.noMatch));
    } else {
      const mode = this._selecting && this._opts.mode === "cards" ? "grid" : this._opts.mode;
      const grouped = ["area", "place", "category"].includes(this._opts.sort);
      // 6.8 (#215): empty containers after the contents (stable order otherwise)
      const filledFirst = (items) => [...items.filter((r) => r.content !== ""), ...items.filter((r) => r.content === "")];
      const container = (items) => {
        const box = el("div", mode === "grid" ? "tiles" : "list");
        for (const row of filledFirst(items)) box.append(mode === "grid" ? this._tile(row, t) : this._listRow(row, t));
        return box;
      };
      if (mode === "cards" && this._opts.scope !== "voucher") {
        // all details: the cards of the classic view, in this order and with these filters
        this._classicShow = "cards";
        this._classicIds = filledFirst(rows).map((r) => r.id).join(",");
      } else if (!grouped || mode === "cards") {
        const filled = rows.filter((r) => r.content !== "");
        const empty = rows.filter((r) => r.content === "");
        if (filled.length) frag.append(container(filled));
        if (empty.length) {
          // a row of their own, so they do not stand between the food
          const head = el("h2", "emptyhead", t.emptyHead(empty.length));
          head.dataset.role = "empty-head";
          if (filled.length) frag.append(head);
          frag.append(container(empty));
        }
      } else {
        const keyOf = (r) =>
          this._opts.sort === "area"
            ? r.areaName || t.noArea
            : this._opts.sort === "place"
              ? [r.areaName || t.noArea, r.compartment].filter(Boolean).join(" · ")
              : t.categories[r.category] || r.category;
        let current;
        let group = [];
        const flush = () => {
          if (group.length) frag.append(container(group));
          group = [];
        };
        for (const row of rows) {
          const key = keyOf(row);
          if (key !== current) {
            flush();
            current = key;
            const head = el("h2", "", key);
            if (this._opts.sort === "place") {
              // 5.3 (#135): the compartment view (tag, label, stocktake) right from its heading
              // 6.7 (#205): with a word, not a bare 🏷
              const tag = el("button", "headtag", `🏷 ${texts(this._hass).placeOpenShort}`);
              tag.type = "button";
              tag.dataset.role = "group-place";
              tag.title = texts(this._hass).placeOpen;
              tag.setAttribute("aria-label", texts(this._hass).placeOpen);
              const areaId = row.areaId || "";
              const compartment = row.compartment || "";
              tag.addEventListener("click", () => this.openPlace(areaId, compartment));
              head.append(tag);
            }
            frag.append(head);
          }
          group.push(row);
        }
        flush();
      }
    }
    return frag;
  }

  _groupTile(icon, name, sub, badge, onClick, picture = null) {
    const tile = el("button", "tile");
    tile.type = "button";
    // 7.8 (#403): the picture of the area / compartment instead of the icon
    const pic = picture ? this.placeImage(picture, name, "tilepic") : null;
    if (pic) tile.classList.add("withpic");
    tile.append(pic || el("span", "ico", icon), el("span", "name", name), el("span", "sub", sub));
    if (badge) tile.append(el("span", "badge soon", badge));
    tile.addEventListener("click", onClick);
    return tile;
  }

  /** IDs of the Larder labels once the embedded view has loaded them (else null). */
  _larderLabelIds() {
    const ids = this._classic && this._classic.larderLabel;
    return Array.isArray(ids) && ids.length ? ids : null;
  }

  _areaSig() {
    const areas = Object.values((this._hass && this._hass.areas) || {}).map((a) => [a.area_id, a.name, a.labels || []]);
    return [areas, this._larderLabelIds(), this._labelNames || null];
  }

  /** Which compartments have an NFC tag (for 🏷 in the compartments tab). */
  async loadPlaceLinks() {
    try {
      this._placeLinks = ((await this._hass.callWS({ type: `${DOMAIN}/place_tags` })) || {}).links || [];
    } catch {
      this._placeLinks = [];
    }
    this._sig = "";
    this._update();
  }

  /** Compartments tab (5.5, #143): every compartment with its containers, 🏷 if it has an NFC tag. */
  _renderCompartments(t, rows) {
    const groups = new Map();
    let loose = 0;
    const keyOf = (areaId, comp) => `${areaId || ""}|${String(comp || "").trim().toLowerCase()}`;
    for (const row of rows) {
      if (!row.compartment) {
        loose += 1;
        continue;
      }
      const key = keyOf(row.areaId, row.compartment);
      const g = groups.get(key) || { areaId: row.areaId || "", compartment: row.compartment, name: [row.areaName || t.noArea, row.compartment].join(" · "), count: 0, soon: 0, tag: false };
      g.count += 1;
      if (isSoon(row)) g.soon += 1;
      groups.set(key, g);
    }
    for (const link of this._placeLinks || []) {
      const g = groups.get(keyOf(link.area_id, link.compartment));
      if (g) g.tag = true;
    }
    const lang = this._lang();
    const list = [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, lang, { numeric: true, sensitivity: "base" }));
    const frag = document.createDocumentFragment();
    frag.append(this._scopeSwitch(t));
    const bar = el("div", "bar");
    const manage = el("button", "", `🏷 ${t.menuPlaces}`);
    manage.type = "button";
    manage.dataset.role = "compartments-manage";
    manage.addEventListener("click", () => this.openPlacesOverview());
    bar.append(el("span", "grow"), manage, this._modeButton(t));
    frag.append(bar);
    if (!list.length) frag.append(el("p", "note", t.compartmentsNone));
    else {
      const box = el("div", this._opts.mode === "grid" ? "tiles" : "list");
      box.dataset.role = "compartments";
      for (const g of list) {
        const open = () => this.openPlace(g.areaId, g.compartment);
        const sub = (this._opts.scope === "food" ? t.containersCount : t.itemsCount)(g.count);
        const icon = g.tag ? "🏷" : "🗄️";
        let node;
        if (this._opts.mode === "grid") {
          node = this._groupTile(icon, g.name, sub, g.soon ? t.soonCount(g.soon) : "", open, this.compartmentPicture(g.areaId, g.compartment));
        } else {
          node = el("button", "row");
          node.type = "button";
          const text = el("span", "text");
          text.append(el("span", "name", g.name), el("span", "sub", sub));
          node.append(this.placeImage(this.compartmentPicture(g.areaId, g.compartment), g.name, "rowpic") || el("span", "ico", icon), text);
          if (g.soon) node.append(el("span", "badge soon", t.soonCount(g.soon)));
          node.addEventListener("click", open);
        }
        node.dataset.compartment = g.compartment;
        node.dataset.tag = g.tag ? "1" : "0";
        box.append(node);
      }
      frag.append(box);
    }
    if (loose) {
      // 6.8 (#216): with a link to the areas instead of "see Areas"
      const note = el("p", "note", `${t.compartmentsLoose(loose)} `);
      const link = el("button", "link", t.compartmentsLooseLink);
      link.type = "button";
      link.dataset.role = "loose-areas";
      link.addEventListener("click", () => this.setView("areas"));
      note.append(link);
      frag.append(note);
    }
    this._main.replaceChildren(frag);
  }

  _renderAreas(t, rows) {
    const groups = new Map();
    for (const row of rows) {
      const key = row.areaId || "";
      const g = groups.get(key) || { key, name: row.areaName || t.noArea, count: 0, soon: 0 };
      g.count += 1;
      if (isSoon(row)) g.soon += 1;
      groups.set(key, g);
    }
    // show storage places without containers: with a Larder label, when editing all areas of Home Assistant
    const labelIds = this._larderLabelIds();
    const admin = isAdmin(this._hass);
    const editing = admin && this._areaEdit;
    for (const area of Object.values(this._hass.areas || {})) {
      const tagged = labelIds && (area.labels || []).some((l) => labelIds.includes(l));
      // 7.9.1: an empty "Genuss / Hobby" area only on its tab, other areas never there
      const onTab = (this._opts.scope === "leisure") === isLeisureArea(area.area_id);
      if ((editing || (tagged && onTab && areaAllows(area.area_id, this._opts.scope))) && !groups.has(area.area_id)) {
        groups.set(area.area_id, { key: area.area_id, name: area.name, count: 0, soon: 0 });
      }
    }
    if (editing) groups.delete("");
    const lang = this._lang();
    const list = [...groups.values()];
    const byName = (a, b) => a.name.localeCompare(b.name, lang, { numeric: true, sensitivity: "base" });
    if (this._opts.areaSort === "count") list.sort((a, b) => b.count - a.count || byName(a, b));
    else if (this._opts.areaSort === "soon") list.sort((a, b) => b.soon - a.soon || byName(a, b));
    else list.sort((a, b) => (a.key === "") - (b.key === "") || byName(a, b));

    const bar = el("div", "bar");
    bar.append(
      this._select(
        [["name", t.sortName], ["count", t.sortCount], ["soon", t.sortSoon]],
        this._opts.areaSort,
        (value) => {
          this._opts.areaSort = value;
          saveOptions(this._opts);
          this._sig = "";
          this._update();
        },
        t.sort,
      ),
      el("span", "grow"),
    );
    if (editing) {
      const done = el("button", "on", `✓ ${t.areaEditDone}`);
      done.type = "button";
      done.dataset.role = "area-edit";
      done.addEventListener("click", () => this.setAreaEdit(false));
      bar.append(done);
    }
    if (admin) {
      const add = el("button", "", `＋ ${t.addWord}`);
      add.type = "button";
      add.dataset.role = "area-add";
      add.setAttribute("aria-label", t.areaAdd);
      add.title = t.areaAdd;
      add.addEventListener("click", () => this.openAreaDialog());
      bar.append(add);
      if (!editing) {
        const edit = el("button", "", `✏️ ${t.editWord}`);
        edit.type = "button";
        edit.dataset.role = "area-edit";
        edit.setAttribute("aria-label", t.areaEdit);
        edit.title = t.areaEdit;
        edit.addEventListener("click", () => this.setAreaEdit(true));
        bar.append(edit);
      }
    }
    bar.append(this._modeButton(t));
    const frag = document.createDocumentFragment();
    if (!editing) frag.append(this._scopeSwitch(t));
    frag.append(bar);
    if (editing) frag.append(el("p", "note", t.areaEditHint));
    const planned = Object.keys(this._scopePlan || {}).length;
    if (editing && planned) {
      // 4.0: suggest "food" for fridges and freezers, "household" for bathroom and utility rooms
      const auto = el("button", "", t.scopeAuto(planned));
      auto.type = "button";
      auto.dataset.role = "scope-auto";
      auto.addEventListener("click", async () => {
        auto.disabled = true;
        try {
          await this._hass.callWS({ type: `${DOMAIN}/area_scopes_auto` });
          this._labels = null;
          await this._loadLabels();
          if (this._classic.loadAreaLabel) await this._classic.loadAreaLabel();
          await this.loadScopes();
          this.showNotice(t.scopeAutoDone(planned));
        } catch (err) {
          this.showNotice(t.areaSaveFailed((err && err.message) || String(err)));
          auto.disabled = false;
        }
      });
      frag.append(auto);
    }
    if (!list.length) {
      frag.append(el("p", "note", t.noneYet));
    } else {
      const box = el("div", this._opts.mode === "grid" ? "tiles" : "list");
      for (const g of list) {
        const open = editing ? () => this.openAreaDialog(g.key) : () => this.setView("containers", { area: g.key });
        const sub = editing ? this._areaKindText(g.key, t) : (this._opts.scope === "food" ? t.containersCount : t.itemsCount)(g.count);
        if (this._opts.mode === "grid") {
          const tile = this._groupTile(editing ? "✏️" : "📍", g.name, sub, !editing && g.soon ? t.soonCount(g.soon) : "", open, editing ? null : this.areaPicture(g.key));
          tile.dataset.area = g.key;
          box.append(tile);
        } else {
          const btn = el("button", "row");
          btn.type = "button";
          btn.dataset.area = g.key;
          const text = el("span", "text");
          text.append(el("span", "name", g.name), el("span", "sub", sub));
          btn.append((!editing && this.placeImage(this.areaPicture(g.key), g.name, "rowpic")) || el("span", "ico", editing ? "✏️" : "📍"), text);
          if (g.soon && !editing) btn.append(el("span", "badge soon", t.soonCount(g.soon)));
          btn.addEventListener("click", open);
          box.append(btn);
        }
      }
      frag.append(box);
    }
    this._main.replaceChildren(frag);
  }

  // ----- Managing areas -----

  setAreaEdit(on) {
    this._areaEdit = !!on && isAdmin(this._hass);
    if (this._areaEdit) {
      this._loadLabels();
      this.loadScopes();
      this.loadAreaStorage();
    }
    this._update();
  }

  /** Load all labels of Home Assistant (for the storage kind and display when editing). */
  async _loadLabels() {
    const hass = this._hass;
    try {
      const labels = await hass.callWS({ type: "config/label_registry/list" });
      this._labels = Array.isArray(labels) ? labels : [];
    } catch {
      this._labels = [];
    }
    this._labelNames = this._labels.filter(isLarderLabel).map((l) => [l.label_id, l.name]);
    this._update();
    return this._labels;
  }

  /** "Larder: Freezer" → "Freezer"; the plain "Larder" stays. */
  _kindName(label) {
    const name = String((label && label.name) || "").trim();
    const short = name.replace(/^larder\s*:\s*/i, "");
    return short || name;
  }

  /** 6.7 (#196): fridge, freezer … per area – recognised by Larder or chosen here. */
  async loadAreaStorage() {
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/area_storage` });
      this._areaStorage = Object.fromEntries(((res && res.areas) || []).map((a) => [a.area_id, a]));
    } catch {
      this._areaStorage = {};
    }
    this._sig = "";
    this._update();
    return this._areaStorage;
  }

  _storageText(areaId, t) {
    const info = (this._areaStorage || {})[areaId];
    if (!info) return null;
    const kind = info.own || info.recognised;
    if (kind) return `${STORAGE_ICONS[kind] || ""} ${t.storageKinds[kind]}`.trim();
    // household and pharmacy areas need no storage kind
    return ["household", "pharmacy"].includes((this._scopes || {})[areaId]) ? null : t.storageUnknown;
  }

  _areaKindText(areaId, t) {
    const area = (this._hass.areas || {})[areaId];
    const larder = (this._labels || []).filter(isLarderLabel);
    const kinds = larder
      .filter((l) => !isScopeLabel(l) && area && (area.labels || []).includes(l.label_id))
      .map((l) => this._kindName(l));
    const scope = (this._scopes || {})[areaId];
    const storage = this._storageText(areaId, t);
    // 6.27 (newbie test): a label "Larder: Fridge" says the same as the storage kind – shown once, in the user's language
    if (storage) {
      const same = /^(fridge|kühlschrank|koelkast|réfrigérateur|refrigerateur|freezer|gefrierschrank|tiefkühl\w*|diepvries|congélateur|congelateur|pantry|vorrat\w*|voorraad\w*|garde-manger|0\s*°\s*c\w*)$/i;
      for (let i = kinds.length - 1; i >= 0; i -= 1) if (same.test(String(kinds[i]).trim())) kinds.splice(i, 1);
    }
    if (!kinds.length && !scope) return [storage, t.areaKindNone].filter(Boolean).join(" · ");
    return [storage, ...kinds, scope ? t.scopeNames[scope] : null].filter(Boolean).join(" · ");
  }

  /** Create an area (without ID) or edit one: name, storage kind (Larder label) and use. */
  async openAreaDialog(areaId = null) {
    const hass = this._hass;
    if (!isAdmin(hass)) return;
    const t = texts(hass);
    const area = areaId ? (hass.areas || {})[areaId] : null;
    const labels = this._labels || (await this._loadLabels());
    // the scope labels ("Larder: Household", "Larder: Food") are extra and set with their own dropdown
    const larder = labels.filter((l) => isLarderLabel(l) && !isScopeLabel(l));
    const form = this._form;
    this._editing = null;
    const field = (label, control) => {
      const wrap = el("label", "", label);
      wrap.append(control);
      return wrap;
    };
    const name = el("input");
    name.type = "text";
    name.maxLength = 100;
    name.dataset.f = "name";
    name.value = area ? area.name : "";
    const kind = el("select");
    kind.dataset.f = "kind";
    const option = (value, text) => {
      const o = el("option", "", text);
      o.value = value;
      return o;
    };
    kind.append(option("", t.areaKindNone), ...larder.map((l) => option(l.label_id, this._kindName(l))), option("__new", t.areaKindNew));
    const current = area ? larder.find((l) => (area.labels || []).includes(l.label_id)) : null;
    // new area: if there are Larder labels, suggest the first one right away (otherwise it does not show in the lists)
    kind.value = current ? current.label_id : !area && larder.length ? larder[0].label_id : "";
    const newName = el("input");
    newName.type = "text";
    newName.maxLength = 60;
    newName.dataset.f = "newkind";
    newName.placeholder = t.areaKindNewName;
    const newWrap = field(t.areaKindNewName, newName);
    newWrap.dataset.w = "newkind";
    newWrap.hidden = true;
    kind.addEventListener("change", () => (newWrap.hidden = kind.value !== "__new"));
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    let link = null;
    if (area) {
      const ha = el("button", "link", `${t.areaOpenHa} ›`);
      ha.type = "button";
      ha.dataset.role = "area-open-ha";
      ha.addEventListener("click", () => {
        this._closeDialog();
        window.history.pushState(null, "", `/config/areas/area/${area.area_id}`);
        window.dispatchEvent(new Event("location-changed"));
      });
      link = ha;
    }
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", t.save);
    submit.type = "submit";
    buttons.append(cancel, submit);
    const scope = el("select");
    scope.dataset.f = "scope";
    for (const key of ["both", "food", "household", "pharmacy", "leisure"]) scope.append(option(key, t.scopeNames[key]));
    scope.value = (area && (this._scopes || {})[area.area_id]) || "both";
    // 7.8.1 (#419): who sees "Genuss / Hobby"
    const who = el("select");
    who.dataset.f = "leisure-who";
    who.append(option("admins", t.leisureWho.admins), option("everyone", t.leisureWho.everyone));
    who.value = leisureInfo().everyone ? "everyone" : "admins";
    const whoField = field(t.leisureWho.label, who);
    const showWho = () => (whoField.hidden = scope.value !== "leisure");
    scope.addEventListener("change", showWho);
    showWho();
    // 6.7 (#196): what Larder recognised, with a choice when nothing (or the wrong thing) was recognised
    const storageInfo = area ? ((this._areaStorage || (await this.loadAreaStorage())) || {})[area.area_id] || {} : {};
    const storage = el("select");
    storage.dataset.f = "storage";
    const recognised = storageInfo.recognised ? t.storageKinds[storageInfo.recognised] : null;
    storage.append(option("", t.storageAuto(recognised)), ...["fridge", "zero", "freezer", "pantry"].map((k) => option(k, t.storageKinds[k])));
    storage.value = storageInfo.own || "";
    form.replaceChildren(
      el("h2", "", area ? t.areaEditTitle : t.areaAdd),
      field(t.areaName, name),
      field(t.storageKind, storage),
      el("p", "hint", t.storageHint),
      field(t.areaKind, kind),
      newWrap,
      field(t.areaScope, scope),
      whoField,
      el("p", "hint", t.areaKindHint),
      ...(link ? [link] : []),
      error,
      buttons,
    );
    this._submit = () => this._submitArea(area, larder);
    this._overlay.hidden = false;
    name.focus();
  }

  async _submitArea(area, larder) {
    const hass = this._hass;
    const t = texts(hass);
    const form = this._form;
    const error = form.querySelector(".error");
    const name = form.querySelector('[data-f="name"]').value.trim();
    const kind = form.querySelector('[data-f="kind"]').value;
    if (!name) {
      error.textContent = t.areaNeedName;
      return;
    }
    const submit = form.querySelector("button.submit");
    submit.disabled = true;
    try {
      let labelId = kind;
      if (kind === "__new") {
        const kindName = form.querySelector('[data-f="newkind"]').value.trim();
        if (!kindName) {
          error.textContent = t.areaNeedName;
          return;
        }
        const created = await hass.callWS({ type: "config/label_registry/create", name: `Larder: ${kindName}`, icon: "mdi:fridge-outline" });
        labelId = created.label_id;
      }
      // foreign labels stay, only the Larder labels are replaced
      const larderIds = larder.map((l) => l.label_id);
      const labels = [...((area && area.labels) || []).filter((l) => !larderIds.includes(l)), ...(labelId ? [labelId] : [])];
      let id = area && area.area_id;
      if (area) {
        await hass.callWS({ type: "config/area_registry/update", area_id: area.area_id, name, labels });
      } else {
        id = ((await hass.callWS({ type: "config/area_registry/create", name, labels })) || {}).area_id;
      }
      const scope = form.querySelector('[data-f="scope"]').value;
      const before = (area && (this._scopes || {})[area.area_id]) || "both";
      // only with a Larder label the area is offered at all, so only then the scope matters
      if (id && scope !== before && (labelId || scope !== "both")) {
        await hass.callWS({ type: `${DOMAIN}/area_scope_set`, area_id: id, scope });
      }
      // 7.8.1 (#419): who sees "Genuss / Hobby"
      const who = form.querySelector('[data-f="leisure-who"]');
      if (scope === "leisure" && who && (who.value === "everyone") !== leisureInfo().everyone) {
        await hass.callWS({ type: `${DOMAIN}/leisure_set`, everyone: who.value === "everyone" });
      }
      const storage = form.querySelector('[data-f="storage"]').value || null;
      const storageBefore = ((area && (this._areaStorage || {})[area.area_id]) || {}).own || null;
      if (id && storage !== storageBefore) {
        await hass.callWS({ type: `${DOMAIN}/area_storage_set`, area_id: id, kind: storage });
      }
      await this.loadAreaStorage();
      this._closeDialog();
      this._labels = null;
      await this._loadLabels();
      if (this._classic.loadAreaLabel) await this._classic.loadAreaLabel();
      await this.loadScopes();
      await this.loadLeisureInfo(true);
    } catch (err) {
      error.textContent = t.areaSaveFailed((err && err.message) || String(err));
    } finally {
      submit.disabled = false;
    }
    this._sig = "";
    this._update();
  }

  _renderCategories(t, rows) {
    const groups = new Map();
    for (const row of rows) {
      const g = groups.get(row.category) || { key: row.category, count: 0, soon: 0 };
      g.count += 1;
      if (isSoon(row)) g.soon += 1;
      groups.set(row.category, g);
    }
    const order = Object.keys(CATEGORY_ICONS);
    const list = [...groups.values()].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    const bar = el("div", "bar");
    bar.append(el("span", "grow"));
    const add = this._addButton(t);
    if (add) bar.append(add);
    bar.append(this._modeButton(t));
    const frag = document.createDocumentFragment();
    frag.append(this._scopeSwitch(t), bar);
    if (!list.length) {
      frag.append(el("p", "note", t.noneYet));
    } else {
      const box = el("div", this._opts.mode === "grid" ? "tiles" : "list");
      for (const g of list) {
        const name = t.categories[g.key] || g.key;
        const icon = CATEGORY_ICONS[g.key] || CATEGORY_ICONS.other;
        const open = () => this.setView("containers", { category: g.key });
        if (this._opts.mode === "grid") {
          box.append(this._groupTile(icon, name, (this._opts.scope === "food" ? t.containersCount : t.itemsCount)(g.count), g.soon ? t.soonCount(g.soon) : "", open));
        } else {
          const btn = el("button", "row");
          btn.type = "button";
          const text = el("span", "text");
          text.append(el("span", "name", name), el("span", "sub", (this._opts.scope === "food" ? t.containersCount : t.itemsCount)(g.count)));
          btn.append(el("span", "ico", icon), text);
          if (g.soon) btn.append(el("span", "badge soon", t.soonCount(g.soon)));
          btn.addEventListener("click", open);
          box.append(btn);
        }
      }
      frag.append(box);
    }
    this._main.replaceChildren(frag);
  }

  /** "Get started" (empty Larder): areas, shopping list, first item; done steps are ticked. */
  _startBox(t) {
    const admin = isAdmin(this._hass);
    const ids = this._larderLabelIds() || [];
    const taggedAreas = Object.values(this._hass.areas || {}).filter((a) => (a.labels || []).some((l) => ids.includes(l)));
    const tagged = taggedAreas.length > 0;
    const done = [tagged, !!this._listChosen, false];
    const actions = [
      () => {
        this.setView("areas");
        this.setAreaEdit(true);
      },
      () => navigate(`/config/integrations/integration/${DOMAIN}`),
      () => this.openAddMenu(),
    ];
    const box = el("section", "stat start");
    box.dataset.role = "get-started";
    box.append(el("h3", "", t.startTitle));
    // 6.8 (#212): what Larder is, and what container, bag and pack mean
    const intro = el("p", "hint", t.startIntro);
    const how = el("button", "link", t.startHow);
    how.type = "button";
    how.dataset.role = "start-how";
    how.addEventListener("click", () => this.openHowItWorks());
    intro.append(" ", how);
    box.append(intro);
    t.startSteps.forEach(([title, hint, label], i) => {
      const row = el("div", "boughtrow");
      row.dataset.step = String(i + 1);
      if (done[i]) row.classList.add("done");
      const text = el("span", "name");
      // 6.9 (#230): a step done without doing anything says why
      text.append(el("span", "", `${done[i] ? "✅" : `${i + 1}.`} ${title}`), el("span", "sub", i === 0 && done[0] ? t.startAreasFound(taggedAreas.length) : hint));
      row.append(text);
      // 6.8 (#213): the shopping list is chosen right in the step
      const lists = i === 1 && admin && !done[i] ? todoLists(this._hass) : null;
      if (lists && lists.length) {
        const pick = el("select");
        pick.dataset.role = "start-list";
        pick.setAttribute("aria-label", title);
        const first = el("option", "", t.startListPick);
        first.value = "";
        pick.append(first, ...lists.map((l) => {
          const o = el("option", "", l.name);
          o.value = l.id;
          return o;
        }));
        pick.addEventListener("change", async () => {
          if (!pick.value) return;
          pick.disabled = true;
          try {
            await this._hass.callWS({ type: `${DOMAIN}/shopping_list_set`, entity_id: pick.value });
            this.showNotice(t.startListSaved(pick.selectedOptions[0].textContent));
            this._listChosen = true;
            this._sig = "";
            this._update();
          } catch (err) {
            this.showNotice((err && err.message) || String(err));
            pick.disabled = false;
          }
        });
        row.append(pick);
      } else if (lists) {
        text.append(el("span", "sub", t.startListNone));
      }
      if ((admin || i === 2) && !(lists && lists.length)) {
        const btn = el("button", done[i] ? "" : "primary", label);
        btn.type = "button";
        btn.dataset.role = `start-${i + 1}`;
        btn.addEventListener("click", actions[i]);
        // 6.27 (newbie test): most start with the shopping – "Put away" first, "By hand" next to it
        if (i === 2 && this.openPutAwayChoice) {
          const put = el("button", done[i] ? "" : "primary", putAwayTexts(this._hass).choiceTitle);
          put.type = "button";
          put.dataset.role = "start-putaway";
          put.addEventListener("click", () => this.openPutAwayChoice());
          btn.className = "";
          const pair = el("span", "startpair");
          pair.append(put, btn);
          row.append(pair);
        } else {
          row.append(btn);
        }
      }
      box.append(row);
    });
    // 6.28 (#320, #321): containers yes/no before "add the first item", a reminder on the phone at the end
    if (this.startExtraRows) {
      const extra = this.startExtraRows(t);
      const third = box.querySelector('.boughtrow[data-step="3"]');
      for (const row of extra.before) box.insertBefore(row, third);
      box.append(...extra.after);
    }
    return box;
  }

  _renderStart(t, rows) {
    const hass = this._hass;
    const frag = document.createDocumentFragment();
    frag.append(el("div", "hello", t.hello(hass.user && hass.user.name)));
    if (this._cooking) {
      // 7.1 (#351): a cooking mode runs (maybe started on the tablet or by voice) – back into it
      const k = kitchenTexts(hass);
      const resume = el("button", "chip resume", `${k.resume}: ${this._cooking.title}`);
      resume.type = "button";
      resume.dataset.role = "cook-resume";
      resume.addEventListener("click", () => this.showCooking());
      frag.append(resume);
    }
    if (rows.length) frag.append(this._quickActions(t));
    if (!rows.length) {
      // 4.7: nothing in Larder yet – three steps instead of empty boxes
      frag.append(this._startBox(t));
      this._main.replaceChildren(frag);
      return;
    }
    const scopeOf = sideOf;
    // 6.29 (#327): thawed food has its own box – not twice on the start page
    const soon = sortRows(rows.filter((r) => scopeOf(r) === "food" && isSoon(r) && !(r.thawed && !r.frozen && this._thawedBox)), "date", this._lang());
    const isHh = (item) => scopeOf(item) !== "food";
    // household and pharmacy: expiring soon (with their longer warning), running low, bought
    const others = ["household", "pets", "pharmacy", "voucher"].filter((scope) => this.scopesInUse().includes(scope)).map((scope) => ({
      scope,
      soon: sortRows(rows.filter((r) => scopeOf(r) === scope && isSoon(r)), "date", this._lang()),
      low: scope === "voucher" ? null : this._lowBox((item) => scopeOf(item) === scope),
      replace: scope === "household" ? this._replaceBox() : null,
      bought: scope === "voucher" ? null : this._boughtBox((item) => scopeOf(item) === scope),
      used: rows.some((r) => scopeOf(r) === scope),
    })).filter((s) => s.used || s.low || s.bought || s.replace);
    // sections once household items or medicines are in use: food first, the others below
    if (others.length) frag.append(el("h2", "section", `🍎 ${t.scopes.food}`));
    if (soon.length) {
      frag.append(el("p", "lead", t.soonTitle));
      const box = el("div", "tiles");
      // 6.8 (#210): eaten / freeze right at the tile
      for (const row of soon) box.append(this._soonTile(row, t));
      frag.append(box);
      if (this._freezable === undefined) this.loadFreezable();
    } else {
      frag.append(el("p", "lead", t.soonNone(rows.length ? rows[0].soon : SOON_DAYS)));
    }
    // 6.29 (#327): the hint lines in one box "To do" instead of one under the other
    const todo = [
      this.goalLine(), // 6.17 (#287): the month against the goal
      this.budgetLine(), // 7.19 (#114)
      this.mixLine(), // 7.22 (#436)
      this.rotateLine(), // 7.24 (#109)
      this.putAwayReminder && this.putAwayReminder(), // 6.18 (#298): details left for later
      this.batteryReminder && this.batteryReminder(), // 6.22 (Block 70)
      this.openTakeLine(), // 7.26 (#462)
      this.stocktakeReminder && this.stocktakeReminder(), // 6.26 (#182)
      this.notifyReminder && this.notifyReminder(), // 6.28 (#321)
    ].filter(Boolean);
    if (todo.length) {
      const box = el("section", "stat todo");
      box.dataset.role = "todo";
      box.append(el("h3", "", t.todoTitle), ...todo);
      frag.append(box);
    }
    const thawed = this._thawedBox && this._thawedBox(); // 6.25 (#189)
    const thawPlan = this.feature("meal_plan") ? this._thawBox(t) : null;
    if (thawed && thawPlan) {
      // 6.29 (#327): "thawed – eat soon" and "to thaw" in one box
      const head = thawPlan.querySelector("h3");
      if (head) head.replaceWith(el("p", "lead", head.textContent));
      thawed.append(...thawPlan.childNodes);
    }
    if (thawed) frag.append(thawed);
    const recall = this._recallBox();
    if (recall) frag.insertBefore(recall, frag.childNodes[1] || null);
    // 6.8 (#209): the two most urgent boxes stay open, everything else folds into one line with counters
    const boxes = [
      ["thaw", thawed ? null : thawPlan], // merged into the thawed box above
      ["low", this._lowBox((item) => !isHh(item))],
      ["bought", this._boughtBox((item) => !isHh(item))],
      ["planned", this.feature("meal_plan") ? this._plannedBox(t, false) : null],
      ["opened", this._openedBox(t, rows.filter((r) => !isHh(r)))],
      ["again", this._againBox()],
    ].filter(([, node]) => node);
    const open = boxes.slice(0, START_OPEN_BOXES);
    const folded = boxes.slice(START_OPEN_BOXES).map(([key, node]) => [key, [node]]);
    for (const [, node] of open) frag.append(node);
    for (const other of others) {
      const parts = [];
      const head = el("h2", "section", `${{ pharmacy: "💊", voucher: "🎟️", pets: "🐾" }[other.scope] || "🧻"} ${t.scopes[other.scope]}`);
      head.dataset.role = `${other.scope}-section`;
      parts.push(head);
      if (other.soon.length) {
        parts.push(el("p", "lead", t.soonOther));
        const box = el("div", "tiles");
        box.dataset.role = `${other.scope}-soon`;
        for (const row of other.soon) box.append(this._tile(row, t, { showArea: true }));
        parts.push(box);
      }
      if (other.replace) parts.push(other.replace);
      if (other.low) parts.push(other.low);
      if (other.bought) parts.push(other.bought);
      if (!other.soon.length && !other.low && !other.bought && !other.replace) parts.push(el("p", "lead", { pharmacy: t.pharmacyFine, voucher: t.voucherFine }[other.scope] || t.householdFine));
      // something due soon or running low in the household stays open; a quiet section folds
      if (other.soon.length || other.low || other.replace) frag.append(...parts);
      else folded.push([other.scope, parts]);
    }
    const month = this._monthTile(t);
    if (month) folded.push(["month", [month]]);
    const care = this._dataCareBox();
    if (care) folded.push(["datacare", [care]]);
    if (folded.length) frag.append(this._startMore(t, folded));
    const help = el("div", "help");
    const show = el("button", "", t.helpContainers);
    show.type = "button";
    show.dataset.role = "containers";
    show.addEventListener("click", () => this.setView("containers", { soon: soon.length > 0 }));
    help.append(show);
    frag.append(help);
    this._main.replaceChildren(frag);
  }

  /** 6.8 (#209): the rest of the start page in one folded block; the summary names what is inside. */
  _startMore(t, folded) {
    const details = el("details", "startmore");
    details.dataset.role = "start-more";
    details.open = !!this._opts.startMoreOpen;
    const names = folded.map(([key]) => t.startMoreNames[key] || key);
    const summary = el("summary", "");
    summary.append(el("span", "", t.startMore(folded.length)), el("span", "sub", names.join(" · ")));
    details.append(summary);
    for (const [, nodes] of folded) details.append(...nodes);
    details.addEventListener("toggle", () => {
      if (!!this._opts.startMoreOpen === details.open) return;
      this._opts.startMoreOpen = details.open;
      saveOptions(this._opts);
    });
    return details;
  }

  /** 6.8 (#210): which entries can go into the freezer right now (for 🧊 on the start tiles). */
  async loadFreezable() {
    this._freezable = null;
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/freezable` });
      this._freezable = new Set((res && res.device_ids) || []);
    } catch {
      this._freezable = new Set();
    }
    this._sig = "";
    this._update();
  }

  /** A start page tile with 😋 Eaten (and 🧊 Freeze when it keeps in the freezer) below it. */
  _soonTile(row, t) {
    const wrap = el("div", "soontile");
    wrap.dataset.id = row.id;
    wrap.append(this._tile(row, t, { showArea: true }));
    const acts = el("div", "tileacts");
    const act = (role, label, title, run) => {
      const b = el("button", "", label);
      b.type = "button";
      b.dataset.role = role;
      b.title = title;
      b.setAttribute("aria-label", `${title}: ${row.content}`);
      b.addEventListener("click", async (ev) => {
        ev.stopPropagation();
        b.disabled = true;
        try {
          await run();
        } catch {
          this.showNotice(t.tileActionFailed);
          b.disabled = false;
        }
      });
      acts.append(b);
    };
    const pack = ["pack", "household", "medicine"].includes(row.kind);
    // expired: thrown away is the likelier answer
    const outcome = row.days !== null && row.days < 0 && !row.frozen ? "thrown" : "eaten";
    const usedUp = ["household", "medicine"].includes(row.kind); // 6.13 (#282)
    const label = outcome === "thrown" ? t.tileThrown : usedUp ? t.tileUsedUp : t.tileEaten;
    act(`tile-${outcome}`, `${outcome === "thrown" ? "🗑" : usedUp ? "✅" : "😋"} ${label}`, label, async () => {
      await this._hass.callWS(pack ? { type: `${DOMAIN}/pack_take`, device_id: row.id, outcome } : { type: `${DOMAIN}/empty`, device_id: row.id, outcome });
      this.showNotice((outcome === "thrown" ? t.tileThrownDone : usedUp ? t.tileUsedUpDone : t.tileEatenDone)(row.content), this.whyActions(row.content, outcome, row.id)); // 7.22 (#434)
    });
    if (this._freezable && this._freezable.has(row.id)) {
      act("tile-freeze", `🧊 ${t.tileFreeze}`, t.tileFreeze, async () => {
        if (this.confirmRefreeze && !this.confirmRefreeze(row)) return; // 6.25 (#190)
        await this._hass.callWS({ type: `${DOMAIN}/freeze`, device_id: row.id });
        this._freezable.delete(row.id);
        this.showNotice(t.tileFrozen(row.content), this.undoAction ? this.undoAction() : null); // 6.29 (#324)
      });
    }
    wrap.append(acts);
    return wrap;
  }

  /** 📥 Import from Grocy (6.0, #163): address + API key → preview with the places → import. */
  openGrocyImport() {
    const hass = this._hass;
    const t = texts(hass);
    const button = (cls, label, onClick) => {
      const b = el("button", cls, label);
      b.type = "button";
      if (onClick) b.addEventListener("click", onClick);
      return b;
    };
    const input = (type, f, placeholder) => {
      const i = el("input");
      i.type = type;
      i.dataset.f = f;
      i.placeholder = placeholder;
      return i;
    };
    const url = input("text", "grocy-url", "http://grocy.local:9283");
    const key = input("password", "grocy-key", t.grocyKey);
    const out = el("div", "grocypreview");
    out.dataset.role = "grocy-preview";
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    let preview = null;
    const selects = {};
    const go = button("submit", t.grocyImport(0), null);
    go.dataset.role = "grocy-import";
    go.disabled = true;
    const check = button("", t.grocyCheck, async () => {
      check.disabled = true;
      status.textContent = t.grocyBusy;
      try {
        preview = await hass.callWS({ type: `${DOMAIN}/grocy_preview`, url: url.value.trim(), api_key: key.value.trim() });
      } catch (err) {
        status.textContent = t.grocyFailed((err && err.message) || "");
        check.disabled = false;
        return;
      }
      check.disabled = false;
      status.textContent = t.grocyFound(preview.total, Object.keys(preview.after_open || {}).length);
      out.replaceChildren();
      const areas = listAreas(hass, null);
      for (const loc of preview.locations) {
        const select = el("select");
        select.dataset.location = loc.id;
        for (const a of [{ id: "", name: t.noArea }, ...areas]) {
          const o = el("option", "", a.name);
          o.value = a.id;
          select.append(o);
        }
        select.value = loc.area_id || "";
        selects[loc.id] = select;
        const row = el("label", "field");
        row.append(el("span", "", `${loc.freezer ? "🧊 " : ""}${loc.name} (${loc.count}) →`), select);
        out.append(row);
      }
      go.textContent = t.grocyImport(preview.total);
      go.disabled = !preview.total;
    });
    check.dataset.role = "grocy-check";
    this._submit = async () => {
      if (!preview) return;
      go.disabled = true;
      status.textContent = t.grocyBusy;
      const areasByLocation = Object.fromEntries(Object.entries(selects).map(([id, sel]) => [id, sel.value || null]));
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/grocy_import`, url: url.value.trim(), api_key: key.value.trim(), areas: areasByLocation });
        this._closeDialog();
        this.showNotice(t.grocyDone(res.created));
      } catch (err) {
        status.textContent = t.grocyFailed((err && err.message) || "");
        go.disabled = false;
      }
    };
    const field = (label, control) => {
      const f = el("label", "field");
      f.append(el("span", "", label), control);
      return f;
    };
    const cancel = button("cancel", t.cancel || "✕", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(cancel, check, go);
    go.type = "submit";
    this._form.replaceChildren(el("h2", "", `🔄 ${t.grocyMenu}`), el("p", "hint", t.grocyIntro), field(t.grocyUrl, url), field(t.grocyKey, key), status, out, buttons);
    this._overlay.hidden = false;
  }

  /** 🧊 Freezer (5.8, #156): what is frozen, longest first, with since when and until when the quality lasts. */
  openFreezer() {
    const t = texts(this._hass);
    const lang = this._lang();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const daysSince = (iso) => {
      const [y, m, d] = String(iso || "").split("-").map(Number);
      return y ? Math.max(0, Math.round((today - new Date(y, m - 1, d)) / 86400000)) : null;
    };
    const rows = this._rows()
      .filter((r) => r.frozen && r.content)
      .sort((a, b) => (a.filledAt || "9999").localeCompare(b.filledAt || "9999") || (a.days ?? 99999) - (b.days ?? 99999));
    const parts = [el("h2", "", t.freezerTitle), el("p", "hint", t.freezerIntro)];
    if (!rows.length) parts.push(el("p", "note", t.freezerNone));
    const list = el("div", "list");
    list.dataset.role = "freezer-list";
    for (const row of rows) {
      const line = el("button", "row");
      line.type = "button";
      line.dataset.id = row.id;
      const text = el("span", "text");
      const date = (states) => states[row.dev.entities.date];
      const best = date(this._hass.states || {});
      const sub = [
        row.filledAt ? t.freezerSince(fmtShort(row.filledAt, lang), daysSince(row.filledAt)) : null,
        best && /^\d{4}-/.test(best.state) && row.days >= 0 ? t.freezerQualityUntil(fmtShort(best.state, lang)) : null,
        row.areaName,
        row.compartment,
      ].filter(Boolean).join(" · ");
      text.append(el("span", "name", row.content), el("span", "sub", sub));
      line.append(el("span", "ico", "🧊"), text);
      if (row.days !== null) line.append(el("span", `badge ${dayClass(row)}`, daysLabel(t, row.days, true)));
      line.addEventListener("click", () => {
        this._closeDialog();
        this.openContainer(row);
      });
      list.append(line);
    }
    if (rows.length) parts.push(list);
    const close = el("button", "cancel", t.close || "OK");
    close.type = "button";
    close.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(close);
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  }

  /** 🔓 Opened (5.6, #152): what is open, since when and how long it keeps; the shortest first. */
  _openedBox(t, rows) {
    const open = rows.filter((r) => (r.opened || r.openedRest) && r.content);
    if (!open.length) return null;
    const lang = this._lang();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const since = (iso) => {
      const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
      return y ? Math.max(0, Math.round((today - new Date(y, m - 1, d)) / 86400000)) : null;
    };
    open.sort((a, b) => (a.days ?? 99999) - (b.days ?? 99999));
    const box = el("section", "stat openedbox");
    box.dataset.role = "opened-box";
    box.append(el("h3", "", t.openedTitle(open.length)));
    for (const row of open.slice(0, 8)) {
      const line = el("button", "row");
      line.type = "button";
      line.dataset.id = row.id;
      const text = el("span", "text");
      const days = since(row.opened);
      text.append(el("span", "name", row.content), el("span", "sub", [row.opened ? t.openedFor(days, fmtShort(row.opened, lang)) : null, row.areaName, row.compartment].filter(Boolean).join(" · ")));
      line.append(el("span", "ico", "🔓"), text);
      if (row.days !== null) line.append(el("span", `badge ${dayClass(row)}`, daysLabel(t, row.days, row.frozen, row.useBy)));
      line.addEventListener("click", () => this.openContainer(row));
      box.append(line);
    }
    if (open.length > 8) box.append(el("p", "sub", t.openedMore(open.length - 8)));
    return box;
  }

  /** This month so far, for the small tile on the start page (5.5, #144). */
  async loadMonth() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    try {
      const res = await hass.callWS({ type: "call_service", domain: DOMAIN, service: "get_monthly_report", service_data: { month }, return_response: true });
      this._month = (res && res.response) || null;
    } catch {
      this._month = null;
    }
    this._sig = "";
    this._update();
  }

  /** "November: 2 thrown away, about €4" → statistics. Only once something happened this month. */
  _monthTile(t) {
    const r = this._month;
    if (!r || r.empty || !r.label || !(r.eaten || r.thrown)) return null;
    const de = this._lang().startsWith("de");
    const name = String(r.label).split(" ")[0];
    const text = r.thrown
      ? t.monthThrown(name, r.thrown, r.thrown_value && this.feature("prices") ? money(r.thrown_value, de) : null)
      : t.monthNoWaste(name, r.eaten);
    const tile = el("button", `monthtile${r.thrown ? " warn" : ""}`, `📊 ${text}`);
    tile.type = "button";
    tile.dataset.role = "month-tile";
    tile.addEventListener("click", () => this.setView("stats"));
    return tile;
  }

  _quickActions(t) {
    const hass = this._hass;
    const box = el("div", "quick");
    const add = (role, label, run) => {
      const btn = el("button", "", label);
      btn.type = "button";
      btn.dataset.role = role;
      btn.addEventListener("click", run);
      box.append(btn);
    };
    // 6.7 (#193): one button, three ways inside (scan, receipt/invoice, by hand)
    add("putaway", putAwayTexts(hass).choiceTitle, () => this.openPutAwayChoice());
    add("leftovers", t.leftStore, () => this.openLeftovers()); // 6.35 (#339)
    if (this._canGenerate()) {
      add("recipes", `🍳 ${t.quickRecipe}`, () => {
        this.setView("recipes");
        this.generateRecipes();
      });
    }
    return box;
  }

  // ----- Recipes -----

  async loadRecipes() {
    const hass = this._hass;
    if (!hass || !hass.callWS || this._recipesLoading) return;
    this._recipesLoading = true;
    try {
      const res = await hass.callWS({ type: `${DOMAIN}/recipes` });
      this._recipes = Array.isArray(res && res.recipes) ? res.recipes : [];
      this._cookbooks = Array.isArray(res && res.cookbooks) ? res.cookbooks : []; // 7.7 (#391)
      this._equipment = Array.isArray(res && res.equipment) ? res.equipment : null; // 7.8 (#395)
      this._equipmentScripts = (res && res.equipment_scripts) || {}; // 7.17 (#415)
    } catch {
      this._recipes = this._recipes || [];
    } finally {
      this._recipesLoading = false;
      this._update();
    }
  }

  /** Read the settings of the integration (default period for recipe ideas). */
  async loadSettings() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      const res = await hass.callWS({ type: `${DOMAIN}/settings` });
      if (res && res.own_sections) setOwnSections(res.own_sections); // 6.9 (#238)
      const listed = !!(res && res.shopping_list);
      const supply = res ? res.supply_check !== false : true;
      if (supply !== this._supplyCheck) {
        this._supplyCheck = supply;
        this._sig = "";
        this._update();
      }
      if (listed !== this._listChosen) {
        this._listChosen = listed;
        this._sig = "";
        this._update();
      }
      if (setPets(res && res.pets)) {
        this._sig = "";
        this._update();
      }
      this.applyFeatures((res && res.features) || {});
      if (!this.scopesInUse().includes(this._opts.scope)) this.setScope("food"); // 7.24: pets switched off
      const everyone = !!(res && res.ai_everyone); // 6.38 (#343)
      if (everyone !== !!this._aiEveryone) {
        this._aiEveryone = everyone;
        this._sig = "";
        this._update();
      }
      const days = Number(res && res.recipe_days);
      if (Number.isInteger(days) && days >= 0 && days !== this._recipeDays) {
        this._recipeDays = days;
        this._sig = "";
        this._update();
      }
    } catch {
      /* older version of the integration: the default stays */
    }
  }

  /** 6.16.2: an error the user sees – what failed in words, the technical detail small below (for a bug report). */
  errorBox(message, detail = "", role = "error") {
    const box = el("div", "errorbox");
    box.dataset.role = role;
    box.setAttribute("role", "alert");
    box.append(el("p", "error", message));
    if (detail && detail !== message) box.append(el("p", "errordetail", `${texts(this._hass).errorDetail}: ${detail}`));
    return box;
  }

  /** 6.16 (#263): is this feature in use? (medicines, vouchers, household, prices, meal_plan, recipes) */
  feature(name) {
    return !this._features || this._features[name] !== false;
  }

  /** Scopes of the storage that are in use (food always). */
  scopesInUse() {
    return [
      "food",
      ...[["household", "household"], ["pharmacy", "medicines"], ["voucher", "vouchers"]].filter(([, f]) => this.feature(f)).map(([s]) => s),
      ...(petsOn() ? ["pets"] : []), // 7.24 (#103)
      ...(this.leisureShown() ? ["leisure"] : []), // 7.8.1 (#419)
    ];
  }

  applyFeatures(features) {
    const next = { ...features };
    if (JSON.stringify(next) === JSON.stringify(this._features)) return;
    this._features = next;
    this.toggleAttribute("no-prices", !this.feature("prices"));
    if (!this.scopesInUse().includes(this._opts.scope)) this.setScope("food");
    if (this._view === "recipes" && !this.feature("recipes") && !this.feature("meal_plan")) this.setView("start");
    this._sig = "";
    this._update();
  }

  async generateRecipes(containers = null) {
    const hass = this._hass;
    if (!hass || !hass.callWS || this._suggestions === "busy") return;
    const period = this._opts.recipePeriod;
    this._chosenFor = containers && containers.length ? [...containers] : null;
    // 6.16.2: the ideas show on the recipe tab – also when the week tab was open (else an error went unseen)
    if (this.feature("recipes")) this._recipeTab = "recipes";
    this._suggestions = "busy";
    this._savedSuggestions = new Set();
    this._update();
    try {
      const res = await hass.callWS({
        type: "call_service",
        domain: DOMAIN,
        service: "suggest_recipes",
        service_data: {
          ...(this._chosenFor ? { containers: this._chosenFor } : recipeServiceData(period)),
          ...(this._opts.recipeServings > 0 ? { servings: this._opts.recipeServings } : {}),
        },
        return_response: true,
      });
      const out = (res && res.response) || {};
      this._suggestions = Array.isArray(out.recipes) ? out.recipes : [];
      if (!this._suggestions.length) {
        const used = this._chosenFor ? "chosen" : period === "all" ? null : Number.isInteger(out.days) ? out.days : period === "default" ? this._recipeDays : Number(period);
        this._suggestions = { none: true, days: used };
      }
    } catch (err) {
      // 6.16.2: a clear message in the page and as a notice, the technical detail small below it
      this._suggestions = { error: true, detail: (err && err.message) || "" };
      if (this.showNotice) this.showNotice(`⚠ ${texts(hass).recipesFailed}`);
    }
    this._update();
  }

  /** Upload photos (or a PDF), the AI reads the recipe; the draft opens for checking. */
  async readRecipePhotos(files) {
    const hass = this._hass;
    if (!hass || !hass.fetchWithAuth || this._photo === "busy") return;
    const t = texts(hass);
    if (files.length > PHOTO_MAX_FILES) {
      this._photo = { error: t.photoTooMany(PHOTO_MAX_FILES) };
      this._update();
      return;
    }
    this._photo = "busy";
    this._update();
    try {
      const form = new FormData();
      // 7.7 (#388): the first photo (no PDF) can become the recipe's photo
      this._recipePhotoFile = files[0] && String(files[0].type || "").startsWith("image/") ? files[0] : null;
      for (const file of await Promise.all(files.map(preparePhoto))) form.append("file", file, file.name || "recipe");
      const res = await hass.fetchWithAuth(`/api/${DOMAIN}/recipe_photo`, { method: "POST", body: form });
      let body = {};
      try {
        body = await res.json();
      } catch {
        body = {};
      }
      if (!res.ok || !body.recipe) {
        const failure = new Error(body.message || t.photoFailed);
        failure.technical = !body.error || body.error === "recipe_photo_failed"; // 6.16.2: else the message says it in words
        throw failure;
      }
      this._photo = null;
      this._update();
      this.openRecipeDialog({ ...body.recipe, source: "photo" });
    } catch (err) {
      this._photo = err && err.technical === false ? { error: err.message } : { error: true, detail: (err && err.message) || "" };
      this._update();
    }
  }

  /** 6.17 (#294): a recipe from photos or from a PDF – two ways, like the receipt. */
  openRecipeFileChoice() {
    const t = texts(this._hass);
    const choice = (role, icon, name, hint, accept) => {
      const b = el("button", "choice");
      b.type = "button";
      b.dataset.role = role;
      b.append(el("span", "ico", icon), el("span", "name", name), el("span", "sub", hint));
      b.addEventListener("click", () => {
        this._closeDialog();
        this._photoInput.accept = accept;
        this._photoInput.multiple = accept.startsWith("image");
        this._photoInput.click();
      });
      return b;
    };
    const choices = el("div", "choices");
    choices.append(
      choice("recipe-photo", "📷", t.photoChoicePhoto, t.photoChoicePhotoHint, "image/*"),
      choice("recipe-pdf", "📄", t.photoChoicePdf, t.photoChoicePdfHint, "application/pdf"),
    );
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(cancel);
    this._form.replaceChildren(el("h2", "", `📷 ${t.photoRead}`), el("p", "hint", t.photoChoiceIntro), choices, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  }

  async _saveRecipe(payload) {
    const res = await this._hass.callWS({ type: `${DOMAIN}/recipe_save`, ...payload });
    let recipe = res && res.recipe;
    if (recipe) {
      // 7.7 (#388): the photo address comes with the list – keep it after editing
      const old = (this._recipes || []).find((r) => r.id === recipe.id);
      if (old && old.image && old.own_image) recipe = { ...recipe, image: old.image, own_image: true };
      else if (recipe.image_url) recipe = { ...recipe, image: recipe.image_url };
      const others = (this._recipes || []).filter((r) => r.id !== recipe.id);
      this._recipes = payload.recipe_id
        ? (this._recipes || []).map((r) => (r.id === recipe.id ? recipe : r))
        : [recipe, ...others];
    }
    return recipe;
  }

  async saveSuggestion(index) {
    const recipe = this._suggestions[index];
    if (!recipe || this._savedSuggestions.has(index)) return;
    this._savedSuggestions.add(index);
    this._update();
    try {
      await this._saveRecipe({
        title: recipe.title,
        ingredients: [...(recipe.uses || []), ...(recipe.extra_ingredients || [])],
        steps: recipe.steps || [],
        minutes: recipe.minutes || undefined,
        source: "ai",
        ...(dietsOf(recipe).length ? { diets: recipe.diets } : {}),
      });
    } catch {
      this._savedSuggestions.delete(index);
    }
    this._sig = "";
    this._update();
  }

  async deleteRecipe(recipe) {
    const t = texts(this._hass);
    if (!window.confirm(t.confirmDelete(recipe.title))) return;
    try {
      await this._hass.callWS({ type: `${DOMAIN}/recipe_delete`, recipe_id: recipe.id });
      this._recipes = (this._recipes || []).filter((r) => r.id !== recipe.id);
      if (this._openRecipe === recipe.id) this._openRecipe = null;
    } catch {
      /* was already deleted: reload the list */
      this.loadRecipes();
    }
    this._sig = "";
    this._update();
  }

  _recipeNode(recipe, t, { suggestion = null } = {}) {
    const node = el("article", "recipe");
    node.dataset.id = recipe.id || "";
    const h = el("h3", "", recipe.title);
    if (recipe.minutes) h.append(el("span", "meta", t.minutes(recipe.minutes)));
    const mark = suggestion === null ? this.recipeRatingMark(recipe) : null; // 7.7 (#390)
    if (mark) h.append(mark);
    const pic = suggestion === null ? this.recipeImage(recipe) : null; // 7.7 (#388)
    if (pic) {
      node.classList.add("withpic");
      node.append(pic);
    }
    node.append(h);
    const fit = suggestion === null && this._opts.recipeSort === "fit" && this._cookRanking && this._cookRanking.get(recipe.id);
    if (fit) {
      const line = el("div", "sub fit", t.fitLine(fit));
      line.dataset.role = "recipe-fit";
      node.append(line);
    }
    const ingredients = suggestion !== null ? [...(recipe.uses || []), ...(recipe.extra_ingredients || [])] : recipe.ingredients || [];
    const steps = recipe.steps || [];
    const expanded = suggestion !== null || this._openRecipe === recipe.id;
    if (suggestion === null && recipe.source === "ai") node.append(el("div", "tag", t.fromAi));
    if (suggestion === null && recipe.source === "photo") node.append(el("div", "tag", t.fromPhoto));
    if (suggestion === null && recipe.source === "link") {
      const tag = el("div", "tag", t.fromLink);
      if (recipe.url) {
        const a = el("a", "", ` ↗`);
        a.href = recipe.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        tag.append(a);
      }
      node.append(tag);
    }
    if (dietsOf(recipe).length) {
      // 6.15.1 (#291): diet tags of the recipe (AI ideas bring them along)
      const tags = el("div", "tag diets", recipe.diets.map((d) => `${DIET_ICONS[d] || ""} ${t.diets[d] || d}`).join(" · "));
      tags.dataset.role = "recipe-diets";
      node.append(tags);
    }
    if ((recipe.tags || []).length || (recipe.seasonal || []).length) {
      // 7.4 (#353, #354): own tags and what is in season now
      const st = seasonTexts(this._hass);
      const parts = [...(recipe.tags || []).map((g) => `#${g}`), ...((recipe.seasonal || []).length ? [st.seasonal(recipe.seasonal.join(", "))] : [])];
      const extra = el("div", "tag", parts.join(" · "));
      extra.dataset.role = "recipe-tags";
      node.append(extra);
    }
    if (suggestion === null) {
      // 7.8 (#394, #395): how often and when last, what it needs
      const cooked = this.cookedLine(recipe);
      if (cooked) node.append(cooked);
      const equipment = this.equipmentChips(recipe);
      if (equipment) node.append(equipment);
    }
    if (suggestion === null) {
      h.addEventListener("click", () => {
        this._openRecipe = this._openRecipe === recipe.id ? null : recipe.id;
        this._sig = "";
        this._update();
      });
    }
    if (expanded) {
      const body = el("div", "body");
      if (suggestion === null && recipe.id) body.append(this.recipeRatingRow(recipe)); // 7.7 (#390): the household rates
      if (suggestion === null && recipe.id) body.append(this._noteNode(recipe.id, recipe.note)); // 7.18 (#416)
      const history = suggestion === null ? this.cookedHistory(recipe) : null; // 7.8 (#394)
      if (history) body.append(history);
      // 6.14 (#186/#260): portions for n persons and the cost, for recipes of the book
      let shown = ingredients;
      let parts = null; // 6.15 (#258/#259): lines with "only check" and the recipe they come from
      let stepsShown = steps;
      if (suggestion === null && recipe.id) {
        const persons = (this._recipePersons || {})[recipe.id] || null;
        const info = this._recipeInfo && this._recipeInfo.get(`${recipe.id}:${persons || ""}`);
        if (!info) this.loadRecipeInfo(recipe.id, persons);
        else {
          shown = info.lines || ingredients;
          parts = info.parts || null;
          if (info.steps && info.steps.length) stepsShown = info.steps; // 7.1 (#358): °F as °C
          if (info.servings) {
            const row = el("div", "persons");
            row.dataset.role = "recipe-persons";
            const set = (n) => {
              this._recipePersons = { ...(this._recipePersons || {}), [recipe.id]: Math.max(1, Math.min(100, n)) };
              this._sig = "";
              this._update();
            };
            const minus = el("button", "", "−");
            minus.type = "button";
            minus.dataset.role = "persons-minus";
            minus.addEventListener("click", () => set(info.for - 1));
            const plus = el("button", "", "＋");
            plus.type = "button";
            plus.dataset.role = "persons-plus";
            plus.addEventListener("click", () => set(info.for + 1));
            row.append(el("span", "", "👥"), minus, el("span", "count", t.persons(info.for)), plus);
            if (info.for !== info.servings) row.append(el("span", "sub", t.personsBase(info.servings)));
            body.append(row);
          }
          if (info.nutrition) {
            // 6.15 (#261): per serving, from the nutrition of the products in stock
            const n = info.nutrition;
            const line = el("div", "sub nutrition", t.recipeNutrition(n));
            line.dataset.role = "recipe-nutrition";
            body.append(line);
          }
          if (info.cost && info.cost.total !== null && info.cost.total !== undefined) {
            const comma = /^(de|fr|nl)/.test(this._lang());
            const cost = el("div", "sub cost priceinfo", t.recipeCost(money(info.cost.per_serving ?? info.cost.total, comma), money(info.cost.total, comma), info.cost.unpriced, !!info.cost.per_serving));
            cost.dataset.role = "recipe-cost";
            body.append(cost);
          }
        }
      }
      if (shown.length) {
        body.append(el("h4", "", t.ingredients));
        const ul = el("ul");
        // 6.0 (#165): ✓ for what is in stock (a word of a container's or pack's content in the ingredient)
        const have = this._stockWords();
        let from = null;
        for (const part of parts || shown.map((line) => (sectionOf(line) ? { line: sectionOf(line), section: true } : { line }))) {
          const item = part.line;
          if (part.section) {
            // 7.7 (#393): "Für den Teig:" – a heading, no ingredient
            const head = el("li", "section", item);
            head.dataset.role = "recipe-section";
            ul.append(head);
            from = null;
            continue;
          }
          if ((part.from || null) !== from) {
            from = part.from || null;
            if (from) {
              const head = el("li", "fromrecipe", `📖 ${from}`);
              head.dataset.role = "recipe-from";
              ul.append(head);
            }
          }
          const words = String(item).toLowerCase().split(/[^a-zäöüßéèàç]+/);
          const there = suggestion === null && words.some((w) => w.length >= 4 && have.has(w));
          const text = `${there ? "✓ " : ""}${this.amountText(item)}${part.check_only ? ` · ${t.checkOnlyMark}` : ""}`; // 7.8 (#397): ½
          const li = el("li", `${there ? "have" : ""}${part.from ? " inrecipe" : ""}`.trim(), text);
          if (part.original) {
            // 7.1 (#358): cups, ounces, pounds were converted – the original stays visible
            const orig = el("span", "sub original", ` (${part.original})`);
            orig.dataset.role = "recipe-original";
            li.append(orig);
          }
          ul.append(li);
        }
        body.append(ul);
      }
      if (stepsShown.length) {
        body.append(el("h4", "", t.steps));
        const ol = el("ol");
        for (const step of stepsShown) ol.append(el("li", "", step));
        body.append(ol);
      }
      const original = suggestion === null ? this.recipeOriginalNode(recipe) : null; // 7.20 (#441)
      if (original) body.append(original);
      node.append(body);
    }
    if (suggestion !== null || expanded) {
      const actions = el("div", "actions");
      const plan = el("button", "", `📅 ${t.plan}`);
      plan.type = "button";
      plan.dataset.role = "plan";
      plan.hidden = !this.feature("meal_plan"); // 6.16 (#263)
      plan.addEventListener("click", () => this.openPlanDialog(recipe, suggestion !== null));
      actions.append(plan);
      if (suggestion === null && recipe.id && ((recipe.steps || []).length || (recipe.ingredients || []).length)) {
        // 7.1 (#351): step by step in large type, the screen stays on, timers from the steps
        const k = kitchenTexts(this._hass);
        const mode = el("button", "", k.start);
        mode.type = "button";
        mode.dataset.role = "cook-mode";
        mode.setAttribute("aria-label", k.startLabel(recipe.title));
        mode.addEventListener("click", () => this.openCooking(recipe, (this._recipePersons || {})[recipe.id] || null));
        actions.append(mode);
      }
      if (suggestion === null && recipe.id) {
        // 6.4 (#136): cooked – takes the ingredients from the stock
        const cook = el("button", "", t.cook);
        cook.type = "button";
        cook.dataset.role = "cook";
        cook.addEventListener("click", () => this.openCookDialog(recipe));
        actions.append(cook);
      }
      if (suggestion === null && recipe.id) actions.append(...this.recipeOutButtons(recipe)); // 7.9 (#400, #401)
      if (!isAdmin(this._hass)) {
        node.append(actions);
        return node;
      }
      if (suggestion !== null) {
        const done = this._savedSuggestions.has(suggestion);
        const save = el("button", "", done ? t.saved : t.save);
        save.type = "button";
        save.dataset.role = "save-suggestion";
        save.disabled = done;
        save.addEventListener("click", () => this.saveSuggestion(suggestion));
        actions.append(save);
      } else {
        const edit = el("button", "", t.edit);
        edit.type = "button";
        edit.dataset.role = "edit";
        edit.addEventListener("click", () => this.openRecipeDialog(recipe));
        actions.append(...this.recipeTranslateButtons(recipe)); // 7.20 (#441)
        const del = el("button", "danger", t.delete);
        del.type = "button";
        del.dataset.role = "delete";
        del.addEventListener("click", () => this.deleteRecipe(recipe));
        actions.append(edit, ...this.recipePhotoButtons(recipe), del); // 7.7 (#388)
      }
      node.append(actions);
    }
    return node;
  }

  /** Recipes · Week (5.5, #144): the meal plan and the week suggestion get a tab of their own. */
  _recipeTabs(t) {
    const bar = el("div", "groupbar");
    bar.setAttribute("role", "tablist");
    bar.dataset.role = "recipe-tabs";
    const tabs = [["recipes", `📖 ${t.views.recipes}`, "recipes"], ["week", `📅 ${t.weekTab}`, "meal_plan"]].filter(([, , f]) => this.feature(f)); // 6.16 (#263)
    if (tabs.length < 2) return document.createDocumentFragment();
    for (const [tab, label] of tabs) {
      const btn = el("button", tab === this._recipeTab ? "active" : "", label);
      btn.type = "button";
      btn.dataset.tab = tab;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(tab === this._recipeTab));
      btn.addEventListener("click", () => {
        this._recipeTab = tab;
        if (tab === "week") this.loadPlans();
        this._sig = "";
        this._update();
      });
      bar.append(btn);
    }
    return bar;
  }

  _renderWeek(t) {
    const frag = document.createDocumentFragment();
    frag.append(this._recipeTabs(t));
    const planned = this._plannedBox(t, true);
    if (planned) frag.append(planned);
    else frag.append(el("p", "note", t.weekNone));
    const week = el("div", "bar week");
    week.append(this._weekButton());
    week.append(this._planFillButton()); // 7.4 (#353): without AI, by rules
    // 6.17 (#295): the plan on paper
    const print = el("button", "", `🖨 ${balanceTexts(this._hass).printShort}`);
    print.type = "button";
    print.dataset.role = "plan-print";
    print.addEventListener("click", () => this.openWeekPrint());
    week.append(print);
    if (!((this._plans && this._plans.plans) || []).length) {
      // 6.14 (#252): a note or products without a recipe, also before anything is planned
      const entry = el("button", "", `＋ ${t.planEntry}`);
      entry.type = "button";
      entry.dataset.role = "plan-entry";
      entry.addEventListener("click", () => this.openPlanDialog(null));
      week.append(entry);
    }
    frag.append(week);
    // 6.29 (#325): the free days of the next week – one tap plans something there
    const free = this.freeDays ? this.freeDays() : null;
    if (free) frag.append(free);
    this._main.replaceChildren(frag);
  }

  _renderRecipes(t) {
    // 6.16 (#263): only the part that is in use
    if (!this.feature("recipes")) this._recipeTab = "week";
    else if (!this.feature("meal_plan")) this._recipeTab = "recipes";
    if (this._recipeTab === "week") {
      this._renderWeek(t);
      return;
    }
    const frag = document.createDocumentFragment();
    frag.append(this._recipeTabs(t));
    const bar = el("div", "bar");
    bar.append(
      this._select(
        [
          ["newest", t.sortNewest], ["name", t.sortName], ["fit", t.sortFit], ["rating", recipeBookTexts(this._hass).sortRating],
          ["cooked", cooking2Texts(this._hass).sortCooked], ["longago", cooking2Texts(this._hass).sortLongAgo], // 7.8 (#394)
        ],
        this._opts.recipeSort,
        (value) => {
          this._opts.recipeSort = value;
          saveOptions(this._opts);
          if (value === "fit") this.loadCookRanking();
          this._sig = "";
          this._update();
        },
        t.sort,
      ),
      el("span", "grow"),
    );
    if (this._canGenerate()) {
      const pick = el("button", "", `☑ ${t.pickShort}`); // 6.9 (#233): words, not symbols only
      pick.type = "button";
      pick.dataset.role = "pick";
      pick.setAttribute("aria-label", t.recipesPick);
      pick.title = t.recipesPick;
      pick.addEventListener("click", () => this.startSelecting());
      bar.append(pick);
    }
    const mixes = this.mixesButton(); // 7.22 (#436)
    if (mixes) bar.append(mixes);
    if (isAdmin(this._hass) && this._canGenerate() && this._hass.fetchWithAuth) {
      // a recipe from a photo goes into the recipe book – that stays with the administrators
      const photo = el("button", "", `📷 ${t.photoShort}`);
      photo.type = "button";
      photo.dataset.role = "photo";
      photo.setAttribute("aria-label", t.photoRead);
      photo.title = t.photoRead;
      photo.disabled = this._photo === "busy";
      photo.addEventListener("click", () => this.openRecipeFileChoice()); // 6.17 (#294): photo or PDF
      bar.append(photo);
    }
    if (isAdmin(this._hass)) {
      // 6.0 (#165): take over a recipe from a link
      const link = el("button", "", `🔗 ${t.linkShort}`);
      link.type = "button";
      link.dataset.role = "recipe-link";
      link.setAttribute("aria-label", t.linkTitle);
      link.title = t.linkTitle;
      link.addEventListener("click", () => this.openRecipeLink());
      bar.append(link);
      const text = this.recipeTextButton(); // 7.9 (#399): from pasted text
      if (text) bar.append(text);
      const mealie = this.mealieButton(); // 7.10 (#374): from Mealie
      if (mealie) bar.append(mealie);
      const add = el("button", "", `＋ ${t.recipeShort}`);
      add.type = "button";
      add.dataset.role = "add-recipe";
      add.setAttribute("aria-label", t.recipeNew);
      add.addEventListener("click", () => this.openRecipeDialog());
      bar.append(add);
    }
    frag.append(bar);
    const planned = this.feature("meal_plan") ? this._plannedBox(t, false) : null;
    if (planned) {
      // the next days stay visible here, everything else is under Week
      planned.dataset.role = "planned-next";
      frag.append(planned);
    }
    const ai = el("div", "bar ai");
    if (this._canGenerate()) {
      const period = this._select(
        RECIPE_PERIODS.map((key) => [
          key,
          key === "default" ? t.periodDefault(this._recipeDays) : key === "all" ? t.periodAll : t.periodDays(Number(key)),
        ]),
        this._opts.recipePeriod,
        (value) => {
          this._opts.recipePeriod = value;
          saveOptions(this._opts);
        },
        t.period,
      );
      period.dataset.role = "period";
      const servings = this._select(
        [["0", t.servingsDefault], ...[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => [String(n), t.servingsN(n)])],
        String(this._opts.recipeServings || 0),
        (value) => {
          this._opts.recipeServings = Number(value);
          saveOptions(this._opts);
        },
        t.servings,
      );
      servings.dataset.role = "servings";
      ai.append(period, servings);
      const gen = el("button", "", `✨ ${t.recipesGenerate}`);
      gen.type = "button";
      gen.dataset.role = "generate";
      gen.disabled = this._suggestions === "busy";
      gen.addEventListener("click", () => this.generateRecipes());
      ai.append(gen);
    }
    if (ai.childElementCount) {
      // 6.9 (#227): a box with a heading, so the choices do not look like part of the recipe book
      const box = el("section", "stat aibox");
      box.dataset.role = "ai-box";
      box.append(el("h3", "", t.aiBoxTitle), el("p", "hint", t.aiBoxHint), ai);
      frag.append(box);
    } else if (this._aiSetupHint()) frag.append(this._aiSetupHint());
    const mealieIdeas = this.mealieIdeasBox(); // 7.10 (#377)
    if (mealieIdeas) frag.append(mealieIdeas);

    if (this._photo === "busy") frag.append(el("p", "note", t.photoBusy));
    else if (this._photo && this._photo.error) {
      frag.append(this.errorBox(this._photo.detail ? t.photoFailed : typeof this._photo.error === "string" ? this._photo.error : t.photoFailed, this._photo.detail, "photo-error"));
    }
    const s = this._suggestions;
    if (s === "busy") {
      frag.append(el("p", "note", t.recipesBusy));
    } else if (s && s.error) {
      frag.append(this.errorBox(typeof s.error === "string" ? s.error : t.recipesFailed, s.detail, "recipes-error"));
    } else if (s && s.none) {
      frag.append(el("p", "note", s.days === "chosen" ? t.recipesNoneChosen : s.days === null ? t.recipesNoneAll : t.recipesNone(s.days)));
    } else if (Array.isArray(s) && s.length) {
      frag.append(el("h2", "", this._chosenFor ? t.suggestionsChosen(this._chosenFor.length) : t.suggestions));
      s.forEach((recipe, i) => frag.append(this._recipeNode(recipe, t, { suggestion: i })));
      frag.append(el("h2", "", t.views.recipes));
    }

    const lang = this._lang();
    let list = [...(this._recipes || [])];
    if (this._opts.recipeSort === "name") list.sort((a, b) => a.title.localeCompare(b.title, lang, { sensitivity: "base" }));
    if (this._opts.recipeSort === "rating") list = this.sortByRating(list); // 7.7 (#390)
    if (["cooked", "longago"].includes(this._opts.recipeSort)) list = this.sortByCooked(list, this._opts.recipeSort); // 7.8 (#394)
    if (this._opts.recipeSort === "fit") {
      // 6.4 (#138): what can be cooked from the stock, without AI – fitting ones first, the rest after
      if (!this._cookRanking) this.loadCookRanking();
      const rank = this._cookRanking || new Map();
      const order = [...rank.keys()];
      list.sort((a, b) => (rank.has(a.id) ? order.indexOf(a.id) : 1e6) - (rank.has(b.id) ? order.indexOf(b.id) : 1e6));
      if (this._cookRanking && !rank.size && list.length) frag.append(el("p", "note", t.fitNone));
    }
    // 7.7 (#391): cookbooks and favourites as chips above the book
    if ((this._recipes || []).length) {
      const cookbooks = this.cookbookBar();
      // 7.8: ½ / 0,5 and (administrators) the household's kitchen equipment
      cookbooks.append(this.amountToggle());
      if (isAdmin(this._hass)) {
        const eq = el("button", "link", cooking2Texts(this._hass).equipment);
        eq.type = "button";
        eq.dataset.role = "equipment-manage";
        eq.addEventListener("click", () => this.openEquipmentDialog());
        cookbooks.append(eq);
      }
      // 7.9 (#401): print the chosen cookbook
      const chosen = (this._cookbooks || []).find((b) => b.id === this._cookbook);
      if (chosen) {
        const print = el("button", "link", recipes2Texts(this._hass).printBook(chosen.name));
        print.type = "button";
        print.dataset.role = "cookbook-print";
        print.addEventListener("click", () => this.openRecipePrint({ cookbook: chosen }));
        cookbooks.append(print);
      }
      frag.append(cookbooks);
      frag.append(this.recipeFilterField()); // 7.9 (#389)
    }
    list = this.applyCookbook(list);
    list = this.filterRecipes(list); // 7.9 (#389): the filter field
    // 6.15.1 (#291): filter by diet (only the diets some recipe carries)
    const tagged = DIET_KEYS.filter((d) => list.some((r) => dietsOf(r).includes(d)));
    if (tagged.length) {
      const chips = el("div", "dietfilter");
      chips.dataset.role = "diet-filter";
      for (const key of ["", ...tagged]) {
        const chip = el("button", `chip${(this._recipeDiet || "") === key ? " active" : ""}`, key ? `${DIET_ICONS[key]} ${t.diets[key]}` : t.dietAll);
        chip.type = "button";
        chip.dataset.diet = key;
        chip.addEventListener("click", () => {
          this._recipeDiet = key || null;
          this._sig = "";
          this._update();
        });
        chips.append(chip);
      }
      frag.append(chips);
    }
    if (this._recipeDiet) list = list.filter((r) => dietsOf(r).includes(this._recipeDiet));
    if (!list.length) frag.append(el("p", "note", this._cookbook && (this._recipes || []).length ? recipeBookTexts(this._hass).cookbookEmpty : t.recipesEmpty));
    for (const recipe of list) frag.append(this._recipeNode(recipe, t));
    this._main.replaceChildren(frag);
  }

  /** 6.5 (#179, #180): what has to go this week – 🧊 freeze where it keeps, or plan it into the week. */
  async openRescue() {
    const hass = this._hass;
    const t = texts(hass);
    let data = { items: [] };
    try {
      data = await hass.callWS({ type: `${DOMAIN}/rescue_list` });
    } catch {
      /* empty list */
    }
    const lang = this._lang();
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const list = el("div", "rescuelist");
    for (const item of data.items || []) {
      const row = el("div", "putrow");
      row.dataset.id = item.device_id || "";
      const date = item.best_before ? new Date(`${item.best_before}T00:00:00`).toLocaleDateString(lang, { day: "numeric", month: "short" }) : "";
      const text = el("span", "text");
      text.append(el("span", "name", `${item.frozen ? "🧊 " : ""}${item.content}`), el("span", "sub", [item.area, date].filter(Boolean).join(" · ")));
      row.append(text);
      if (item.freezable && item.device_id) {
        const freeze = el("button", "", t.rescueFreeze);
        freeze.type = "button";
        freeze.dataset.role = "rescue-freeze";
        freeze.addEventListener("click", async () => {
          const row = this._rows().find((r) => r.id === item.device_id);
          if (row && this.confirmRefreeze && !this.confirmRefreeze(row)) return; // 6.25 (#190)
          freeze.disabled = true;
          try {
            const res = await hass.callWS({ type: `${DOMAIN}/freeze`, device_id: item.device_id });
            const until = res.best_before ? new Date(`${res.best_before}T00:00:00`).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" }) : "";
            status.textContent = t.rescueFrozen(item.content, until);
            freeze.remove();
          } catch {
            status.textContent = t.rescueFailed;
            freeze.disabled = false;
          }
        });
        row.append(freeze);
      }
      list.append(row);
    }
    const plan = el("button", "submit", t.rescuePlan);
    plan.type = "button";
    plan.dataset.role = "rescue-plan";
    plan.addEventListener("click", () => {
      this._recipeTab = "week";
      this.setView("recipes");
      if (this.openWeekSuggest) this.openWeekSuggest();
    });
    const close = el("button", "cancel", t.close);
    close.type = "button";
    close.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(close, ...((data.items || []).length ? [plan] : []));
    this._form.replaceChildren(el("h2", "", t.rescueTitle), el("p", "hint", (data.items || []).length ? t.rescueIntro : t.rescueNone), list, status, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  }

  /** 6.4 (#138): recipes of the book ranked by what is in stock. */
  async loadCookRanking() {
    if (this._cookRankingBusy || !this._hass || !this._hass.callWS) return;
    this._cookRankingBusy = true;
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/cook_ranking` });
      this._cookRanking = new Map((res.recipes || []).map((r) => [r.recipe_id, r]));
    } catch {
      this._cookRanking = new Map();
    } finally {
      this._cookRankingBusy = false;
    }
    this._sig = "";
    this._update();
  }

  /** 6.14 (#186/#260): scaled lines and cost of a recipe for n persons (cached until the stock changes). */
  async loadRecipeInfo(recipeId, persons = null) {
    const key = `${recipeId}:${persons || ""}`;
    this._recipeInfo = this._recipeInfo || new Map();
    this._recipeInfoBusy = this._recipeInfoBusy || new Set();
    if (this._recipeInfoBusy.has(key) || !this._hass || !this._hass.callWS) return;
    this._recipeInfoBusy.add(key);
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/recipe_info`, recipe_id: recipeId, ...(persons ? { servings: persons } : {}) });
      this._recipeInfo.set(key, res);
    } catch {
      this._recipeInfo.set(key, { lines: null, servings: null, for: null, cost: null, failed: true });
    } finally {
      this._recipeInfoBusy.delete(key);
    }
    this._sig = "";
    this._update();
  }

  /** 6.4 (#136): cooked from the recipe book – check what is taken from the stock, then take it. */
  async openCookDialog(recipe) {
    const hass = this._hass;
    const t = texts(hass);
    let data;
    const persons = (this._recipePersons || {})[recipe.id] || null;
    try {
      data = await hass.callWS({ type: `${DOMAIN}/cook_check`, recipe_id: recipe.id, ...(persons ? { servings: persons } : {}) });
    } catch {
      this.showNotice(t.cookFailed);
      return;
    }
    const lang = this._lang();
    const selects = [];
    const list = el("div", "cooklist");
    for (const ing of data.ingredients || []) {
      const row = el("div", "cookrow");
      row.append(el("span", "line", `${ing.from ? "📖 " : ""}${ing.line}`));
      // 6.15 (#258): an ingredient only to check – administrators switch it per recipe
      if (!ing.staple && !ing.from && isAdmin(hass)) {
        const wrap = el("label", "check checkonly");
        const box = el("input");
        box.type = "checkbox";
        box.checked = !!ing.check_only;
        box.dataset.role = "cook-check-only";
        box.addEventListener("change", async () => {
          try {
            await hass.callWS({ type: `${DOMAIN}/recipe_check_only`, recipe_id: recipe.id, line: ing.line, check_only: box.checked });
          } catch {
            box.checked = !box.checked;
            return;
          }
          this._recipeInfo = null;
          this.openCookDialog(recipe);
        });
        wrap.append(box, el("span", "", t.checkOnly));
        row.append(wrap);
      }
      if (ing.staple) {
        row.append(el("span", "sub", t.cookStaple));
      } else if (ing.check_only) {
        row.append(el("span", "sub", ing.matches.length ? t.checkOnlyThere : t.checkOnlyMissing));
      } else if (ing.matches.length) {
        const select = el("select");
        select.dataset.f = "cook-pick";
        const none = el("option", "", t.cookNot);
        none.value = "";
        select.append(none);
        for (const m of ing.matches) {
          const date = m.best_before ? new Date(`${m.best_before}T00:00:00`).toLocaleDateString(lang, { day: "numeric", month: "short" }) : null;
          const o = el("option", "", [`${m.frozen ? "🧊 " : ""}${m.content}`, m.area, date].filter(Boolean).join(" · "));
          o.value = m.device_id;
          select.append(o);
        }
        select.value = ing.pick || "";
        select._take = ing.take || 1; // 6.14 (#186): packs for the scaled amount
        select._pick = ing.pick || "";
        select._use = ing.use || null; // 7.15 (#405): the amount from the opened pack or container
        selects.push(select);
        row.append(select);
        if (ing.use) {
          const comma = /^(de|fr|nl)/.test(String(hass.language || "").toLowerCase());
          const fmt = (v) => fmtAmount(v, ing.use.unit, comma);
          const use = el("span", "sub", t.cookUse(fmt(ing.use.amount), fmt(ing.use.left), !!ing.use.approx));
          use.dataset.role = "cook-use";
          row.append(use);
        }
        if (ing.short) {
          // 6.11 (#255): there, but too little for the recipe
          const comma = /^(de|fr|nl)/.test(String(hass.language || "").toLowerCase());
          const fmt = (v) => fmtAmount(v, ing.short.unit, comma);
          const hint = el("span", "sub warn", t.cookShort(fmt(ing.short.have), fmt(ing.short.need)));
          hint.dataset.role = "cook-short";
          row.append(hint);
        }
      } else if ((ing.substitutes || []).length) {
        // 7.1 (#357): missing – but something in stock can stand in (what expires first first)
        const select = el("select");
        select.dataset.f = "cook-substitute";
        select.setAttribute("aria-label", t.cookSubstituteLabel(ing.line));
        const none = el("option", "", t.cookNot);
        none.value = "";
        select.append(none);
        for (const m of ing.substitutes) {
          const date = m.best_before ? new Date(`${m.best_before}T00:00:00`).toLocaleDateString(lang, { day: "numeric", month: "short" }) : null;
          const o = el("option", "", [`↔ ${m.content}`, m.area, date].filter(Boolean).join(" · "));
          o.value = m.device_id;
          select.append(o);
        }
        select.value = "";
        select._take = 1;
        select._pick = "";
        selects.push(select);
        row.append(select);
        const hint = el("span", "sub", t.cookSubstitute(ing.substitutes[0].content));
        hint.dataset.role = "cook-substitute-hint";
        row.append(hint);
        if (ing.substitutes[0].note) row.append(el("span", "sub", ing.substitutes[0].note));
      } else {
        row.append(el("span", "sub", t.cookNot));
      }
      list.append(row);
    }
    const status = el("p", "hint");
    const take = el("button", "submit", t.cookTake);
    take.type = "button";
    take.dataset.role = "cook-take";
    take.addEventListener("click", async () => {
      const ids = [...new Set(selects.map((s) => s.value).filter(Boolean))];
      take.disabled = true;
      let res = { emptied: 0, taken: 0 };
      try {
        const amounts = {};
        const grams = {};
        for (const sel of selects) {
          if (!sel.value || sel.value !== sel._pick) continue;
          if (sel._use && sel._use.amount > 0) grams[sel.value] = (grams[sel.value] || 0) + sel._use.amount; // 7.15 (#405)
          else if (sel._take > 1) amounts[sel.value] = sel._take;
        }
        // 7.8 (#394): also with nothing taken – "cooked" goes into the history
        const servings = this._recipeInfo && this._recipeInfo.for;
        res = await hass.callWS({
          type: `${DOMAIN}/cook_done`, device_ids: ids, recipe_id: recipe.id, ...(!recipe.id && recipe.title ? { title: recipe.title } : {}),
          ...(Object.keys(amounts).length ? { amounts } : {}), ...(Object.keys(grams).length ? { grams } : {}), ...(servings ? { servings } : {}),
        });
      } catch {
        status.textContent = t.cookFailed;
        take.disabled = false;
        return;
      }
      if (ids.length) this.showNotice(t.cookDone(res));
      this._cookRanking = null;
      this._recipeInfo = null;
      if (recipe.id) await this.loadRecipes();
      this.openLeftovers(recipe.title, recipe.id ? this.cookedFeedback(recipe.id) : []);
    });
    const cancel = el("button", "cancel", t.close || "✕");
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(cancel, take);
    const parts = [el("h2", "", t.cookTitle(recipe.title)), el("p", "hint", selects.length ? t.cookIntro : t.cookNone), list, status, buttons];
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  }

  /**
   * 6.4 (#137): after cooking – the leftovers straight into an empty container (fill dialog prefilled).
   * 6.35 (#339): also without a recipe (*🥡 Store leftovers* on the start page and under More): what is left is typed
   * in, and besides an empty container a bag or a box without a label work too.
   */
  openLeftovers(title = null, extra = []) {
    const t = texts(this._hass);
    const free = !title;
    const empties = this._rows().filter((r) => r.kind === "container" && r.content === "");
    const parts = [el("h2", "", free ? t.leftStore : t.leftTitle), ...extra]; // 7.8 (#394): ⭐ and the plate first
    let what = null;
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    if (free) {
      what = el("input");
      what.type = "text";
      what.maxLength = 120;
      what.dataset.f = "leftover-name";
      what.placeholder = t.leftWhatPlaceholder;
      const label = el("label", "field");
      label.append(el("span", "", t.leftWhat), what);
      parts.push(label, el("p", "hint", empties.length ? t.leftIntroFree : t.leftNone));
    } else parts.push(el("p", "hint", empties.length ? t.leftIntro(title) : t.leftNone));
    const name = () => {
      const value = free ? what.value.trim() : title;
      if (!value) {
        error.textContent = t.leftNeedName;
        what.focus();
      }
      return value;
    };
    const preset = (value) => (this.leftoverPreset ? this.leftoverPreset(value) : { content: value });
    const chips = el("div", "chips");
    for (const row of empties.slice(0, 12)) {
      const chip = el("button", "chip", row.name);
      chip.type = "button";
      chip.dataset.id = row.id;
      chip.dataset.role = "leftover-container";
      chip.addEventListener("click", () => {
        const value = name();
        if (!value) return;
        this._closeDialog();
        // 6.25 (#191): "leftover from 27 Nov" in the contents and on the label, and the short leftovers shelf life
        this._classic.openFillDialog(row.id, preset(value));
      });
      chips.append(chip);
    }
    if (empties.length) parts.push(chips);
    if (free) {
      // without a container: a bag, or a box without a tag (an entry like a pack)
      const other = el("div", "chips");
      for (const [role, label, kind] of [["leftover-bag", t.leftBag, "bag"], ["leftover-box", t.leftBox, "pack"]]) {
        const b = el("button", "chip", label);
        b.type = "button";
        b.dataset.role = role;
        b.addEventListener("click", () => {
          const value = name();
          if (!value) return;
          const p = preset(value);
          this._closeDialog();
          this.openItemsDialog(kind, { rows: [{ content: p.content, date: p.bestBefore, unit: "portions", quantity: 1 }] });
        });
        other.append(b);
      }
      parts.push(other);
    }
    parts.push(error);
    const no = el("button", "cancel", free ? t.cancel : t.leftNo);
    no.type = "button";
    no.dataset.role = "leftover-no";
    no.addEventListener("click", () => this._closeDialog());
    const buttons = el("div", "buttons");
    buttons.append(no);
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  }

  /** Words of everything in stock (contents with at least 4 letters), for ✓ next to recipe ingredients. */
  _stockWords() {
    const words = new Set();
    for (const row of this._rows()) {
      for (const w of String(row.content || "").toLowerCase().split(/[^a-zäöüßéèàç]+/)) if (w.length >= 4) words.add(w);
    }
    return words;
  }

  /** 🔗 A recipe from a link (6.0, #165): the page's recipe data, checked in the recipe dialog before saving. */
  openRecipeLink() {
    const hass = this._hass;
    const t = texts(hass);
    const url = el("input");
    url.type = "url";
    url.dataset.f = "recipe-url";
    url.placeholder = "https://…";
    const status = el("p", "hint", t.linkIntro);
    status.setAttribute("role", "status");
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", t.linkRead);
    submit.type = "submit";
    submit.dataset.role = "recipe-link-read";
    const buttons = el("div", "buttons");
    buttons.append(cancel, submit);
    this._submit = async () => {
      const value = url.value.trim();
      if (!/^https?:\/\//.test(value)) {
        status.textContent = t.linkInvalid;
        return;
      }
      submit.disabled = true;
      status.textContent = t.linkBusy;
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/recipe_from_url`, url: value });
        this.openRecipeDialog(res.recipe);
        if (res.recipe && res.recipe.ai && this.showNotice) this.showNotice(t.linkAiRead); // 6.16.1 (#293)
      } catch (err) {
        const code = err && err.code;
        status.textContent = code === "no_recipe" ? t.linkNone : code === "blocked" ? t.linkBlocked : t.linkFailed;
        submit.disabled = false;
      }
    };
    const label = el("label", "", t.linkLabel);
    label.append(url);
    this._form.replaceChildren(el("h2", "", t.linkTitle), label, status, buttons);
    this._overlay.hidden = false;
    url.focus();
  }

  openRecipeDialog(recipe = null) {
    const t = texts(this._hass);
    this._editing = recipe;
    this._submit = () => this._submitRecipe();
    const form = this._form;
    const field = (label, control) => {
      const wrap = el("label", "", label);
      wrap.append(control);
      return wrap;
    };
    const title = el("input");
    title.type = "text";
    title.maxLength = 120;
    title.dataset.f = "title";
    title.value = recipe ? recipe.title : "";
    const minutes = el("input");
    minutes.type = "number";
    minutes.min = "1";
    minutes.max = "1440";
    minutes.inputMode = "numeric";
    minutes.dataset.f = "minutes";
    minutes.value = recipe && recipe.minutes ? String(recipe.minutes) : "";
    // 6.14 (#186): servings – the base for scaling portions
    const servings = el("input");
    servings.type = "number";
    servings.min = "1";
    servings.max = "100";
    servings.inputMode = "numeric";
    servings.dataset.f = "servings";
    servings.value = recipe && recipe.servings ? String(recipe.servings) : "";
    // 6.15.1 (#291): diets of the recipe
    const dietBox = el("div", "checks diets");
    dietBox.dataset.role = "recipe-diet-checks";
    for (const key of DIET_KEYS) {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = key;
      box.checked = dietsOf(recipe).includes(key);
      wrap.append(box, el("span", "", `${DIET_ICONS[key]} ${t.diets[key]}`));
      dietBox.append(wrap);
    }
    this._dietBox = dietBox;
    // 7.4 (#353): own tags for the plan rules
    const tagsInput = el("input");
    tagsInput.type = "text";
    tagsInput.maxLength = 200;
    tagsInput.dataset.f = "recipe-tags";
    tagsInput.value = recipe && recipe.tags ? recipe.tags.join(", ") : "";
    this._equipmentField = this.equipmentField(recipe); // 7.8 (#395)
    const ingredients = el("textarea");
    ingredients.dataset.f = "ingredients";
    ingredients.value = recipe ? (recipe.ingredients || []).join("\n") : "";
    const steps = el("textarea");
    steps.dataset.f = "steps";
    steps.value = recipe ? (recipe.steps || []).join("\n") : "";
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", t.save);
    submit.type = "submit";
    buttons.append(cancel, submit);
    form.replaceChildren(
      el("h2", "", recipe && recipe.id ? t.recipeEdit : recipe && recipe.source === "photo" ? t.photoCheck : recipe && recipe.source === "link" ? t.linkCheck : t.recipeNew),
      ...(recipe && recipe.source === "link" && recipe.url && !recipe.id ? [el("p", "hint", t.linkFrom(recipe.url))] : []),
      this.translateField({ title, ingredients, steps }), // 7.20 (#441)
      field(t.recipeTitle, title),
      field(t.recipeMinutes, minutes),
      field(t.recipeServings, servings),
      field(t.recipeDiets, dietBox),
      field(seasonTexts(this._hass).tagsLabel, tagsInput),
      field(t.recipeIngredients, ingredients),
      field(t.recipeSteps, steps),
      field(this._equipmentField.label, this._equipmentField.node),
      error,
      buttons,
    );
    this._overlay.hidden = false;
    title.focus();
  }

  // ----- Wochenplan -----

  async loadPlans() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      const res = await hass.callWS({ type: `${DOMAIN}/plan_list` });
      this._plans = { plans: (res && res.plans) || [], thaw: (res && res.thaw) || [], meals: (res && res.meals) || [], weekCost: (res && res.week_cost) || null };
    } catch {
      this._plans = null;
    }
    this._update();
    if (this._plans && this._plans.plans.length) this.loadWeekNutrition(); // 7.12 (#384)
  }

  _thawBox(t) {
    const thaw = (this._plans && this._plans.thaw) || [];
    if (!thaw.length) return null;
    const box = el("section", "stat thaw");
    box.append(el("h3", "", t.thawTitle));
    const list = el("ul", "missing");
    for (const item of thaw) list.append(el("li", "", t.thawItem(item)));
    const done = el("button", "", `✓ ${t.thawDone}`);
    done.type = "button";
    done.dataset.role = "thawed";
    done.addEventListener("click", async () => {
      try {
        await this._hass.callWS({ type: `${DOMAIN}/thawed`, device_ids: thaw.map((i) => i.device_id).filter(Boolean) });
      } catch {
        /* stays as it is */
      }
      this.loadPlans();
    });
    box.append(list, done);
    return box;
  }

  /** Planned dishes; on the start page the next seven days, on the recipe page all with delete. */
  _plannedBox(t, withDelete) {
    let plans = (this._plans && this._plans.plans) || [];
    if (!withDelete) {
      const limit = new Date();
      limit.setDate(limit.getDate() + 7);
      plans = plans.filter((p) => new Date(`${p.date}T00:00:00`) <= limit);
    }
    if (!plans.length) return null; // 6.14: the week tab shows its own hint; "＋ Entry" sits with the week suggestion
    const box = el("section", "stat planned");
    box.append(el("h3", "", t.planned));
    const lang = this._lang();
    const comma = /^(de|fr|nl)/.test(lang);
    if (withDelete) {
      // 6.14 (#185/#252/#253): what the week costs, one shopping list for the week, a note or product entry
      const head = el("div", "planhead");
      const week = this._plans && this._plans.weekCost;
      if (week && week.total !== null && week.total !== undefined) {
        const cost = el("span", "sub priceinfo", t.planWeekCost(money(week.total, comma), week.unpriced));
        cost.dataset.role = "plan-week-cost";
        head.append(cost);
      }
      if (plans.length) {
        const shopWeek = el("button", "act", `🛒 ${t.planWeekShopping}`);
        shopWeek.type = "button";
        shopWeek.dataset.role = "plan-week-shopping";
        shopWeek.addEventListener("click", async () => {
          shopWeek.disabled = true;
          try {
            const res = await this._hass.callWS({ type: `${DOMAIN}/plan_week_shopping` });
            this.showNotice(res.added.length ? t.planWeekShoppingDone(res.added) : t.planWeekShoppingNone);
          } catch (err) {
            this.showNotice(err && err.code === "no_shopping_list" ? t.planNoList : t.planFailed);
          }
          shopWeek.disabled = false;
        });
        head.append(shopWeek);
      }
      const note = el("button", "act", `＋ ${t.planEntry}`);
      note.type = "button";
      note.dataset.role = "plan-entry";
      note.addEventListener("click", () => this.openPlanDialog(null));
      head.append(note);
      box.append(head);
    }
    const list = el("ul", "plans");
    for (const plan of plans) {
      const li = el("li");
      li.dataset.plan = plan.id;
      const used = plan.containers.map((c) => `${c.content || c.name}${c.frozen && !c.thawed ? " 🧊" : ""}`).join(", ");
      const meals = (this._plans && this._plans.meals) || [];
      const icon = plan.kind === "note" ? "📝 " : plan.kind === "products" ? "📦 " : "";
      // 6.15.1 (#290): tapping a dish opens its recipe (ingredients and steps)
      const titleEl = plan.kind === "note" ? el("span", "title", `${icon}${plan.title}`) : el("button", "title link", `${icon}${plan.title}`);
      if (plan.kind !== "note") {
        titleEl.type = "button";
        titleEl.dataset.role = "plan-open";
        titleEl.addEventListener("click", () => this.openPlannedRecipe(plan));
      }
      li.append(el("span", "day", `${t.planDay(plan.date, lang)}${meals.length > 1 && plan.meal ? ` · ${plan.meal}` : ""}`), titleEl);
      if (plan.source === "mealie") li.append(this.mealieMark()); // 7.10 (#375)
      if (used) li.append(el("span", "used", used));
      if (plan.cost && plan.cost.total !== null && plan.cost.total !== undefined) {
        const cost = el("span", "used priceinfo", t.planCost(money(plan.cost.total, comma), plan.cost.unpriced));
        cost.dataset.role = "plan-cost";
        li.append(cost);
      }
      const actions = el("span", "planactions");
      const cooked = el("button", "act", `✓ ${t.planCooked}`);
      cooked.type = "button";
      cooked.dataset.role = "plan-cooked";
      cooked.addEventListener("click", async () => {
        try {
          const res = await this._hass.callWS({ type: `${DOMAIN}/plan_cooked`, plan_id: plan.id });
          this.showNotice(t.planCookedDone(res || {}));
          if (res && res.recipe_id) await this.loadRecipes(); // 7.8 (#394): ⭐ and a photo of the plate
          this.openLeftovers(plan.title, res && res.recipe_id ? this.cookedFeedback(res.recipe_id) : []); // 6.4 (#137)
        } catch {
          this.showNotice(t.planFailed);
        }
        this.loadPlans();
      });
      actions.append(cooked);
      // 6.14 (#187): move it to tomorrow
      const later = el("button", "act", `→ ${t.planTomorrow}`);
      later.type = "button";
      later.dataset.role = "plan-tomorrow";
      later.addEventListener("click", async () => {
        try {
          await this._hass.callWS({ type: `${DOMAIN}/plan_move`, plan_id: plan.id, days: 1 });
        } catch {
          this.showNotice(t.planFailed);
        }
        this.loadPlans();
      });
      actions.append(later);
      if (plan.missing && plan.missing.length) {
        const shop = el("button", "act", `🛒 ${t.planShopping(plan.missing.length)}`);
        shop.type = "button";
        shop.dataset.role = "plan-shopping";
        shop.title = plan.missing.join(", ");
        shop.addEventListener("click", async () => {
          try {
            const res = await this._hass.callWS({ type: `${DOMAIN}/plan_shopping`, plan_id: plan.id });
            this.showNotice(t.planShoppingDone(res.added));
          } catch (err) {
            this.showNotice(err && err.code === "no_shopping_list" ? t.planNoList : t.planFailed);
          }
        });
        actions.append(shop);
      }
      li.append(actions);
      if (withDelete) {
        const del = el("button", "", "✕");
        del.type = "button";
        del.dataset.role = "plan-delete";
        del.setAttribute("aria-label", t.planDelete);
        del.title = t.planDelete;
        del.addEventListener("click", async () => {
          try {
            const res = await this._hass.callWS({ type: `${DOMAIN}/plan_delete`, plan_id: plan.id });
            const gone = this.planShoppingNotice ? this.planShoppingNotice(res && res.shopping) : null; // 7.18 (#417)
            if (gone) this.showNotice(gone);
          } catch {
            /* already gone */
          }
          this.loadPlans();
        });
        // 6.17: ✕ at the end of the first line (next to the dish), not on a line of its own
        li.insertBefore(del, li.querySelector(".used") || actions);
      }
      list.append(li);
    }
    box.append(list);
    const nutrition = withDelete ? this.weekNutritionBox() : null; // 7.12 (#384)
    if (nutrition) box.append(nutrition);
    return box;
  }

  /** 6.15.1 (#290): the recipe of a planned dish – the book's recipe, else the ingredients and steps kept with the plan. */
  openPlannedRecipe(plan) {
    const t = texts(this._hass);
    const book = plan.recipe_id && (this._recipes || []).find((r) => r.id === plan.recipe_id);
    if (book) {
      this._recipeTab = "recipes";
      this._openRecipe = book.id;
      this.setView("recipes");
      this._sig = "";
      this._update();
      return;
    }
    const parts = [el("h2", "", plan.title)];
    const ingredients = plan.ingredients || [];
    if (ingredients.length) {
      parts.push(el("h4", "", t.ingredients));
      const ul = el("ul");
      for (const line of ingredients) ul.append(el("li", "", line));
      parts.push(ul);
    }
    const steps = plan.steps || [];
    if (steps.length) {
      parts.push(el("h4", "", t.steps));
      const ol = el("ol");
      for (const step of steps) ol.append(el("li", "", step));
      parts.push(ol);
    } else parts.push(el("p", "hint", t.planNoSteps));
    const status = el("p", "hint");
    const buttons = el("div", "buttons");
    const close = el("button", "cancel", t.close);
    close.type = "button";
    close.addEventListener("click", () => this._closeDialog());
    buttons.append(close);
    if (isAdmin(this._hass) && steps.length) {
      const save = el("button", "submit", `📖 ${t.planToBook}`);
      save.type = "button";
      save.dataset.role = "plan-to-book";
      save.addEventListener("click", async () => {
        save.disabled = true;
        try {
          await this._saveRecipe({ title: plan.title, ingredients, steps, source: "ai" });
          status.textContent = t.planSavedToBook;
        } catch {
          save.disabled = false;
          status.textContent = t.planFailed;
        }
      });
      buttons.append(save);
    }
    parts.push(status, buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  }

  /** Dialog: plan a dish for a day, with the containers needed for it. */
  openPlanDialog(recipe, suggestion = false, { date = null } = {}) {
    const t = texts(this._hass);
    // 6.14 (#252): without a recipe – a note (leftovers, eating out) or products from the stock
    const form = this._form;
    this._editing = null;
    const field = (label, control) => {
      const wrap = el("label", "", label);
      wrap.append(control);
      return wrap;
    };
    const title = el("input");
    title.type = "text";
    title.maxLength = 120;
    title.dataset.f = "title";
    title.value = (recipe && recipe.title) || "";
    const day = el("input");
    day.type = "date";
    day.dataset.f = "date";
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const pad = (n) => String(n).padStart(2, "0");
    day.value = date || `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}`;
    // 6.29 (#325): "Wednesday" instead of counting in the calendar – today, tomorrow and the next days by name
    const dayChips = this.dayChips ? this.dayChips(day) : null;
    // filled containers; preselected what occurs in the recipe (for suggestions the "uses")
    const words = ((recipe && (suggestion ? recipe.uses : recipe.ingredients)) || []).map((w) => String(w).toLowerCase());
    // 6.27 (newbie test): only food – no batteries, medicines or vouchers in "containers needed"
    const filled = sortRows(this._rows().filter((r) => r.content !== "" && scopeOfKind(r.kind) === "food"), "name", this._lang());
    const boxes = el("div", "checks");
    boxes.dataset.role = "plan-containers";
    for (const row of filled) {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = row.id;
      const content = row.content.toLowerCase();
      // not preselected when already past its date (still selectable by hand)
      box.checked = !(typeof row.days === "number" && row.days < 0) && words.some((w) => w && (w.includes(content) || content.includes(w)));
      wrap.append(box, el("span", "", `${row.content} (${row.name})`));
      boxes.append(wrap);
    }
    if (!filled.length) boxes.append(el("p", "hint", t.planNoContainers));
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", `📅 ${t.plan}`);
    submit.type = "submit";
    buttons.append(cancel, submit);
    const containersLabel = el("div", "hint", recipe ? t.planContainers : t.planProducts);
    // 6.14 (#251): the meal of the day
    const meals = (this._plans && this._plans.meals && this._plans.meals.length ? this._plans.meals : t.defaultMeals) || [];
    const meal = el("select");
    meal.dataset.f = "meal";
    for (const m of meals) {
      const o = el("option", "", m);
      o.value = m;
      meal.append(o);
    }
    meal.value = meals[meals.length - 1] || "";
    // 6.14 (#186): for how many persons (recipes of the book with servings)
    let persons = null;
    if (recipe && recipe.id && !suggestion) {
      persons = el("input");
      persons.type = "number";
      persons.min = "1";
      persons.max = "100";
      persons.inputMode = "numeric";
      persons.dataset.f = "servings";
      persons.value = String((this._recipePersons || {})[recipe.id] || recipe.servings || "");
      persons.placeholder = "–";
    }
    if (!recipe) title.placeholder = t.planNoteHint;
    form.replaceChildren(
      el("h2", "", recipe ? t.planTitle : t.planEntryTitle),
      field(recipe ? t.planDish : t.planEntryName, title),
      ...(dayChips ? [dayChips] : []),
      field(t.planDate, day),
      ...(meals.length > 1 ? [field(t.planMeal, meal)] : []),
      ...(persons ? [field(t.planPersons, persons)] : []),
      containersLabel,
      boxes,
      error,
      buttons,
    );
    this._submit = async () => {
      const name = title.value.trim();
      if (!name) {
        error.textContent = t.planNeedTitle;
        return;
      }
      const deviceIds = [...boxes.querySelectorAll("input:checked")].map((b) => b.value);
      try {
        await this._hass.callWS({
          type: `${DOMAIN}/plan_add`,
          date: day.value,
          title: name,
          device_ids: deviceIds,
          ingredients: (recipe && (suggestion ? [...(recipe.uses || []), ...(recipe.extra_ingredients || [])] : recipe.ingredients)) || [],
          ...(recipe && recipe.id && !suggestion ? { recipe_id: recipe.id } : {}),
          ...(meals.length > 1 && meal.value ? { meal: meal.value } : {}),
          ...(persons && parseInt(persons.value, 10) > 0 ? { servings: parseInt(persons.value, 10) } : {}),
          ...(recipe && suggestion && (recipe.steps || []).length ? { steps: recipe.steps } : {}), // 6.15.1 (#290)
        });
      } catch {
        error.textContent = t.planSaveFailed;
        return;
      }
      this._closeDialog();
      this.loadPlans();
    };
    this._overlay.hidden = false;
  }

  // ----- Statistik -----

  /** Household items: use and spending per month (#82). */
  async loadHouseholdStats(side = this._opts.scope) {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      this._hhStats = await hass.callWS({ type: `${DOMAIN}/household_statistics`, ...(petsOn() ? { pets: side === "pets" } : {}) });
    } catch {
      this._hhStats = { error: true };
    }
    this._sig = "";
    this._update();
  }

  async loadStats() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    if (["household", "pets"].includes(this._opts.scope)) this.loadHouseholdStats();
    const days = this._statsDays === undefined ? 90 : this._statsDays;
    this._statsDays = days;
    if (days === "year") {
      this.loadYear(); // 6.17 (#286)
      return;
    }
    try {
      this._stats = await hass.callWS({ type: `${DOMAIN}/statistics`, ...(days ? { days } : {}) });
    } catch {
      this._stats = null;
    }
    this._update();
  }

  _renderStats(t) {
    const frag = document.createDocumentFragment();
    frag.append(this._scopeSwitch(t));
    if (["household", "pets"].includes(this._opts.scope)) {
      this._renderHouseholdStats(t, frag);
      return;
    }
    if (this._opts.scope === "pharmacy" || this._opts.scope === "voucher") {
      frag.append(el("p", "note", this._opts.scope === "voucher" ? t.statsVoucherNone : t.statsPharmacyNone));
      this._main.replaceChildren(frag);
      return;
    }
    const bar = el("div", "bar");
    bar.append(
      this._select(
        [...Object.entries(t.statsPeriods).map(([k, v]) => [k, v]), ["year", `📅 ${balanceTexts(this._hass).period}`]],
        String(this._statsDays || "all"),
        (value) => {
          this._statsDays = value === "all" ? null : value === "year" ? "year" : Number(value);
          this.loadStats();
        },
        t.statsPeriod,
      ),
      el("span", "grow"),
    );
    frag.append(bar);
    if (this._statsDays === "year") {
      // 6.17 (#286): the year review instead of a period
      this.renderYear(frag, t);
      this._main.replaceChildren(frag);
      return;
    }
    const report = this._reportBox();
    if (report) frag.append(report);
    const st = this._stats;
    if (!st) {
      this._main.replaceChildren(frag);
      return;
    }
    const box = (title, ...children) => {
      const card = el("section", "stat");
      if (title) card.append(el("h3", "", title));
      card.append(...children);
      return card;
    };
    const figure = (value, label, cls = "") => {
      const f = el("div", `fig ${cls}`.trim());
      f.append(el("span", "num", String(value)), el("span", "lbl", label));
      return f;
    };
    const figs = (...items) => {
      const row = el("div", "figs");
      row.append(...items);
      return row;
    };
    const c = st.containers;
    frag.append(
      box(
        t.statsNow,
        figs(
          figure(c.filled, t.statsFilled),
          figure(c.empty, t.statsEmpty),
          figure(c.soon, t.statsSoon, c.soon ? "soon" : ""),
          figure(c.expired, t.statsExpired, c.expired ? "expired" : ""),
          ...(c.undated ? [figure(c.undated, t.statsUndated)] : []),
        ),
      ),
    );
    const calories = this.caloriesBox(st.calories, this._statsDays); // 7.24 (#43)
    if (calories) frag.append(calories);
    const reasons = this.reasonsBox(st.reasons); // 7.22 (#434)
    if (reasons) frag.append(reasons);
    const spending = this.spendingBox(st.spending); // 7.19 (#336)
    if (spending) frag.append(spending);
    if (!st.emptied) {
      frag.append(el("p", "note", t.statsNone));
      this._main.replaceChildren(frag);
      return;
    }
    const summary = [];
    if (st.waste_percent !== null && st.waste_percent !== undefined) summary.push(el("p", "lead", t.statsWaste(st.waste_percent)));
    if (st.avg_days_stored !== null && st.avg_days_stored !== undefined) summary.push(el("p", "note", t.statsAvg(st.avg_days_stored)));
    if (st.thrown_value) summary.push(el("p", "note", t.statsThrownValue(st.thrown_value, st.thrown_priced)));
    if (st.thrown_co2 && st.thrown_co2.kg) {
      // 7.4 (#355): an estimate, said so
      const co2 = el("p", "note", seasonTexts(this._hass).co2(new Intl.NumberFormat(this._hass.language || "de").format(st.thrown_co2.kg), st.thrown_co2.count, st.thrown_co2.assumed));
      co2.dataset.role = "stats-co2";
      summary.push(co2);
    }
    frag.append(
      box(
        `${t.statsEmptied}: ${st.emptied}`,
        figs(
          figure(st.eaten, t.statsEaten, "eaten"),
          figure(st.thrown, t.statsThrown, st.thrown ? "expired" : ""),
          ...(st.unknown ? [figure(st.unknown, t.statsUnknown)] : []),
        ),
        ...summary,
      ),
    );
    // 6.17 (#288, #287, #289): rescued, the goal of the month, trends per category
    frag.append(...this.balanceBoxes(st, t));
    const ranking = (title, items, key, role) => {
      if (!items || !items.length) return null;
      const list = el("ol", "rank");
      list.dataset.role = role;
      for (const item of items) {
        const li = el("li");
        li.append(el("span", "name", item[key]), el("span", "count", `${item.count}×`));
        list.append(li);
      }
      return box(title, list);
    };
    // 6.5 (#181): what you throw away most – with its value and one tip each
    const wasteTop = () => {
      if (!st.waste_top || !st.waste_top.length) return null;
      const list = el("ol", "rank waste");
      list.dataset.role = "waste-top";
      for (const item of st.waste_top) {
        const li = el("li");
        li.append(el("span", "name", item.content), el("span", "count", `${item.count}×${item.value ? ` · ${t.wasteValue(item.value)}` : ""}`), el("span", "sub tip", t.wasteTip[item.tip] || ""));
        list.append(li);
      }
      return box(t.wasteTitle, list);
    };
    for (const node of [
      st.waste_top && st.waste_top.length ? wasteTop() : ranking(t.statsTopThrown, st.top_thrown, "content", "top-thrown"),
      ranking(t.statsTopEaten, st.top_eaten, "content", "top-eaten"),
      ranking(t.statsByArea, st.thrown_by_area, "area", "by-area"),
    ]) {
      if (node) frag.append(node);
    }
    // months as simple bars (eaten green, thrown away red)
    const max = Math.max(1, ...st.months.map((m) => m.eaten + m.thrown));
    const chart = el("div", "months");
    const lang = this._lang();
    for (const m of st.months) {
      const col = el("div", "month");
      const stack = el("div", "stack");
      const thrown = el("div", "seg thrown");
      thrown.style.height = `${(100 * m.thrown) / max}%`;
      const eaten = el("div", "seg eaten");
      eaten.style.height = `${(100 * m.eaten) / max}%`;
      stack.append(thrown, eaten);
      stack.title = `${m.eaten} ${t.statsEaten}, ${m.thrown} ${t.statsThrown}`;
      const [y, mo] = m.month.split("-").map(Number);
      col.append(stack, el("span", "lbl", new Date(y, mo - 1, 1).toLocaleDateString(lang, { month: "short" })));
      chart.append(col);
    }
    frag.append(box(t.statsMonths, chart), el("p", "note", t.statsHint));
    this._main.replaceChildren(frag);
  }

  _renderHouseholdStats(t, frag) {
    const st = this._hhStats;
    if (!st || st.error) {
      if (st) frag.append(el("p", "note", t.statsHhFailed));
      this._main.replaceChildren(frag);
      return;
    }
    const de = this._lang().startsWith("de");
    const euro = (v) => (de ? `${v.toFixed(2).replace(".", ",")} €` : `€${v.toFixed(2)}`);
    if (!st.products.length) {
      frag.append(el("p", "note", this._opts.scope === "pets" ? petTexts(this._hass).statsNone : t.statsHhNone));
      this._main.replaceChildren(frag);
      return;
    }
    const total = el("section", "stat");
    total.dataset.role = "hh-total";
    total.append(el("h3", "", this._opts.scope === "pets" ? t.scopes.pets : t.statsHhTitle));
    const fig = el("div", "fig");
    fig.append(el("span", "num", st.cost_per_month ? euro(st.cost_per_month) : "–"), el("span", "lbl", t.statsHhPerMonth));
    const figs = el("div", "figs");
    figs.append(fig);
    total.append(figs);
    frag.append(total);
    // months as bars: money if every take had a price, else pieces
    const byCost = st.months.some((m) => m.cost > 0);
    const value = (m) => (byCost ? m.cost : m.pieces);
    const max = Math.max(...st.months.map(value), 0) || 1;
    const chart = el("div", "months");
    const lang = this._lang();
    for (const m of st.months) {
      const col = el("div", "month");
      const stack = el("div", "stack");
      const seg = el("div", "seg spent");
      seg.style.height = `${(100 * value(m)) / max}%`;
      stack.append(seg);
      stack.title = byCost ? euro(m.cost) : `${m.pieces}`;
      const [y, mo] = m.month.split("-").map(Number);
      col.append(stack, el("span", "lbl", new Date(y, mo - 1, 1).toLocaleDateString(lang, { month: "short" })));
      chart.append(col);
    }
    const months = el("section", "stat");
    months.append(el("h3", "", byCost ? t.statsHhMonthsCost : t.statsHhMonthsPieces), chart);
    frag.append(months);
    const list = el("section", "stat");
    list.dataset.role = "hh-products";
    list.append(el("h3", "", t.statsHhProducts));
    const ol = el("ol", "rank");
    list.append(ol);
    for (const p of st.products) {
      const row = el("li");
      const used = t.statsHhUsed(String(p.pieces_per_month).replace(".", de ? "," : "."), p.piece);
      row.append(el("span", "name", p.name), el("span", "count", p.cost_per_month ? `${used} · ${euro(p.cost_per_month)}` : used));
      ol.append(row);
    }
    frag.append(list);
    frag.append(el("p", "note", st.complete ? t.statsHhHint : `${t.statsHhHint} ${t.statsHhIncomplete}`));
    this._main.replaceChildren(frag);
  }

  // ----- Export and import -----

  /** Signed download address (valid for five minutes, also works in the app's browser). */
  async _signedUrl(path) {
    const signed = await this._hass.callWS({ type: "auth/sign_path", path, expires: 300 });
    return this._hass.hassUrl ? this._hass.hassUrl(signed.path) : signed.path;
  }

  async openDataDialog() {
    const hass = this._hass;
    if (!isAdmin(hass)) return;
    const t = texts(hass);
    const form = this._form;
    this._editing = null;
    const download = (role, text, hint) => {
      const box = el("div", "download");
      const link = el("a", "pdf", text);
      link.dataset.role = role;
      link.target = "_blank";
      link.rel = "noopener";
      box.append(link, el("p", "hint", hint));
      return box;
    };
    const inventory = download("export-inventory", t.dataInventory, t.dataInventoryHint);
    const historyLink = download("export-history", t.dataHistory, t.dataHistoryHint);
    const estimates = download("export-estimates", t.dataEstimates, t.dataEstimatesHint);
    const file = el("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.dataset.f = "file";
    const pick = el("label", "", t.dataImport);
    pick.append(file);
    const replaceWrap = el("label", "check");
    const replace = el("input");
    replace.type = "checkbox";
    replace.dataset.f = "replace";
    replaceWrap.append(replace, el("span", "", t.dataReplace));
    const status = el("p", "hint");
    status.dataset.role = "import-status";
    status.setAttribute("role", "status");
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const close = el("button", "cancel", t.close);
    close.type = "button";
    close.addEventListener("click", () => this._closeDialog());
    buttons.append(close);
    form.replaceChildren(el("h2", "", t.dataTitle), inventory, historyLink, estimates, pick, el("p", "hint", t.dataImportHint), replaceWrap, status, error, buttons);
    file.addEventListener("change", () => this._importEstimates(file, replace.checked));
    this._submit = null;
    this._overlay.hidden = false;
    try {
      inventory.querySelector("a").href = await this._signedUrl(`/api/${DOMAIN}/export/containers.csv`);
      historyLink.querySelector("a").href = await this._signedUrl(`/api/${DOMAIN}/export/history.csv`);
      estimates.querySelector("a").href = await this._signedUrl(`/api/${DOMAIN}/export/estimates.json`);
    } catch {
      error.textContent = t.dataLinkFailed;
    }
  }

  async _importEstimates(input, replace) {
    const t = texts(this._hass);
    const form = this._form;
    const status = form.querySelector('[data-role="import-status"]');
    const error = form.querySelector(".error");
    status.textContent = "";
    error.textContent = "";
    const fileObj = input.files && input.files[0];
    if (!fileObj) return;
    try {
      const data = JSON.parse(await fileObj.text());
      const result = await this._hass.callWS({ type: `${DOMAIN}/estimates_import`, data, replace });
      status.textContent = t.dataImported(result);
    } catch {
      error.textContent = t.dataImportFailed;
    }
    input.value = "";
  }

  // ----- QR labels -----

  /** Dialog for the label sheet; without IDs for all containers. */
  openLabelDialog(deviceIds = null, places = null) {
    const hass = this._hass;
    const t = texts(hass);
    const form = this._form;
    this._editing = null;
    const field = (label, control) => {
      const wrap = el("label", "", label);
      wrap.append(control);
      return wrap;
    };
    const check = (label, name, checked = false) => {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.dataset.f = name;
      box.checked = checked;
      wrap.append(box, el("span", "", label));
      return wrap;
    };
    const layout = el("select");
    layout.dataset.f = "layout";
    const sheets = el("optgroup");
    sheets.label = t.labelsSheets;
    const printers = el("optgroup");
    printers.label = t.labelsPrinters;
    for (const [key, info] of Object.entries(LABEL_LAYOUTS)) {
      const [w, h] = key.split("x");
      const o = el("option", "", info.printer ? `${w} × ${h} mm (${info.size})` : `${w} × ${h} (${info.size})`);
      o.value = key;
      (info.printer ? printers : sheets).append(o);
    }
    layout.append(sheets, printers);
    layout.value = this._opts.labelLayout;
    const design = el("select");
    design.dataset.f = "design";
    for (const key of LABEL_DESIGNS) {
      const o = el("option", "", t.labelsDesigns[key]);
      o.value = key;
      design.append(o);
    }
    design.value = this._opts.labelDesign;
    const parts = this._opts.labelParts;
    const look = this._opts.labelLook || {};
    const color = el("select");
    color.dataset.f = "color";
    for (const key of ["black", "blue", "green", "red", "brown"]) {
      const o = el("option", "", t.labelsColors[key]);
      o.value = key;
      color.append(o);
    }
    color.value = look.color || "black";
    const inverted = check(t.labelsInverted, "inverted", !!look.inverted);
    const logo = check(t.labelsLogo, "logo", !!look.logo);
    const invertedHint = el("p", "hint", t.labelsInvertedHint);
    invertedHint.dataset.role = "inverted-hint";
    const syncInverted = () => {
      const on = inverted.querySelector("input").checked;
      invertedHint.hidden = !on;
      color.disabled = on;
    };
    inverted.querySelector("input").addEventListener("change", syncInverted);
    syncInverted();
    const what = el("div", "checks");
    what.dataset.role = "label-parts";
    what.append(
      check(t.labelsQr, "qr", parts.qr !== false),
      check(t.labelsName, "name", parts.name !== false),
      check(t.labelsContent, "content", !!parts.content),
      // before 2.12.1 there was only "content and date": a saved choice takes the date from the content
      check(t.labelsBestBefore, "bestBefore", parts.bestBefore === undefined ? !!parts.content : !!parts.bestBefore),
      check(t.labelsNutrition, "nutrition", !!parts.nutrition),
    );
    const skip = el("input");
    skip.type = "number";
    skip.min = "0";
    skip.inputMode = "numeric";
    skip.dataset.f = "skip";
    skip.value = "0";
    const skipField = field(t.labelsSkip, skip);
    const syncMax = () => {
      skip.max = String(LABEL_LAYOUTS[layout.value].per - 1);
      skipField.hidden = !!LABEL_LAYOUTS[layout.value].printer; // label printer: nothing to skip
    };
    syncMax();
    layout.addEventListener("change", syncMax);
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", t.labelsCreate);
    submit.type = "submit";
    buttons.append(cancel, submit);
    if (places) what.hidden = true; // compartment label: name of the compartment and QR code
    // 6.9 (#234): design, colour, inverted, logo and border folded – most print with the defaults
    const lookBox = el("details", "labellook");
    lookBox.dataset.role = "label-look";
    lookBox.append(el("summary", "", t.labelsLookSummary), field(t.labelsDesign, design), field(t.labelsColor, color), inverted, invertedHint, logo, check(t.labelsBorder, "border"));
    form.replaceChildren(
      el("h2", "", places ? t.labelsPlaceTitle : t.labelsTitle),
      el("p", "hint", places ? t.labelsForPlaces(places.map((p) => p.name).join(", ")) : t.labelsFor(deviceIds ? deviceIds.length : null)),
      field(t.labelsLayout, layout),
      skipField,
      ...(places ? [] : [el("div", "hint", t.labelsWhat)]),
      what,
      lookBox,
      el("p", "hint", t.labelsHint),
      error,
      buttons,
    );
    // changed options: drop the old link; at least one of QR code, name, content
    const syncParts = () => {
      submit.disabled = !places && !["qr", "name", "content", "bestBefore", "nutrition"].some((f) => form.querySelector(`[data-f="${f}"]`).checked);
    };
    syncParts();
    for (const control of form.querySelectorAll("[data-f]")) {
      control.addEventListener("change", () => {
        const link = form.querySelector("a.pdf");
        if (link) link.remove();
        submit.textContent = t.labelsCreate;
        syncParts();
      });
    }
    this._submit = () => this._openLabels(deviceIds, places);
    this._overlay.hidden = false;
  }

  /** URL of the PDF (signed, so it opens in the app's browser without logging in). */
  async labelUrl(deviceIds, { layout, skip, content, bestBefore = false, border, qr = true, name = true, nutrition = false, design = "plain", color = "black", inverted = false, logo = false, places = null }) {
    const params = new URLSearchParams();
    if (places && places.length) for (const p of places) params.append("place", `${p.areaId || ""}|${p.compartment || ""}`);
    else if (deviceIds && deviceIds.length) params.set("device", deviceIds.join(","));
    params.set("layout", layout);
    params.set("skip", String(skip));
    if (content) params.set("content", "1");
    if (bestBefore !== !!content) params.set("bestbefore", bestBefore ? "1" : "0"); // default: like content
    if (border) params.set("border", "1");
    if (!qr) params.set("qr", "0");
    if (!name) params.set("name", "0");
    if (nutrition) params.set("nutrition", "1");
    if (design !== "plain") params.set("design", design);
    if (inverted) params.set("inverted", "1");
    else if (color && color !== "black") params.set("color", color);
    if (logo) params.set("logo", "1");
    const path = `/api/${DOMAIN}/labels.pdf?${params}`;
    const signed = await this._hass.callWS({ type: "auth/sign_path", path, expires: 300 });
    return this._hass.hassUrl ? this._hass.hassUrl(signed.path) : signed.path;
  }

  /**
   * Create the link to the PDF and show it in the dialog. Tapping opens it (a real link also works
   * in the app and without a pop-up blocker; in the app it opens in the browser for sharing and printing).
   */
  async _openLabels(deviceIds, places = null) {
    const t = texts(this._hass);
    const form = this._form;
    const value = (name) => form.querySelector(`[data-f="${name}"]`);
    const layout = value("layout").value;
    const per = LABEL_LAYOUTS[layout].per;
    const skip = LABEL_LAYOUTS[layout].printer ? 0 : Math.min(Math.max(parseInt(value("skip").value, 10) || 0, 0), per - 1);
    const chosen = { qr: value("qr").checked, name: value("name").checked, content: value("content").checked, bestBefore: value("bestBefore").checked, nutrition: value("nutrition").checked };
    const parts = places ? { qr: true, name: true, content: false, bestBefore: false, nutrition: false } : chosen;
    const design = value("design").value;
    const look = { color: value("color").value, inverted: value("inverted").checked, logo: value("logo").checked };
    this._opts.labelLayout = layout;
    this._opts.labelDesign = design;
    if (!places) this._opts.labelParts = chosen;
    this._opts.labelLook = look;
    saveOptions(this._opts);
    const error = form.querySelector(".error");
    error.textContent = "";
    let url;
    try {
      url = await this.labelUrl(deviceIds, { layout, skip, border: value("border").checked, ...parts, design, ...look, places });
    } catch {
      error.textContent = t.labelsFailed;
      return;
    }
    let link = form.querySelector("a.pdf");
    if (!link) {
      link = el("a", "pdf", `📄 ${t.labelsOpen}`);
      link.target = "_blank";
      link.rel = "noopener";
      link.addEventListener("click", () => setTimeout(() => this._closeDialog(), 0));
      form.querySelector(".buttons").before(link);
    }
    link.href = url;
    form.querySelector("button.submit").textContent = t.labelsUpdate;
  }

  _closeDialog() {
    this._overlay.hidden = true;
    this._editing = null;
    if (this._photoCheck) this._photoCheck.free(); // 7.21 (#443): the photo of the shopping is not kept
    this._photoCheck = null;
  }

  async _submitRecipe() {
    const t = texts(this._hass);
    const form = this._form;
    const value = (name) => form.querySelector(`[data-f="${name}"]`).value;
    const error = form.querySelector(".error");
    const title = value("title").trim();
    if (!title) {
      error.textContent = t.recipeNeedTitle;
      return;
    }
    const lines = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean);
    const minutes = parseInt(value("minutes"), 10);
    const payload = { title, ingredients: lines(value("ingredients")), steps: lines(value("steps")) };
    if (minutes > 0) payload.minutes = Math.min(minutes, 1440);
    const servings = parseInt(value("servings"), 10);
    if (servings > 0) payload.servings = Math.min(servings, 100);
    if (this._dietBox) {
      const diets = [...this._dietBox.querySelectorAll("input:checked")].map((b) => b.value);
      if (diets.length || dietsOf(this._editing).length) payload.diets = diets; // empty clears them
    }
    const tagsField = form.querySelector('[data-f="recipe-tags"]');
    if (tagsField) {
      const tags = tagsField.value.split(",").map((g) => g.trim()).filter(Boolean).slice(0, 20);
      if (tags.length || (this._editing && (this._editing.tags || []).length)) payload.tags = tags; // empty clears them
    }
    if (this._equipmentField && this._equipmentField.changed()) payload.equipment = this._equipmentField.value(); // 7.8 (#395)
    if (this._translatedFrom) payload.original = this._translatedFrom; // 7.20 (#441)
    if (this._editing && this._editing.id) payload.recipe_id = this._editing.id;
    else if (this._editing && this._editing.source === "photo") payload.source = "photo";
    else if (this._editing && this._editing.source === "text") payload.source = "text"; // 7.9 (#399)
    else if (this._editing && this._editing.source === "link") {
      payload.source = "link"; // 6.0 (#165)
      if (this._editing.url) payload.url = this._editing.url;
      if (this._editing.image_url) payload.image_url = this._editing.image_url; // 7.7 (#388): the picture of the page
    }
    const firstPhoto = !payload.recipe_id && this._editing && this._editing.source === "photo" ? this._recipePhotoFile : null;
    form.querySelector("button.submit").disabled = true;
    try {
      const saved = await this._saveRecipe(payload);
      this._closeDialog();
      // 7.7 (#388): the first photo of a photo import becomes the recipe's photo
      this._recipePhotoFile = null;
      if (firstPhoto && saved && saved.id) await this.uploadRecipePhoto(saved.id, firstPhoto, { quiet: true });
    } catch {
      error.textContent = t.recipeSaveFailed;
    } finally {
      form.querySelector("button.submit").disabled = false;
    }
    this._sig = "";
    this._update();
  }
}

installItems(LarderDashboard, { sideOf, petsOn, petTexts, isPet, el, isAdmin, listAreas, todoLists, scopeOfKind, isLeisureArea, DOMAIN, attachCompartmentChips, knownCompartments, rememberCompartment, attachPlaceSuggestion, preparePhoto });
installCook(LarderDashboard, { el, isAdmin, DOMAIN });
installSupply(LarderDashboard, { el, DOMAIN });
installDataCare(LarderDashboard, { el, DOMAIN, listAreas });
installSearch(LarderDashboard, { el, DOMAIN });
installHistory(LarderDashboard, { el, DOMAIN, money });
installPutAway(LarderDashboard, { el, DOMAIN, listAreas, isLeisureArea });
installJournal(LarderDashboard, { el, DOMAIN, isAdmin });
installBalance(LarderDashboard, { el, DOMAIN, money, sectionNames });
installCommunity(LarderDashboard, { el, DOMAIN, isAdmin });
installTogether(LarderDashboard, { el, DOMAIN, isAdmin });
installBatteries(LarderDashboard, { el, DOMAIN });
installPictures(LarderDashboard, { el, DOMAIN });
installSafety(LarderDashboard, { el, DOMAIN, daysLabel: (t, row) => daysLabel(t, row.days, row.frozen, row.useBy), texts });
installPets(LarderDashboard, { el, DOMAIN });
installCalories(LarderDashboard, { el });
installReasons(LarderDashboard, { el, DOMAIN });
installMixes(LarderDashboard, { el, DOMAIN, isAdmin });
installPhotoCheck(LarderDashboard, { el, DOMAIN, isAdmin });
installGroups(LarderDashboard, { el, DOMAIN, isAdmin });
installTranslate(LarderDashboard, { el, DOMAIN, isAdmin });
installTidy(LarderDashboard, { el, DOMAIN });
installStocktake(LarderDashboard, { el, isAdmin, isLeisureArea, DOMAIN, iconOf });
installSimple(LarderDashboard, { el, DOMAIN, isAdmin });
installVoice(LarderDashboard, { el, isAdmin });
installKitchen(LarderDashboard, { el, DOMAIN, texts, scopeOfKind, daysLabel: (t, row) => daysLabel(t, row.days, row.frozen, row.useBy) });
installShopping(LarderDashboard, { el, DOMAIN, todoLists, sectionNames, togetherTexts });
installCheckout(LarderDashboard, { el, DOMAIN, isAdmin, sectionNames });
installSeason(LarderDashboard, { el, DOMAIN });
installRecipes2(LarderDashboard, { el, DOMAIN, isAdmin });
installMealie(LarderDashboard, { el, DOMAIN, isAdmin });
installOffers(LarderDashboard, { el, DOMAIN });
installRescue(LarderDashboard, { el, DOMAIN });
installWeights(LarderDashboard, { el, DOMAIN });
installCooking2(LarderDashboard, { el, DOMAIN, isAdmin, shrinkPicture, saveOptions, setCompartmentPictures });
installRecipeBook(LarderDashboard, { el, DOMAIN, isAdmin, shrinkPicture, DIET_KEYS, DIET_ICONS, dietName: (hass, key) => texts(hass).diets[key] || key });
installVouchers(LarderDashboard, { el, isAdmin, listAreas, DOMAIN, attachCompartmentChips, knownCompartments, rememberCompartment });
installShelf(LarderDashboard, { el, isAdmin, listAreas, scopeOfKind, isLeisureArea, DOMAIN, attachCompartmentChips, knownCompartments, rememberCompartment, iconOf, rowsAtPlace });
installCare(LarderDashboard, { el, isAdmin, listAreas, scopeOfKind, DOMAIN, attachCompartmentChips, knownCompartments, rememberCompartment, CATEGORY_ICONS, iconOf });

if (!customElements.get("larder-dashboard")) {
  customElements.define("larder-dashboard", LarderDashboard);
}
