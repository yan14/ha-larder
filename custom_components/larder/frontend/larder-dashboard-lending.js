/**
 * Larder dashboard (7.60, #514): lent out – box 5 is at grandma's, the drill at the neighbour's.
 *
 * A container says it itself (attribute `lent` of its contents → `row.lent`), an appliance in its answer. What is away
 * is no food at home: `_homeRows()` are the entries without it.
 */
const { button, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    menu: "🤝 Verliehen", title: "🤝 Verliehen", intro: "Behälter mit oder ohne Inhalt und Geräte, die gerade bei anderen sind. Ihr Inhalt zählt solange nicht zum Vorrat.", none: "Gerade ist nichts verliehen.",
    add: "＋ Verleihen", lend: "🤝 Verleihen", lendTitle: (n) => `${n} verleihen`, what: "Was?", containers: "Behälter", appliances: "Geräte", empty: "leer", choose: "Bitte wählen", nothing: "Alles, was es gibt, ist schon verliehen.",
    to: "An wen?", toHint: "z. B. Oma", since: "Seit", until: "Zurück bis (optional)", save: "Verleihen", change: "Speichern", cancel: "Abbrechen", close: "Schließen", edit: "✏️ Ändern",
    needWhat: "Bitte wähle, was du verleihst.", needTo: "Bitte trage ein, an wen.", badUntil: "„Zurück bis“ liegt vor dem Verleihen.", failed: "Das hat gerade nicht geklappt.",
    at: (who) => `bei ${who}`, sinceDay: (d) => `seit ${d}`, untilDay: (d) => `zurück bis ${d}`, today: "soll heute zurück sein", late: (n) => (n === 1 ? "seit gestern überfällig" : `seit ${n} Tagen überfällig`),
    lent: (n, who) => `${n} ist jetzt bei ${who}.`, back: (n) => `${n} ist wieder da.`, undo: "↩ Rückgängig",
    isBack: "✓ Wieder da", backFull: "✓ Zurück mit Inhalt", backEmpty: "✓ Leer zurück", open: "Karte öffnen", away: (n) => `${n} ist verliehen`, notHome: "Solange zählt der Inhalt nicht zum Vorrat.",
    line: (n, who, late) => `🤝 ${n} ${late ? `sollte ${late === 1 ? "seit gestern" : `seit ${late} Tagen`} von ${who} zurück sein` : `soll heute von ${who} zurück sein`}`, lineMore: (n) => ` und ${n} weitere`,
  },
  en: {
    menu: "🤝 Lent out", title: "🤝 Lent out", intro: "Containers with or without contents and appliances that are with others right now. Their contents do not count as stock meanwhile.", none: "Nothing is lent out right now.",
    add: "＋ Lend", lend: "🤝 Lend", lendTitle: (n) => `Lend ${n}`, what: "What?", containers: "Containers", appliances: "Appliances", empty: "empty", choose: "Please choose", nothing: "Everything there is has been lent out already.",
    to: "To whom?", toHint: "e.g. Grandma", since: "Since", until: "Back by (optional)", save: "Lend", change: "Save", cancel: "Cancel", close: "Close", edit: "✏️ Change",
    needWhat: "Please choose what you lend.", needTo: "Please enter to whom.", badUntil: "“Back by” is before the day it was lent.", failed: "That did not work just now.",
    at: (who) => `with ${who}`, sinceDay: (d) => `since ${d}`, untilDay: (d) => `back by ${d}`, today: "should be back today", late: (n) => (n === 1 ? "overdue since yesterday" : `overdue for ${n} days`),
    lent: (n, who) => `${n} is with ${who} now.`, back: (n) => `${n} is back.`, undo: "↩ Undo",
    isBack: "✓ It is back", backFull: "✓ Back with contents", backEmpty: "✓ Back, empty", open: "Open the card", away: (n) => `${n} is lent out`, notHome: "Meanwhile its contents do not count as stock.",
    line: (n, who, late) => `🤝 ${n} ${late ? `should have been back from ${who} ${late === 1 ? "yesterday" : `${late} days ago`}` : `should be back from ${who} today`}`, lineMore: (n) => ` and ${n} more`,
  },
  fr: {
    menu: "🤝 Prêté", title: "🤝 Prêté", intro: "Contenants, avec ou sans contenu, et appareils qui sont chez d'autres. Entre-temps, leur contenu ne compte pas dans le stock.", none: "Rien n'est prêté en ce moment.",
    add: "＋ Prêter", lend: "🤝 Prêter", lendTitle: (n) => `Prêter ${n}`, what: "Quoi ?", containers: "Contenants", appliances: "Appareils", empty: "vide", choose: "Veuillez choisir", nothing: "Tout est déjà prêté.",
    to: "À qui ?", toHint: "par ex. mamie", since: "Depuis", until: "Retour avant le (facultatif)", save: "Prêter", change: "Enregistrer", cancel: "Annuler", close: "Fermer", edit: "✏️ Modifier",
    needWhat: "Veuillez choisir ce que vous prêtez.", needTo: "Veuillez indiquer à qui.", badUntil: "Le retour est avant le prêt.", failed: "Cela n'a pas marché.",
    at: (who) => `chez ${who}`, sinceDay: (d) => `depuis le ${d}`, untilDay: (d) => `retour avant le ${d}`, today: "retour prévu aujourd'hui", late: (n) => (n === 1 ? "en retard depuis hier" : `en retard de ${n} jours`),
    lent: (n, who) => `${n} est maintenant chez ${who}.`, back: (n) => `${n} est de retour.`, undo: "↩ Annuler",
    isBack: "✓ De retour", backFull: "✓ De retour avec son contenu", backEmpty: "✓ De retour, vide", open: "Ouvrir la fiche", away: (n) => `${n} est prêté`, notHome: "Entre-temps, son contenu ne compte pas dans le stock.",
    line: (n, who, late) => `🤝 ${n} ${late ? `devait revenir de chez ${who} ${late === 1 ? "hier" : `il y a ${late} jours`}` : `doit revenir de chez ${who} aujourd'hui`}`, lineMore: (n) => ` et ${n} de plus`,
  },
  nl: {
    menu: "🤝 Uitgeleend", title: "🤝 Uitgeleend", intro: "Dozen met of zonder inhoud en apparaten die nu bij anderen zijn. Hun inhoud telt zolang niet mee als voorraad.", none: "Er is nu niets uitgeleend.",
    add: "＋ Uitlenen", lend: "🤝 Uitlenen", lendTitle: (n) => `${n} uitlenen`, what: "Wat?", containers: "Dozen", appliances: "Apparaten", empty: "leeg", choose: "Kies iets", nothing: "Alles is al uitgeleend.",
    to: "Aan wie?", toHint: "bijv. oma", since: "Sinds", until: "Terug vóór (optioneel)", save: "Uitlenen", change: "Opslaan", cancel: "Annuleren", close: "Sluiten", edit: "✏️ Wijzigen",
    needWhat: "Kies wat je uitleent.", needTo: "Vul in aan wie.", badUntil: "„Terug vóór” ligt vóór het uitlenen.", failed: "Dat lukte nu niet.",
    at: (who) => `bij ${who}`, sinceDay: (d) => `sinds ${d}`, untilDay: (d) => `terug vóór ${d}`, today: "moet vandaag terug zijn", late: (n) => (n === 1 ? "sinds gisteren te laat" : `${n} dagen te laat`),
    lent: (n, who) => `${n} is nu bij ${who}.`, back: (n) => `${n} is terug.`, undo: "↩ Ongedaan maken",
    isBack: "✓ Weer terug", backFull: "✓ Terug met inhoud", backEmpty: "✓ Leeg terug", open: "Kaart openen", away: (n) => `${n} is uitgeleend`, notHome: "Zolang telt de inhoud niet mee als voorraad.",
    line: (n, who, late) => `🤝 ${n} ${late ? `had ${late === 1 ? "gisteren" : `${late} dagen geleden`} terug moeten zijn van ${who}` : `moet vandaag terug zijn van ${who}`}`, lineMore: (n) => ` en nog ${n}`,
  },
};
export const lendingTexts = (hass) => pickLang(TEXT, hass);

const isoToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const daysTo = (iso) => Math.round((Date.parse(`${iso}T12:00:00`) - Date.parse(`${isoToday()}T12:00:00`)) / 86400000);

export function installLending(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const shown = (hass, iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(String((hass && hass.language) || "en"), { day: "numeric", month: "short" });
  const target = (item) => (item.kind === "appliance" ? { appliance_id: item.appliance_id } : { device_id: item.device_id });
  const itemOf = (row) => ({ kind: "container", device_id: row.id, name: row.name, content: row.content, ...row.lent });

  /** Everything that is at home. */
  proto._homeRows = function _homeRows() {
    return this._rows().filter((r) => !r.lent);
  };

  proto.setLentDue = function setLentDue(list) {
    const next = Array.isArray(list) ? list : [];
    if (JSON.stringify(next) === JSON.stringify(this._lentDue || [])) return;
    this._lentDue = next;
    this._sig = "";
    this._update();
  };

  /** "with Grandma" – for a tile, a row, the search. */
  proto.lentAt = function lentAt(lent) {
    return `🤝 ${lendingTexts(this._hass).at(lent.to)}`;
  };

  /** "with Grandma · since 3 Jan · back by 10 Jan · overdue for 2 days" */
  proto.lentText = function lentText(lent) {
    const t = lendingTexts(this._hass);
    const left = lent.until ? daysTo(lent.until) : null;
    return [this.lentAt(lent), t.sinceDay(shown(this._hass, lent.since)), left === null ? null : left > 0 ? t.untilDay(shown(this._hass, lent.until)) : left === 0 ? t.today : t.late(-left)].filter(Boolean).join(" · ");
  };

  /** Start page, "To do": what should be back. */
  proto.lentLine = function lentLine() {
    const list = (this._lentDue || []).filter((i) => i.kind !== "appliance" || this.feature("appliances"));
    if (!list.length) return null;
    const t = lendingTexts(this._hass);
    const [first] = list;
    const name = first.content ? `${first.name} (${first.content})` : first.name;
    const p = el("p", "goalline");
    p.append(button("link", t.line(name, first.to, Math.max(0, -daysTo(first.until))) + (list.length > 1 ? t.lineMore(list.length - 1) : ""), () => (list.length === 1 ? this.openLentItem(first) : this.openLent()), "lent-line"));
    return p;
  };

  /** More → Lent out. */
  proto.openLent = async function openLent() {
    const t = lendingTexts(this._hass);
    let res;
    try {
      res = await this._hass.callWS({ type: `${DOMAIN}/lent` });
    } catch {
      this.showNotice(t.failed);
      return;
    }
    this.setLentDue(res.due);
    const list = el("div");
    list.dataset.role = "lent-list";
    for (const item of res.lent || []) {
      const row = button("barcoderow", "", () => this.openLentItem(item), "lent-row");
      row.append(el("span", "name", [item.name, item.content].filter(Boolean).join(" · ")), el("span", `sub${item.days !== null && item.days < 0 ? " warranty soon" : ""}`, this.lentText(item)));
      list.append(row);
    }
    if (!(res.lent || []).length) list.append(el("p", "note", t.none));
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog(), "lent-close"), button("submit", t.add, () => this.openLend(), "lent-add"));
    this._submit = null;
    this._form.replaceChildren(el("h2", "", t.title), el("p", "hint", t.intro), list, buttons);
    this._overlay.hidden = false;
  };

  /** One thing that is away: back with a tap (a container with contents: emptied or not). */
  proto.openLentItem = function openLentItem(item) {
    const t = lendingTexts(this._hass);
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const back = el("div", "lentback");
    const act = (label, empty, role) => {
      const b = button("primary", label, async () => {
        for (const x of back.querySelectorAll("button")) x.disabled = true;
        if (!(await this.bringBack(item, empty))) {
          error.textContent = t.failed;
          for (const x of back.querySelectorAll("button")) x.disabled = false;
        }
      }, role);
      back.append(b);
    };
    if (item.content) {
      act(t.backEmpty, true, "lent-back-empty");
      act(t.backFull, false, "lent-back");
    } else act(t.isBack, false, "lent-back");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog(), "lent-item-close"));
    const more = el("div", "lentmore");
    more.append(button("link", t.edit, () => this.openLend(item), "lent-edit"));
    if (item.kind !== "appliance" && item.content) {
      more.append(button("link", t.open, () => {
        this._closeDialog();
        this.openDetail(item.device_id);
      }, "lent-card"));
    }
    this._submit = null;
    this._form.replaceChildren(
      el("h2", "", t.away(item.name)), ...(item.content ? [el("p", "lead", item.content)] : []), el("p", "", this.lentText(item)),
      ...(item.content ? [el("p", "hint", t.notHome)] : []), back, more, error, buttons,
    );
    this._overlay.hidden = false;
  };

  /** Back at home; `empty`: what was in it is used up (booked as eaten). False when it did not work. */
  proto.bringBack = async function bringBack(item, empty = false) {
    const hass = this._hass;
    const t = lendingTexts(hass);
    let res;
    try {
      res = await hass.callWS({ type: `${DOMAIN}/lend_back`, ...target(item) });
      this.setLentDue(res.due);
      if (empty) await hass.callWS({ type: `${DOMAIN}/empty`, device_id: item.device_id, outcome: "eaten" });
    } catch {
      return false;
    }
    this._closeDialog();
    const was = res.was;
    const undo = {
      label: t.undo, role: "lent-undo",
      run: async () => {
        try {
          if (empty) await hass.callWS({ type: `${DOMAIN}/undo_recent`, device_id: item.device_id });
          this.setLentDue((await hass.callWS({ type: `${DOMAIN}/lend`, ...target(item), to: was.to, since: was.since, until: was.until || null })).due);
          this.showNotice(t.lent(item.name, was.to));
        } catch {
          this.showNotice(t.failed);
        }
      },
    };
    this.showNotice(t.back(item.name), was ? undo : null);
    return true;
  };

  /** A scan of a lent container: an empty one is back at once, one with contents asks. True when that was it. */
  proto.scannedLent = function scannedLent(row) {
    if (!row || !row.lent) return false;
    if (row.content) this.openLentItem(itemOf(row));
    else {
      this.bringBack(itemOf(row)).then((ok) => {
        if (!ok) this.showNotice(lendingTexts(this._hass).failed);
      });
    }
    return true;
  };

  proto.openLentRow = function openLentRow(row) {
    this.openLentItem(itemOf(row));
  };

  /** The form: for one thing, to change it, or (without `item`) with a choice. */
  proto.openLend = async function openLend(item = null) {
    const hass = this._hass;
    const t = lendingTexts(hass);
    let res;
    let appliances = [];
    try {
      res = await hass.callWS({ type: `${DOMAIN}/lent` });
      if (!item && this.feature("appliances")) appliances = ((await hass.callWS({ type: `${DOMAIN}/appliances` })).appliances || []).filter((a) => !a.lent);
    } catch {
      this.showNotice(t.failed);
      return;
    }
    let pick = null;
    const choices = new Map();
    if (!item) {
      pick = el("select");
      pick.dataset.f = "lend-what";
      const first = el("option", "", t.choose);
      first.value = "";
      pick.append(first);
      const group = (label, things) => {
        if (!things.length) return;
        const box = document.createElement("optgroup");
        box.label = label;
        for (const thing of things) {
          const id = thing.appliance_id || thing.device_id;
          choices.set(id, thing);
          const o = el("option", "", thing.kind === "appliance" ? thing.name : `${thing.name} (${thing.content || t.empty})`);
          o.value = id;
          box.append(o);
        }
        pick.append(box);
      };
      const cmp = (a, b) => a.name.localeCompare(b.name, this._lang(), { numeric: true });
      group(t.containers, this._homeRows().filter((r) => r.kind === "container").map(itemOf).sort(cmp));
      group(t.appliances, appliances.map((a) => ({ kind: "appliance", appliance_id: a.id, name: a.name, content: "" })).sort(cmp));
    }
    const input = (type, value, f) => {
      const i = el("input");
      i.type = type;
      i.value = value || "";
      i.dataset.f = f;
      return i;
    };
    const to = input("text", item && item.to, "lend-to");
    to.maxLength = 60;
    to.placeholder = t.toHint;
    to.autocomplete = "off";
    const since = input("date", (item && item.since) || isoToday(), "lend-since");
    const until = input("date", item && item.until, "lend-until");
    const names = el("div", "choicerow");
    for (const name of (res.names || []).slice(0, 6)) {
      names.append(button("chip", name, () => {
        to.value = name;
      }, "lend-name"));
    }
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const submit = button("submit", item && item.to ? t.change : t.save, null, "lend-save");
    submit.type = "submit";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog(), "lend-cancel"), submit);
    const nothing = !item && !choices.size;
    submit.disabled = nothing;
    this._form.replaceChildren(
      el("h2", "", item ? t.lendTitle(item.name) : t.lend), ...(item && item.content ? [el("p", "hint", item.content)] : []), ...(pick ? [field(t.what, pick)] : []), ...(nothing ? [el("p", "note", t.nothing)] : []),
      field(t.to, to), ...(names.children.length ? [names] : []), field(t.since, since), field(t.until, until), el("p", "hint", t.notHome), error, buttons,
    );
    this._submit = async () => {
      const thing = item || choices.get(pick.value);
      const who = to.value.trim();
      error.textContent = !thing ? t.needWhat : !who ? t.needTo : until.value && until.value < (since.value || isoToday()) ? t.badUntil : "";
      if (error.textContent) return;
      submit.disabled = true;
      try {
        const done = await hass.callWS({ type: `${DOMAIN}/lend`, ...target(thing), to: who, ...(since.value ? { since: since.value } : {}), until: until.value || null });
        this.setLentDue(done.due);
      } catch {
        error.textContent = t.failed;
        submit.disabled = false;
        return;
      }
      this._closeDialog();
      if (this._detail) this._closeDetail();
      this.showNotice(t.lent(thing.name, who));
    };
    this._overlay.hidden = false;
  };

  /** Containers that are away, found by their name, their contents or who has them (the contents are found as usual). */
  proto.lentSearchRows = function lentSearchRows(query, known = []) {
    const q = String(query || "").trim().toLocaleLowerCase();
    if (q.length < 2) return [];
    return this._rows()
      .filter((r) => r.lent && !known.includes(r.id) && [r.name, r.content, r.lent.to].some((v) => String(v || "").toLocaleLowerCase().includes(q)))
      .map((r) => {
        const row = button("searchrow", "", () => this.openLentRow(r), "search-lent");
        row.append(el("span", "name", [r.name, r.content].filter(Boolean).join(" · ")), el("span", "sub", this.lentText(r.lent)));
        return row;
      });
  };

  /** On the page of an appliance. */
  proto.applianceLent = function applianceLent(a) {
    const t = lendingTexts(this._hass);
    const item = { kind: "appliance", appliance_id: a.id, name: a.name, content: "", ...a.lent };
    if (!a.lent) return button("outline", t.lend, () => this.openLend(item), "appliance-lend");
    return button("outline", this.lentText(a.lent), () => this.openLentItem(item), "appliance-lent");
  };
}
