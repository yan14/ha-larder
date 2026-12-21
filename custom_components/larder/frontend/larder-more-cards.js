/**
 * Larder in the Home Assistant dashboard (7.16, Block 101), loaded by larder-card.js:
 *
 *   #408 strategy `custom:larder` – a whole dashboard in one click (new-dashboard dialog, HA 2026.5+)
 *   #409 card feature `larder-stock-feature` for the tile card: −1, all used up, freeze, ＋1
 *   #410 badges `larder-expiring-badge`, `larder-meal-badge`, `larder-care-badge`
 *   #411 cards `larder-week-card`, `larder-today-card`, `larder-care-card`
 *
 * `installMoreCards(deps)` gets the shared helpers of larder-card.js (editor, requests, errors).
 */

const QUERY = new URL(import.meta.url).search;
const { pickLang } = await import(`./larder-lang.js${QUERY}`);
const { collectDevices, loadLeisure, isLeisureArea, hassChanged } = await import(`./larder-panel.js${QUERY}`);

const TEXT = {
  de: {
    weekTitle: "Wochenplan", weekNone: "Nichts geplant.", free: "–", today: "Heute", cooked: "Gekocht", cookedLabel: (n) => `${n}: gekocht`,
    weekDescription: "Die Gerichte der nächsten Tage mit Foto, heute hervorgehoben, mit ✓ Gekocht.",
    todayTitle: "Heute gibt es", todayNone: "Für heute ist nichts geplant.", todayPlan: "Zum Wochenplan", cookMode: "Kochmodus", servings: (n) => (n === 1 ? "1 Portion" : `${n} Portionen`),
    missing: (list) => `Fehlt: ${list}`, thaw: "Noch auftauen", more: (list) => `Außerdem: ${list}`,
    todayDescription: "Das Gericht von heute mit Foto, Portionen und Kochmodus.",
    careTitle: "Batterien & Wechsel", careNone: "Nichts fällig.", careNoneShort: "Nichts fällig", low: (p) => (p === null || p === undefined ? "Batterie schwach" : `Batterie ${Math.round(p)} %`), charge: "laden", due: "fällig", overdue: (n) => (n === 1 ? "seit gestern fällig" : `seit ${n} Tagen fällig`), inDays: (n) => (n === 1 ? "morgen" : `in ${n} Tagen`),
    done: "Erledigt", doneLabel: (n) => `${n}: erledigt`, careDescription: "Schwache Batterien, Akkus zum Laden und was zu wechseln ist – mit ✓.",
    badgeExpiring: (n) => (n === 1 ? "1 läuft bald ab" : `${n} laufen bald ab`), badgeExpiringNone: "Nichts läuft bald ab", badgeMeal: (n) => `Heute: ${n}`, badgeMealNone: "Heute nichts geplant", badgeCare: (n) => `${n} fällig`,
    badgeExpiringName: "Larder: Läuft bald ab", badgeMealName: "Larder: Gericht heute", badgeCareName: "Larder: Batterien & Wechsel",
    featureName: "Larder: Bestand", take: "−1", takeLabel: "Eins entnehmen", eaten: "🍳", eatenLabel: "Alles verbraucht", sure: "Wirklich alles?", freeze: "🧊", freezeLabel: "Einfrieren", add: "＋1", addLabel: "Eins mehr", empty: "leer",
    dashboard: "Larder", dashboardDescription: "Heute, läuft bald ab, Einkaufen, Wochenplan, Batterien & Wechsel und jeder Lagerort – fertig eingerichtet.",
  },
  en: {
    weekTitle: "Week plan", weekNone: "Nothing planned.", free: "–", today: "Today", cooked: "Cooked", cookedLabel: (n) => `${n}: cooked`,
    weekDescription: "The dishes of the next days with a photo, today highlighted, with ✓ Cooked.",
    todayTitle: "Today's dish", todayNone: "Nothing is planned for today.", todayPlan: "To the week plan", cookMode: "Cooking mode", servings: (n) => (n === 1 ? "1 serving" : `${n} servings`),
    missing: (list) => `Missing: ${list}`, thaw: "Still to thaw", more: (list) => `Also: ${list}`,
    todayDescription: "Today's dish with its photo, servings and the cooking mode.",
    careTitle: "Batteries & changes", careNone: "Nothing is due.", careNoneShort: "Nothing due", low: (p) => (p === null || p === undefined ? "battery low" : `battery ${Math.round(p)} %`), charge: "charge", due: "due", overdue: (n) => (n === 1 ? "due since yesterday" : `due for ${n} days`), inDays: (n) => (n === 1 ? "tomorrow" : `in ${n} days`),
    done: "Done", doneLabel: (n) => `${n}: done`, careDescription: "Low batteries, rechargeables to charge and things to replace – with ✓.",
    badgeExpiring: (n) => (n === 1 ? "1 expires soon" : `${n} expire soon`), badgeExpiringNone: "Nothing expires soon", badgeMeal: (n) => `Today: ${n}`, badgeMealNone: "Nothing planned today", badgeCare: (n) => `${n} due`,
    badgeExpiringName: "Larder: Expiring soon", badgeMealName: "Larder: Today's dish", badgeCareName: "Larder: Batteries & changes",
    featureName: "Larder: Stock", take: "−1", takeLabel: "Take one out", eaten: "🍳", eatenLabel: "All used up", sure: "Really all?", freeze: "🧊", freezeLabel: "Freeze", add: "＋1", addLabel: "One more", empty: "empty",
    dashboard: "Larder", dashboardDescription: "Today, expiring soon, shopping, week plan, batteries & changes and every storage place – ready to use.",
  },
  fr: {
    weekTitle: "Plan de la semaine", weekNone: "Rien de prévu.", free: "–", today: "Aujourd'hui", cooked: "Cuisiné", cookedLabel: (n) => `${n} : cuisiné`,
    weekDescription: "Les plats des prochains jours avec photo, aujourd'hui en évidence, avec ✓ Cuisiné.",
    todayTitle: "Au menu aujourd'hui", todayNone: "Rien n'est prévu pour aujourd'hui.", todayPlan: "Vers le plan de la semaine", cookMode: "Mode cuisine", servings: (n) => (n === 1 ? "1 portion" : `${n} portions`),
    missing: (list) => `Manque : ${list}`, thaw: "Encore à décongeler", more: (list) => `Aussi : ${list}`,
    todayDescription: "Le plat du jour avec photo, portions et mode cuisine.",
    careTitle: "Piles et remplacements", careNone: "Rien à faire.", careNoneShort: "Rien à faire", low: (p) => (p === null || p === undefined ? "pile faible" : `pile ${Math.round(p)} %`), charge: "à charger", due: "à faire", overdue: (n) => (n === 1 ? "à faire depuis hier" : `à faire depuis ${n} jours`), inDays: (n) => (n === 1 ? "demain" : `dans ${n} jours`),
    done: "Fait", doneLabel: (n) => `${n} : fait`, careDescription: "Piles faibles, accus à charger et choses à remplacer – avec ✓.",
    badgeExpiring: (n) => (n === 1 ? "1 périme bientôt" : `${n} périment bientôt`), badgeExpiringNone: "Rien ne périme bientôt", badgeMeal: (n) => `Aujourd'hui : ${n}`, badgeMealNone: "Rien de prévu aujourd'hui", badgeCare: (n) => `${n} à faire`,
    badgeExpiringName: "Larder : bientôt périmé", badgeMealName: "Larder : plat du jour", badgeCareName: "Larder : piles et remplacements",
    featureName: "Larder : stock", take: "−1", takeLabel: "En prendre un", eaten: "🍳", eatenLabel: "Tout est consommé", sure: "Vraiment tout ?", freeze: "🧊", freezeLabel: "Congeler", add: "＋1", addLabel: "Un de plus", empty: "vide",
    dashboard: "Larder", dashboardDescription: "Aujourd'hui, bientôt périmé, courses, plan de la semaine, piles et remplacements et chaque lieu de stockage – prêt à l'emploi.",
  },
  nl: {
    weekTitle: "Weekplan", weekNone: "Niets gepland.", free: "–", today: "Vandaag", cooked: "Gekookt", cookedLabel: (n) => `${n}: gekookt`,
    weekDescription: "De gerechten van de komende dagen met foto, vandaag gemarkeerd, met ✓ Gekookt.",
    todayTitle: "Vandaag eten we", todayNone: "Voor vandaag is niets gepland.", todayPlan: "Naar het weekplan", cookMode: "Kookmodus", servings: (n) => (n === 1 ? "1 portie" : `${n} porties`),
    missing: (list) => `Ontbreekt: ${list}`, thaw: "Nog ontdooien", more: (list) => `Ook: ${list}`,
    todayDescription: "Het gerecht van vandaag met foto, porties en kookmodus.",
    careTitle: "Batterijen & vervangen", careNone: "Niets nodig.", careNoneShort: "Niets nodig", low: (p) => (p === null || p === undefined ? "batterij bijna leeg" : `batterij ${Math.round(p)} %`), charge: "opladen", due: "nu nodig", overdue: (n) => (n === 1 ? "sinds gisteren nodig" : `al ${n} dagen nodig`), inDays: (n) => (n === 1 ? "morgen" : `over ${n} dagen`),
    done: "Gedaan", doneLabel: (n) => `${n}: gedaan`, careDescription: "Bijna lege batterijen, accu's om op te laden en wat vervangen moet worden – met ✓.",
    badgeExpiring: (n) => (n === 1 ? "1 verloopt binnenkort" : `${n} verlopen binnenkort`), badgeExpiringNone: "Er verloopt binnenkort niets", badgeMeal: (n) => `Vandaag: ${n}`, badgeMealNone: "Vandaag niets gepland", badgeCare: (n) => `${n} nodig`,
    badgeExpiringName: "Larder: Verloopt binnenkort", badgeMealName: "Larder: Gerecht vandaag", badgeCareName: "Larder: Batterijen & vervangen",
    featureName: "Larder: Voorraad", take: "−1", takeLabel: "Eén eruit nemen", eaten: "🍳", eatenLabel: "Alles opgemaakt", sure: "Echt alles?", freeze: "🧊", freezeLabel: "Invriezen", add: "＋1", addLabel: "Eén meer", empty: "leeg",
    dashboard: "Larder", dashboardDescription: "Vandaag, verloopt binnenkort, boodschappen, weekplan, batterijen & vervangen en elke opslagplek – klaar voor gebruik.",
  },
};

