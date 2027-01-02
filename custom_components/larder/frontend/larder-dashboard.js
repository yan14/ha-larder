/**
 * Larder dashboard (since 2.0): tile-based interface with start, storage, areas, categories and
 * recipes, with a bar at the bottom to switch.
 *
 * For dialogs (add, fill, NFC), the cards with all details and the estimates it embeds the
 * component <larder-panel-embedded embedded> from larder-panel.js (the former interface).
 */
// Load with the same version query as this module, so an older copy from the cache is never used.
const VERSION_QUERY = new URL(import.meta.url).search;
// 7.30 (#475): when the browser began to fetch this file (else now) – the page's own times count from here
const FETCH_BEGAN = (globalThis.performance && performance.getEntriesByName && (performance.getEntriesByName(import.meta.url)[0] || {}).startTime) || (globalThis.performance ? performance.now() : 0);
// 7.28 (#482): fetch every part at the same time; the imports below then find them there (one after the other took long
// over a slow connection, above all after an update). A test keeps the list complete.
export const PARTS = `
  larder-a11y larder-dashboard-appliances larder-dashboard-areas larder-dashboard-balance larder-dashboard-barcodes larder-dashboard-batteries larder-dashboard-calories larder-dashboard-care
  larder-dashboard-checkout larder-dashboard-claims larder-dashboard-labelprint larder-dashboard-community larder-dashboard-cook larder-dashboard-core larder-dashboard-cooking2 larder-dashboard-data
  larder-dashboard-datacare larder-dashboard-diagnosis larder-dashboard-dishes larder-dashboard-draft larder-dashboard-fields larder-dashboard-groups larder-dashboard-history larder-dashboard-items larder-dashboard-journal
  larder-dashboard-kitchen larder-dashboard-leisure-kind larder-dashboard-mealie larder-dashboard-mixes larder-dashboard-offers larder-dashboard-offline larder-dashboard-people
  larder-dashboard-petfood larder-dashboard-pets larder-dashboard-photocheck larder-dashboard-pictures larder-dashboard-plan larder-dashboard-portion larder-dashboard-prices larder-dashboard-putaway
  larder-dashboard-reasons larder-dashboard-recipebook larder-dashboard-recipes larder-dashboard-recipes2 larder-dashboard-rescue
  larder-dashboard-safety larder-dashboard-search larder-dashboard-season larder-dashboard-shelf larder-dashboard-shopping larder-dashboard-simple
  larder-dashboard-start larder-dashboard-stats larder-dashboard-stocktake larder-dashboard-strings larder-dashboard-style larder-dashboard-supply
  larder-dashboard-temperature larder-dashboard-tidy larder-dashboard-together larder-dashboard-translate larder-dashboard-voice larder-dashboard-vessel larder-dashboard-share larder-dashboard-variants larder-dashboard-view larder-dashboard-inplace larder-dashboard-choices larder-dashboard-lending larder-dashboard-trolley larder-dashboard-cookhelp larder-dashboard-daily larder-dashboard-holiday larder-dashboard-vouchers
  larder-dashboard-weights larder-icons larder-lang larder-panel larder-panel-strings larder-panel-style larder-requests larder-tools
`.trim().split(/\s+/);
await Promise.all(PARTS.map((name) => import(`./${name}.js${VERSION_QUERY}`)));
const { attachPlaceSuggestion, areaAllows, hassChanged, isLeisureArea, leisureInfo, loadLeisure, rememberedLeisure, scopeOfKind, setAreaScopes, setCompartmentPictures, todoLists, attachCompartmentChips, collectDevices, daysUntil, isLarderLabel, knownCompartments, listAreas, rememberCompartment, soonDaysOf, SOON_DAYS } = await import(
  `./larder-panel.js${VERSION_QUERY}`
);
const { installItems, fmtAmount, itemTexts } = await import(`./larder-dashboard-items.js${VERSION_QUERY}`);
const { wrapHass } = await import(`./larder-requests.js${VERSION_QUERY}`); // 6.34 (#333)
const { field, isAdmin, mark, navigate, untilDone } = await import(`./larder-tools.js${VERSION_QUERY}`); // 7.27
mark("files", FETCH_BEGAN);
const WAVE_MS = 1500;
export const FIRST_LOADS = [
  // the kinds and tabs there are, today's plan, places and lists
  ["loadLeisureInfo", "loadSettings", "loadScopes", "loadPlans", "loadRunningLow", "loadPutAwayOpen", "loadShopLists", "loadPlacePictures", "loadTemperature"],
  ["loadBought", "loadCookAgain", "loadRecalls", "loadReplaceDue", "loadMonth", "loadSpending", "loadMixes", "loadRotation", "loadBatteries"],
  ["loadRecipes", "loadTidy", "loadDataGaps"],
];
const ONCE = ["loadLeisureInfo", "loadSettings", "loadScopes", "loadShopLists", "loadPlacePictures", "loadRecipes"];
const START_LOADS = FIRST_LOADS.map((names) => names.filter((name) => !ONCE.includes(name))); // back on the start page
const { diagnosisTexts, installDiagnosis } = await import(`./larder-dashboard-diagnosis.js${VERSION_QUERY}`); // 7.30 (#475)
const { applianceTexts, installAppliances } = await import(`./larder-dashboard-appliances.js${VERSION_QUERY}`); // 7.34 (Block 119)
const { fieldTexts, installFields } = await import(`./larder-dashboard-fields.js${VERSION_QUERY}`); // 7.38 (#267)
const { installTemperature } = await import(`./larder-dashboard-temperature.js${VERSION_QUERY}`); // 7.40 (#188)
const { installLabelPrint, labelPrintTexts } = await import(`./larder-dashboard-labelprint.js${VERSION_QUERY}`); // 7.44 (#268)
const { installPeople, peopleTexts } = await import(`./larder-dashboard-people.js${VERSION_QUERY}`); // 7.45 (#53)
const { installVessel } = await import(`./larder-dashboard-vessel.js${VERSION_QUERY}`); // 7.48 (#502)
const { installDraft } = await import(`./larder-dashboard-draft.js${VERSION_QUERY}`); // 7.47.1
const { installClaims } = await import(`./larder-dashboard-claims.js${VERSION_QUERY}`); // 7.43 (#497)
const { installPetFood, petFoodTexts } = await import(`./larder-dashboard-petfood.js${VERSION_QUERY}`); // 7.42 (#496)
const { installPrices } = await import(`./larder-dashboard-prices.js${VERSION_QUERY}`); // 7.41 (#495)
const { installPortion } = await import(`./larder-dashboard-portion.js${VERSION_QUERY}`); // 7.39.1
const { barcodeTexts, installBarcodes } = await import(`./larder-dashboard-barcodes.js${VERSION_QUERY}`); // 7.31 (Block 116)
const { makeDialogAccessible } = await import(`./larder-a11y.js${VERSION_QUERY}`); // 7.14 (#347)
const { installAreas } = await import(`./larder-dashboard-areas.js${VERSION_QUERY}`); // 7.28 (#481)
const { installStart } = await import(`./larder-dashboard-start.js${VERSION_QUERY}`); // 7.28 (#481)
const { installRecipes } = await import(`./larder-dashboard-recipes.js${VERSION_QUERY}`); // 7.28 (#481)
const { installPlan } = await import(`./larder-dashboard-plan.js${VERSION_QUERY}`); // 7.28 (#481)
const { installStats } = await import(`./larder-dashboard-stats.js${VERSION_QUERY}`); // 7.28 (#481)
const { installData } = await import(`./larder-dashboard-data.js${VERSION_QUERY}`); // 7.28 (#481)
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
const { installDishes, dishesTexts } = await import(`./larder-dashboard-dishes.js${VERSION_QUERY}`); // 7.50 (Block 135)
const { installCore } = await import(`./larder-dashboard-core.js${VERSION_QUERY}`); // 7.51 (Block 136)
const { installShare, SHARE_PAGE } = await import(`./larder-dashboard-share.js${VERSION_QUERY}`); // 7.52 (Block 137)
const { holidayTexts, installHoliday } = await import(`./larder-dashboard-holiday.js${VERSION_QUERY}`); // 7.64 (Block 149)
const { installDaily } = await import(`./larder-dashboard-daily.js${VERSION_QUERY}`); // 7.63 (Block 148)
const { installCookhelp } = await import(`./larder-dashboard-cookhelp.js${VERSION_QUERY}`); // 7.62 (Block 147)
const { installTrolley } = await import(`./larder-dashboard-trolley.js${VERSION_QUERY}`); // 7.61 (Block 146)
const { installChoices } = await import(`./larder-dashboard-choices.js${VERSION_QUERY}`); // 7.59 (Block 144)
const { installLending, lendingTexts } = await import(`./larder-dashboard-lending.js${VERSION_QUERY}`); // 7.60 (Block 145)
const { inplaceTexts, installInplace } = await import(`./larder-dashboard-inplace.js${VERSION_QUERY}`); // 7.55 (Block 140)
const { installView, viewOptions, viewTexts } = await import(`./larder-dashboard-view.js${VERSION_QUERY}`); // 7.54 (Block 139)
const { installVariants } = await import(`./larder-dashboard-variants.js${VERSION_QUERY}`); // 7.51 (Block 136)
const { installRecipes2, recipes2Texts } = await import(`./larder-dashboard-recipes2.js${VERSION_QUERY}`); // 7.9 (Block 94)
const { installMealie, mealieTexts } = await import(`./larder-dashboard-mealie.js${VERSION_QUERY}`); // 7.10 (Block 95)
const { installOffline } = await import(`./larder-dashboard-offline.js${VERSION_QUERY}`); // 7.32 (#484)
const { installOffers } = await import(`./larder-dashboard-offers.js${VERSION_QUERY}`); // 7.11 (Block 96)
const { installRescue } = await import(`./larder-dashboard-rescue.js${VERSION_QUERY}`); // 7.12 (Block 97)
const { installWeights } = await import(`./larder-dashboard-weights.js${VERSION_QUERY}`); // 7.15 (Block 100)

