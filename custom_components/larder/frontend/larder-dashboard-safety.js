/**
 * Larder dashboard (6.25, Block 52): storing safely.
 *
 * #189 everything thawed at a glance on the start page, #190 a warning before thawed raw food goes back into the
 * freezer, #191 leftovers with "leftover from …" and a short shelf life, #250 use-by date per product.
 * `installSafety` attaches the methods to the dashboard class.
 */

const LANG_CACHE = new WeakMap();
function pickLang(table, hass) {
  const lang = String((hass && hass.language) || "en").toLowerCase().slice(0, 2);
  if (lang === "en" || !table[lang]) return table.en;
  if (lang === "de") return table.de;
  let byLang = LANG_CACHE.get(table);
  if (!byLang) LANG_CACHE.set(table, (byLang = {}));
  return byLang[lang] || (byLang[lang] = { ...table.en, ...table[lang] });
}

export const LEFTOVER_DAYS = 3; // cooked leftovers in the fridge: 2–3 days (BfR); the date can be changed in the dialog

const TEXT = {
  de: {
    thawedTitle: "🧊 Aufgetaut – bald essen",
    thawedOn: (d) => `aufgetaut ${d}`,
    refreeze: (name) => `${name} wurde aufgetaut. Rohes nicht wieder einfrieren – erst garen, dann einfrieren.\n\nTrotzdem einfrieren?`,
    leftover: (title, d) => `${title} (Rest vom ${d})`,
    useByLabel: "Datum",
    useByAuto: (on) => `automatisch (${on ? "Verbrauchsdatum" : "MHD"})`,
    useByOn: "Verbrauchsdatum – danach nicht mehr essen",
    useByOff: "Mindesthaltbarkeitsdatum",
    useBySaved: "Gespeichert.",
  },
  en: {
    thawedTitle: "🧊 Thawed – eat soon",
    thawedOn: (d) => `thawed ${d}`,
    refreeze: (name) => `${name} was thawed. Do not refreeze raw food – cook it first, then freeze it.\n\nFreeze anyway?`,
    leftover: (title, d) => `${title} (leftover from ${d})`,
    useByLabel: "Date",
    useByAuto: (on) => `automatic (${on ? "use-by date" : "best before"})`,
    useByOn: "Use-by date – do not eat after it",
    useByOff: "Best-before date",
    useBySaved: "Saved.",
  },
  fr: {
    thawedTitle: "🧊 Décongelé – à manger bientôt",
    thawedOn: (d) => `décongelé le ${d}`,
    refreeze: (name) => `${name} a été décongelé. Ne pas recongeler cru – le cuire d'abord, puis le congeler.\n\nCongeler quand même ?`,
    leftover: (title, d) => `${title} (reste du ${d})`,
    useByLabel: "Date",
    useByAuto: (on) => `automatique (${on ? "DLC" : "DDM"})`,
    useByOn: "Date limite de consommation – ne plus manger après",
    useByOff: "Date de durabilité minimale",
    useBySaved: "Enregistré.",
  },
  nl: {
    thawedTitle: "🧊 Ontdooid – snel opeten",
    thawedOn: (d) => `ontdooid ${d}`,
    refreeze: (name) => `${name} is ontdooid. Rauw niet opnieuw invriezen – eerst garen, dan invriezen.\n\nToch invriezen?`,
    leftover: (title, d) => `${title} (rest van ${d})`,
    useByLabel: "Datum",
    useByAuto: (on) => `automatisch (${on ? "te gebruiken tot" : "ten minste houdbaar tot"})`,
    useByOn: "Te gebruiken tot – daarna niet meer eten",
    useByOff: "Ten minste houdbaar tot",
    useBySaved: "Opgeslagen.",
  },
};

export function safetyTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installSafety(Dashboard, { el, DOMAIN, daysLabel, texts }) {
  const proto = Dashboard.prototype;
  const short = (hass, iso) => {
    try {
      return new Date(`${String(iso).slice(0, 10)}T12:00:00`).toLocaleDateString(String(hass.language || "en"), { day: "numeric", month: "short" });
    } catch {
      return iso;
    }
  };

  /** #189: everything thawed (and not empty), earliest date first. */
  proto._thawedBox = function _thawedBox() {
    const hass = this._hass;
    const rows = this._rows().filter((r) => r.thawed && r.content && !r.frozen);
    if (!rows.length) return null;
    const t = safetyTexts(hass);
    const tt = texts(hass);
    const box = el("section", "stat thawedbox");
    box.dataset.role = "thawed-box";
    box.append(el("h3", "", t.thawedTitle));
    rows.sort((a, b) => (a.days ?? 999) - (b.days ?? 999));
    for (const row of rows) {
      const line = el("div", "thawedrow");
      const name = el("span", "name");
      name.append(el("span", "", row.content), el("span", "sub", [row.areaName, t.thawedOn(short(hass, row.thawed))].filter(Boolean).join(" · ")));
      line.append(name);
      if (row.days !== null) line.append(el("span", `badge ${row.days < 0 ? "expired" : "soon"}`, daysLabel(tt, row)));
      box.append(line);
    }
    return box;
  };

  /** #190: thawed raw food back into the freezer – true when it may go (not thawed, cooked, or confirmed). */
  proto.confirmRefreeze = function confirmRefreeze(row) {
    if (!row || !row.thawed || row.category === "dish") return true;
    return window.confirm(safetyTexts(this._hass).refreeze(row.content || row.name));
  };

  proto.isFreezerArea = function isFreezerArea(areaId) {
    const info = (this._areaStorage || {})[areaId];
    return !!info && (info.own || info.recognised) === "freezer";
  };

  /** #191: the fill dialog for leftovers – contents with the day, a short shelf life. */
  proto.leftoverPreset = function leftoverPreset(title, now = new Date()) {
    const t = safetyTexts(this._hass);
    const until = new Date(now.getFullYear(), now.getMonth(), now.getDate() + LEFTOVER_DAYS);
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { content: t.leftover(title, short(this._hass, iso(now))), bestBefore: iso(until) };
  };

  /** #250: product view – use-by or best-before date (automatic by the shelf-life table, or by hand). */
  proto._useByBox = function _useByBox(product, onChanged) {
    if (!product || product.use_by_table === undefined) return null;
    const hass = this._hass;
    const t = safetyTexts(hass);
    const wrap = el("label", "field useby");
    const select = el("select");
    select.dataset.f = "product-use-by";
    for (const [value, label] of [["auto", t.useByAuto(product.use_by_table)], ["on", t.useByOn], ["off", t.useByOff]]) {
      const o = el("option", "", label);
      o.value = value;
      select.append(o);
    }
    select.value = product.use_by === true ? "on" : product.use_by === false ? "off" : "auto";
    select.addEventListener("change", async () => {
      const use_by = select.value === "auto" ? null : select.value === "on";
      try {
        await hass.callWS({ type: `${DOMAIN}/product_use_by`, content: product.name, use_by });
        this.showNotice(t.useBySaved);
        if (onChanged) onChanged();
      } catch {
        /* stays as it was */
      }
    });
    wrap.append(el("span", "", t.useByLabel), select);
    return wrap;
  };
}
