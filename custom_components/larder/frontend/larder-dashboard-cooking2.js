/**
 * Larder dashboard (7.8, Block 93): cooking 2.
 *
 * #394 when a recipe was cooked (how often, last time, the history with who and servings, ⭐ and a photo of the plate
 * after cooking; sorting "most cooked" / "not cooked for long"). #395 kitchen equipment (the household's, what a recipe
 * needs, what is missing). #396 the ingredients a step of the cooking mode names. #397 amounts as fractions (½, 1½)
 * for pieces and spoons, decimals for g and ml – a setting. #403 pictures of areas (from Home Assistant) and photos
 * of compartments. `installCooking2` attaches the methods.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

export const EQUIPMENT = [
  "oven", "airfryer", "thermomix", "pressure_cooker", "microwave", "grill", "slow_cooker", "blender", "food_processor", "sous_vide",
];
const EQUIPMENT_ICONS = {
  oven: "♨️", airfryer: "🍟", thermomix: "🥣", pressure_cooker: "⏲️", microwave: "📡", grill: "🔥", slow_cooker: "🍲",
  blender: "🌀", food_processor: "⚙️", sous_vide: "🌡️",
};

const TEXT = {
  de: {
    cookedTimes: (n) => `🍳 ${n}× gekocht`,
    cookedLast: (ago) => `zuletzt ${ago}`,
    cookedNever: "noch nie gekocht",
    history: "Gekocht",
    historyBy: (by) => `von ${by}`,
    historyServings: (n) => `${n} Port.`,
    costTotal: (v, per, how) => `${how}${v}${per ? ` (${per} pro Portion)` : ""}`,
    costAtLeast: "mindestens ",
    costAbout: "ca. ",
    costAverage: (v, how) => `Bisher im Schnitt ${how}${v} pro Portion, nach dem wirklich Verbrauchten.`,
    plate: "📷 Foto vom Teller",
    plateSaved: "Foto vom Teller gespeichert.",
    plateFailed: "Das Foto ging nicht.",
    plateAlt: (date) => `Teller vom ${date}`,
    howWasIt: "Wie war's?",
    noteAdd: "📝 Notiz",
    noteRecipe: "Notiz zum Rezept",
    noteCooked: "Notiz fürs nächste Mal",
    noteHint: "z. B. weniger Salz, 10 Minuten länger",
    noteEdit: "Notiz ändern",
    noteSave: "Notiz speichern",
    noteSaved: "📝 Notiz gespeichert.",
    noteFailed: "Notiz konnte nicht gespeichert werden.",
    noteLast: (date, by) => `Letztes Mal (${[date, by].filter(Boolean).join(", ")})`,
    sortCooked: "Am häufigsten gekocht",
    sortLongAgo: "Lange nicht gekocht",
    equipment: "🔌 Küchengeräte",
    equipmentTitle: "🔌 Küchengeräte im Haushalt",
    equipmentIntro: "Hake an, was ihr habt. Rezepte, die etwas anderes brauchen, bekommen einen Hinweis und fallen aus „Woche füllen“ und den Ideen. Solange nichts angehakt ist, fällt nichts weg.",
    equipmentOwn: "Eigene (mit Komma)",
    equipmentHeat: "🔥 Vorheizen aus dem Kochmodus",
    equipmentHeatHint: "Wähle je Gerät ein Skript. Nennt ein Schritt Gerät und Temperatur, zeigt der Kochmodus „🔥 180 °C vorheizen“. Das Skript bekommt temperature, mode (fan, top_bottom, grill oder leer), equipment, recipe und step.",
    equipmentScript: (name) => `Skript für ${name}`,
    equipmentNoScript: "kein Skript",
    equipmentSaved: "Küchengeräte gespeichert.",
    equipmentFailed: "Das ging nicht.",
    equipmentNeeds: "Braucht",
    equipmentMissing: (names) => `⚠ Fehlt: ${names}`,
    equipmentField: "Küchengeräte (erkannt aus den Schritten, änderbar)",
    names: {
      oven: "Backofen", airfryer: "Heißluftfritteuse", thermomix: "Thermomix", pressure_cooker: "Schnellkochtopf",
      microwave: "Mikrowelle", grill: "Grill", slow_cooker: "Slow Cooker", blender: "Mixer/Pürierstab",
      food_processor: "Küchenmaschine", sous_vide: "Sous-vide",
    },
    stepIngredients: "Zutaten in diesem Schritt",
    amounts: "Mengen",
    amountsFractions: "½ Brüche",
    amountsDecimals: "0,5 Dezimal",
    save: "Speichern",
    cancel: "Abbrechen",
    placePhoto: "📷 Foto vom Fach",
    placePhotoChange: "📷 Foto ändern",
    placePhotoRemove: "Foto entfernen",
    placePhotoSaved: "Foto gespeichert.",
    placePhotoFailed: "Das Foto ging nicht.",
    placeAlt: (name) => `Foto: ${name}`,
    areaPhotoHint: "Das Bild eines Bereichs setzt du in Home Assistant: Einstellungen → Bereiche → Bereich bearbeiten.",
  },
  en: {
    cookedTimes: (n) => `🍳 cooked ${n}×`,
    cookedLast: (ago) => `last ${ago}`,
    cookedNever: "never cooked",
    history: "Cooked",
    historyBy: (by) => `by ${by}`,
    historyServings: (n) => `${n} serv.`,
    costTotal: (v, per, how) => `${how}${v}${per ? ` (${per} per serving)` : ""}`,
    costAtLeast: "at least ",
    costAbout: "about ",
    costAverage: (v, how) => `So far ${how}${v} per serving on average, by what was really used.`,
    plate: "📷 Photo of the plate",
    plateSaved: "Photo of the plate saved.",
    plateFailed: "The photo did not work.",
    plateAlt: (date) => `Plate of ${date}`,
    howWasIt: "How was it?",
    noteAdd: "📝 Note",
    noteRecipe: "Note on the recipe",
    noteCooked: "Note for next time",
    noteHint: "e.g. less salt, 10 minutes longer",
    noteEdit: "Edit the note",
    noteSave: "Save note",
    noteSaved: "📝 Note saved.",
    noteFailed: "The note could not be saved.",
    noteLast: (date, by) => `Last time (${[date, by].filter(Boolean).join(", ")})`,
    sortCooked: "Most cooked",
    sortLongAgo: "Not cooked for long",
    equipment: "🔌 Equipment",
    equipmentTitle: "🔌 Kitchen equipment of the household",
    equipmentIntro: "Tick what you have. Recipes needing something else get a hint and are left out of Fill the week and the ideas. As long as nothing is ticked, nothing is left out.",
    equipmentOwn: "Own ones (with commas)",
    equipmentHeat: "🔥 Preheat from the cooking mode",
    equipmentHeatHint: "Choose a script per device. When a step names the device and a temperature, the cooking mode shows “🔥 Preheat 180 °C”. The script gets temperature, mode (fan, top_bottom, grill or empty), equipment, recipe and step.",
    equipmentScript: (name) => `Script for ${name}`,
    equipmentNoScript: "no script",
    equipmentSaved: "Equipment saved.",
    equipmentFailed: "That did not work.",
    equipmentNeeds: "Needs",
    equipmentMissing: (names) => `⚠ Missing: ${names}`,
    equipmentField: "Kitchen equipment (recognised from the steps, can be changed)",
    names: {
      oven: "Oven", airfryer: "Air fryer", thermomix: "Thermomix", pressure_cooker: "Pressure cooker",
      microwave: "Microwave", grill: "Grill", slow_cooker: "Slow cooker", blender: "Blender",
      food_processor: "Food processor", sous_vide: "Sous-vide",
    },
    stepIngredients: "Ingredients in this step",
    amounts: "Amounts",
    amountsFractions: "½ fractions",
    amountsDecimals: "0.5 decimals",
    save: "Save",
    cancel: "Cancel",
    placePhoto: "📷 Photo of the compartment",
    placePhotoChange: "📷 Change photo",
    placePhotoRemove: "Remove photo",
    placePhotoSaved: "Photo saved.",
    placePhotoFailed: "The photo did not work.",
    placeAlt: (name) => `Photo: ${name}`,
    areaPhotoHint: "The picture of an area is set in Home Assistant: Settings → Areas → edit the area.",
  },
  fr: {
    cookedTimes: (n) => `🍳 cuisiné ${n}×`,
    cookedLast: (ago) => `dernière fois ${ago}`,
    cookedNever: "jamais cuisiné",
    history: "Cuisiné",
    historyBy: (by) => `par ${by}`,
    historyServings: (n) => `${n} port.`,
    costTotal: (v, per, how) => `${how}${v}${per ? ` (${per} par portion)` : ""}`,
    costAtLeast: "au moins ",
    costAbout: "environ ",
    costAverage: (v, how) => `Jusqu'ici ${how}${v} par portion en moyenne, selon ce qui a vraiment été utilisé.`,
    plate: "📷 Photo de l'assiette",
    plateSaved: "Photo de l'assiette enregistrée.",
    plateFailed: "La photo n'a pas fonctionné.",
    plateAlt: (date) => `Assiette du ${date}`,
    howWasIt: "C'était comment ?",
    noteAdd: "📝 Note",
    noteRecipe: "Note sur la recette",
    noteCooked: "Note pour la prochaine fois",
    noteHint: "p. ex. moins de sel, 10 minutes de plus",
    noteEdit: "Modifier la note",
    noteSave: "Enregistrer la note",
    noteSaved: "📝 Note enregistrée.",
    noteFailed: "La note n'a pas pu être enregistrée.",
    noteLast: (date, by) => `La dernière fois (${[date, by].filter(Boolean).join(", ")})`,
    sortCooked: "Les plus cuisinées",
    sortLongAgo: "Pas cuisinées depuis longtemps",
    equipment: "🔌 Appareils",
    equipmentTitle: "🔌 Appareils de cuisine du foyer",
    equipmentIntro: "Cochez ce que vous avez. Les recettes qui demandent autre chose sont signalées et écartées.",
    equipmentOwn: "Les vôtres (séparés par des virgules)",
    equipmentHeat: "🔥 Préchauffer depuis le mode cuisine",
    equipmentHeatHint: "Choisissez un script par appareil. Si une étape nomme l'appareil et une température, le mode cuisine affiche « 🔥 Préchauffer à 180 °C ». Le script reçoit temperature, mode (fan, top_bottom, grill ou vide), equipment, recipe et step.",
    equipmentScript: (name) => `Script pour ${name}`,
    equipmentNoScript: "aucun script",
    equipmentSaved: "Appareils enregistrés.",
    equipmentFailed: "Cela n'a pas fonctionné.",
    equipmentNeeds: "Demande",
    equipmentMissing: (names) => `⚠ Manque : ${names}`,
    equipmentField: "Appareils (reconnus dans les étapes, modifiables)",
    names: {
      oven: "Four", airfryer: "Friteuse à air", thermomix: "Thermomix", pressure_cooker: "Autocuiseur",
      microwave: "Micro-ondes", grill: "Gril", slow_cooker: "Mijoteuse", blender: "Mixeur",
      food_processor: "Robot culinaire", sous_vide: "Sous-vide",
    },
    stepIngredients: "Ingrédients de cette étape",
    amounts: "Quantités",
    amountsFractions: "½ fractions",
    amountsDecimals: "0,5 décimales",
    save: "Enregistrer",
    cancel: "Annuler",
    placePhoto: "📷 Photo du compartiment",
    placePhotoChange: "📷 Changer la photo",
    placePhotoRemove: "Supprimer la photo",
    placePhotoSaved: "Photo enregistrée.",
    placePhotoFailed: "La photo n'a pas fonctionné.",
    placeAlt: (name) => `Photo : ${name}`,
    areaPhotoHint: "L'image d'une pièce se règle dans Home Assistant : Paramètres → Pièces.",
  },
  nl: {
    cookedTimes: (n) => `🍳 ${n}× gekookt`,
    cookedLast: (ago) => `laatst ${ago}`,
    cookedNever: "nog nooit gekookt",
    history: "Gekookt",
    historyBy: (by) => `door ${by}`,
    historyServings: (n) => `${n} port.`,
    costTotal: (v, per, how) => `${how}${v}${per ? ` (${per} per portie)` : ""}`,
    costAtLeast: "minstens ",
    costAbout: "ongeveer ",
    costAverage: (v, how) => `Tot nu toe gemiddeld ${how}${v} per portie, naar wat echt gebruikt is.`,
    plate: "📷 Foto van het bord",
    plateSaved: "Foto van het bord opgeslagen.",
    plateFailed: "De foto lukte niet.",
    plateAlt: (date) => `Bord van ${date}`,
    howWasIt: "Hoe was het?",
    noteAdd: "📝 Notitie",
    noteRecipe: "Notitie bij het recept",
    noteCooked: "Notitie voor de volgende keer",
    noteHint: "bijv. minder zout, 10 minuten langer",
    noteEdit: "Notitie wijzigen",
    noteSave: "Notitie opslaan",
    noteSaved: "📝 Notitie opgeslagen.",
    noteFailed: "De notitie kon niet worden opgeslagen.",
    noteLast: (date, by) => `Vorige keer (${[date, by].filter(Boolean).join(", ")})`,
    sortCooked: "Vaakst gekookt",
    sortLongAgo: "Lang niet gekookt",
    equipment: "🔌 Apparaten",
    equipmentTitle: "🔌 Keukenapparaten van het huishouden",
    equipmentIntro: "Vink aan wat jullie hebben. Recepten die iets anders nodig hebben krijgen een hint en vallen weg.",
    equipmentOwn: "Eigen (met komma's)",
    equipmentHeat: "🔥 Voorverwarmen vanuit de kookmodus",
    equipmentHeatHint: "Kies per apparaat een script. Noemt een stap het apparaat en een temperatuur, dan toont de kookmodus „🔥 Voorverwarmen op 180 °C”. Het script krijgt temperature, mode (fan, top_bottom, grill of leeg), equipment, recipe en step.",
    equipmentScript: (name) => `Script voor ${name}`,
    equipmentNoScript: "geen script",
    equipmentSaved: "Apparaten opgeslagen.",
    equipmentFailed: "Dat lukte niet.",
    equipmentNeeds: "Nodig",
    equipmentMissing: (names) => `⚠ Ontbreekt: ${names}`,
    equipmentField: "Keukenapparaten (herkend uit de stappen, aanpasbaar)",
    names: {
      oven: "Oven", airfryer: "Airfryer", thermomix: "Thermomix", pressure_cooker: "Snelkookpan",
      microwave: "Magnetron", grill: "Grill", slow_cooker: "Slowcooker", blender: "Blender",
      food_processor: "Keukenmachine", sous_vide: "Sous-vide",
    },
    stepIngredients: "Ingrediënten in deze stap",
    amounts: "Hoeveelheden",
    amountsFractions: "½ breuken",
    amountsDecimals: "0,5 decimalen",
    save: "Opslaan",
    cancel: "Annuleren",
    placePhoto: "📷 Foto van het vak",
    placePhotoChange: "📷 Foto wijzigen",
    placePhotoRemove: "Foto verwijderen",
    placePhotoSaved: "Foto opgeslagen.",
    placePhotoFailed: "De foto lukte niet.",
    placeAlt: (name) => `Foto: ${name}`,
    areaPhotoHint: "De afbeelding van een ruimte stel je in Home Assistant in: Instellingen → Ruimtes.",
  },
};

export function cooking2Texts(hass) {
  return pickLang(TEXT, hass);
}

// ----- #397: fractions -----

const GLYPHS = [[1 / 4, "¼"], [1 / 3, "⅓"], [1 / 2, "½"], [2 / 3, "⅔"], [3 / 4, "¾"]];
const GLYPH_VALUES = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };
const LEAD = /^(\s*)(\d+\s+\d+\/\d+|\d*\s?[½¼¾⅓⅔]|\d+\/\d+|\d+(?:[.,]\d+)?)(?=\s|$)/;
// units that read better as decimals
const DECIMAL_UNITS = new Set(["g", "kg", "mg", "ml", "l", "cl", "dl", "oz", "lb", "%"]);

function leadValue(text) {
  const t = text.trim();
  let m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (m && Number(m[3])) return Number(m[1]) + Number(m[2]) / Number(m[3]);
  m = t.match(/^(\d*)\s?([½¼¾⅓⅔])$/);
  if (m) return Number(m[1] || 0) + GLYPH_VALUES[m[2]];
  m = t.match(/^(\d+)\/(\d+)$/);
  if (m) return Number(m[2]) ? Number(m[1]) / Number(m[2]) : null;
  return Number(t.replace(",", "."));
}

/** "1.5 EL Öl" → "1½ EL Öl" (fractions) / "½ TL Salz" → "0,5 TL Salz" (decimals); g and ml stay decimals. */
export function amountLine(line, style = "fractions", comma = true) {
  const text = String(line || "");
  const m = text.match(LEAD);
  if (!m) return text;
  const value = leadValue(m[2]);
  if (value === null || !Number.isFinite(value) || value <= 0) return text;
  const rest = text.slice(m[0].length);
  const unit = (rest.trim().split(/\s+/)[0] || "").toLowerCase().replace(/\.$/, "");
  if (style === "decimals" || DECIMAL_UNITS.has(unit)) {
    if (!/[½¼¾⅓⅔/]/.test(m[2])) return text;
    const dec = String(Math.round(value * 100) / 100);
    return `${m[1]}${comma ? dec.replace(".", ",") : dec}${rest}`;
  }
  const whole = Math.floor(value + 1e-9);
  const part = value - whole;
  if (part < 0.03) return /[.,]/.test(m[2]) || /[/]/.test(m[2]) ? `${m[1]}${whole}${rest}` : text;
  const glyph = GLYPHS.find(([v]) => Math.abs(part - v) < 0.03);
  if (!glyph) return text;
  return `${m[1]}${whole ? whole : ""}${glyph[1]}${rest}`;
}

