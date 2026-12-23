/**
 * Larder dashboard (7.22, #434): what for, why – one tap in the message after taking or throwing away, never required.
 * The feature "reasons" (settings) switches it off. `installReasons` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const THROWN = ["mouldy", "too_much", "forgotten", "taste"];
const TAKEN = ["baking", "gift"];

const TEXT = {
  de: {
    why: { mouldy: "🦠 verschimmelt", too_much: "🛒 zu viel gekauft", forgotten: "💭 vergessen", taste: "👎 schmeckte nicht", baking: "🧁 zum Backen", gift: "🎁 verschenkt" },
    askThrown: "Warum?",
    askTaken: "🗒 Wofür?",
    more: "anderer Grund …",
    titleThrown: (p) => `Warum weggeworfen: ${p}`,
    titleTaken: (p) => `Wofür: ${p}`,
    own: "Eigener Text",
    recent: "Zuletzt",
    none: "Ohne Angabe",
    save: "Speichern",
    cancel: "Abbrechen",
    saved: (p, w) => `Notiert – ${p}: ${w}`,
    cleared: (p) => `${p}: Angabe entfernt.`,
    failed: "Das konnte nicht notiert werden.",
    edit: (p) => `Grund oder Zweck ändern: ${p}`,
    statTitle: "🗒 Warum weggeworfen, wofür entnommen",
    statThrown: "Weggeworfen, weil",
    statTaken: "Entnommen für",
    tip: (p, w, n) => `${p}: ${n}× ${w}`,
    advice: { mouldy: "Kleiner kaufen oder einfrieren?", too_much: "Kleiner kaufen?", forgotten: "Weiter nach vorn stellen?", taste: "Etwas anderes kaufen?" },
    statHint: "Gezählt wird nur, was ihr angetippt habt. Hinweise ab dreimal demselben Grund in vier Monaten.",
    usedIn: "Verwendet in",
  },
  en: {
    why: { mouldy: "🦠 mouldy", too_much: "🛒 bought too much", forgotten: "💭 forgotten", taste: "👎 did not taste good", baking: "🧁 for baking", gift: "🎁 given away" },
    askThrown: "Why?",
    askTaken: "🗒 What for?",
    more: "another reason …",
    titleThrown: (p) => `Why thrown away: ${p}`,
    titleTaken: (p) => `What for: ${p}`,
    own: "Own words",
    recent: "Used last",
    none: "No reason",
    save: "Save",
    cancel: "Cancel",
    saved: (p, w) => `Noted – ${p}: ${w}`,
    cleared: (p) => `${p}: reason removed.`,
    failed: "That could not be noted.",
    edit: (p) => `Change reason or purpose: ${p}`,
    statTitle: "🗒 Why thrown away, what taken for",
    statThrown: "Thrown away because",
    statTaken: "Taken for",
    tip: (p, w, n) => `${p}: ${n}× ${w}`,
    advice: { mouldy: "Buy smaller or freeze?", too_much: "Buy smaller?", forgotten: "Put it further to the front?", taste: "Buy something else?" },
    statHint: "Only what you tapped is counted. Hints from three times the same reason in four months.",
    usedIn: "Used in",
  },
  fr: {
    why: { mouldy: "🦠 moisi", too_much: "🛒 trop acheté", forgotten: "💭 oublié", taste: "👎 pas bon", baking: "🧁 pour la pâtisserie", gift: "🎁 offert" },
    askThrown: "Pourquoi ?",
    askTaken: "🗒 Pour quoi ?",
    more: "autre raison …",
    titleThrown: (p) => `Pourquoi jeté : ${p}`,
    titleTaken: (p) => `Pour quoi : ${p}`,
    own: "Tes mots",
    recent: "Récemment",
    none: "Sans raison",
    save: "Enregistrer",
    cancel: "Annuler",
    saved: (p, w) => `Noté – ${p} : ${w}`,
    cleared: (p) => `${p} : raison supprimée.`,
    failed: "Impossible de noter cela.",
    edit: (p) => `Changer la raison ou le but : ${p}`,
    statTitle: "🗒 Pourquoi jeté, pour quoi pris",
    statThrown: "Jeté parce que",
    statTaken: "Pris pour",
    tip: (p, w, n) => `${p} : ${n}× ${w}`,
    advice: { mouldy: "Acheter plus petit ou congeler ?", too_much: "Acheter plus petit ?", forgotten: "Ranger plus devant ?", taste: "Acheter autre chose ?" },
    statHint: "Seul ce que vous avez touché est compté. Conseils à partir de trois fois la même raison en quatre mois.",
    usedIn: "Utilisé dans",
  },
  nl: {
    why: { mouldy: "🦠 beschimmeld", too_much: "🛒 te veel gekocht", forgotten: "💭 vergeten", taste: "👎 niet lekker", baking: "🧁 om te bakken", gift: "🎁 weggegeven" },
    askThrown: "Waarom?",
    askTaken: "🗒 Waarvoor?",
    more: "andere reden …",
    titleThrown: (p) => `Waarom weggegooid: ${p}`,
    titleTaken: (p) => `Waarvoor: ${p}`,
    own: "Eigen woorden",
    recent: "Laatst gebruikt",
    none: "Geen reden",
    save: "Opslaan",
    cancel: "Annuleren",
    saved: (p, w) => `Genoteerd – ${p}: ${w}`,
    cleared: (p) => `${p}: reden verwijderd.`,
    failed: "Dat kon niet worden genoteerd.",
    edit: (p) => `Reden of doel wijzigen: ${p}`,
    statTitle: "🗒 Waarom weggegooid, waarvoor gepakt",
    statThrown: "Weggegooid omdat",
    statTaken: "Gepakt voor",
    tip: (p, w, n) => `${p}: ${n}× ${w}`,
    advice: { mouldy: "Kleiner kopen of invriezen?", too_much: "Kleiner kopen?", forgotten: "Verder naar voren zetten?", taste: "Iets anders kopen?" },
    statHint: "Alleen wat jullie aantikten telt. Tips vanaf drie keer dezelfde reden in vier maanden.",
    usedIn: "Gebruikt in",
  },
};

export function reasonTexts(hass) {
  return pickLang(TEXT, hass);
}

/** The reason of a booking in words (the own words are its note already). */
export function whyText(record, hass) {
  return record && record.why && record.why !== "own" ? reasonTexts(hass).why[record.why] || "" : "";
}

