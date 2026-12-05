/**
 * Larder dashboard (6.26, Block 50): order in the stock.
 *
 * #182 stocktake in rhythm (the due compartment on the start page, finishing a stocktake remembers the day),
 * #183 printable contents list per area or compartment, #184 long untouched packs in data care.
 * `installTidy` attaches the methods to the dashboard class.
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

const TEXT = {
  de: {
    due: (place, days) => `📋 Inventur der Woche: ${place}${days === null || days === undefined ? " (noch nie geprüft)" : ` (vor ${days} Tagen geprüft)`}`,
    dueLater: "Diese Woche nicht",
    printMenu: "📄 Inhaltsliste drucken",
    printButton: "📄 Liste drucken",
    printTitle: "Inhaltsliste drucken",
    printIntro: "Eine A4-Seite mit Inhalt, Menge und MHD – mit leeren Zeilen, um Neues bis zum nächsten Druck von Hand einzutragen.",
    printWhat: "Was",
    printAll: "Alle Bereiche",
    printOpen: "🖨 Seite öffnen",
    printFailed: "Der Link konnte nicht erstellt werden.",
    close: "Schließen",
    untouchedTitle: "💤 Lange unberührt",
    untouchedHint: "Seit Monaten eingelagert und nie etwas davon genommen – einplanen oder rausnehmen.",
    untouchedLine: (name, place, months) => `${name}${place ? ` · ${place}` : ""} · seit ${months} ${months === 1 ? "Monat" : "Monaten"}`,
    untouchedPlan: "📅 Einplanen",
    untouchedTake: "✓ Verbraucht/verschenkt",
    untouchedTaken: (name) => `${name} ausgetragen.`,
    untouchedMore: (n) => `… und ${n} weitere`,
  },
  en: {
    due: (place, days) => `📋 Stocktake of the week: ${place}${days === null || days === undefined ? " (never checked)" : ` (checked ${days} days ago)`}`,
    dueLater: "Not this week",
    printMenu: "📄 Print contents list",
    printButton: "📄 Print list",
    printTitle: "Print contents list",
    printIntro: "One A4 page with contents, amount and best-before date – with empty lines to add new things by hand until the next print.",
    printWhat: "What",
    printAll: "All areas",
    printOpen: "🖨 Open page",
    printFailed: "The link could not be created.",
    close: "Close",
    untouchedTitle: "💤 Long untouched",
    untouchedHint: "Stored for months and never taken from – plan it in or take it out.",
    untouchedLine: (name, place, months) => `${name}${place ? ` · ${place}` : ""} · for ${months} ${months === 1 ? "month" : "months"}`,
    untouchedPlan: "📅 Plan in",
    untouchedTake: "✓ Used up/given away",
    untouchedTaken: (name) => `${name} taken out.`,
    untouchedMore: (n) => `… and ${n} more`,
  },
  fr: {
    due: (place, days) => `📋 Inventaire de la semaine : ${place}${days === null || days === undefined ? " (jamais vérifié)" : ` (vérifié il y a ${days} jours)`}`,
    dueLater: "Pas cette semaine",
    printMenu: "📄 Imprimer la liste du contenu",
    printButton: "📄 Imprimer la liste",
    printTitle: "Imprimer la liste du contenu",
    printIntro: "Une page A4 avec contenu, quantité et date – avec des lignes vides pour noter à la main jusqu'à la prochaine impression.",
    printWhat: "Quoi",
    printAll: "Toutes les pièces",
    printOpen: "🖨 Ouvrir la page",
    printFailed: "Le lien n'a pas pu être créé.",
    close: "Fermer",
    untouchedTitle: "💤 Pas touché depuis longtemps",
    untouchedHint: "Stocké depuis des mois sans jamais en prendre – le planifier ou le sortir.",
    untouchedLine: (name, place, months) => `${name}${place ? ` · ${place}` : ""} · depuis ${months} mois`,
    untouchedPlan: "📅 Planifier",
    untouchedTake: "✓ Consommé/donné",
    untouchedTaken: (name) => `${name} retiré.`,
    untouchedMore: (n) => `… et ${n} autres`,
  },
  nl: {
    due: (place, days) => `📋 Inventarisatie van de week: ${place}${days === null || days === undefined ? " (nog nooit gecontroleerd)" : ` (${days} dagen geleden gecontroleerd)`}`,
    dueLater: "Niet deze week",
    printMenu: "📄 Inhoudslijst afdrukken",
    printButton: "📄 Lijst afdrukken",
    printTitle: "Inhoudslijst afdrukken",
    printIntro: "Eén A4-pagina met inhoud, aantal en datum – met lege regels om nieuwe dingen met de hand toe te voegen tot de volgende afdruk.",
    printWhat: "Wat",
    printAll: "Alle ruimtes",
    printOpen: "🖨 Pagina openen",
    printFailed: "De link kon niet worden gemaakt.",
    close: "Sluiten",
    untouchedTitle: "💤 Lang onaangeroerd",
    untouchedHint: "Al maanden opgeslagen en nooit iets van genomen – inplannen of eruit halen.",
    untouchedLine: (name, place, months) => `${name}${place ? ` · ${place}` : ""} · al ${months} ${months === 1 ? "maand" : "maanden"}`,
    untouchedPlan: "📅 Inplannen",
    untouchedTake: "✓ Opgebruikt/weggegeven",
    untouchedTaken: (name) => `${name} uitgeboekt.`,
    untouchedMore: (n) => `… en ${n} meer`,
  },
};

export function tidyTexts(hass) {
  return pickLang(TEXT, hass);
}

/** ISO week like "2026-W49" – the start-page line can be hidden for one week. */
export function isoWeek(day = new Date()) {
  const d = new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()));
  const weekday = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - weekday);
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - start) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