const DOMAIN = "larder";
const STORAGE_KEY = `${DOMAIN}.dashboard`;
const OLD_STORAGE_KEY = `${DOMAIN}.experimental`; // up to 5.9: taken over once, then removed (6.0)

const { TEXTS } = await import(`./larder-dashboard-strings.js${VERSION_QUERY}`);
export { TEXTS };

const { foodIcon, leisureIcon } = await import(`./larder-icons.js${VERSION_QUERY}`);
/** 6.29.1: the icon of the table row if there is one, else that of the category. */
export function iconOf(row) {
  if (row && row.content && row.kind !== "voucher" && isLeisureArea(row.areaId)) return leisureIcon(row.content, row.areaName); // 7.60.1
  const food = row && row.content && !["household", "medicine", "voucher"].includes(row.kind) ? foodIcon(row.content, row.food) : null;
  return food || CATEGORY_ICONS[row && row.category] || CATEGORY_ICONS.other;
}

export const CATEGORY_ICONS = {
  fish: "🐟",
  raw_meat: "🥩",
  deli: "🥓",
  plant: "🌱",
  condiment: "🧂",
  drink: "🥤",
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
    const lent = (text && text.attributes && text.attributes.lent) || null; // 7.60 (#514): away – no date that matters here
    const days = isValid(date) && !lent ? daysUntil(date.state, now) : null;
    // 7.60.1: what is in "Genuss / Hobby" is no food – its names must not end up as bacon or chocolate
    const leisure = isLeisureArea(dev.areaId) && !(text && text.attributes && text.attributes.kind === "voucher");
    const category = !content ? "empty" : leisure ? "other" : (text.attributes && text.attributes.category) || "other";
    const unit = { grams: "g", milliliters: "ml" }[(states[dev.entities.select] || {}).state] || null;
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
    return { dev, id: dev.deviceId, ...(lent ? { lent } : {}), name: dev.name, content, food: (content && !leisure && attrs.food) || null, days, unit, count: Number((states[dev.entities.number] || {}).state) || 1, value: kind === "voucher" && attrs.value !== undefined ? Number(attrs.value) : null, soon: soonDaysOf(date), category, areaId: dev.areaId, areaName: dev.areaName, compartment, kcal, nutriScore: attrs.nutri_score || null, allergens: Array.isArray(attrs.allergen_warning) ? attrs.allergen_warning : [], kind, opened: attrs.opened || null, openedRest: !attrs.opened && !!attrs.opened_rest, frozen, useBy, pastOk: (date && date.attributes && date.attributes.past_ok) || null, thawed, filledAt, size: (text && text.attributes && (content ? text.attributes.size : text.attributes.size_fixed)) || null };
  });
}