function relativeDays(days, lang) {
  let rtf;
  try {
    rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  } catch {
    rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  }
  if (days < 14) return rtf.format(-days, "day");
  if (days < 60) return rtf.format(-Math.round(days / 7), "week");
  if (days < 365) return rtf.format(-Math.round(days / 30), "month");
  return rtf.format(-Math.round(days / 365), "year");
}

/** Days since the recipe was cooked last (null: never). */
export function daysSinceCooked(recipe, now = new Date()) {
  const last = (recipe && recipe.cooked && recipe.cooked[0] && recipe.cooked[0].at) || null;
  if (!last) return null;
  const then = new Date(last);
  if (Number.isNaN(then.getTime())) return null;
  const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const b = Date.UTC(then.getFullYear(), then.getMonth(), then.getDate());
  return Math.max(0, Math.round((a - b) / 86400000));
}

export function installCooking2(Dashboard, { el, DOMAIN, isAdmin, shrinkPicture, saveOptions, setCompartmentPictures = null }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const refresh = (self) => {
    self._sig = "";
    self._update();
  };
  const commaOf = (hass) => /^(de|fr|nl)/.test(String((hass && hass.language) || "").toLowerCase());
  const fileInput = (onPick, role) => {
    const file = el("input");
    file.type = "file";
    file.accept = "image/*";
    file.hidden = true;
    file.dataset.role = role;
    file.addEventListener("change", () => {
      const picked = file.files && file.files[0];
      file.value = "";
      if (picked) onPick(picked);
    });
    return file;
  };

  // ----- #397 -----

  proto.amountText = function amountText(line) {
    return amountLine(line, (this._opts && this._opts.amounts) || "fractions", commaOf(this._hass));
  };

  proto.amountToggle = function amountToggle() {
    const t = cooking2Texts(this._hass);
    const decimals = this._opts.amounts === "decimals";
    const b = button("", decimals ? t.amountsDecimals : t.amountsFractions, () => {
      this._opts.amounts = decimals ? "fractions" : "decimals";
      saveOptions(this._opts);
      refresh(this);
    }, "amounts-toggle");
    b.title = t.amounts;
    b.setAttribute("aria-label", `${t.amounts}: ${decimals ? t.amountsDecimals : t.amountsFractions}`);
    return b;
  };

  // ----- #394 -----

  proto.cookedLine = function cookedLine(recipe) {
    const n = Number(recipe.cooked_count || (recipe.cooked || []).length || 0);
    if (!n) return null;
    const t = cooking2Texts(this._hass);
    const days = daysSinceCooked(recipe);
    const span = el("div", "tag cooked", [t.cookedTimes(n), days !== null ? t.cookedLast(relativeDays(days, this._lang())) : null].filter(Boolean).join(" · "));
    span.dataset.role = "recipe-cooked";
    return span;
  };

  proto.sortByCooked = function sortByCooked(list, mode) {
    const count = (r) => Number(r.cooked_count || (r.cooked || []).length || 0);
    const since = (r) => {
      const d = daysSinceCooked(r);
      return d === null ? Infinity : d;
    };
    return list
      .map((r, i) => [r, i])
      .sort(([a, i], [b, j]) => (mode === "cooked" ? count(b) - count(a) : since(b) - since(a)) || i - j)
      .map(([r]) => r);
  };

  proto.uploadPlate = async function uploadPlate(recipeId, file, at = null) {
    const t = cooking2Texts(this._hass);
    try {
      const data = await shrinkPicture(file, 640);
      const res = await this._hass.callWS({ type: `${DOMAIN}/recipe_plate`, recipe_id: recipeId, data, ...(at ? { at } : {}) });
      this._recipes = (this._recipes || []).map((r) => {
        if (r.id !== recipeId) return r;
        const cooked = (r.cooked || []).map((e) => (e.at === res.at ? { ...e, plate: true, plate_url: res.plate_url } : e));
        return { ...r, cooked };
      });
      this.showNotice(t.plateSaved);
      refresh(this);
      return true;
    } catch {
      this.showNotice(t.plateFailed);
      return false;
    }
  };

  /** The history in the open recipe: date, who, servings, the photo of the plate. */
  proto.cookedHistory = function cookedHistory(recipe) {
    const entries = recipe.cooked || [];
    if (!entries.length) return null;
    const t = cooking2Texts(this._hass);
    const lang = this._lang();
    const box = el("details", "cookedhistory");
    box.dataset.role = "recipe-history";
    box.append(el("summary", "", `${t.history} (${Number(recipe.cooked_count || entries.length)})`));
    // 7.19 (#433): the average of what the servings really cost
    const priced = this.feature && !this.feature("prices") ? [] : entries.filter((e) => e.cost_per_serving);
    if (priced.length > 1) {
      const mean = priced.reduce((sum, e) => sum + e.cost_per_serving, 0) / priced.length;
      const how = priced.some((e) => !e.cost_exact) ? t.costAtLeast : priced.some((e) => e.cost_estimated) ? t.costAbout : "";
      const average = el("p", "note priceinfo", t.costAverage(this._euro(mean), how));
      average.dataset.role = "cooked-average";
      box.append(average);
    }
    const ul = el("ul");
    for (const entry of entries.slice(0, 10)) {
      const date = new Date(entry.at).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" });
      const li = el("li", "", [date, entry.by ? t.historyBy(entry.by) : null, entry.servings ? t.historyServings(entry.servings) : null].filter(Boolean).join(" · "));
      const cost = this._cookedCost(entry); // 7.19 (#433)
      if (cost) li.append(cost);
      if (entry.plate_url) {
        const img = el("img", "plate");
        img.src = entry.plate_url;
        img.alt = t.plateAlt(date);
        img.loading = "lazy";
        img.dataset.role = "recipe-plate";
        li.prepend(img);
      }
      li.append(this._noteNode(recipe.id, entry.note, { at: entry.at })); // 7.18 (#416)
      ul.append(li);
    }
    box.append(ul);
    return box;
  };

  proto._euro = function _euro(value) {
    return new Intl.NumberFormat(this._lang(), { style: "currency", currency: "EUR" }).format(value);
  };

  /** "3,20 € (0,80 € pro Portion)" – with "at least" when something had no price or was not booked. */
  proto._cookedCost = function _cookedCost(entry) {
    if (!entry.cost || (this.feature && !this.feature("prices"))) return null;
    const t = cooking2Texts(this._hass);
    const how = !entry.cost_exact ? t.costAtLeast : entry.cost_estimated ? t.costAbout : "";
    const line = el("span", "sub priceinfo", `💶 ${t.costTotal(this._euro(entry.cost), entry.cost_per_serving ? this._euro(entry.cost_per_serving) : null, how)}`);
    line.dataset.role = "cooked-cost";
    return line;
  };

  /** After cooking: ⭐ and a photo of the plate (the whole household). */
  proto.cookedFeedback = function cookedFeedback(recipeId) {
    const recipe = (this._recipes || []).find((r) => r.id === recipeId);
    if (!recipe) return [];
    const t = cooking2Texts(this._hass);
    const box = el("div", "cookedfeedback");
    box.dataset.role = "cooked-feedback";
    box.append(el("p", "hint", t.howWasIt));
    const stars = () => {
      const fresh = (this._recipes || []).find((r) => r.id === recipeId) || recipe;
      return this.recipeRatingRow ? this.recipeRatingRow(fresh) : el("span");
    };
    let row = stars();
    box.append(row);
    // the stars redraw the book; here the row is drawn again after a tap
    box.addEventListener("click", (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest('[data-role="recipe-star"],[data-role="recipe-favorite"]')) {
        setTimeout(() => {
          const next = stars();
          row.replaceWith(next);
          row = next;
        }, 0);
      }
    });
    const file = fileInput((picked) => this.uploadPlate(recipeId, picked), "plate-file");
    box.append(button("", t.plate, () => file.click(), "plate-photo"), file);
    box.append(this._noteEditor(recipeId, "", { cooked: true }, null)); // 7.18 (#416): to the newest cooking
    return [box];
  };

  // ----- 7.18 (#416): notes on the recipe and on each cooking -----

  proto.saveRecipeNote = async function saveRecipeNote(recipeId, note, { cooked = false, at = null } = {}) {
    const t = cooking2Texts(this._hass);
    let res;
    try {
      res = await this._hass.callWS({ type: `${DOMAIN}/recipe_note`, recipe_id: recipeId, note, ...(cooked ? { cooked: true } : {}), ...(at ? { at } : {}) });
    } catch {
      this.showNotice(t.noteFailed);
      return false;
    }
    const put = (o) => {
      const { note: _old, ...rest } = o;
      return res.note ? { ...rest, note: res.note } : rest;
    };
    this._recipes = (this._recipes || []).map((r) => {
      if (r.id !== recipeId) return r;
      return cooked ? { ...r, cooked: (r.cooked || []).map((e) => (e.at === res.at ? put(e) : e)) } : put(r);
    });
    this._noteDraft = null;
    this.showNotice(t.noteSaved);
    refresh(this);
    return true;
  };

  /** A field with Save; `where`: {cooked, at}, `onCancel` null = no way back (the "How was it?" box). */
  proto._noteEditor = function _noteEditor(recipeId, note, where, onCancel) {
    const t = cooking2Texts(this._hass);
    const box = el("div", "noteedit");
    box.dataset.role = "note-editor";
    const area = el("textarea");
    area.rows = 2;
    area.maxLength = 1000;
    area.value = note || "";
    area.placeholder = t.noteHint;
    area.dataset.f = "recipe-note";
    area.setAttribute("aria-label", where.cooked ? t.noteCooked : t.noteRecipe);
    const save = button("", t.noteSave, async () => {
      if (!note && !area.value.trim()) return;
      save.disabled = true;
      const ok = await this.saveRecipeNote(recipeId, area.value.trim(), where);
      save.disabled = false;
      if (ok) note = area.value.trim();
    }, "note-save");
    const buttons = el("div", "notebuttons");
    buttons.append(save);
    if (onCancel) buttons.append(button("link", t.cancel, onCancel, "note-cancel"));
    box.append(where.cooked && !onCancel ? el("span", "sub", t.noteCooked) : "", area, buttons);
    return box;
  };

  /** The note with ✏️, or a small button to write one; tapping opens the field in its place. */
  proto._noteNode = function _noteNode(recipeId, note, { at = null } = {}) {
    const t = cooking2Texts(this._hass);
    const wrap = el("div", at ? "recipenote sub" : "recipenote");
    wrap.dataset.role = at ? "cooked-note" : "recipe-note";
    const key = `${recipeId}|${at || ""}`;
    // the page may be drawn again while somebody writes: the text stays
    const write = () => {
      const editor = this._noteEditor(recipeId, note, at ? { cooked: true, at } : {}, () => {
        this._noteDraft = null;
        show();
      });
      const area = editor.querySelector("textarea");
      if (this._noteDraft && this._noteDraft.key === key) area.value = this._noteDraft.text;
      else this._noteDraft = { key, text: area.value };
      area.addEventListener("input", () => (this._noteDraft = { key, text: area.value }));
      wrap.replaceChildren(editor);
      return area;
    };
    const show = () => {
      const edit = button("link", note ? "✏️" : t.noteAdd, () => {
        this._noteDraft = null;
        write().focus();
      }, "note-edit");
      edit.setAttribute("aria-label", note ? t.noteEdit : at ? t.noteCooked : t.noteRecipe);
      const text = note ? el("span", "notetext", `📝 ${note}`) : null;
      wrap.replaceChildren(...(text ? [text] : []), edit);
    };
    if (this._noteDraft && this._noteDraft.key === key) write();
    else show();
    return wrap;
  };

  /** The notes at the start of the cooking mode. */
  proto.cookingNotes = function cookingNotes(session) {
    const last = session.last_note;
    if (!session.note && !last) return null;
    const t = cooking2Texts(this._hass);
    const box = el("div", "cooknotes");
    box.dataset.role = "cook-notes";
    if (session.note) box.append(el("p", "notetext", `📝 ${session.note}`));
    if (last) {
      const date = new Date(last.at).toLocaleDateString(this._lang(), { day: "numeric", month: "short" });
      box.append(el("p", "notetext", `📝 ${t.noteLast(date, last.by)}: ${last.note}`));
    }
    return box;
  };

  // ----- #395 -----

  proto.equipmentName = function equipmentName(key) {
    const t = cooking2Texts(this._hass);
    return t.names[key] ? `${EQUIPMENT_ICONS[key] || ""} ${t.names[key]}`.trim() : key;
  };

  proto.equipmentChips = function equipmentChips(recipe) {
    const needs = recipe.needs || [];
    if (!needs.length) return null;
    const t = cooking2Texts(this._hass);
    const missing = recipe.missing_equipment || [];
    const box = el("div", `tag equipment${missing.length ? " warn" : ""}`);
    box.dataset.role = "recipe-equipment";
    box.textContent = missing.length
      ? t.equipmentMissing(missing.map((k) => this.equipmentName(k)).join(", "))
      : `${t.equipmentNeeds}: ${needs.map((k) => this.equipmentName(k)).join(", ")}`;
    return box;
  };

  /** The editor field: known ones as ticks, own ones as text; prefilled with what the recipe needs. */
  proto.equipmentField = function equipmentField(recipe) {
    const t = cooking2Texts(this._hass);
    const needs = (recipe && recipe.needs) || [];
    const own = [...new Set([...(this._equipment || []).filter((e) => !EQUIPMENT.includes(e)), ...needs.filter((e) => !EQUIPMENT.includes(e))])];
    const wrap = el("div", "checks equipmentpick");
    wrap.dataset.role = "recipe-equipment-field";
    for (const key of [...EQUIPMENT, ...own]) {
      const label = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = key;
      box.checked = needs.includes(key);
      label.append(box, el("span", "", this.equipmentName(key)));
      wrap.append(label);
    }
    const value = () => [...wrap.querySelectorAll("input:checked")].map((b) => b.value);
    const initial = value().join("|");
    return { node: wrap, label: t.equipmentField, changed: () => value().join("|") !== initial, value };
  };

  proto.openEquipmentDialog = function openEquipmentDialog() {
    const t = cooking2Texts(this._hass);
    const have = this._equipment || [];
    const wrap = el("div", "checks equipmentpick");
    wrap.dataset.role = "equipment-household";
    for (const key of EQUIPMENT) {
      const label = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = key;
      box.checked = have.includes(key);
      label.append(box, el("span", "", this.equipmentName(key)));
      wrap.append(label);
    }
    const own = el("input");
    own.type = "text";
    own.maxLength = 300;
    own.dataset.f = "equipment-own";
    own.value = have.filter((e) => !EQUIPMENT.includes(e)).join(", ");
    const ownLabel = el("label", "", t.equipmentOwn);
    ownLabel.append(own);
    // 7.17 (#415): a script per ticked device – only when Home Assistant has scripts
    const chosen = () => [
      ...[...wrap.querySelectorAll("input:checked")].map((b) => b.value),
      ...own.value.split(",").map((s) => s.trim()).filter(Boolean),
    ];
    const states = (this._hass && this._hass.states) || {};
    const scripts = { ...(this._equipmentScripts || {}) };
    const known = Object.keys(states).filter((id) => id.startsWith("script.")).sort();
    const heat = el("details", "equipmentheat");
    heat.dataset.role = "equipment-heat";
    heat.open = Object.keys(scripts).length > 0;
    const rows = el("div", "checks");
    const drawScripts = () => {
      rows.replaceChildren(...chosen().map((key) => {
        const label = el("label", "", t.equipmentScript(this.equipmentName(key)));
        const select = el("select");
        select.dataset.script = key;
        const ids = scripts[key] && !known.includes(scripts[key]) ? [scripts[key], ...known] : known;
        for (const id of ["", ...ids]) {
          const state = states[id];
          const option = el("option", "", id ? (state && state.attributes && state.attributes.friendly_name) || id : t.equipmentNoScript);
          option.value = id;
          select.append(option);
        }
        select.value = scripts[key] || "";
        select.addEventListener("change", () => (scripts[key] = select.value));
        label.append(select);
        return label;
      }));
    };
    heat.append(el("summary", "", t.equipmentHeat), el("p", "hint", t.equipmentHeatHint), rows);
    heat.hidden = !known.length && !Object.keys(scripts).length;
    drawScripts();
    wrap.addEventListener("change", drawScripts);
    own.addEventListener("change", drawScripts);
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const submit = el("button", "submit", t.save);
    submit.type = "submit";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), submit);
    this._submit = async () => {
      const equipment = chosen();
      const wanted = Object.fromEntries(Object.entries(scripts).filter(([key, id]) => id && equipment.includes(key)));
      const send = Object.keys(wanted).length || Object.keys(this._equipmentScripts || {}).length ? { scripts: wanted } : {};
      submit.disabled = true;
      try {
        const res = await this._hass.callWS({ type: `${DOMAIN}/equipment_save`, equipment, ...send });
        this._equipment = res.equipment || [];
        this._equipmentScripts = res.equipment_scripts || {};
        this._closeDialog();
        this.showNotice(t.equipmentSaved);
        await this.loadRecipes(); // what is missing is worked out again
      } catch {
        error.textContent = t.equipmentFailed;
      } finally {
        submit.disabled = false;
      }
    };
    this._form.replaceChildren(el("h2", "", t.equipmentTitle), el("p", "hint", t.equipmentIntro), wrap, ownLabel, heat, error, buttons);
    this._overlay.hidden = false;
  };

  // ----- #396 -----

  proto.stepIngredientsNode = function stepIngredientsNode(step) {
    const lines = (step && step.ingredients) || [];
    if (!lines.length) return null;
    const t = cooking2Texts(this._hass);
    const ul = el("ul", "stepingredients");
    ul.dataset.role = "cook-step-ingredients";
    ul.setAttribute("aria-label", t.stepIngredients);
    for (const line of lines) ul.append(el("li", "", this.amountText(line)));
    return ul;
  };

  // ----- #403: pictures of areas and compartments -----

  proto.areaPicture = function areaPicture(areaId) {
    const area = areaId && this._hass && this._hass.areas && this._hass.areas[areaId];
    return (area && area.picture) || null;
  };

  proto.loadPlacePictures = async function loadPlacePictures() {
    if (this._placePicturesLoading) return;
    this._placePicturesLoading = true;
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/place_pictures` });
      this._placePictures = Array.isArray(res && res.places) ? res.places : [];
    } catch {
      this._placePictures = [];
    }
    if (setCompartmentPictures) setCompartmentPictures((areaId, name) => this.compartmentPicture(areaId, name));
    this._placePicturesLoading = false;
    refresh(this);
  };

  proto.compartmentPicture = function compartmentPicture(areaId, compartment) {
    const want = String(compartment || "").trim().toLowerCase();
    if (!want) return null;
    const place = (this._placePictures || []).find((p) => (p.area_id || "") === (areaId || "") && String(p.compartment).trim().toLowerCase() === want);
    return place ? place.url : null;
  };

  /** A picture for a tile or a row (the area's from Home Assistant, a compartment's own) – null without one. */
  proto.placeImage = function placeImage(url, name, cls = "placepic") {
    if (!url) return null;
    const img = el("img", cls);
    img.src = url;
    img.alt = cooking2Texts(this._hass).placeAlt(name);
    img.loading = "lazy";
    img.dataset.role = "place-image";
    img.addEventListener("error", () => img.remove());
    return img;
  };

  proto.setPlacePhoto = async function setPlacePhoto(areaId, compartment, file) {
    const t = cooking2Texts(this._hass);
    let data = null;
    try {
      if (file) data = await shrinkPicture(file, 640);
      const res = await this._hass.callWS({ type: `${DOMAIN}/place_picture`, area_id: areaId || "", compartment, data });
      const others = (this._placePictures || []).filter(
        (p) => !((p.area_id || "") === (areaId || "") && String(p.compartment).trim().toLowerCase() === compartment.trim().toLowerCase()),
      );
      this._placePictures = res.url ? [...others, { area_id: areaId || "", compartment, url: res.url }] : others;
      this.showNotice(t.placePhotoSaved);
      refresh(this);
      return true;
    } catch {
      this.showNotice(t.placePhotoFailed);
      return false;
    }
  };

  /** In the compartment dialog: the photo and (administrators) the buttons. */
  proto.placePhotoNodes = function placePhotoNodes(areaId, compartment, reopen) {
    const t = cooking2Texts(this._hass);
    const out = [];
    const url = compartment ? this.compartmentPicture(areaId, compartment) : this.areaPicture(areaId);
    const img = this.placeImage(url, compartment || "", "placephoto");
    if (img) out.push(img);
    if (!isAdmin(this._hass)) return out;
    if (!compartment) {
      if (!url) out.push(el("p", "hint", t.areaPhotoHint));
      return out;
    }
    const row = el("div", "placephotobuttons");
    const file = fileInput(async (picked) => {
      if (await this.setPlacePhoto(areaId, compartment, picked)) reopen();
    }, "place-photo-file");
    row.append(button("", url ? t.placePhotoChange : t.placePhoto, () => file.click(), "place-photo"), file);
    if (url) {
      row.append(button("link", t.placePhotoRemove, async () => {
        if (await this.setPlacePhoto(areaId, compartment, null)) reopen();
      }, "place-photo-remove"));
    }
    out.push(row);
    return out;
  };
}
