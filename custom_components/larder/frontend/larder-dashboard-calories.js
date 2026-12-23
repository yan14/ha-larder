/**
 * Larder dashboard (7.24, #43): statistics – calories eaten and thrown away, as far as the nutrition is known.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    title: "🔥 Kalorien",
    eaten: "gegessen",
    thrown: "weggeworfen",
    basis: (k, n) => `Gezählt aus ${k} von ${n} Entnahmen – nur dort sind Nährwerte und Menge bekannt.`,
    none: (n) => `Bei keiner der ${n} Entnahmen sind Nährwerte und Menge bekannt.`,
    stock: (k, n) => `Im Vorrat haben ${k} von ${n} Einträgen Nährwerte. Sie kommen beim Scannen des Strichcodes dazu.`,
    since: (d) => `Aufgezeichnet seit ${d}.`,
  },
  en: {
    title: "🔥 Calories",
    eaten: "eaten",
    thrown: "thrown away",
    basis: (k, n) => `Counted from ${k} of ${n} takes – only there nutrition and amount are known.`,
    none: (n) => `Nutrition and amount are not known for any of the ${n} takes.`,
    stock: (k, n) => `In stock, ${k} of ${n} entries have nutrition values. They come with scanning the barcode.`,
    since: (d) => `Recorded since ${d}.`,
  },
  fr: {
    title: "🔥 Calories",
    eaten: "mangées",
    thrown: "jetées",
    basis: (k, n) => `Calculé à partir de ${k} prises sur ${n} – les seules avec valeurs nutritives et quantité connues.`,
    none: (n) => `Valeurs nutritives et quantité inconnues pour les ${n} prises.`,
    stock: (k, n) => `En stock, ${k} entrées sur ${n} ont des valeurs nutritives. Elles viennent avec le scan du code-barres.`,
    since: (d) => `Enregistré depuis le ${d}.`,
  },
  nl: {
    title: "🔥 Calorieën",
    eaten: "gegeten",
    thrown: "weggegooid",
    basis: (k, n) => `Geteld uit ${k} van ${n} keer pakken – alleen daar zijn voedingswaarden en hoeveelheid bekend.`,
    none: (n) => `Bij geen van de ${n} keer pakken zijn voedingswaarden en hoeveelheid bekend.`,
    stock: (k, n) => `In de voorraad hebben ${k} van ${n} items voedingswaarden. Die komen mee bij het scannen van de streepjescode.`,
    since: (d) => `Bijgehouden sinds ${d}.`,
  },
};

export function calorieTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installCalories(Dashboard, { el }) {
  Dashboard.prototype.caloriesBox = function caloriesBox(c, days) {
    if (!c || (this.feature && !this.feature("calories")) || (!c.total && !c.stock_total)) return null;
    const t = calorieTexts(this._hass);
    const lang = (this._hass && this._hass.language) || "en";
    const box = el("section", "stat");
    box.dataset.role = "stats-calories";
    box.append(el("h3", "", t.title));
    if (c.known) {
      const figs = el("div", "figs");
      for (const [value, label, cls] of [[c.eaten, t.eaten, ""], [c.thrown, t.thrown, c.thrown ? "expired" : ""]]) {
        const fig = el("div", `fig ${cls}`.trim());
        fig.append(el("span", "num", `${Number(value).toLocaleString(lang)} kcal`), el("span", "lbl", label));
        figs.append(fig);
      }
      box.append(figs);
    }
    if (c.total) box.append(el("p", "note", c.known ? t.basis(c.known, c.total) : t.none(c.total)));
    // the log is younger than the statistics: say from when on it counts
    const from = days ? new Date(Date.now() - days * 86400000).toISOString().slice(0, 10) : "";
    if (c.since && c.since > from) box.append(el("p", "hint", t.since(new Date(`${c.since}T12:00:00`).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }))));
    if (c.stock_total) box.append(el("p", "hint", t.stock(c.stock_known, c.stock_total)));
    return box;
  };
}