const HIDE_KEY = "larder-stocktake-hidden";

export function installTidy(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };

  /** Starts the stocktake of one compartment (place dialog, start page, `?stocktake=1`). */
  proto.startStocktake = function startStocktake(areaId, compartment) {
    this._take = { areaId: areaId || "", compartment: compartment || "", started: true, status: new Map() };
    this._take.items = this._takeRows();
    this.setView("stocktake");
  };

  /** #182: remembers the day – the weekly rhythm starts with the compartment checked longest ago. */
  proto.stocktakeDone = async function stocktakeDone(areaId, compartment) {
    const hass = this._hass;
    if (!hass || !hass.callWS) return;
    try {
      const res = await hass.callWS({ type: `${DOMAIN}/stocktake_done`, area_id: areaId || null, compartment: compartment || "" });
      this._tidy = { ...(this._tidy || {}), due: res.due };
    } catch {
      /* the stocktake itself is done anyway */
    }
  };

  proto.loadTidy = async function loadTidy() {
    const hass = this._hass;
    if (!hass || !hass.callWS) return null;
    try {
      this._tidy = await hass.callWS({ type: `${DOMAIN}/tidy` });
    } catch {
      this._tidy = null;
    }
    this._sig = "";
    this._update();
    return this._tidy;
  };

  /** One line on the start page: the compartment due this week (hidden for the week with "Not this week"). */
  proto.stocktakeReminder = function stocktakeReminder() {
    const due = this._tidy && this._tidy.due;
    if (!due) return null;
    let hidden = "";
    try {
      hidden = window.localStorage.getItem(HIDE_KEY) || "";
    } catch {
      hidden = "";
    }
    if (hidden === isoWeek()) return null;
    const t = tidyTexts(this._hass);
    const line = el("div", "putreminder stocktakedue");
    line.dataset.role = "stocktake-due";
    const start = button("link", t.due(due.place, due.days), () => this.startStocktake(due.area_id, due.compartment));
    start.dataset.role = "stocktake-due-start";
    const later = button("link", t.dueLater, () => {
      try {
        window.localStorage.setItem(HIDE_KEY, isoWeek());
      } catch {
        /* only hidden until the next update */
      }
      this._tidy = { ...this._tidy, due: null };
      this._sig = "";
      this._update();
    });
    later.dataset.role = "stocktake-due-later";
    line.append(start, later);
    return line;
  };

  proto.contentsPrintLabel = function contentsPrintLabel() {
    return tidyTexts(this._hass).printButton;
  };

  /** #183: a signed link to the A4 contents list – one compartment, one area or everything. */
  proto.openContentsPrint = function openContentsPrint(areaId, compartment) {
    const hass = this._hass;
    const t = tidyTexts(hass);
    const select = el("select");
    select.dataset.f = "print-place";
    const all = el("option", "", t.printAll);
    all.value = "";
    select.append(all);
    const places = new Map();
    for (const row of this._rows ? this._rows() : []) {
      if (!row.content) continue;
      const area = row.areaId || "";
      const areaKey = `${area}|`;
      if (!places.has(areaKey)) places.set(areaKey, { areaId: area, compartment: null, name: row.areaName || this._placeName(area, "") });
      if (row.compartment) {
        const key = `${area}|${row.compartment}`;
        if (!places.has(key)) places.set(key, { areaId: area, compartment: row.compartment, name: this._placeName(area, row.compartment) });
      }
    }
    const sorted = [...places.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
    for (const [key, place] of sorted) {
      const o = el("option", "", place.compartment === null ? place.name : `  ${place.name}`);
      o.value = key;
      select.append(o);
    }
    if (areaId !== undefined) {
      const key = `${areaId || ""}|${compartment || ""}`;
      if (!places.has(key)) {
        const o = el("option", "", this._placeName(areaId || "", compartment || ""));
        o.value = key;
        select.append(o);
        places.set(key, { areaId: areaId || "", compartment: compartment || null });
      }
      select.value = key;
    }
    const status = el("p", "hint");
    const link = el("a", "pdf", t.printOpen);
    link.target = "_blank";
    link.rel = "noopener";
    link.dataset.role = "contents-print-open";
    link.hidden = true;
    link.addEventListener("click", () => setTimeout(() => this._closeDialog(), 0));
    const refresh = async () => {
      link.hidden = true;
      const place = places.get(select.value);
      const query = new URLSearchParams();
      if (place) {
        query.set("area", place.areaId || "-");
        if (place.compartment) query.set("compartment", place.compartment);
      }
      const path = `/api/${DOMAIN}/contents.html${query.toString() ? `?${query}` : ""}`;
      try {
        const signed = await hass.callWS({ type: "auth/sign_path", path, expires: 300 });
        link.href = hass.hassUrl ? hass.hassUrl(signed.path) : signed.path;
        link.hidden = false;
        status.textContent = "";
      } catch {
        status.textContent = t.printFailed;
      }
    };
    select.addEventListener("change", refresh);
    const wrap = el("label", "", t.printWhat);
    wrap.append(select);
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    this._form.replaceChildren(el("h2", "", t.printTitle), el("p", "hint", t.printIntro), wrap, link, status, buttons);
    this._submit = null;
    this._overlay.hidden = false;
    return refresh();
  };

  /** #184: the "long untouched" group of data care – plan it into the week or take it out. */
  proto._untouchedGroup = function _untouchedGroup(data) {
    const items = (data && data.untouched) || [];
    if (!items.length) return null;
    const hass = this._hass;
    const t = tidyTexts(hass);
    const group = el("div", "datagroup");
    group.dataset.group = "untouched";
    group.append(el("h3", "", `${t.untouchedTitle} (${data.counts.untouched || items.length})`), el("p", "hint", t.untouchedHint));
    for (const item of items) {
      const row = el("div", "boughtrow untouched");
      row.dataset.device = item.device_id || "";
      const name = button("link name", t.untouchedLine(item.content, item.place, item.months), () => {
        this._closeDialog();
        this.openDetail(item.device_id);
      });
      name.dataset.role = "untouched-card";
      const plan = button("", t.untouchedPlan, () => this.openPlanDialog({ title: item.content, ingredients: [item.content] }));
      plan.dataset.role = "untouched-plan";
      const take = button("", t.untouchedTake, async () => {
        take.disabled = true;
        try {
          await hass.callWS({ type: `${DOMAIN}/pack_take`, device_id: item.device_id, outcome: "eaten", amount: Math.max(1, item.count || 1) });
          if (this.showNotice) this.showNotice(t.untouchedTaken(item.content));
          this._dataGaps = null;
          await this.openDataCare();
        } catch {
          take.disabled = false;
        }
      });
      take.dataset.role = "untouched-take";
      row.append(name, plan, take);
      group.append(row);
    }
    const more = (data.counts.untouched || 0) - items.length;
    if (more > 0) group.append(el("p", "hint", t.untouchedMore(more)));
    return group;
  };
}
