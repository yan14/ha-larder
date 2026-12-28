/**
 * Larder dashboard (7.45, #53): who put it away and who took it.
 *
 * Only while the feature "people" is on (off by default): a line at an entry, the last bookings in the product view and
 * More → 👥 People (not being named, phones, shared devices, figures per person). No ranking anywhere: the alphabet.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { journalLine, journalTexts } = await import(`./larder-dashboard-journal.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    menu: "👥 Personen", title: "👥 Personen", close: "Schließen", error: "Das hat gerade nicht geklappt.", saved: "Gespeichert.",
    unknown: "unbekannt", and: " und ", by: (who, day) => `📥 Eingelagert von ${who} · ${day}`, nobody: (day) => `📥 Eingelagert ${day} · von wem, ist nicht bekannt`,
    last: "Zuletzt", who: "👥 Wer zuletzt",
    intro: "Larder zeigt am Eintrag und in der Produktansicht, wer etwas eingeräumt, entnommen oder geleert hat. Automationen, Lautsprecher und gemeinsame Geräte bleiben „unbekannt“.",
    me: "Ich möchte nicht genannt werden", meHint: "Dein Name erscheint dann weder am Eintrag noch in Zahlen, auch nicht im Journal der anderen. Was dir bisher zugeordnet war, wird „unbekannt“ und kommt nicht zurück.", meAsk: "Deinen Namen jetzt überall entfernen? Die bisherige Zuordnung lässt sich nicht wiederherstellen.",
    phones: "Wer bekommt was?", phonesHint: "In den Blueprints „Tägliche Zusammenfassung“ und „Angebrochenes“ die Option „Only the person it concerns“ einschalten. Dann hört nur die Person davon, die es eingelagert hat. Ohne bekannte Person oder ohne Handy geht es an alle.",
    phone: (name) => `Handy von ${name}`, auto: (phone) => (phone ? `automatisch: ${phone}` : "automatisch (keins gefunden)"), none: "keins, dann an alle",
    shared: "Gemeinsames Gerät (Tablet)", leftOut: "möchte nicht genannt werden", leaveOut: "nicht nennen", leaveOutAsk: (name) => `${name} nicht mehr nennen? Das kann nur ${name} selbst wieder ändern.`,
    stats: "Zahlen je Person", statsOn: "Zahlen je Person zählen", statsHint: "Zählt Buchungen je Monat, für alle im Haushalt sichtbar. Keine Rangliste, sortiert nach dem Alphabet. Genuss / Hobby zählt nie mit.",
    since: (day) => `Gezählt seit ${day}.`, empty: "Noch keine Buchungen.", head: ["Person", "eingeräumt", "verbraucht", "weggeworfen"],
  },
  en: {
    menu: "👥 People", title: "👥 People", close: "Close", error: "That did not work just now.", saved: "Saved.",
    unknown: "unknown", and: " and ", by: (who, day) => `📥 Put away by ${who} · ${day}`, nobody: (day) => `📥 Put away ${day} · it is not known by whom`,
    last: "Last", who: "👥 Who, most recently",
    intro: "Larder shows at an entry and in the product view who put something away, took it or emptied it. Automations, speakers and shared devices stay “unknown”.",
    me: "I do not want to be named", meHint: "Your name then appears neither at an entry nor in figures, nor in the journal of the others. What was assigned to you so far becomes “unknown” and does not come back.", meAsk: "Remove your name everywhere now? What was assigned to you so far cannot be restored.",
    phones: "Who gets what?", phonesHint: "Switch on the option “Only the person it concerns” in the blueprints “Daily summary” and “Opened items”. Then only the person who put it away hears of it. Without a known person or without a phone it goes to everybody.",
    phone: (name) => `Phone of ${name}`, auto: (phone) => (phone ? `automatic: ${phone}` : "automatic (none found)"), none: "none, then to everybody",
    shared: "Shared device (tablet)", leftOut: "does not want to be named", leaveOut: "do not name", leaveOutAsk: (name) => `Stop naming ${name}? Only ${name} can change that back.`,
    stats: "Figures per person", statsOn: "Count figures per person", statsHint: "Counts bookings per month, visible to everybody in the household. No ranking, sorted by the alphabet. Leisure / hobby never counts.",
    since: (day) => `Counted since ${day}.`, empty: "No bookings yet.", head: ["Person", "put away", "used", "thrown away"],
  },
  fr: {
    menu: "👥 Personnes", title: "👥 Personnes", close: "Fermer", error: "Cela n'a pas marché.", saved: "Enregistré.",
    unknown: "inconnu", and: " et ", by: (who, day) => `📥 Rangé par ${who} · ${day}`, nobody: (day) => `📥 Rangé le ${day} · on ne sait pas par qui`,
    last: "Dernièrement", who: "👥 Qui, dernièrement",
    intro: "Larder montre sur l'entrée et dans la vue du produit qui a rangé, pris ou vidé quelque chose. Les automatisations, les enceintes et les appareils partagés restent « inconnu ».",
    me: "Je ne veux pas être nommé", meHint: "Votre nom n'apparaît alors ni sur une entrée ni dans les chiffres, ni dans le journal des autres. Ce qui vous était attribué devient « inconnu » et ne revient pas.", meAsk: "Retirer votre nom partout maintenant ? Ce qui vous était attribué ne pourra pas être rétabli.",
    phones: "Qui reçoit quoi ?", phonesHint: "Activez l'option « Only the person it concerns » dans les blueprints « Résumé quotidien » et « Entamés ». Seule la personne qui l'a rangé est alors prévenue. Sans personne connue ou sans téléphone, tout le monde l'est.",
    phone: (name) => `Téléphone de ${name}`, auto: (phone) => (phone ? `automatique : ${phone}` : "automatique (aucun trouvé)"), none: "aucun, donc à tous",
    shared: "Appareil partagé (tablette)", leftOut: "ne veut pas être nommé", leaveOut: "ne pas nommer", leaveOutAsk: (name) => `Ne plus nommer ${name} ? Seul ${name} pourra revenir en arrière.`,
    stats: "Chiffres par personne", statsOn: "Compter par personne", statsHint: "Compte les opérations par mois, visible pour tout le foyer. Pas de classement, ordre alphabétique. Plaisir / loisir ne compte jamais.",
    since: (day) => `Compté depuis le ${day}.`, empty: "Pas encore d'opérations.", head: ["Personne", "rangé", "utilisé", "jeté"],
  },
  nl: {
    menu: "👥 Personen", title: "👥 Personen", close: "Sluiten", error: "Dat lukte nu niet.", saved: "Opgeslagen.",
    unknown: "onbekend", and: " en ", by: (who, day) => `📥 Opgeborgen door ${who} · ${day}`, nobody: (day) => `📥 Opgeborgen ${day} · door wie is niet bekend`,
    last: "Laatst", who: "👥 Wie, laatst",
    intro: "Larder laat bij een item en in de productweergave zien wie iets heeft opgeborgen, gepakt of leeggemaakt. Automatiseringen, luidsprekers en gedeelde apparaten blijven ‘onbekend’.",
    me: "Ik wil niet genoemd worden", meHint: "Je naam staat dan niet bij een item, niet in cijfers en ook niet in het journaal van de anderen. Wat aan jou was toegewezen wordt ‘onbekend’ en komt niet terug.", meAsk: "Je naam nu overal verwijderen? Wat aan jou was toegewezen kan niet worden hersteld.",
    phones: "Wie krijgt wat?", phonesHint: "Zet in de blueprints ‘Dagelijks overzicht’ en ‘Aangebroken’ de optie ‘Only the person it concerns’ aan. Dan hoort alleen de persoon ervan die het heeft opgeborgen. Zonder bekende persoon of zonder telefoon gaat het naar iedereen.",
    phone: (name) => `Telefoon van ${name}`, auto: (phone) => (phone ? `automatisch: ${phone}` : "automatisch (geen gevonden)"), none: "geen, dan naar iedereen",
    shared: "Gedeeld apparaat (tablet)", leftOut: "wil niet genoemd worden", leaveOut: "niet noemen", leaveOutAsk: (name) => `${name} niet meer noemen? Alleen ${name} zelf kan dat terugdraaien.`,
    stats: "Cijfers per persoon", statsOn: "Cijfers per persoon tellen", statsHint: "Telt boekingen per maand, zichtbaar voor iedereen in huis. Geen ranglijst, op alfabet. Genot / hobby telt nooit mee.",
    since: (day) => `Geteld sinds ${day}.`, empty: "Nog geen boekingen.", head: ["Persoon", "opgeborgen", "gebruikt", "weggegooid"],
  },
};

export function peopleTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installPeople(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const lang = (hass) => String((hass && hass.language) || "en");
  const day = (hass, iso) => {
    const d = new Date(String(iso).length === 10 ? `${iso}T12:00:00` : iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(lang(hass), { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  proto.peopleOn = function peopleOn() {
    return !!this._features && this._features.people === true;
  };

  const bookingLine = (hass, b) => journalLine({ ...b, user: b.who }, { ...journalTexts(hass), nobody: peopleTexts(hass).unknown }, lang(hass));

  /** At an entry: who put it away, and what happened to it last. */
  proto.showPeople = async function showPeople(deviceId) {
    const line = () => {
      const card = this._classic && this._classic._cards && this._classic._cards.get(deviceId);
      return card ? card.q(".peopleline") : null;
    };
    const hide = () => {
      const node = line();
      if (node) node.hidden = true;
    };
    if (!this.peopleOn()) {
      hide();
      return;
    }
    const hass = this._hass;
    const t = peopleTexts(hass);
    let res;
    try {
      res = await hass.callWS({ type: `${DOMAIN}/people_info`, device_id: deviceId });
    } catch {
      hide();
      return;
    }
    const node = line();
    if (!node || !this.peopleOn()) return;
    const rows = [];
    if (res.put_away) {
      const who = [...res.put_away.who, ...(res.put_away.unknown && res.put_away.who.length ? [t.unknown] : [])];
      const when = day(hass, res.put_away.at);
      rows.push(el("div", "", who.length ? t.by(who.length > 1 ? `${who.slice(0, -1).join(", ")}${t.and}${who.at(-1)}` : who[0], when) : t.nobody(when)));
    }
    const last = (res.bookings || []).find((b) => b.kind !== "added");
    if (last) {
      const shown = bookingLine(hass, last);
      rows.push(el("div", "", `${shown.icon} ${t.last}: ${shown.sub}`));
    }
    node.replaceChildren(...rows);
    node.hidden = !rows.length;
  };

  /** In the product view: the last bookings with the person. */
  proto.peopleOfProduct = async function peopleOfProduct(content) {
    if (!this.peopleOn()) return null;
    const hass = this._hass;
    let res;
    try {
      res = await hass.callWS({ type: `${DOMAIN}/people_info`, content });
    } catch {
      return null;
    }
    if (!res || !(res.bookings || []).length) return null;
    const box = el("section", "journal");
    box.dataset.role = "product-people";
    box.append(el("h3", "", peopleTexts(hass).who));
    for (const b of res.bookings) {
      const shown = bookingLine(hass, b);
      const row = el("div", "journalrow");
      const text = el("span", "text");
      text.append(el("span", "name", shown.title), el("span", "sub", shown.sub));
      row.append(el("span", "ico", shown.icon), text);
      box.append(row);
    }
    return box;
  };

  // ----- More → 👥 People -----

  proto.openPeople = async function openPeople() {
    const hass = this._hass;
    const t = peopleTexts(hass);
    const status = el("p", "hint");
    status.dataset.role = "people-status";
    status.setAttribute("role", "status");
    const foot = el("div", "buttons");
    const close = el("button", "cancel", t.close);
    close.type = "button";
    close.addEventListener("click", () => this._closeDialog());
    foot.append(close);
    this._submit = null;
    this._form.replaceChildren(el("h2", "", t.title), status, foot);
    this._overlay.hidden = false;
    const load = async (message, note = "") => {
      try {
        render(await hass.callWS({ type: `${DOMAIN}/${message.type}`, ...message.data }));
        status.textContent = note;
      } catch {
        status.textContent = t.error;
      }
    };
    const check = (label, on, change, role) => {
      const box = el("input");
      box.type = "checkbox";
      box.checked = on;
      box.dataset.role = role;
      box.addEventListener("change", () => change(box));
      const l = el("label", "check");
      l.append(box, el("span", "", label));
      return l;
    };
    const set = (userId, person) => load({ type: "people_set", data: { user_id: userId, person } }, t.saved);

    const personBox = (p, phones) => {
      const box = el("fieldset", "personbox");
      box.dataset.role = "person";
      box.append(el("legend", "", p.name));
      if (p.left_out) {
        box.append(el("p", "hint", t.leftOut));
        return box;
      }
      box.append(check(t.shared, p.shared, (b) => set(p.user_id, { shared: b.checked }), "person-shared"));
      if (p.shared) return box;
      const select = el("select");
      select.dataset.role = "person-phone";
      const options = [["auto", t.auto(p.suggested)], ["none", t.none], ...phones.map((s) => [s, s])];
      if (!options.some(([v]) => v === p.notify)) options.push([p.notify, p.notify]);
      for (const [value, label] of options) {
        const o = el("option", "", label);
        o.value = value;
        select.append(o);
      }
      select.value = p.notify;
      select.addEventListener("change", () => set(p.user_id, { notify: select.value }));
      const l = el("label", "", t.phone(p.name));
      l.append(select);
      const leave = el("button", "link", t.leaveOut);
      leave.type = "button";
      leave.dataset.role = "person-leave";
      leave.addEventListener("click", () => {
        if (window.confirm(t.leaveOutAsk(p.name))) set(p.user_id, { left_out: true });
      });
      box.append(l, leave);
      return box;
    };

    const figures = (stats) => {
      const nodes = [];
      if (stats.since) nodes.push(el("p", "hint", t.since(day(hass, stats.since))));
      if (!(stats.months || []).length) nodes.push(el("p", "hint", t.empty));
      for (const m of stats.months || []) {
        const box = el("div", "pricetable");
        const table = el("table", "peopletable");
        table.append(el("caption", "", new Date(`${m.month}-15T12:00:00`).toLocaleDateString(lang(hass), { month: "long", year: "numeric" })));
        const row = (cells, cell) => {
          const tr = el("tr");
          tr.append(...cells.map((c) => el(cell, "", String(c))));
          return tr;
        };
        table.append(row(t.head, "th"), ...m.people.map((p) => row([p.name || t.unknown, p.put_away, p.used, p.thrown], "td")));
        box.append(table);
        nodes.push(box);
      }
      return nodes;
    };

    const render = (res) => {
      const parts = [el("h2", "", t.title), el("p", "hint", t.intro)];
      parts.push(
        check(t.me, res.left_out, (b) => {
          if (b.checked && !window.confirm(t.meAsk)) {
            b.checked = false;
            return;
          }
          load({ type: "people_me", data: { left_out: b.checked } }, t.saved);
        }, "people-me"),
        el("p", "hint", t.meHint),
      );
      if (res.people) parts.push(el("h3", "", t.phones), el("p", "hint", t.phonesHint), ...res.people.map((p) => personBox(p, res.phones || [])));
      if (res.people || res.stats.on) parts.push(el("h3", "", t.stats));
      if (res.people) parts.push(check(t.statsOn, res.stats.on, (b) => load({ type: "people_set", data: { stats: b.checked } }, t.saved), "people-stats"));
      if (res.people || res.stats.on) parts.push(el("p", "hint", t.statsHint));
      if (res.stats.on) parts.push(...figures(res.stats));
      this._form.replaceChildren(...parts, status, foot);
    };
    await load({ type: "people" });
  };
}
