/**
 * Larder dashboard (7.63, #517): easier to set up – the daily reminder without a blueprint, rarely used values of a
 * product in one fold, and a plain word where something is reserved for administrators.
 */
const { button, field, isAdmin, navigate } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { phoneTargets, setNotifyDone } = await import(`./larder-dashboard-simple.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    title: "⏰ Tägliche Erinnerung", hint: "Jeden Tag eine Nachricht mit dem, was bald abläuft oder aufgetaut werden muss. Gibt es nichts zu sagen, kommt nichts.",
    on: (name) => `An „${name}“ schicken`, time: "Uhrzeit", test: "🧪 Jetzt probieren",
    saved: (time) => `Gespeichert: jeden Tag um ${time} Uhr.`, off: "Ausgeschaltet.", failed: "Das hat nicht geklappt.",
    sent: "Geschickt – schau auf dein Handy.", sentNothing: "Geschickt. Gerade läuft nichts bald ab, darum steht das in der Nachricht.", notSent: "Die Nachricht ging nicht raus. Ist die Home Assistant App auf dem Handy angemeldet?",
    others: "Auch an:", remove: (name) => `Erinnerung für ${name} ausschalten`,
    both: (names) => `Ihr habt schon eine Automation dafür: ${names}. Schalte hier nur Handys ein, die sie nicht erreicht, sonst kommt die Nachricht doppelt.`,
    bothOff: (names) => `Die Automation dafür ist ausgeschaltet: ${names}. So kommt nichts doppelt.`, openAutomation: "Automationen öffnen",
    blueprintDone: "Die tägliche Erinnerung ist oben schon eingeschaltet. Nimm den Blueprint nur stattdessen, etwa für Lautsprecher oder Bewegungsmelder.",
    moreTitle: "Weitere Nachrichten",
    rare: "⚙ Selten gebraucht", rareHint: "Haltbarkeit, Gruppe und Inhalt je Stück. Larder kommt meistens ohne diese Angaben aus.",
    opened: (n) => `nach dem Öffnen ${n} ${n === 1 ? "Tag" : "Tage"}`, storage: "eigene Lagerdauer", group: (g) => `Gruppe ${g}`,
    adminOnly: (n) => `🔒 Nur für Administratoren (${n})`, adminHits: "🔒 Das kann nur ein Administrator", adminHint: "Bitte jemanden, der Home Assistant verwaltet.",
    adminSettings: "🔒 Einstellungen dieser Seite ändert ein Administrator.", adminContainer: "🔒 Neue Behälter legt ein Administrator an. Befüllen und umstellen kannst du sie.", adminRecipes: "🔒 Rezepte hinzufügen und ändern kann ein Administrator. Kochen, planen und bewerten kannst du.",
    always: (q) => `🏠 „${q}“ immer zu Hause haben`, notInStock: "Nicht im Vorrat:",
  },
  en: {
    title: "⏰ Daily reminder", hint: "Every day a message with what expires soon or has to thaw. With nothing to say, there is no message.",
    on: (name) => `Send to “${name}”`, time: "Time", test: "🧪 Try it now",
    saved: (time) => `Saved: every day at ${time}.`, off: "Switched off.", failed: "That did not work.",
    sent: "Sent – have a look at your phone.", sentNothing: "Sent. Nothing expires soon right now, and the message says so.", notSent: "The message was not sent. Is the phone signed in with the Home Assistant app?",
    others: "Also to:", remove: (name) => `Switch off the reminder for ${name}`,
    both: (names) => `You already have an automation for this: ${names}. Only switch on phones here that it does not reach, or the message comes twice.`,
    bothOff: (names) => `The automation for this is switched off: ${names}. So nothing comes twice.`, openAutomation: "Open automations",
    blueprintDone: "The daily reminder is already switched on above. Use the blueprint only instead of it, for example for speakers or motion sensors.",
    moreTitle: "More messages",
    rare: "⚙ Rarely used", rareHint: "Shelf life, group and contents per piece. Larder mostly does without them.",
    opened: (n) => `${n} ${n === 1 ? "day" : "days"} after opening`, storage: "own storage time", group: (g) => `group ${g}`,
    adminOnly: (n) => `🔒 For administrators only (${n})`, adminHits: "🔒 Only an administrator can do this", adminHint: "Ask the person who looks after Home Assistant.",
    adminSettings: "🔒 An administrator changes the settings of this page.", adminContainer: "🔒 An administrator creates new containers. You can fill and move them.", adminRecipes: "🔒 An administrator adds and changes recipes. You can cook, plan and rate them.",
    always: (q) => `🏠 Always have “${q}” at home`, notInStock: "Not in stock:",
  },
  fr: {
    title: "⏰ Rappel quotidien", hint: "Chaque jour un message avec ce qui expire bientôt ou doit décongeler. S'il n'y a rien à dire, il n'y a pas de message.",
    on: (name) => `Envoyer à « ${name} »`, time: "Heure", test: "🧪 Essayer maintenant",
    saved: (time) => `Enregistré : chaque jour à ${time}.`, off: "Désactivé.", failed: "Cela n'a pas fonctionné.",
    sent: "Envoyé – regarde ton téléphone.", sentNothing: "Envoyé. Rien n'expire bientôt, et le message le dit.", notSent: "Le message n'est pas parti. Le téléphone est-il connecté avec l'app Home Assistant ?",
    others: "Aussi à :", remove: (name) => `Désactiver le rappel pour ${name}`,
    both: (names) => `Vous avez déjà une automatisation pour cela : ${names}. N'activez ici que les téléphones qu'elle n'atteint pas, sinon le message arrive deux fois.`,
    bothOff: (names) => `L'automatisation pour cela est désactivée : ${names}. Rien n'arrive donc en double.`, openAutomation: "Ouvrir les automatisations",
    blueprintDone: "Le rappel quotidien est déjà activé ci-dessus. N'utilisez le blueprint qu'à sa place, par exemple pour des enceintes ou des détecteurs de mouvement.",
    moreTitle: "Autres messages",
    rare: "⚙ Rarement utilisé", rareHint: "Conservation, groupe et contenu par pièce. Larder s'en passe la plupart du temps.",
    opened: (n) => `${n} ${n === 1 ? "jour" : "jours"} après ouverture`, storage: "durée de stockage propre", group: (g) => `groupe ${g}`,
    adminOnly: (n) => `🔒 Réservé aux administrateurs (${n})`, adminHits: "🔒 Seul un administrateur peut le faire", adminHint: "Demande à la personne qui gère Home Assistant.",
    adminSettings: "🔒 Un administrateur modifie les réglages de cette page.", adminContainer: "🔒 Un administrateur crée les nouveaux contenants. Tu peux les remplir et les déplacer.", adminRecipes: "🔒 Un administrateur ajoute et modifie les recettes. Tu peux cuisiner, planifier et noter.",
    always: (q) => `🏠 Toujours avoir « ${q} » à la maison`, notInStock: "Pas en stock :",
  },
  nl: {
    title: "⏰ Dagelijkse herinnering", hint: "Elke dag een bericht met wat binnenkort verloopt of moet ontdooien. Is er niets te melden, dan komt er niets.",
    on: (name) => `Naar ‘${name}’ sturen`, time: "Tijd", test: "🧪 Nu proberen",
    saved: (time) => `Opgeslagen: elke dag om ${time} uur.`, off: "Uitgeschakeld.", failed: "Dat is niet gelukt.",
    sent: "Verstuurd – kijk op je telefoon.", sentNothing: "Verstuurd. Er verloopt nu niets binnenkort, en dat staat in het bericht.", notSent: "Het bericht is niet verstuurd. Is de telefoon aangemeld met de Home Assistant-app?",
    others: "Ook naar:", remove: (name) => `Herinnering voor ${name} uitschakelen`,
    both: (names) => `Jullie hebben hier al een automatisering voor: ${names}. Zet hier alleen telefoons aan die zij niet bereikt, anders komt het bericht dubbel.`,
    bothOff: (names) => `De automatisering hiervoor staat uit: ${names}. Zo komt er niets dubbel.`, openAutomation: "Automatiseringen openen",
    blueprintDone: "De dagelijkse herinnering staat hierboven al aan. Gebruik de blueprint alleen in plaats daarvan, bijvoorbeeld voor luidsprekers of bewegingsmelders.",
    moreTitle: "Meer meldingen",
    rare: "⚙ Zelden nodig", rareHint: "Houdbaarheid, groep en inhoud per stuk. Larder kan meestal zonder.",
    opened: (n) => `${n} ${n === 1 ? "dag" : "dagen"} na openen`, storage: "eigen bewaartijd", group: (g) => `groep ${g}`,
    adminOnly: (n) => `🔒 Alleen voor beheerders (${n})`, adminHits: "🔒 Dit kan alleen een beheerder", adminHint: "Vraag het aan wie Home Assistant beheert.",
    adminSettings: "🔒 Een beheerder wijzigt de instellingen van deze pagina.", adminContainer: "🔒 Een beheerder maakt nieuwe dozen aan. Vullen en verplaatsen kun jij ook.", adminRecipes: "🔒 Een beheerder voegt recepten toe en wijzigt ze. Koken, plannen en beoordelen kun jij ook.",
    always: (q) => `🏠 Altijd ‘${q}’ in huis hebben`, notInStock: "Niet in huis:",
  },
};
export const dailyTexts = (hass) => pickLang(TEXT, hass);

