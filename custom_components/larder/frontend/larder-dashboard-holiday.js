/**
 * Larder dashboard (7.64, #518): away – from when to when nobody is at home.
 *
 * Before: what expires until then, with used up, freeze and take along, and recipes of the own book. Meanwhile the
 * reminders wait (the backend does that). Afterwards: what has expired and what the first days need.
 */
const { button, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    menu: "🧳 Urlaub", title: "🧳 Urlaub", intro: "Trag ein, wann niemand zu Hause ist. Larder zeigt vorher, was bis dahin abläuft, hält Erinnerungen zurück, solange ihr weg seid, und rechnet den Verbrauch danach richtig.",
    start: "Weg ab", back: "Zurück am", basics: "Für die ersten Tage immer", basicsHint: "z. B. Milch, Brot, Eier", save: "Speichern", cancel: "Abbrechen", close: "Schließen", edit: "✏️ Zeitraum ändern",
    bad: "„Zurück am“ muss nach „Weg ab“ liegen, höchstens ein Jahr.", failed: "Das hat nicht geklappt.",
    planned: (from, to, n) => `Weg ab ${from}, zurück am ${to}. ${n === 1 ? "Morgen geht es los." : `Noch ${n} Tage.`}`,
    away: (to) => `Ihr seid weg bis ${to}. Erinnerungen an Haltbarkeit und Nachkaufen warten so lange. Rückrufe und „zu warm“ meldet Larder weiter.`,
    backText: (from, to) => `Ihr wart weg vom ${from} bis ${to}. Diese Tage zählen nicht für den Verbrauch.`,
    cancelTrip: "Urlaub absagen", home: "🏠 Wir sind wieder da", done: "Fertig",
    before: "Läuft ab, bevor ihr zurück seid", beforeNone: "Nichts läuft ab, bevor ihr zurück seid.",
    used: "😋 Verbraucht", freeze: "🧊 Einfrieren", take: "🧳 Mitnehmen", thrown: "🗑 Wegwerfen",
    usedDone: (n) => `${n}: verbraucht.`, freezeDone: (n) => `${n}: eingefroren.`, takeDone: (n) => `${n}: mitgenommen.`, thrownDone: (n) => `${n}: weggeworfen.`, undo: "↩ Rückgängig",
    recipes: "Rezepte dafür", recipeSub: (soon, have, total) => `braucht ${soon} davon auf · ${have} von ${total} Zutaten da`,
    expired: "Abgelaufen", expiredNone: "Nichts ist abgelaufen.",
    needed: "Für die ersten Tage", neededNone: "Es fehlt nichts. Was ihr immer braucht, kannst du beim Zeitraum eintragen.", why: { basic: "braucht ihr immer", expired: "abgelaufen", low: "wird knapp" },
    toList: (n) => `🛒 ${n} auf die Einkaufsliste`, listed: (n) => `${n} auf der Einkaufsliste.`, noList: "Dafür ist keine Einkaufsliste gewählt.",
    automation: (names) => `Eure Automation schickt die tägliche Erinnerung: ${names}. Importiere ihren Blueprint einmal neu, sonst meldet sie sich auch im Urlaub.`,
    lineSoon: (n, count) => `🧳 ${n === 1 ? "Morgen" : `In ${n} Tagen`} geht es los${count ? `: ${count} ${count === 1 ? "Sache läuft" : "Sachen laufen"} vorher ab` : ""}`,
    lineAway: (to) => `🧳 Urlaub bis ${to}: Erinnerungen warten`, lineBack: "🧳 Willkommen zurück: das ist abgelaufen, das fehlt",
    days: (n) => (n < 0 ? "abgelaufen" : n === 0 ? "heute" : n === 1 ? "morgen" : `in ${n} Tagen`),
  },
  en: {
    menu: "🧳 Holiday", title: "🧳 Holiday", intro: "Enter when nobody is at home. Larder shows beforehand what expires until then, holds back reminders while you are away, and gets the consumption right afterwards.",
    start: "Away from", back: "Back on", basics: "Always for the first days", basicsHint: "e.g. milk, bread, eggs", save: "Save", cancel: "Cancel", close: "Close", edit: "✏️ Change the dates",
    bad: "“Back on” must be after “Away from”, one year at most.", failed: "That did not work.",
    planned: (from, to, n) => `Away from ${from}, back on ${to}. ${n === 1 ? "You leave tomorrow." : `${n} days to go.`}`,
    away: (to) => `You are away until ${to}. Reminders about dates and buying again wait until then. Larder still reports recalls and “too warm”.`,
    backText: (from, to) => `You were away from ${from} to ${to}. These days do not count for the consumption.`,
    cancelTrip: "Cancel the holiday", home: "🏠 We are back", done: "Done",
    before: "Expires before you are back", beforeNone: "Nothing expires before you are back.",
    used: "😋 Used up", freeze: "🧊 Freeze", take: "🧳 Take along", thrown: "🗑 Throw away",
    usedDone: (n) => `${n}: used up.`, freezeDone: (n) => `${n}: frozen.`, takeDone: (n) => `${n}: taken along.`, thrownDone: (n) => `${n}: thrown away.`, undo: "↩ Undo",
    recipes: "Recipes for it", recipeSub: (soon, have, total) => `uses ${soon} of these · ${have} of ${total} ingredients there`,
    expired: "Expired", expiredNone: "Nothing has expired.",
    needed: "For the first days", neededNone: "Nothing is missing. You can enter what you always need together with the dates.", why: { basic: "you always need it", expired: "expired", low: "running low" },
    toList: (n) => `🛒 Put ${n} on the shopping list`, listed: (n) => `${n} on the shopping list.`, noList: "No shopping list is chosen for these.",
    automation: (names) => `Your automation sends the daily reminder: ${names}. Import its blueprint once again, or it will also report during the holiday.`,
    lineSoon: (n, count) => `🧳 You leave ${n === 1 ? "tomorrow" : `in ${n} days`}${count ? `: ${count} ${count === 1 ? "thing expires" : "things expire"} before you are back` : ""}`,
    lineAway: (to) => `🧳 Holiday until ${to}: reminders wait`, lineBack: "🧳 Welcome back: what has expired, what is missing",
    days: (n) => (n < 0 ? "expired" : n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`),
  },
  fr: {
    menu: "🧳 Vacances", title: "🧳 Vacances", intro: "Indique quand personne n'est à la maison. Larder montre avant ce qui expire d'ici là, retient les rappels pendant l'absence et calcule ensuite la consommation correctement.",
    start: "Absents à partir du", back: "De retour le", basics: "Toujours pour les premiers jours", basicsHint: "par ex. lait, pain, œufs", save: "Enregistrer", cancel: "Annuler", close: "Fermer", edit: "✏️ Modifier les dates",
    bad: "Le retour doit être après le départ, un an au plus.", failed: "Cela n'a pas fonctionné.",
    planned: (from, to, n) => `Absents à partir du ${from}, de retour le ${to}. ${n === 1 ? "Départ demain." : `Encore ${n} jours.`}`,
    away: (to) => `Vous êtes absents jusqu'au ${to}. Les rappels de dates et d'achats attendent. Larder signale toujours les rappels de produits et « trop chaud ».`,
    backText: (from, to) => `Vous étiez absents du ${from} au ${to}. Ces jours ne comptent pas pour la consommation.`,
    cancelTrip: "Annuler les vacances", home: "🏠 Nous sommes de retour", done: "Terminé",
    before: "Expire avant votre retour", beforeNone: "Rien n'expire avant votre retour.",
    used: "😋 Consommé", freeze: "🧊 Congeler", take: "🧳 Emporter", thrown: "🗑 Jeter",
    usedDone: (n) => `${n} : consommé.`, freezeDone: (n) => `${n} : congelé.`, takeDone: (n) => `${n} : emporté.`, thrownDone: (n) => `${n} : jeté.`, undo: "↩ Annuler",
    recipes: "Recettes pour cela", recipeSub: (soon, have, total) => `en utilise ${soon} · ${have} ingrédients sur ${total} présents`,
    expired: "Expiré", expiredNone: "Rien n'a expiré.",
    needed: "Pour les premiers jours", neededNone: "Il ne manque rien. Ce qu'il vous faut toujours peut être indiqué avec les dates.", why: { basic: "toujours nécessaire", expired: "expiré", low: "bientôt vide" },
    toList: (n) => `🛒 Mettre ${n} sur la liste de courses`, listed: (n) => `${n} sur la liste de courses.`, noList: "Aucune liste de courses n'est choisie pour cela.",
    automation: (names) => `Votre automatisation envoie le rappel quotidien : ${names}. Réimportez son blueprint une fois, sinon elle écrit aussi pendant les vacances.`,
    lineSoon: (n, count) => `🧳 Départ ${n === 1 ? "demain" : `dans ${n} jours`}${count ? ` : ${count} ${count === 1 ? "chose expire" : "choses expirent"} avant le retour` : ""}`,
    lineAway: (to) => `🧳 Vacances jusqu'au ${to} : les rappels attendent`, lineBack: "🧳 Bon retour : ce qui a expiré, ce qui manque",
    days: (n) => (n < 0 ? "expiré" : n === 0 ? "aujourd'hui" : n === 1 ? "demain" : `dans ${n} jours`),
  },
  nl: {
    menu: "🧳 Vakantie", title: "🧳 Vakantie", intro: "Vul in wanneer er niemand thuis is. Larder laat vooraf zien wat tot dan verloopt, houdt herinneringen tegen zolang jullie weg zijn en rekent het verbruik daarna goed.",
    start: "Weg vanaf", back: "Terug op", basics: "Altijd voor de eerste dagen", basicsHint: "bijv. melk, brood, eieren", save: "Opslaan", cancel: "Annuleren", close: "Sluiten", edit: "✏️ Periode wijzigen",
    bad: "„Terug op” moet na „Weg vanaf” liggen, hoogstens een jaar.", failed: "Dat is niet gelukt.",
    planned: (from, to, n) => `Weg vanaf ${from}, terug op ${to}. ${n === 1 ? "Morgen gaan jullie weg." : `Nog ${n} dagen.`}`,
    away: (to) => `Jullie zijn weg tot ${to}. Herinneringen aan houdbaarheid en bijkopen wachten zolang. Terugroepacties en „te warm” meldt Larder nog steeds.`,
    backText: (from, to) => `Jullie waren weg van ${from} tot ${to}. Deze dagen tellen niet mee voor het verbruik.`,
    cancelTrip: "Vakantie annuleren", home: "🏠 We zijn weer thuis", done: "Klaar",
    before: "Verloopt voordat jullie terug zijn", beforeNone: "Er verloopt niets voordat jullie terug zijn.",
    used: "😋 Verbruikt", freeze: "🧊 Invriezen", take: "🧳 Meenemen", thrown: "🗑 Weggooien",
    usedDone: (n) => `${n}: verbruikt.`, freezeDone: (n) => `${n}: ingevroren.`, takeDone: (n) => `${n}: meegenomen.`, thrownDone: (n) => `${n}: weggegooid.`, undo: "↩ Ongedaan maken",
    recipes: "Recepten hiervoor", recipeSub: (soon, have, total) => `gebruikt er ${soon} van · ${have} van ${total} ingrediënten in huis`,
    expired: "Verlopen", expiredNone: "Er is niets verlopen.",
    needed: "Voor de eerste dagen", neededNone: "Er ontbreekt niets. Wat jullie altijd nodig hebben kun je bij de periode invullen.", why: { basic: "altijd nodig", expired: "verlopen", low: "bijna op" },
    toList: (n) => `🛒 ${n} op de boodschappenlijst`, listed: (n) => `${n} op de boodschappenlijst.`, noList: "Hiervoor is geen boodschappenlijst gekozen.",
    automation: (names) => `Jullie automatisering stuurt de dagelijkse herinnering: ${names}. Importeer de blueprint één keer opnieuw, anders meldt zij zich ook tijdens de vakantie.`,
    lineSoon: (n, count) => `🧳 ${n === 1 ? "Morgen" : `Over ${n} dagen`} gaan jullie weg${count ? `: ${count} ${count === 1 ? "ding verloopt" : "dingen verlopen"} voor de terugkeer` : ""}`,
    lineAway: (to) => `🧳 Vakantie tot ${to}: herinneringen wachten`, lineBack: "🧳 Welkom terug: wat is verlopen, wat ontbreekt",
    days: (n) => (n < 0 ? "verlopen" : n === 0 ? "vandaag" : n === 1 ? "morgen" : `over ${n} dagen`),
  },
};
export const holidayTexts = (hass) => pickLang(TEXT, hass);