/** The side of the dashboard an entry or product belongs to; 7.24 (#103): pet supplies have their own when switched on. */
function sideOf(item) {
  return isPet(item) ? "pets" : scopeOfKind(item.kind);
}

/** "3×" – or, for packs kept in grams or millilitres, "185,6 g"; several entries added up ("2× + 185,6 g"). */
export function countText(rows, lang = "en") {
  const comma = /^(de|fr|nl)/.test(lang);
  const sum = (unit) => rows.filter((r) => (r.unit || null) === unit).reduce((n, r) => n + (r.count || 1), 0);
  return [rows.some((r) => !r.unit) ? `${sum(null)}×` : null, ...["g", "ml"].map((u) => (rows.some((r) => r.unit === u) ? fmtAmount(sum(u), u, comma) : null))].filter(Boolean).join(" + ");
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

function daysLabel(t, days, frozen = false, useBy = false, pastOk = null) {
  if (days === null) return "";
  // 6.25 (#250): a use-by date – after it there is no "still good", only: do not eat any more
  if (useBy && !frozen) return days < 0 ? t.useByPast : t.useBy(days === 0 ? t.today : t.daysLong(days));
  // 6.7 (#198): "morgen", "in 3 Tagen", "seit gestern abgelaufen" instead of "1 T" / "abgelaufen (1 T)"
  if (days < 0 && frozen) return `${t.qualityPast} (${t.sinceLong(-days)})`; // 5.8: frozen – quality, not safety
  if (days < 0 && pastOk) return t.bestBeforePast(t.sinceLong(-days)); // 7.33 (#486): closed, often still good
  if (days < 0) return t.expiredLong(t.sinceLong(-days));
  if (days === 0) return t.today;
  return t.daysLong(days);
}

function dayClass(row) {
  if (row.content === "" || row.days === null) return "";
  if (row.days < 0) return row.frozen || row.pastOk ? "soon" : "expired";
  if (row.days <= (row.soon ?? SOON_DAYS)) return "soon";
  return "";
}

/** "12.11." / "Nov 12" for an ISO date (opened since …). */
function fmtShort(iso, lang) {
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString(lang, lang.startsWith("de") ? { day: "2-digit", month: "2-digit" } : { month: "short", day: "numeric" });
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
      recipeSort: ["newest", "name", "fit", "rating", "cooked", "longago", "work"].includes(raw.recipeSort) ? raw.recipeSort : "newest",
      recipePeriod: RECIPE_PERIODS.includes(raw.recipePeriod) ? raw.recipePeriod : "default",
      recipeServings: Number.isInteger(raw.recipeServings) && raw.recipeServings >= 0 && raw.recipeServings <= 12 ? raw.recipeServings : 0,
      labelLayout: LABEL_LAYOUTS[raw.labelLayout] ? raw.labelLayout : "3x8",
      labelDesign: raw.labelDesign === "vintage" ? "handwritten" : LABEL_DESIGNS.includes(raw.labelDesign) ? raw.labelDesign : "plain",
      labelParts: raw.labelParts && typeof raw.labelParts === "object" ? raw.labelParts : { qr: true, name: true, content: false },
      labelLook: raw.labelLook && typeof raw.labelLook === "object" ? raw.labelLook : { color: "black", inverted: false, logo: false },
      itemArea: raw.itemArea && typeof raw.itemArea === "object" ? raw.itemArea : {},
      scope: ["household", "pharmacy", "voucher", "pets"].includes(raw.scope) ? raw.scope : "food",
      dataCareSeen: typeof raw.dataCareSeen === "string" ? raw.dataCareSeen : "", // 4.12: month the data care box was dismissed
      shareWay: raw.shareWay === "text" ? "text" : "code", // 7.52 (#506)
      coreSensor: typeof raw.coreSensor === "string" ? raw.coreSensor : "", // 7.51 (#505)
      tin: raw.tin && typeof raw.tin === "object" ? raw.tin : null,
      amounts: raw.amounts === "decimals" ? "decimals" : "fractions", // 7.8 (#397)
      ...viewOptions(raw), // 7.54 (#508)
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

const NOTICE_MS = 6000; // 7.53 (#507)
const NOTICE_OLD_MS = 2500; // 7.58 (#512): after that a tap elsewhere closes it, so it never covers a button for long
const canHover = () => typeof matchMedia === "function" && matchMedia("(hover: hover)").matches; // a finger leaves :hover behind
const NOTICE_ACTION_MS = 12000; // time enough for "Undo"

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
      <div class="notice" role="status" aria-live="polite" hidden></div>
      <div class="labelbar" role="status" hidden></div>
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
    this._labelBar = this.shadowRoot.querySelector(".labelbar"); // 7.44 (#268)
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
    this._classic.isFreezer = (areaId) => this.isFreezerArea(areaId); // 7.48 (#502)
    this._classic.addEventListener("larder-transfer", (ev) => this.openTransferDialog(ev.detail.deviceId));
    this._classic.addEventListener("larder-lend", (ev) => {
      const row = this._rows().find((r) => r.id === ev.detail.deviceId);
      if (row) this.openLend({ kind: "container", device_id: row.id, name: row.name, content: row.content, ...row.lent }); // 7.60 (#514)
    });
    this._classic.addEventListener("larder-move", (ev) => this.openMoveDialog(ev.detail.deviceId));
    this._classic.addEventListener("larder-open-pack", (ev) => this.openOpenDialog(ev.detail.deviceId));
    this._classic.addEventListener("larder-take-amount", (ev) => this.openTakeAmount(ev.detail.deviceId)); // 7.25 (#470)
    this._classic.addEventListener("larder-label-print", (ev) => this.printLabel(ev.detail.deviceId)); // 7.44 (#268)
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
    this.shadowRoot.addEventListener("click", (ev) => {
      if (!this._notice || this._notice.hidden || Date.now() - (this._noticeAt || 0) < NOTICE_OLD_MS || ev.composedPath().includes(this._notice)) return;
      this._notice.hidden = true;
    }, true);
    // 6.11.2: every dialog gets a ✕ in the top right corner that stays visible while a long dialog scrolls
    let shown = null;
    const addClose = () => {
      // 7.58 (#512): another dialog starts at its top, not where the one before was scrolled to
      const head = this._form.querySelector("h2");
      const title = head ? head.textContent : null;
      if (title !== shown) this._form.scrollTop = 0;
      shown = title;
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
    if (this.labelPrintOn()) this.labelPrintSync(); // 7.44 (#268)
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
    if (this._labelSub) this.labelPrintSync(); // 7.44 (#268)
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
    if (hassChanged(prev, hass, this._hassMemo) || (prev && prev.connected !== hass.connected && this._view === "shopping")) this._update();
    this.shopWaitingTick(); // 7.32 (#484): ticks that wait for a connection
    if (first) {
      mark("shown");
      if (this.watchCooking) this.watchCooking(); // 7.1 (#351): a cooking mode started elsewhere
      this._loadWaves(FIRST_LOADS);
      this._handleViewParam();
      this._subscribeScans();
    }
  }

  /**
   * 7.36 (#491): Home Assistant answers one request after the other. What the page needs to look right goes first, then
   * what it adds, at last what takes long or is rarely wanted – instead of all at once and everything waiting for all.
   */
  _loadWaves(waves) {
    const wave = (names) => new Promise((done) => {
      const limit = setTimeout(done, WAVE_MS); // one that hangs does not hold up the rest
      Promise.allSettled(names.map((name) => this[name] && this[name]())).then(() => {
        clearTimeout(limit);
        done();
      });
    });
    return untilDone(async () => {
      for (const names of waves) await wave(names);
    });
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
      if (isAdmin(hass)) this.openVessel({ code: cc }); // 7.48 (#502)
      else this.showNotice(texts(hass).adminOnly(cc));
      return;
    }
    hass.callWS({ type: `${DOMAIN}/report_scan`, cc }).catch(() => {});
    const row = this._rows().find((r) => r.id === deviceId);
    if (row && !this.scannedLent(row)) this.openContainer(row);
  }

  /** Short notice above the navigation (tapping closes it). */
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
    // 7.53 (#507): floats above the navigation (always in view, the page does not jump) and goes away by itself;
    // it stays while it is touched or a button in it has the focus
    clearTimeout(this._noticeTimer);
    const later = (ms) => {
      this._noticeTimer = setTimeout(() => {
        if ((canHover() && this._notice.matches(":hover")) || this._notice.contains(this.shadowRoot.activeElement)) later(3000);
        else this._notice.hidden = true;
      }, ms);
      if (this._noticeTimer && this._noticeTimer.unref) this._noticeTimer.unref(); // tests under Node
    };
    this._noticeAt = Date.now();
    if (text) later(action ? NOTICE_ACTION_MS : NOTICE_MS + String(text).length * 40);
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
        if (!id || this._scan || this._selecting || !this.isConnected || this._classic._capture) return; // series scan only selects; 7.48: a dialog waits for a tag
        const row = this._rows().find((r) => r.id === id);
        if (!row) return;
        if (this._view !== "containers") this.setView("containers");
        if (!this.scannedLent(row)) this.openContainer(row);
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
    if (params.get("share")) {
      // 7.52 (#506): "Open in Larder" on the page of a shared recipe
      const share = params.get("share");
      window.history.replaceState(null, "", window.location.pathname);
      if (this.openSharedRecipe) this.openSharedRecipe(`${SHARE_PAGE}#${share}`);
      return;
    }
    if (!view && !open && !add && !cc && !problem && !place && !assignTag && !params.has("recipes")) return;
    window.history.replaceState(null, "", window.location.pathname);
    const openRecipe = view === "recipes" ? params.get("recipe") : null; // 7.9 (#401): the QR code of a printed recipe
    if (openRecipe) this._recipeTab = "recipes";
    if (params.has("recipes")) this.setView("recipes");
    else if (view === "temperature") this.openTemperatureLink(); // 7.40 (#188): from the push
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
      if (isAdmin(this._hass)) this.openVessel({ code: add });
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
    if (view !== this._view) {
      // 7.58 (#512): an old search or filter must not make a page look empty the next time
      if (this._view === "more") {
        this._moreQuery = "";
        if (this._moreInput) this._moreInput.value = "";
      }
      if (this._view === "stock") this._stockQuery = "";
    }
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
    if (view === "recipes") {
      this.loadPlans();
      if (!this._recipes) this.loadRecipes(); // 7.36: opened before its turn
    }
    if (view === "start") this._loadWaves(START_LOADS);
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
    this.showPeople(deviceId); // 7.45 (#53)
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
    else if (row.lent) this.openLentRow(row);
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
      rows.map((r) => [r.id, r.name, r.content, r.days, r.category, r.areaId, r.areaName, r.compartment, r.kcal, r.allergens, r.kind, r.opened, r.openedRest, r.count, r.unit, r.thawed]),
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
      this._view === "start" ? [(this.readDraft() || {}).at, this._month, this._putAwayOpen, this._batteries, this._tidy && [this._tidy.due, this._tidy.open]] : null,
      this._view === "recipes" ? this._recipeTab : null,
      this._view === "kitchen" ? this.kitchenSig() : null,
      this._cooking ? this.cookedTitles() : null,
      this._urgentAll || false,
      this._onlyLacking || false,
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
    if (!["start", "kitchen"].includes(this._view)) {
      const cooking = this.cookResume(kitchenTexts(hass).resume); // 7.54 (#508): back into the cooking mode from every page
      if (cooking) this._main.prepend(cooking);
    }
    if (this._view === "estimates") this._classicShow = "estimates";
    if (GROUP_VIEWS.includes(this._view) && this._view !== "containers") this._main.prepend(this._groupBar());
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
  _moreItems(all = false) {
    const hass = this._hass;
    const t = texts(hass);
    const admin = all || isAdmin(hass); // `all` (7.63, #517): what an administrator would see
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
        ["menu-appliances", applianceTexts(hass).menu, this.feature("appliances"), () => this.openAppliances()], // 7.34 (Block 119)
        ["menu-lent", lendingTexts(hass).menu, true, () => this.openLent()], // 7.60 (#514)
        ["menu-holiday", holidayTexts(hass).menu, true, () => this.openHoliday()], // 7.64 (#518)
        ["menu-pets", petFoodTexts(hass).menu, petsOn(), () => this.openPets()], // 7.42 (#496)
      ]],
      ["overview", [
        ["menu-stock", `🗃️ ${this.stockTitle()}`, true, () => this.setView("stock")],
        ["menu-stats", `📊 ${t.menuStats}`, true, () => this.setView("stats")],
        ["menu-journal", journalTexts(hass).menu, true, () => this.openJournal()], // 6.16 (#262)
        ["menu-people", peopleTexts(hass).menu, this.peopleOn(), () => this.openPeople()], // 7.45 (#53)
        ["menu-freezer", t.menuFreezer, this._homeRows().some((r) => r.frozen && r.content), () => this.openFreezer()],
        ["menu-rescue", t.rescueMenu, true, () => this.openRescue()],
        ["menu-supply", st.menu, this._supplyCheck !== false, () => this.setView("supply")],
        ["menu-datacare", dataCareTexts(hass).menu, true, () => {
          this._dataGaps = null;
          this.openDataCare();
        }],
      ]],
      // 7.49 (#501): what is set up once, together – not between the things of every day
      ["setup", [
        ["menu-label-print", labelPrintTexts(hass).menu, admin && this.labelPrintOn(), () => this.openLabelPrint()], // 7.44 (#268)
        ["menu-how", `💡 ${itemTexts(hass).howTitle}`, true, () => this.openHowItWorks()], // 7.58 (#512)
        ["menu-start-setup", viewTexts(hass).startSetup, true, () => this.openStartSetup()], // 7.58 (#512): it stands far down on the start page
        ["menu-quick", togetherTexts(hass).quickMenu, true, () => this.openQuickAccess()], // 6.20 (#303)
        ["menu-notify", simpleTexts(hass).menu, true, () => this.openNotifySetup()], // 6.28 (#321)
        ["menu-voice", voiceTexts(hass).menu, true, () => this.openVoiceSetup()], // 7.0 (#348)
        ["menu-kitchen", kitchenTexts(hass).menuKitchen, true, () => this.setView("kitchen")], // 7.1 (#55)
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
        ["menu-barcodes", barcodeTexts(hass).menu, admin, () => this.openBarcodes()], // 7.31 (#477)
        ["menu-equipment", cooking2Texts(hass).equipment, admin && this.feature("recipes"), () => this.openEquipmentDialog()], // 7.49 (#503)
        ["menu-swap", inplaceTexts(hass).swapMenu, admin && this.feature("recipes"), () => this.openSubstitutes(null)], // 7.55 (#509)
        ["menu-fields", fieldTexts(hass).menu, admin, () => this.openFields()], // 7.38 (#267)
        ["menu-estimates", `🧠 ${t.menuEstimates}`, admin, () => this.setView("estimates"), t.menuEstimatesSub],
        ["menu-diagnosis", diagnosisTexts(hass).menu, admin, () => this.openDiagnosis()], // 7.30 (#475)
        ["menu-settings", `⚙ ${t.menuSettings}`, admin, () => navigate(`/config/integrations/integration/${DOMAIN}`)],
      ]],
      ["takeover", [
        // 6.7 (#201): one icon per entry (no second 📥, 📋 or 🛟)
        ["menu-grocy", `🔄 ${t.grocyMenu}`, admin, () => this.openGrocyImport()],
        ["menu-recipe-import", `📚 ${mealieTexts(this._hass).importMenu}`, admin && this.feature("recipes"), () => this.openRecipeImport(), mealieTexts(this._hass).importSub], // 7.10 (#376)
      ]],
    ];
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
    tile.append(el("span", "sub", [(asPack || row.kind === "medicine") && (row.unit || row.count > 1) ? countText([row], this._lang()) : null, row.size ? `${row.name} (${row.size})` : row.name, showArea ? row.areaName : null].filter(Boolean).join(" · ")));
    // 6.7 (#204): the compartment marked, so it does not read like a category
    if (row.compartment) tile.append(el("span", "sub place", `📍 ${row.compartment}`));
    if (!empty && row.days !== null) tile.append(el("span", `badge ${dayClass(row)}`, daysLabel(t, row.days, row.frozen, row.useBy, row.pastOk)));
    if (row.lent) tile.append(el("span", "badge lent", this.lentAt(row.lent)));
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
    text.append(el("span", "sub", [row.lent ? this.lentAt(row.lent) : null, row.name, row.opened ? t.openedSince(fmtShort(row.opened, this._lang())) : row.openedRest ? t.openedRest : null, row.value ? money(row.value, this._lang().startsWith("de")) : null, row.areaName || row.compartment ? `📍 ${[row.areaName, row.compartment].filter(Boolean).join(" · ")}` : null, row.size, !empty && row.kcal ? t.kcal(row.kcal, this._lang()) : null, !empty && row.allergens.length ? `⚠ ${row.allergens.join(", ")}` : null].filter(Boolean).join(" · ")));
    btn.append(el("span", "ico", iconOf(row)), text);
    if (!empty && row.days !== null) btn.append(el("span", `badge ${dayClass(row)}`, daysLabel(t, row.days, row.frozen, row.useBy, row.pastOk)));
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
    if (await this.openSharedRecipe(code)) return true; // 7.52 (#506): the QR code of a recipe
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
      if (isAdmin(hass)) this.openVessel({ code: code.trim() });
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
      const missing = this._homeRows().filter((r) => r.content !== "" && !scan.scanned.has(r.id));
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
    // 6.9.1 (#240): move several entries – empty or filled – to another area and compartment; 7.56 (#510): for everyone
    button("move-selected", `📍 ${t.moveSelected}`, () => this.openMovePlaces([...this._selected]), { disabled: !chosen.some((r) => this._canMove(r)) });
    button("labels-selected", `🖨 ${t.selectLabels}`, () => this.openLabelDialog([...this._selected]), { disabled: !chosen.length });
    button("select-done", t.selectDone, () => this.stopSelecting(), { primary: true });
    return bar;
  }

  /** 6.9.1 (#240): area and compartment for several entries at once, without filling or emptying them. */
  _canMove(row) {
    return isAdmin(this._hass) || row.kind !== "voucher"; // a voucher has no place that Larder may set for others
  }

  openMovePlaces(ids) {
    const hass = this._hass;
    const t = texts(hass);
    const rows = this._rows().filter((r) => ids.includes(r.id) && this._canMove(r));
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
          if (!isAdmin(hass)) {
            // only administrators may change a device in Home Assistant, so Larder moves it (the whole entry)
            if ((row.areaId || "") !== area.value || (row.compartment || "") !== comp) {
              await hass.callWS({ type: `${DOMAIN}/pack_move`, device_id: row.id, count: 9999, area_id: area.value || null, compartment: comp });
            }
            continue;
          }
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
    else if (problem === "nodate") rows = rows.filter((r) => r.content !== "" && r.days === null && !r.lent);
    else if (problem === "longexpired") rows = rows.filter((r) => r.content !== "" && r.days !== null && r.days <= -7);
    const q = (this._query || "").trim().toLowerCase();
    if (q) rows = rows.filter((r) => [r.name, r.content, r.areaName || "", r.compartment || ""].some((v) => v.toLowerCase().includes(q)) || this.fieldHit(r.content, q));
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
        this._fieldsForSearch(input);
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
    const rows = this._containerRows(allRows);
    const vt = viewTexts(this._hass);
    const frag = document.createDocumentFragment();
    frag.append(this._scopeSwitch(t));

    // 7.54 (#508): the list first – how it is shown folds into one line that names what is active
    const sorts = [["date", t.sortDate], ["area", t.sortArea], ["place", t.sortPlace], ["name", t.sortName], ["category", t.sortCategory]];
    const bar = el("div", "bar");
    bar.append(
      this._select(
        sorts,
        this._opts.sort,
        (value) => {
          this._opts.sort = value;
          saveOptions(this._opts);
          this._sig = "";
          this._update();
        },
        t.sort,
      ),
    );
    if (this._selecting && isAdmin(this._hass)) {
      const scan = el("button", this._scan ? "on" : "", this._scan ? `⏹ ${t.scanStop}` : `📡 ${t.scanStart}`);
      scan.type = "button";
      scan.dataset.role = "scan";
      scan.addEventListener("click", () => (this._scan ? this.stopScan() : this.startScan()));
      const row = el("div", "bar");
      row.append(scan);
      frag.append(row);
    }
    const search = this._searchRow(t, allRows);
    const state = search.querySelector('[data-role="state"]');
    if (!this._selecting) {
      const select = el("button", "", `☑ ${t.selectStart}`);
      select.type = "button";
      select.dataset.role = "select";
      select.setAttribute("aria-label", t.selectStart);
      select.title = t.selectStart;
      select.addEventListener("click", () => this.startSelecting());
      bar.append(state, this._modeButton(t), select);
      const add = this._addButton(t);
      if (add) search.append(add);
    } else bar.append(state);

    const voucherStats = this._opts.scope === "voucher" ? this._voucherStatsBox() : null;
    if (voucherStats) frag.append(voucherStats);
    if (this._scan) frag.append(this._scanPanel(t));
    if (this._inventory && this._selecting) frag.append(this._inventoryPanel(t));
    const chips = this._chips(t, allRows);
    if (chips) frag.append(chips);
    frag.append(search);

    const active = [sorts.find(([key]) => key === this._opts.sort)[1], t.viewNow[this._opts.mode], this._filter.state ? state.selectedOptions[0].textContent : null].filter(Boolean);
    const fold = this.foldNode("view", `⚙ ${active.join(" · ")}`, `viewfold${this._filter.state ? " filtered" : ""}`);
    fold.firstElementChild.setAttribute("aria-label", `${vt.view}: ${active.join(", ")}`);
    fold.append(this._groupBar(), bar);
    const free = this._opts.scope !== "food" ? null : this._freeLine(); // free containers belong to food
    if (free) fold.append(free);
    const soonLink = this.settingsLink("dates"); // 7.55 (#509)
    if (soonLink) fold.append(soonLink);
    const viewrow = el("div", "viewrow");
    viewrow.append(fold);
    // 6.29 (#328): the stock (all packs by product, minimum, prices) is a view of this page
    if (["food", "household", "pets"].includes(this._opts.scope)) {
      const toStock = el("button", "", `🗃️ ${this.stockTitle()}`);
      toStock.type = "button";
      toStock.dataset.role = "to-stock";
      toStock.addEventListener("click", () => this.setView("stock"));
      viewrow.append(toStock);
    }
    frag.append(viewrow);
    this._countEl = el("p", "count", this._countText(t, rows.length, allRows.length));
    frag.append(this._countEl);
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

  _closeDialog() {
    this.draftClosed(); // 7.47.1
    if (this._classic.cancelCapture) this._classic.cancelCapture("vessel"); // 7.48 (#502)
    this._overlay.hidden = true;
    this._editing = null;
    if (this._photoCheck) this._photoCheck.free(); // 7.21 (#443): the photo of the shopping is not kept
    this._photoCheck = null;
  }
}