export function installReasons(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };

  proto._asksWhy = function _asksWhy() {
    return !this.feature || this.feature("reasons");
  };

  proto._noteWhy = async function _noteWhy({ content, recordId = null, deviceId = null }, why, note = "") {
    const t = reasonTexts(this._hass);
    try {
      await this._hass.callWS({ type: `${DOMAIN}/take_why`, why, ...(recordId ? { record_id: recordId } : deviceId ? { device_id: deviceId } : {}), ...(why === "own" ? { note } : {}) });
      this.showNotice(why ? t.saved(content, why === "own" ? note : t.why[why]) : t.cleared(content));
      return true;
    } catch {
      this.showNotice(t.failed);
      return false;
    }
  };

  /** Buttons for the message after taking: the reasons themselves when thrown away, else one "What for?". */
  proto.whyActions = function whyActions(content, outcome, deviceId = null) {
    if (!this._asksWhy() || !content) return [];
    const t = reasonTexts(this._hass);
    const about = { content, deviceId, outcome };
    if (outcome !== "thrown") return [{ label: t.askTaken, role: "why-open", run: () => this.openWhy(about) }];
    return [
      ...THROWN.map((why) => ({ label: t.why[why], role: `why-${why}`, run: () => this._noteWhy(about, why) })),
      { label: t.more, role: "why-open", run: () => this.openWhy(about) },
    ];
  };

  /** The dialog: reasons, the own words used last, an own text. Also from the journal (`recordId`, `current`). */
  proto.openWhy = async function openWhy(about) {
    const t = reasonTexts(this._hass);
    const thrown = about.outcome === "thrown";
    let recent = [];
    try {
      recent = (((await this._hass.callWS({ type: `${DOMAIN}/why_recent` })) || {}).recent || []).filter((r) => !!r.thrown === thrown).slice(0, 5);
    } catch {
      recent = [];
    }
    const done = async (why, note) => {
      const ok = await this._noteWhy(about, why, note);
      if (ok) {
        this._closeDialog();
        if (about.onDone) about.onDone();
      }
    };
    const chips = el("div", "chips whychips");
    for (const why of thrown ? THROWN : TAKEN) {
      const chip = button("chip", t.why[why], () => done(why), `whypick-${why}`);
      chip.setAttribute("aria-pressed", String(about.current === why));
      chips.append(chip);
    }
    const parts = [el("h2", "", (thrown ? t.titleThrown : t.titleTaken)(about.content)), chips];
    if (recent.length) {
      const last = el("div", "chips whychips");
      last.dataset.role = "why-recent";
      for (const r of recent) last.append(button("chip", r.text, () => done("own", r.text), "whypick-recent"));
      parts.push(el("p", "hint", t.recent), last);
    }
    const own = el("input");
    own.type = "text";
    own.maxLength = 120;
    own.placeholder = t.own;
    own.setAttribute("aria-label", t.own);
    own.dataset.role = "why-own";
    if (about.current === "own") own.value = about.note || "";
    const buttons = el("div", "buttons");
    const submit = button("submit", t.save, null, "why-save");
    submit.type = "submit";
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), ...(about.current ? [button("", t.none, () => done(null), "why-none")] : []), submit);
    parts.push(own, buttons);
    this._form.replaceChildren(...parts);
    this._submit = () => (own.value.trim() ? done("own", own.value.trim()) : own.focus());
    this._overlay.hidden = false;
  };

  /** 🗒 in a row of the journal: name or change the reason afterwards. */
  proto.whyJournalButton = function whyJournalButton(record, onDone) {
    if (!this._asksWhy() || record.undone || !["taken", "eaten", "thrown"].includes(record.kind)) return null;
    const t = reasonTexts(this._hass);
    const b = button("link", "🗒", () => this.openWhy({ content: record.content, recordId: record.id, outcome: record.kind, current: record.why, note: record.note, onDone }), "journal-why");
    b.title = t.edit(record.content);
    b.setAttribute("aria-label", b.title);
    return b;
  };

  /** Statistics: the most common reasons and what keeps coming back. */
  proto.reasonsBox = function reasonsBox(reasons) {
    if (!reasons || !this._asksWhy()) return null;
    const t = reasonTexts(this._hass);
    const box = el("section", "stat");
    box.dataset.role = "stats-reasons";
    box.append(el("h3", "", t.statTitle));
    const list = (title, rows) => {
      if (!rows.length) return;
      const ol = el("ol", "rank");
      for (const [name, n] of rows) {
        const li = el("li");
        li.append(el("span", "name", name), el("span", "count", `${n}×`));
        ol.append(li);
      }
      box.append(el("p", "note", title), ol);
    };
    list(t.statThrown, (reasons.thrown || []).map((r) => [t.why[r.why] || r.why, r.n]));
    list(t.statTaken, [...(reasons.taken || []).map((r) => [t.why[r.why] || r.why, r.n]), ...(reasons.own || []).map((r) => [r.text, r.n])]);
    for (const tip of reasons.tips || []) {
      const p = el("p", "note", `💡 ${t.tip(tip.product, t.why[tip.why] || tip.why, tip.n)} – ${t.advice[tip.why] || ""}`);
      p.dataset.role = "reason-tip";
      box.append(p);
    }
    box.append(el("p", "hint", t.statHint));
    return box;
  };

  /** #435, product view: "Used in: Pancakes (4×), Pizza (2×)". */
  proto.usedInLine = function usedInLine(dishes) {
    if (!dishes || !dishes.length) return null;
    const p = el("p", "sub", `🍳 ${reasonTexts(this._hass).usedIn}: ${dishes.map((d) => `${d.title} (${d.n}×)`).join(", ")}`);
    p.dataset.role = "product-used-in";
    return p;
  };
}