const AHEAD = 7; // days before, from when on the start page says it
const MAX_ROWS = 60;
const iso = (plus = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + plus);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const noon = (day) => Date.parse(`${day}T12:00:00`);
const daysTo = (day) => Math.round((noon(day) - noon(iso())) / 86400000);

export function installHoliday(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const shown = (hass, day) => new Date(`${day}T12:00:00`).toLocaleDateString(String((hass && hass.language) || "en"), { weekday: "short", day: "numeric", month: "long" });

  proto.setHoliday = function setHoliday(status) {
    const next = status || null;
    if (JSON.stringify(next) === JSON.stringify(this._holiday || null)) return;
    this._holiday = next;
    this._sig = "";
    this._update();
  };

  /** What expires before somebody is back (also already expired); frozen food and vouchers keep. */
  proto.holidayRows = function holidayRows(before) {
    return this._homeRows().filter((r) => r.content && r.days !== null && r.days !== undefined && r.days < before && !r.frozen && r.kind !== "voucher" && !r.leisure)
      .sort((a, b) => a.days - b.days || a.content.localeCompare(b.content, this._lang()));
  };

  /** Start page, "To do". */
  proto.holidayLine = function holidayLine() {
    const h = this._holiday;
    if (!h) return null;
    const t = holidayTexts(this._hass);
    let text = null;
    if (h.phase === "planned") {
      const left = daysTo(h.start);
      if (left <= AHEAD) text = t.lineSoon(Math.max(1, left), this.holidayRows(daysTo(h.back)).length);
    } else text = h.phase === "away" ? t.lineAway(shown(this._hass, h.back)) : t.lineBack;
    if (!text) return null;
    const p = el("p", "goalline");
    p.append(button("link", text, () => this.openHoliday(), "holiday-line"));
    return p;
  };

  /** One thing with its buttons; done: struck through, undo in the message. */
  proto.holidayRow = function holidayRow(row, freezable, over) {
    const hass = this._hass;
    const t = holidayTexts(hass);
    const node = el("div", "holidayrow");
    node.dataset.id = row.id;
    let left = Math.max(1, Number(row.count) || 1);
    const name = el("span", "name", row.content);
    const sub = el("span", "sub");
    const text = el("span", "text");
    text.append(name, sub);
    const say = () => (sub.textContent = [row.kind !== "container" && left > 1 ? `${left}×` : null, t.days(row.days), row.areaName].filter(Boolean).join(" · "));
    say();
    const acts = el("div", "tileacts");
    const pack = ["pack", "household", "medicine"].includes(row.kind);
    const act = (label, role, message, calls, all = false) => {
      const b = button("", label, async () => {
        for (const x of acts.querySelectorAll("button")) x.disabled = true;
        try {
          await hass.callWS(calls);
        } catch {
          this.showNotice(t.failed);
          for (const x of acts.querySelectorAll("button")) x.disabled = false;
          return;
        }
        const before = left;
        left = all ? 0 : left - 1;
        const draw = () => {
          node.classList.toggle("done", left <= 0);
          for (const x of acts.querySelectorAll("button")) x.disabled = left <= 0;
          say();
        };
        draw();
        this.showNotice(message(row.content), {
          label: t.undo, role: "notice-undo",
          run: async () => {
            try {
              await hass.callWS({ type: `${DOMAIN}/undo_recent`, ...(role === "holiday-freeze" ? {} : { device_id: row.id }) });
              left = before;
              draw();
            } catch {
              this.showNotice(t.failed);
            }
          },
        });
      }, role);
      b.setAttribute("aria-label", `${label}: ${row.content}`);
      acts.append(b);
    };
    const one = (outcome) => (pack ? { type: `${DOMAIN}/pack_take`, device_id: row.id, outcome } : { type: `${DOMAIN}/empty`, device_id: row.id, outcome });
    const whole = (outcome) => ({ type: `${DOMAIN}/empty`, device_id: row.id, outcome });
    if (over) act(t.thrown, "holiday-thrown", t.thrownDone, whole("thrown"), true);
    act(t.used, "holiday-used", t.usedDone, one("eaten"), !pack);
    if (!over && freezable) act(t.freeze, "holiday-freeze", t.freezeDone, { type: `${DOMAIN}/freeze`, device_id: row.id }, true);
    if (!over) act(t.take, "holiday-take", t.takeDone, whole("eaten"), true);
    node.append(text, acts);
    return node;
  };

  /** What the first days need, ticked; one tap puts it onto the lists. */
  proto.holidayNeeded = function holidayNeeded(list) {
    const hass = this._hass;
    const t = holidayTexts(hass);
    const box = el("section", "stockitem holidayneeded");
    box.dataset.role = "holiday-needed";
    box.append(el("h3", "", t.needed));
    if (!list.length) {
      box.append(el("p", "hint", t.neededNone));
      return box;
    }
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const ticks = list.map((item) => {
      const tick = el("input");
      tick.type = "checkbox";
      tick.checked = true;
      tick.addEventListener("change", () => draw());
      const label = el("label", "check");
      const text = el("span", "", item.name);
      text.append(el("span", "sub", ` · ${t.why[item.why] || ""}`));
      label.append(tick, text);
      box.append(label);
      return [tick, item.name];
    });
    const chosen = () => ticks.filter(([tick]) => tick.checked && !tick.disabled);
    const go = button("primary", "", async () => {
      const now = chosen();
      go.disabled = true;
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/shopping_add_many`, items: now.map(([, name]) => name) });
        const failed = new Set(res.failed || []);
        for (const [tick, name] of now) if (!failed.has(name)) tick.disabled = true;
        const count = now.length - failed.size;
        status.textContent = [count ? t.listed(count) : null, failed.size ? t.noList : null].filter(Boolean).join(" ");
      } catch {
        status.textContent = t.failed;
      }
      draw();
    }, "holiday-to-list");
    const draw = () => {
      const n = chosen().length;
      go.textContent = t.toList(n);
      go.disabled = !n;
      go.hidden = !n && ticks.every(([tick]) => tick.disabled);
    };
    draw();
    box.append(go, status);
    return box;
  };

  /** More → Holiday. Without a period: the form. */
  proto.openHoliday = async function openHoliday() {
    const hass = this._hass;
    const t = holidayTexts(hass);
    let res;
    try {
      res = await hass.callWS({ type: `${DOMAIN}/holiday` });
    } catch {
      this.showNotice(t.failed);
      return;
    }
    this.showHoliday(res);
  };

  proto.showHoliday = function showHoliday(res) {
    const hass = this._hass;
    const t = holidayTexts(hass);
    const h = res.holiday;
    this.setHoliday(h);
    if (!h) {
      this.openHolidayForm(res);
      return;
    }
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const end = (after) => async () => {
      try {
        after(await hass.callWS({ type: `${DOMAIN}/holiday_end` }));
      } catch {
        error.textContent = t.failed;
      }
    };
    const closed = (next) => {
      this.setHoliday(next.holiday);
      this._closeDialog();
    };
    const from = shown(hass, h.start);
    const to = shown(hass, h.back);
    const parts = [el("h2", "", t.title)];
    const section = (title, rows, none, over) => {
      const box = el("section", "holidaylist");
      box.dataset.role = over ? "holiday-expired" : "holiday-before";
      const can = new Set(res.freezable || []);
      box.append(el("h3", "", title), ...(rows.length ? rows.slice(0, MAX_ROWS).map((r) => this.holidayRow(r, can.has(r.id), over || r.days < 0)) : [el("p", "hint", none)]));
      return box;
    };
    const actions = el("div", "lentmore");
    const left = daysTo(h.back);
    if (h.phase === "planned") {
      parts.push(el("p", "", t.planned(from, to, daysTo(h.start))), section(t.before, this.holidayRows(left), t.beforeNone, false));
      if ((res.recipes || []).length) {
        const box = el("section", "holidaylist");
        box.dataset.role = "holiday-recipes";
        box.append(el("h3", "", t.recipes));
        for (const r of res.recipes) {
          const b = button("barcoderow", "", () => {
            this._closeDialog();
            this.openBookRecipe(r.recipe_id);
          }, "holiday-recipe");
          b.append(el("span", "name", r.title), el("span", "sub", t.recipeSub(r.soon, r.have, r.total)));
          box.append(b);
        }
        parts.push(box);
      }
      actions.append(button("link", t.edit, () => this.openHolidayForm(res), "holiday-edit"), button("link", t.cancelTrip, end(closed), "holiday-cancel"));
    } else if (h.phase === "away") {
      parts.push(el("p", "", t.away(to)), button("primary", t.home, end((next) => (next.holiday ? this.showHoliday(next) : closed(next))), "holiday-home"), this.holidayNeeded(res.needed || []), section(t.before, this.holidayRows(left), t.beforeNone, false));
      actions.append(button("link", t.edit, () => this.openHolidayForm(res), "holiday-edit"));
    } else {
      parts.push(el("p", "", t.backText(from, to)), section(t.expired, this.holidayRows(0), t.expiredNone, true), this.holidayNeeded(res.needed || []));
      actions.append(button("link", t.edit, () => this.openHolidayForm(res), "holiday-edit"));
    }
    if (h.phase !== "back") parts.push(...this.holidayAutomations(res));
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog(), "holiday-close"));
    if (h.phase === "back") buttons.append(button("submit", t.done, end(closed), "holiday-done"));
    this._submit = null;
    this._form.replaceChildren(...parts, actions, error, buttons);
    this._overlay.hidden = false;
  };

  /** An automation made from an older blueprint does not know about it. */
  proto.holidayAutomations = function holidayAutomations(res) {
    if (!(res.automations || []).length) return [];
    const line = el("p", "hint", holidayTexts(this._hass).automation(res.automations.join(", ")));
    line.dataset.role = "holiday-automation";
    return [line];
  };

  proto.openHolidayForm = function openHolidayForm(res) {
    const hass = this._hass;
    const t = holidayTexts(hass);
    const h = res.holiday;
    const input = (type, value, f) => {
      const i = el("input");
      i.type = type;
      i.value = value || "";
      i.dataset.f = f;
      return i;
    };
    const start = input("date", h ? h.start : iso(1), "holiday-start");
    const back = input("date", h ? h.back : "", "holiday-back");
    const basics = input("text", (res.basics || []).join(", "), "holiday-basics");
    basics.placeholder = t.basicsHint;
    basics.maxLength = 500;
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const ok = button("submit", t.save, null, "holiday-save");
    ok.type = "submit";
    this._submit = async () => {
      error.textContent = "";
      const days = start.value && back.value ? (noon(back.value) - noon(start.value)) / 86400000 : 0;
      if (Math.round(days) < 1 || days > 366) {
        error.textContent = t.bad;
        back.focus();
        return;
      }
      ok.disabled = true;
      const list = [...new Set(basics.value.split(/[,;\n]/).map((s) => s.trim().slice(0, 120)).filter(Boolean))].slice(0, 30);
      try {
        const next = await hass.callWS({ type: `${DOMAIN}/holiday_set`, start: start.value, back: back.value, basics: list });
        if (next.holiday) this.showHoliday(next);
        else {
          this.setHoliday(null);
          this._closeDialog();
        }
      } catch {
        error.textContent = t.failed;
        ok.disabled = false;
      }
    };
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => (h ? this.showHoliday(res) : this._closeDialog()), "holiday-form-cancel"), ok);
    this._form.replaceChildren(el("h2", "", t.title), el("p", "hint", t.intro), field(t.start, start), field(t.back, back), field(t.basics, basics), ...this.holidayAutomations(res), error, buttons);
    this._overlay.hidden = false;
  };
}