// 7.28: first, the parts below may extend these methods
installAreas(LarderDashboard, { DOMAIN, STORAGE_ICONS, el, isAdmin, isLarderLabel, isScopeLabel, leisureInfo, texts });
installStart(LarderDashboard, { viewTexts, CATEGORY_ICONS, DOMAIN, SOON_DAYS, START_OPEN_BOXES, dayClass, daysLabel, el, fmtShort, isAdmin, isSoon, kitchenTexts, listAreas, money, navigate, putAwayTexts, saveOptions, sideOf, sortRows, texts, todoLists });
installRecipes(LarderDashboard, { inplaceTexts, viewTexts, DIET_ICONS, DIET_KEYS, DOMAIN, PHOTO_MAX_FILES, RECIPE_PERIODS, balanceTexts, cooking2Texts, dietsOf, dishesTexts, el, fmtAmount, isAdmin, kitchenTexts, listAreas, money, petsOn, preparePhoto, recipeBookTexts, recipeServiceData, recipes2Texts, saveOptions, seasonTexts, sectionOf, setOwnSections, setPets, texts });
installPlan(LarderDashboard, { inplaceTexts, DOMAIN, el, isAdmin, money, scopeOfKind, sortRows, texts });
installStats(LarderDashboard, { DOMAIN, balanceTexts, el, petTexts, petsOn, seasonTexts });
installData(LarderDashboard, { DOMAIN, LABEL_DESIGNS, LABEL_LAYOUTS, el, isAdmin, saveOptions, texts });
installItems(LarderDashboard, { viewTexts, sideOf, petsOn, petTexts, isPet, el, isAdmin, listAreas, todoLists, scopeOfKind, isLeisureArea, DOMAIN, attachCompartmentChips, knownCompartments, rememberCompartment, attachPlaceSuggestion, preparePhoto });
installCook(LarderDashboard, { el, isAdmin, DOMAIN });
installSupply(LarderDashboard, { el, DOMAIN });
installDataCare(LarderDashboard, { el, DOMAIN, listAreas });
installSearch(LarderDashboard, { el, DOMAIN, countText });
installHistory(LarderDashboard, { el, DOMAIN, money });
installPutAway(LarderDashboard, { el, DOMAIN, listAreas, isLeisureArea, attachCompartmentChips, knownCompartments });
installJournal(LarderDashboard, { el, DOMAIN, isAdmin });
installBalance(LarderDashboard, { el, DOMAIN, money, sectionNames });
installCommunity(LarderDashboard, { el, DOMAIN, isAdmin });
installTogether(LarderDashboard, { viewTexts, el, DOMAIN, isAdmin });
installBatteries(LarderDashboard, { el, DOMAIN });
installPictures(LarderDashboard, { el, DOMAIN });
installSafety(LarderDashboard, { el, DOMAIN, daysLabel: (t, row) => daysLabel(t, row.days, row.frozen, row.useBy, row.pastOk), texts });
installPets(LarderDashboard, { el, DOMAIN });
installCalories(LarderDashboard, { el });
installReasons(LarderDashboard, { el, DOMAIN });
installMixes(LarderDashboard, { el, DOMAIN, isAdmin });
installPhotoCheck(LarderDashboard, { el, DOMAIN, isAdmin });
installGroups(LarderDashboard, { el, DOMAIN, isAdmin });
installTranslate(LarderDashboard, { el, DOMAIN, isAdmin });
installTidy(LarderDashboard, { el, DOMAIN });
installDiagnosis(LarderDashboard, { el });
installBarcodes(LarderDashboard, { el, DOMAIN, isAdmin });
installFields(LarderDashboard, { el, DOMAIN, isAdmin }); // 7.38 (#267)
installPortion(LarderDashboard, { el, DOMAIN, isAdmin }); // 7.39.1
installTemperature(LarderDashboard, { el, DOMAIN }); // 7.40 (#188)
installPrices(LarderDashboard, { el, DOMAIN }); // 7.41 (#495)
installPetFood(LarderDashboard, { el, DOMAIN, petsOn, isPet, preparePhoto }); // 7.42 (#496)
installAppliances(LarderDashboard, { el, DOMAIN, listAreas }); // 7.34 (Block 119)
installDraft(LarderDashboard, { el }); // 7.47.1
installVessel(LarderDashboard, { DOMAIN, el, listAreas, itemTexts, attachCompartmentChips, knownCompartments, rememberCompartment, attachPlaceSuggestion }); // 7.48 (#502)
installPeople(LarderDashboard, { el, DOMAIN }); // 7.45 (#53)
installLabelPrint(LarderDashboard, { el, DOMAIN }); // 7.44 (#268)
installClaims(LarderDashboard, { el, DOMAIN }); // 7.43 (#497)
installStocktake(LarderDashboard, { el, isAdmin, isLeisureArea, DOMAIN, iconOf });
installSimple(LarderDashboard, { el, DOMAIN, isAdmin });
installVoice(LarderDashboard, { el, isAdmin });
installKitchen(LarderDashboard, { el, DOMAIN, texts, scopeOfKind, daysLabel: (t, row) => daysLabel(t, row.days, row.frozen, row.useBy, row.pastOk) });
installDishes(LarderDashboard, { el, DOMAIN }); // 7.50 (#504)
installCore(LarderDashboard, { el, DOMAIN, saveOptions }); // 7.51 (#505)
installShare(LarderDashboard, { el, DOMAIN, saveOptions }); // 7.52 (#506)
installView(LarderDashboard, { el, DOMAIN, countText, texts, saveOptions, isSoon, sortRows, daysLabel: (t, row) => daysLabel(t, row.days, row.frozen, row.useBy, row.pastOk) }); // 7.54 (#508)
installInplace(LarderDashboard, { el, DOMAIN, navigate }); // 7.55 (#509)
installChoices(LarderDashboard, { el, DOMAIN, fmtAmount }); // 7.59 (#513)
installTrolley(LarderDashboard, { el, DOMAIN, navigate, listAreas, isLeisureArea, scopeOfKind, attachCompartmentChips, knownCompartments }); // 7.61 (#515)
installLending(LarderDashboard, { el, DOMAIN }); // 7.60 (#514)
installDaily(LarderDashboard, { el, DOMAIN }); // 7.63 (#517)
installHoliday(LarderDashboard, { el, DOMAIN }); // 7.64 (#518)
installCookhelp(LarderDashboard, { el, DOMAIN }); // 7.62 (#516)
installVariants(LarderDashboard, { el, DOMAIN, saveOptions }); // 7.51 (#505)
installOffline(LarderDashboard, { el, DOMAIN });
installShopping(LarderDashboard, { viewTexts, el, DOMAIN, todoLists, sectionNames, togetherTexts });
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