export function installDaily(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;

  const nameOf = (self, action) => (phoneTargets(self._hass).find((p) => p.action === action) || {}).name || action.replace(/^notify\.(mobile_app_)?/, "").replace(/_/g, " ");

  proto.dailyTexts = function texts() {
    return dailyTexts(this._hass);
  };

  // ----- the daily reminder -----

  /** For the phone chosen above it: on or off, the time, a test. `phone` may change: box._phone(action). */
  proto.dailyBox = function dailyBox(phone, onState = null) {
    const hass = this._hass;
    const t = dailyTexts(hass);
    const box = el("section", "stockitem daily");
    box.dataset.role = "daily-reminder";
    let action = phone;
    let data = { reminders: [], automations: [] };
    const tick = el("input");
    tick.type = "checkbox";
    tick.dataset.f = "daily-on";
    const label = el("span", "");
    const check = el("label", "check");
    check.append(tick, label);
    const time = el("input");
    time.type = "time";
    time.value = "08:00";
    time.dataset.f = "daily-time";
    const timeField = field(t.time, time);
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    status.dataset.role = "daily-status";
    const note = el("div");
    const others = el("div");
    const draw = () => {
      const mine = data.reminders.find((r) => r.phone === action);
      label.textContent = t.on(nameOf(this, action));
      tick.checked = !!mine;
      if (mine) time.value = mine.time;
      timeField.hidden = !mine;
      note.replaceChildren();
      const on = data.automations.filter((a) => a.on);
      const named = (list) => list.map((a) => a.name).join(", ");
      if (data.automations.length) {
        const line = el("p", on.length ? "hint warn" : "hint", on.length ? t.both(named(on)) : t.bothOff(named(data.automations)));
        line.dataset.role = "daily-both";
        note.append(line);
        if (on.length && isAdmin(hass)) note.append(button("link", t.openAutomation, () => {
          this._closeDialog();
          navigate("/config/automation/dashboard");
        }, "daily-automations"));
      }
      const rest = data.reminders.filter((r) => r.phone !== action);
      others.replaceChildren(...(rest.length ? [el("p", "hint", t.others)] : []), ...rest.map((r) => {
        const row = el("div", "boughtrow");
        const off = button("", "✕", () => save(r.phone, null), "daily-off");
        off.setAttribute("aria-label", t.remove(nameOf(this, r.phone)));
        row.append(el("span", "name", `${nameOf(this, r.phone)} · ${r.time}`), off);
        return row;
      }));
      if (onState) onState(data);
    };
    const save = async (target, at) => {
      try {
        data = await hass.callWS({ type: `${DOMAIN}/daily_reminder_set`, phone: target, time: at });
        status.textContent = at ? t.saved(at) : t.off;
        if (at) setNotifyDone();
      } catch {
        status.textContent = t.failed;
      }
      draw();
    };
    tick.addEventListener("change", () => save(action, tick.checked ? time.value || "08:00" : null));
    time.addEventListener("change", () => time.value && tick.checked && save(action, time.value));
    const test = button("", t.test, async () => {
      test.disabled = true;
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/daily_reminder_test`, phone: action });
        status.textContent = !res.sent ? t.notSent : res.nothing ? t.sentNothing : t.sent;
      } catch {
        status.textContent = t.failed;
      }
      test.disabled = false;
    }, "daily-test");
    box._phone = (next) => {
      action = next;
      status.textContent = "";
      draw();
    };
    box.append(el("strong", "", t.title), el("p", "hint", t.hint), note, check, timeField, test, status, others);
    draw();
    Promise.resolve(hass.callWS({ type: `${DOMAIN}/daily_reminder` })).then((res) => {
      if (!res || !res.reminders) return;
      data = { automations: [], ...res };
      if (data.reminders.length || data.automations.some((a) => a.on)) setNotifyDone();
      draw();
    }).catch(() => {});
    return box;
  };

  // ----- product page: what is rarely needed -----

  /** Shelf life, group, contents … in one fold at the end; what is set stands in its line. Stays open while editing. */
  proto.rareFold = function rareFold(p, nodes) {
    const t = dailyTexts(this._hass);
    const set = [p.opened_after ? t.opened(p.opened_after) : null, p.storage_days && Object.values(p.storage_days).some(Boolean) ? t.storage : null, p.group ? t.group(p.group) : null].filter(Boolean);
    const box = el("details", "moreblueprints rarefold");
    box.dataset.role = "product-rare";
    box.open = this._rareOpen === p.name;
    box.addEventListener("toggle", () => (this._rareOpen = box.open ? p.name : null));
    box.append(el("summary", "", [t.rare, ...set].join(" · ")), el("p", "hint", t.rareHint), ...nodes);
    return box;
  };

  // ----- reserved for administrators -----

  /** A quiet line for everyone else; null for administrators. `what`: Settings, Container, Recipes */
  proto.adminNote = function adminNote(what) {
    if (isAdmin(this._hass)) return null;
    const line = el("p", "hint adminnote", dailyTexts(this._hass)[`admin${what}`]);
    line.dataset.role = "admin-note";
    return line;
  };

  /** More: what an administrator would see here, too – named, not offered. `q`: only what the search finds. */
  proto.reservedItems = function reservedItems(matches = null) {
    if (isAdmin(this._hass)) return null;
    const own = new Set(this._moreItems().flatMap(([, items]) => items.filter(([, , visible]) => visible).map(([role]) => role)));
    const reserved = this._moreItems(true).flatMap(([, items]) => items.filter(([role, , visible]) => visible && !own.has(role))).filter((x) => !matches || matches(x));
    if (!reserved.length) return null;
    const t = dailyTexts(this._hass);
    const box = el(matches ? "section" : "details", matches ? "more reserved" : "moreblueprints reserved");
    box.dataset.role = "more-reserved";
    box.append(el(matches ? "h3" : "summary", "", matches ? t.adminHits : t.adminOnly(reserved.length)), el("p", "hint", t.adminHint));
    for (const [role, label, , , sub] of reserved) {
      const row = el("div", "boughtrow");
      const name = el("span", "name", label);
      const text = sub || this.moreSub(role);
      if (text) name.append(el("span", "sub", text));
      row.append(name);
      box.append(row);
    }
    return box;
  };

  // ----- nothing found -----

  /** "Always have it at home": a minimum stock, straight from the search. */
  proto.alwaysButton = function alwaysButton(name) {
    return button("", dailyTexts(this._hass).always(name), () => this.openWatchProduct(null, name), "search-always");
  };

  proto.notInStock = function notInStock() {
    return el("p", "hint", dailyTexts(this._hass).notInStock);
  };
}