const LABELS = {
  de: { title: "Überschrift", days: "So viele Tage", show_upcoming: "Auch, was in so vielen Tagen fällig wird", hide_empty: "Ausblenden, wenn nichts ansteht", name: "Text statt der Zahl", buttons: "Knöpfe", take: "−1 (eins entnehmen)", eaten: "🍳 (alles verbraucht)", freeze: "🧊 (einfrieren)", add: "＋1 (eins mehr)" },
  en: { title: "Title", days: "So many days", show_upcoming: "Also what is due within so many days", hide_empty: "Hide when there is nothing", name: "Text instead of the number", buttons: "Buttons", take: "−1 (take one out)", eaten: "🍳 (all used up)", freeze: "🧊 (freeze)", add: "＋1 (one more)" },
  fr: { title: "Titre", days: "Nombre de jours", show_upcoming: "Aussi ce qui est à faire dans ce nombre de jours", hide_empty: "Masquer s'il n'y a rien", name: "Texte au lieu du nombre", buttons: "Boutons", take: "−1 (en prendre un)", eaten: "🍳 (tout est consommé)", freeze: "🧊 (congeler)", add: "＋1 (un de plus)" },
  nl: { title: "Titel", days: "Aantal dagen", show_upcoming: "Ook wat binnen zoveel dagen nodig is", hide_empty: "Verbergen als er niets is", name: "Tekst in plaats van het aantal", buttons: "Knoppen", take: "−1 (één eruit nemen)", eaten: "🍳 (alles opgemaakt)", freeze: "🧊 (invriezen)", add: "＋1 (één meer)" },
};

export function moreCardTexts(hass) {
  return pickLang(TEXT, hass);
}
export function moreCardLabelTexts(hass) {
  return pickLang(LABELS, hass);
}

const BUTTONS = ["take", "eaten", "freeze", "add"];
const PACKS = ["pack", "household", "medicine"];
const REFRESH_MS = 5 * 60 * 1000;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const go = (path) => {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new Event("location-changed"));
};

/** The next `days` days with their plans: [{iso, date, today, plans}]. */
export function weekDays(plans, days = 7, now = new Date()) {
  const out = [];
  for (let i = 0; i < days; i += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const iso = isoDay(date);
    out.push({ iso, date, today: i === 0, plans: (plans || []).filter((p) => p.date === iso) });
  }
  return out;
}

/** Due things of `larder/batteries` as rows: [{kind, id, name, days, level, area}], the most urgent first. */
export function careRows(data, upcoming = 0) {
  const rows = [];
  for (const d of (data && data.devices) || []) if (d.low) rows.push({ kind: "battery", id: d.device_id, name: d.name, level: d.level, area: d.area, battery: d.type, count: d.count, days: 0 });
  for (const r of (data && data.rechargeables) || []) if (r.due) rows.push({ kind: "rechargeable", id: r.id, name: r.name, days: -(r.overdue_days || 0) });
  for (const c of (data && data.changes) || []) if (c.days !== null && c.days !== undefined && c.days <= upcoming) rows.push({ kind: "change", id: c.key, name: c.name, days: c.days });
  return rows.sort((a, b) => a.days - b.days || a.name.localeCompare(b.name));
}

/** What the buttons of the tile feature can do for an entity of Larder; null when it is none (or empty). */
export function stockOf(hass, entityId) {
  const entity = hass && hass.entities && hass.entities[entityId];
  if (!entity || entity.platform !== "larder" || !entity.device_id) return null;
  const dev = collectDevices(hass).find((d) => d.deviceId === entity.device_id);
  const text = dev && hass.states[dev.entities.text];
  if (!text) return null;
  const content = ["unknown", "unavailable"].includes(text.state) ? "" : text.state.trim();
  const kind = (text.attributes && text.attributes.kind) || "container";
  const unit = (hass.states[dev.entities.select] || {}).state;
  const count = Number((hass.states[dev.entities.number] || {}).state) || 0;
  const frozen = ((hass.states[dev.entities.date] || {}).attributes || {}).storage === "freezer";
  const pack = PACKS.includes(kind);
  const counted = !["grams", "milliliters"].includes(unit) && !!dev.entities.number;
  return { deviceId: dev.deviceId, number: dev.entities.number, content, kind, pack, count, counted, can: { take: true, eaten: true, add: counted, freeze: !frozen && ["pack", "container", "bag"].includes(kind) } };
}

/** The dashboard the strategy makes: one view with badges and sections. */
export async function larderView(config = {}, hass = {}) {
  await loadLeisure(hass);
  const hide = new Set(config.hide || []);
  const sections = [];
  const section = (key, cards) => !hide.has(key) && sections.push({ type: "grid", cards });
  section("today", [{ type: "custom:larder-today-card" }]);
  section("expiring", [{ type: "custom:larder-card" }]);
  section("shopping", [{ type: "custom:larder-shopping-card" }]);
  section("week", [{ type: "custom:larder-week-card" }]);
  section("batteries", [{ type: "custom:larder-care-card" }]);
  if (!hide.has("areas")) {
    const used = new Set(collectDevices(hass, { hideLeisure: true }).map((d) => d.areaId).filter((id) => id && !isLeisureArea(id)));
    const areas = (Array.isArray(config.areas) && config.areas.length ? config.areas : [...used].sort((a, b) => ((hass.areas[a] || {}).name || a).localeCompare((hass.areas[b] || {}).name || b)))
      .filter((id) => (hass.areas || {})[id]);
    for (const area of areas) sections.push({ type: "grid", cards: [{ type: "custom:larder-place-card", area }] });
  }
  return {
    title: moreCardTexts(hass).dashboard,
    path: "larder",
    icon: "mdi:food-variant",
    type: "sections",
    max_columns: 3,
    ...(hide.has("badges") ? {} : { badges: ["expiring", "meal", "care"].map((b) => ({ type: `custom:larder-${b}-badge` })) }),
    sections,
  };
}

export function installMoreCards({ EDITOR_LABELS, EDITOR_SCHEMAS, editorFor, cardHass, cardProblem, expiringRows }) {
  for (const lang of Object.keys(LABELS)) EDITOR_LABELS[lang] = { ...LABELS[lang], ...EDITOR_LABELS[lang] };
  const title = { name: "title", selector: { text: {} } };
  const badge = [{ name: "name", selector: { text: {} } }, { name: "hide_empty", default: false, selector: { boolean: {} } }];
  Object.assign(EDITOR_SCHEMAS, {
    "larder-week-card": [title, { name: "days", selector: { number: { min: 1, max: 14, mode: "box" } } }],
    "larder-today-card": [title],
    "larder-care-card": [title, { name: "show_upcoming", selector: { number: { min: 0, max: 60, mode: "box" } } }],
    "larder-expiring-badge": [{ name: "name", selector: { text: {} } }, { name: "days", selector: { number: { min: 1, max: 365, mode: "box" } } }, badge[1]],
    "larder-meal-badge": badge,
    "larder-care-badge": badge,
  });

  const STYLE = `
    ha-card { display: block; padding: 12px 16px; }
    .cardmsg { color: color-mix(in srgb, var(--error-color, #db4437) 75%, var(--primary-text-color, #000)); font-size: 13px; padding: 6px 0; }
    h2 { margin: 0 0 8px; font-size: 18px; font-weight: 400; }
    .sub { font-size: 13px; color: var(--secondary-text-color); }
    .none { color: var(--secondary-text-color); font-size: 14px; padding: 6px 0; }
    button { font: inherit; font-size: 14px; min-height: 40px; min-width: 44px; padding: 6px 12px; border-radius: 10px; cursor: pointer; border: 1px solid var(--primary-color); background: none; color: var(--primary-color); }
    button.main { background: var(--primary-color); color: var(--text-primary-color, #fff); }
    button:disabled { opacity: 0.5; cursor: default; }`;

  /** A card whose data comes from a WebSocket command: loaded once, when `watch` entities change and every 5 minutes. */
  class DataCard extends HTMLElement {
    static getStubConfig() {
      return {};
    }

    setConfig(config) {
      this._config = { ...(config || {}) };
      this._render();
    }

    set hass(hass) {
      const first = !this._hass;
      this._hass = cardHass(this, hass);
      const sig = this.watch.map((id) => { const s = hass.states && hass.states[id]; return s ? `${s.state}|${s.last_updated}` : ""; }).join();
      if (first || sig !== this._watched || Date.now() - (this._loaded || 0) > REFRESH_MS) {
        this._watched = sig;
        clearTimeout(this._timer);
        if (first) this.load();
        else this._timer = setTimeout(() => this.load(), 800);
        this._loaded = Date.now();
      }
    }

    disconnectedCallback() {
      clearTimeout(this._timer);
    }

    async load() {
      this._loaded = Date.now();
      try {
        this._data = await this._hass.callWS({ type: this.command });
      } catch {
        this._data = this._data || {}; // the last known data stays
      }
      this._render();
    }

    getCardSize() {
      return 4;
    }

    _open() {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      return this.shadowRoot;
    }

    /** Buttons `data-do="i"`: book, then load again. */
    _bind(actions) {
      for (const b of this.shadowRoot.querySelectorAll("[data-do]")) {
        b.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          b.disabled = true;
          try {
            await this._hass.callWS(actions[Number(b.dataset.do)]);
            await this.load();
          } catch (err) {
            b.disabled = false;
            cardProblem(this, err);
          }
        });
      }
      for (const e of this.shadowRoot.querySelectorAll("[data-go]")) e.addEventListener("click", () => go(e.dataset.go));
    }
  }
  const PLAN_ENTITIES = ["sensor.larder_meal_today", "todo.larder_meal_plan"];
  const recipeLink = (p) => (p.recipe_id ? `/larder?view=recipes&recipe=${encodeURIComponent(p.recipe_id)}` : "/larder?view=recipes");

  class LarderWeekCard extends DataCard {
    static getConfigElement() {
      return editorFor("larder-week-card");
    }

    get command() {
      return "larder/plan_list";
    }

    get watch() {
      return PLAN_ENTITIES;
    }

    _render() {
      if (!this._hass || !this._config) return;
      const root = this._open();
      const t = moreCardTexts(this._hass);
      const days = weekDays((this._data || {}).plans, Math.min(14, Math.max(1, Number(this._config.days) || 7)));
      const name = (d) => (d.today ? t.today : d.date.toLocaleDateString(this._hass.language || "en", { weekday: "short", day: "numeric", month: "numeric" }));
      const actions = [];
      const dish = (p, today) => {
        actions.push({ type: "larder/plan_cooked", plan_id: p.id });
        return `<div class="dish">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : ""}
          <a class="name" role="link" tabindex="0" data-go="${esc(recipeLink(p))}">${esc(p.title)}</a>
          <span class="sub">${esc([p.meal, p.servings ? t.servings(p.servings) : ""].filter(Boolean).join(" · "))}</span>
          ${today ? `<button type="button" data-do="${actions.length - 1}" aria-label="${esc(t.cookedLabel(p.title))}">✓ ${esc(t.cooked)}</button>` : ""}</div>`;
      };
      root.innerHTML = `<style>${STYLE}
        ha-card { container-type: inline-size; }
        .week { display: grid; gap: 8px; }
        .day { display: grid; grid-template-columns: 84px 1fr; gap: 8px; padding: 8px; border-radius: 10px; }
        .day.today { background: color-mix(in srgb, var(--primary-color) 14%, transparent); }
        .when { font-size: 14px; font-weight: 500; }
        .dish { display: grid; row-gap: 2px; grid-template-columns: auto 1fr auto; align-items: center; margin-bottom: 4px; }
        .dish img { width: 56px; height: 56px; object-fit: cover; border-radius: 8px; grid-row: span 2; margin-right: 10px; }
        .dish .name, .dish .sub { grid-column: 2; }
        .dish button { grid-column: 3; grid-row: 1 / span 2; margin-left: 10px; }
        .name { cursor: pointer; font-size: 15px; overflow-wrap: anywhere; }
        @container (min-width: 760px) {
          .week { grid-template-columns: repeat(${Math.min(7, days.length)}, minmax(0, 1fr)); }
          .day { display: block; }
          .dish { display: grid; grid-template-columns: 1fr; margin-top: 8px; }
          .dish img { width: 100%; height: 90px; margin: 0; }
          .dish .name, .dish .sub, .dish button { grid-column: 1; grid-row: auto; margin-left: 0; }
        }
      </style>
      <ha-card><h2>${esc(this._config.title || t.weekTitle)}</h2>
        ${days.some((d) => d.plans.length) ? `<div class="week">${days.map((d) => `<div class="day${d.today ? " today" : ""}"${d.today ? ' aria-current="date"' : ""}><div class="when">${esc(name(d))}</div><div>${d.plans.map((p) => dish(p, d.today)).join("") || `<span class="sub">${t.free}</span>`}</div></div>`).join("")}</div>` : `<div class="none">${esc(t.weekNone)}</div><button type="button" data-go="/larder?view=recipes">${esc(t.todayPlan)}</button>`}
      </ha-card>`;
      for (const a of root.querySelectorAll("a[data-go]")) a.addEventListener("keydown", (ev) => ev.key === "Enter" && go(a.dataset.go));
      this._bind(actions);
    }
  }

  class LarderTodayCard extends DataCard {
    static getConfigElement() {
      return editorFor("larder-today-card");
    }

    get command() {
      return "larder/plan_list";
    }

    get watch() {
      return PLAN_ENTITIES;
    }

    _render() {
      if (!this._hass || !this._config) return;
      const root = this._open();
      const t = moreCardTexts(this._hass);
      const plans = weekDays((this._data || {}).plans, 1)[0].plans;
      const main = plans[plans.length - 1]; // the last meal of the day, like the push
      const others = plans.slice(0, -1).map((p) => p.title);
      const missing = (main && main.missing) || [];
      const thaw = main ? (main.containers || []).filter((c) => c.frozen && !c.thawed).map((c) => c.content) : [];
      root.innerHTML = `<style>${STYLE}
        ha-card { overflow: hidden; }
        img { display: block; width: calc(100% + 32px); height: 180px; object-fit: cover; margin: -12px -16px 12px; }
        .dish { font-size: 22px; overflow-wrap: anywhere; }
        .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
      </style>
      <ha-card>${main && main.image ? `<img src="${esc(main.image)}" alt="">` : ""}
        <h2>${esc(this._config.title || t.todayTitle)}</h2>
        ${main ? `<div class="dish">${esc(main.title)}</div>
          <div class="sub">${esc([main.meal, main.servings ? t.servings(main.servings) : ""].filter(Boolean).join(" · "))}</div>
          ${missing.length ? `<div class="sub" data-role="missing">${esc(t.missing(missing.slice(0, 5).join(", ")))}</div>` : ""}
          ${thaw.length ? `<div class="sub">🧊 ${esc(t.thaw)}: ${esc(thaw.join(", "))}</div>` : ""}
          ${others.length ? `<div class="sub">${esc(t.more(others.join(", ")))}</div>` : ""}
          <div class="actions">${main.recipe_id ? `<button type="button" class="main" data-go="${esc(`${recipeLink(main)}&cook=1${main.servings ? `&servings=${main.servings}` : ""}`)}">👩‍🍳 ${esc(t.cookMode)}</button>` : ""}
          <button type="button" data-do="0" aria-label="${esc(t.cookedLabel(main.title))}">✓ ${esc(t.cooked)}</button></div>`
        : `<div class="none">${esc(t.todayNone)}</div><button type="button" data-go="/larder?view=recipes">${esc(t.todayPlan)}</button>`}
      </ha-card>`;
      this._bind(main ? [{ type: "larder/plan_cooked", plan_id: main.id }] : []);
    }
  }

  const careWhen = (t, r) => (r.kind === "battery" ? [t.low(r.level), r.battery ? `${r.count > 1 ? `${r.count}× ` : ""}${r.battery}` : "", r.area].filter(Boolean).join(" · ") : r.days < 0 ? t.overdue(-r.days) : r.days > 0 ? t.inDays(r.days) : r.kind === "rechargeable" ? t.charge : t.due);

  class LarderCareCard extends DataCard {
    static getConfigElement() {
      return editorFor("larder-care-card");
    }

    get command() {
      return "larder/batteries";
    }

    get watch() {
      return ["binary_sensor.larder_change_due"];
    }

    _render() {
      if (!this._hass || !this._config) return;
      const root = this._open();
      const t = moreCardTexts(this._hass);
      const rows = careRows(this._data, Math.max(0, Number(this._config.show_upcoming) || 0));
      const icon = { battery: "🔋", rechargeable: "🔌", change: "🔁" };
      const actions = rows.map((r) => (r.kind === "battery" ? { type: "larder/battery_replaced", device_id: r.id } : r.kind === "rechargeable" ? { type: "larder/rechargeable_charged", key: r.id } : { type: "larder/change_done", key: r.id }));
      root.innerHTML = `<style>${STYLE}
        .row { display: flex; align-items: center; gap: 10px; padding: 6px 0; border-top: 1px solid var(--divider-color); }
        .row:first-of-type { border-top: 0; }
        .text { flex: 1; min-width: 0; cursor: pointer; }
        .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      </style>
      <ha-card><h2>${esc(this._config.title || t.careTitle)}</h2>
        ${rows.map((r, i) => `<div class="row"><span>${icon[r.kind]}</span><span class="text" data-go="/larder?batteries=1"><div class="name">${esc(r.name)}</div><div class="sub">${esc(careWhen(t, r))}</div></span><button type="button" data-do="${i}" aria-label="${esc(t.doneLabel(r.name))}">✓</button></div>`).join("") || `<div class="none">${esc(t.careNone)}</div>`}
      </ha-card>`;
      this._bind(actions);
    }
  }

  // ----- badges (#410) -----

  class LarderBadge extends HTMLElement {
    static getStubConfig() {
      return {};
    }

    setConfig(config) {
      this._config = { ...(config || {}) };
      this._render();
    }

    set hass(hass) {
      const prev = this._hass;
      this._hass = cardHass(this, hass);
      this._memo = this._memo || {};
      if (!prev) loadLeisure(hass).then(() => this._render());
      if (this.command) {
        const state = hass.states && hass.states[this.watch];
        const sig = state ? `${state.state}|${state.last_updated}` : "";
        if (!prev || sig !== this._watched || Date.now() - (this._loaded || 0) > REFRESH_MS) {
          this._watched = sig;
          this._loaded = Date.now();
          this._hass.callWS({ type: this.command }).then((data) => { this._data = data; this._render(); }, () => {});
        }
      }
      if (hassChanged(prev, hass, this._memo)) this._render();
    }

    _render() {
      if (!this._hass || !this._config) return;
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      const info = this.info(moreCardTexts(this._hass));
      this.hidden = !!(info.empty && this._config.hide_empty);
      this.style.display = this.hidden ? "none" : "";
      const sig = JSON.stringify([info, this._config]);
      if (sig === this._sig) return;
      this._sig = sig;
      this.shadowRoot.innerHTML = `<style>
          button { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 0 12px; border-radius: 18px; cursor: pointer; font: inherit; font-size: 13px; font-weight: 500;
            border: var(--ha-card-border-width, 1px) solid var(--ha-card-border-color, var(--divider-color)); background: var(--ha-card-background, var(--card-background-color)); color: var(--primary-text-color); max-width: 100%; }
          span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          button.alert { border-color: var(--warning-color, #f57c00); }
        </style><button type="button" class="${info.empty ? "" : info.alert ? "alert" : ""}"><span aria-hidden="true">${info.icon}</span><span class="text">${esc(this._config.name && !info.empty ? this._config.name : info.text)}</span></button>`;
      this.shadowRoot.querySelector("button").addEventListener("click", () => go(info.path));
    }
  }

  class LarderExpiringBadge extends LarderBadge {
    static getConfigElement() {
      return editorFor("larder-expiring-badge");
    }

    info(t) {
      const n = expiringRows(this._hass, this._config).length;
      return { icon: "⏰", text: n ? t.badgeExpiring(n) : t.badgeExpiringNone, empty: !n, alert: true, path: "/larder?view=start" };
    }
  }

  class LarderMealBadge extends LarderBadge {
    static getConfigElement() {
      return editorFor("larder-meal-badge");
    }

    get command() {
      return "larder/plan_list";
    }

    get watch() {
      return "sensor.larder_meal_today";
    }

    info(t) {
      const plans = weekDays((this._data || {}).plans, 1)[0].plans;
      const main = plans[plans.length - 1];
      return { icon: "🍽", text: main ? t.badgeMeal(main.title) : t.badgeMealNone, empty: !main, path: main ? recipeLink(main) : "/larder?view=recipes" };
    }
  }

  class LarderCareBadge extends LarderBadge {
    static getConfigElement() {
      return editorFor("larder-care-badge");
    }

    get command() {
      return "larder/batteries";
    }

    get watch() {
      return "binary_sensor.larder_change_due";
    }

    info(t) {
      const n = careRows(this._data).length;
      return { icon: "🔋", text: n ? t.badgeCare(n) : t.careNoneShort, empty: !n, alert: true, path: "/larder?batteries=1" };
    }
  }

  // ----- tile card feature (#409) -----

  class LarderStockFeatureEditor extends HTMLElement {
    set hass(hass) {
      this._hass = hass;
      this._render();
    }

    setConfig(config) {
      this._config = { ...(config || {}) };
      this._render();
    }

    _render() {
      if (!this._hass || !this._config) return;
      const labels = moreCardLabelTexts(this._hass);
      const chosen = this._config.buttons || ["take", "add"];
      const box = document.createElement("fieldset");
      box.style.border = "0";
      const legend = document.createElement("legend");
      legend.textContent = labels.buttons;
      box.append(legend);
      for (const key of BUTTONS) {
        const label = document.createElement("label");
        label.style.display = "block";
        label.style.padding = "8px 0";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.dataset.button = key;
        input.checked = chosen.includes(key);
        input.addEventListener("change", () => {
          const buttons = BUTTONS.filter((b) => (b === key ? input.checked : (this._config.buttons || ["take", "add"]).includes(b)));
          this._config = { ...this._config, buttons };
          this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._config }, bubbles: true, composed: true }));
        });
        label.append(input, document.createTextNode(` ${labels[key]}`));
        box.append(label);
      }
      this.replaceChildren(box);
    }
  }

  class LarderStockFeature extends HTMLElement {
    static getStubConfig() {
      return { type: "custom:larder-stock-feature", buttons: ["take", "add"] };
    }

    static getConfigElement() {
      return document.createElement("larder-stock-feature-editor");
    }

    setConfig(config) {
      if (!config) throw new Error("Invalid configuration");
      this._config = { ...config };
      this._render();
    }

    set hass(hass) {
      this._raw = hass;
      this._hass = cardHass(this, hass);
      this._render();
    }

    set context(context) {
      this._context = context;
      this._render();
    }

    /** Home Assistant before 2025.7 hands over the state object. */
    set stateObj(state) {
      if (!this._context && state) this.context = { entity_id: state.entity_id };
    }

    async _run(action, info) {
      const ws = (msg) => this._hass.callWS(msg);
      const count = (n) => this._raw.callService("number", "set_value", { entity_id: info.number, value: n });
      if (action === "add") return count(info.count + 1);
      if (action === "freeze") return ws({ type: "larder/freeze", device_id: info.deviceId });
      if (info.pack) return ws({ type: "larder/pack_take", device_id: info.deviceId, outcome: "eaten", ...(action === "eaten" ? { amount: Math.max(1, info.count) } : {}) });
      if (action === "take" && info.counted && info.count > 1) return count(info.count - 1);
      return ws({ type: "larder/empty", device_id: info.deviceId, outcome: "eaten" });
    }

    _render() {
      if (!this._hass || !this._config || !this._context) return;
      if (!this.shadowRoot) this.attachShadow({ mode: "open" });
      const t = moreCardTexts(this._hass);
      const info = stockOf(this._hass, this._context.entity_id);
      const shown = info && info.content ? (this._config.buttons || ["take", "add"]).filter((b) => BUTTONS.includes(b) && info.can[b]) : [];
      const sig = JSON.stringify([shown, info, this._sure, this._problem, t.take]);
      if (sig === this._sig) return;
      this._sig = sig;
      this.shadowRoot.innerHTML = `<style>
          .row { display: flex; gap: var(--feature-button-spacing, 12px); height: var(--feature-height, 42px); align-items: stretch; }
          button { flex: 1; min-width: 0; border: 0; border-radius: var(--feature-border-radius, 12px); cursor: pointer; font: inherit; font-size: 15px; color: var(--primary-text-color); background: color-mix(in srgb, var(--primary-color) 20%, transparent); }
          button.sure { background: var(--error-color, #c62828); color: #fff; font-size: 13px; }
          button:disabled { opacity: 0.5; }
          .none { align-self: center; font-size: 13px; color: var(--secondary-text-color); }
        </style><div class="row">${this._problem ? `<span class="none" role="alert">${esc(this._problem)}</span>` : shown.length ? shown.map((b) => `<button type="button" data-action="${b}" class="${this._sure && b === "eaten" ? "sure" : ""}" aria-label="${esc(`${info.content}: ${this._sure && b === "eaten" ? t.sure : t[`${b}Label`]}`)}" title="${esc(t[`${b}Label`])}">${esc(this._sure && b === "eaten" ? t.sure : t[b])}</button>`).join("") : `<span class="none">${esc(t.empty)}</span>`}</div>`;
      for (const b of this.shadowRoot.querySelectorAll("button")) {
        b.addEventListener("click", async (ev) => {
          ev.stopPropagation();
          const action = b.dataset.action;
          clearTimeout(this._sureTimer);
          if (action === "eaten" && !this._sure) {
            // the whole entry goes: a second tap within four seconds
            this._sure = true;
            this._sureTimer = setTimeout(() => { this._sure = false; this._render(); }, 4000);
            this._render();
            return;
          }
          this._sure = false;
          for (const other of this.shadowRoot.querySelectorAll("button")) other.disabled = true;
          try {
            await this._run(action, info);
          } catch (err) {
            this._problem = cardProblem.text(err, this._hass);
            setTimeout(() => { this._problem = null; this._render(); }, 6000);
          }
          this._sig = null;
          this._render();
        });
      }
    }
  }

  // ----- dashboard strategy (#408) -----

  class LarderDashboardStrategy extends HTMLElement {
    static async generate(config, hass) {
      const view = await larderView(config || {}, hass);
      return { title: view.title, views: [view] };
    }
  }

  class LarderViewStrategy extends HTMLElement {
    static async generate(config, hass) {
      return larderView(config || {}, hass);
    }
  }

  const define = (type, cls) => !customElements.get(type) && (customElements.define(type, cls), true);
  const list = (name) => (window[name] = window[name] || []);
  const t = moreCardTexts({ language: (navigator.language || "en").slice(0, 2) });
  for (const [type, cls, description] of [
    ["larder-week-card", LarderWeekCard, t.weekDescription],
    ["larder-today-card", LarderTodayCard, t.todayDescription],
    ["larder-care-card", LarderCareCard, t.careDescription],
  ]) {
    const name = { "larder-week-card": t.weekTitle, "larder-today-card": t.todayTitle, "larder-care-card": t.careTitle }[type];
    if (define(type, cls)) list("customCards").push({ type, name: `Larder: ${name}`, description, preview: true });
  }
  for (const [type, cls, name] of [
    ["larder-expiring-badge", LarderExpiringBadge, t.badgeExpiringName],
    ["larder-meal-badge", LarderMealBadge, t.badgeMealName],
    ["larder-care-badge", LarderCareBadge, t.badgeCareName],
  ]) {
    if (define(type, cls)) list("customBadges").push({ type, name, description: name, preview: true });
  }
  define("larder-stock-feature-editor", LarderStockFeatureEditor);
  if (define("larder-stock-feature", LarderStockFeature)) {
    list("customCardFeatures").push({
      type: "larder-stock-feature",
      name: t.featureName,
      configurable: true,
      isSupported: (hass, context) => !!stockOf(hass, context && context.entity_id),
      supported: (state) => !!stockOf((document.querySelector("home-assistant") || {}).hass, state && state.entity_id), // older versions
    });
  }
  define("ll-strategy-view-larder", LarderViewStrategy);
  if (define("ll-strategy-dashboard-larder", LarderDashboardStrategy)) {
    list("customStrategies").push({
      type: "larder",
      strategyType: "dashboard",
      name: t.dashboard,
      description: t.dashboardDescription,
      documentationURL: "https://github.com/yan14/ha-larder/blob/main/docs/en/dashboard.md#a-whole-dashboard-in-one-click",
    });
  }
}
