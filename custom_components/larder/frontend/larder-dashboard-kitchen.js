/**
 * Larder dashboard (7.1, Block 86): cooking in the kitchen.
 *
 * - **Cooking mode** (#351/#356): a recipe step by step in large type, the screen stays on (Wake Lock), the times of
 *   a step become timer buttons. The session and its timers live in Home Assistant (`larder/cooking_*`), so the
 *   phone, the kitchen tablet and the voice assistant move the same step; every view follows live.
 * - **Kitchen view** (#55): `?view=kitchen` (with `&kiosk=1` without header and bar) – large, read-only tiles for a
 *   wall tablet: today and tomorrow, what expires soon, what to thaw, the cooking timers, the shopping list.
 * `installKitchen` attaches the methods to the dashboard class.
 */

const { button } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const { dishesTexts } = await import(`./larder-dashboard-dishes.js${new URL(import.meta.url).search}`); // 7.50 (#504)

const REFRESH_MS = 5 * 60 * 1000;

const TEXT = {
  de: {
    start: "👩‍🍳 Kochen starten",
    startLabel: (title) => `${title}: Kochmodus starten`,
    resume: "👩‍🍳 Weiter kochen",
    step: (n, total) => `Schritt ${n} von ${total}`,
    noSteps: "Dieses Rezept hat keine Schritte – die Zutaten stehen unten.",
    back: "‹ Zurück",
    next: "Weiter ›",
    cooked: "✓ Gekocht",
    hide: "Später weiter",
    stop: "⏹ Kochen beenden",
    stopAsk: "Kochen beenden? Laufende Timer werden gestoppt.",
    persons: (n) => `für ${n}`,
    ingredients: (n) => `🧾 Zutaten (${n})`,
    original: (text) => `Original: ${text}`,
    timerStart: (label) => `⏱ ${label}`,
    timerStartLabel: (label) => `Timer ${label} starten`,
    heat: (temp) => `🔥 ${temp} °C vorheizen`,
    heatDone: (temp) => `🔥 Skript gestartet: ${temp} °C.`,
    heatFailed: "Das Skript zum Vorheizen lief nicht – gibt es es noch? (Rezepte → 🔌 Küchengeräte)",
    heatMode: { fan: "Umluft", top_bottom: "Ober-/Unterhitze", grill: "Grill" },
    timerOwn: "＋ Timer",
    timerMinutes: "Minuten",
    timerName: "Wofür?",
    timerGo: "Starten",
    timerDone: (name) => `⏰ ${name} fertig`,
    timerCancel: (name) => `Timer ${name} beenden`,
    timerFull: "Es laufen schon sechs Timer.",
    failed: "Das hat nicht geklappt – ist die Verbindung da?",
    kitchenTitle: "Küche",
    question: "🎙 Rückfrage",
    yes: "Ja",
    no: "Nein",
    answered: "Erledigt.",
    questionGone: "Die Frage ist schon beantwortet oder abgelaufen.",
    menuKitchen: "🖥 Küchen-Ansicht",
    today: "Heute",
    tomorrow: "Morgen",
    nothingPlanned: "Nichts geplant",
    missing: (items) => `Fehlt: ${items}`,
    soon: "Läuft bald ab",
    soonNone: "Nichts läuft bald ab 👍",
    thaw: "Auftauen",
    cooking: "Kochmodus",
    cookingStep: (title, n, total) => `${title} · Schritt ${n} von ${total}`,
    shopping: "Einkaufsliste",
    shoppingOpen: (n) => (n === 1 ? "1 Eintrag offen" : `${n} Einträge offen`),
    kioskHint: "Für ein Wandtablet: diese Seite mit ?view=kitchen&kiosk=1 öffnen – ohne Kopfzeile und Leiste, aktualisiert sich selbst.",
    updated: (time) => `Stand ${time}`,
  },
  en: {
    start: "👩‍🍳 Start cooking",
    startLabel: (title) => `${title}: start the cooking mode`,
    resume: "👩‍🍳 Continue cooking",
    step: (n, total) => `Step ${n} of ${total}`,
    noSteps: "This recipe has no steps – the ingredients are below.",
    back: "‹ Back",
    next: "Next ›",
    cooked: "✓ Cooked",
    hide: "Continue later",
    stop: "⏹ End cooking",
    stopAsk: "Stop the cooking mode? Running timers are stopped.",
    persons: (n) => `for ${n}`,
    ingredients: (n) => `🧾 Ingredients (${n})`,
    original: (text) => `Original: ${text}`,
    timerStart: (label) => `⏱ ${label}`,
    timerStartLabel: (label) => `Start timer ${label}`,
    heat: (temp) => `🔥 Preheat ${temp} °C`,
    heatDone: (temp) => `🔥 Script started: ${temp} °C.`,
    heatFailed: "The script to preheat did not run – does it still exist? (Recipes → 🔌 Equipment)",
    heatMode: { fan: "fan", top_bottom: "top and bottom heat", grill: "grill" },
    timerOwn: "＋ Timer",
    timerMinutes: "Minutes",
    timerName: "What for?",
    timerGo: "Start",
    timerDone: (name) => `⏰ ${name} done`,
    timerCancel: (name) => `End timer ${name}`,
    timerFull: "Six timers are running already.",
    failed: "That did not work – is there a connection?",
    kitchenTitle: "Kitchen",
    question: "🎙 Question",
    yes: "Yes",
    no: "No",
    answered: "Done.",
    questionGone: "The question was already answered or has ended.",
    menuKitchen: "🖥 Kitchen view",
    today: "Today",
    tomorrow: "Tomorrow",
    nothingPlanned: "Nothing planned",
    missing: (items) => `Missing: ${items}`,
    soon: "Expires soon",
    soonNone: "Nothing expires soon 👍",
    thaw: "Thaw",
    cooking: "Cooking mode",
    cookingStep: (title, n, total) => `${title} · step ${n} of ${total}`,
    shopping: "Shopping list",
    shoppingOpen: (n) => (n === 1 ? "1 item open" : `${n} items open`),
    kioskHint: "For a wall tablet: open this page with ?view=kitchen&kiosk=1 – without header and bar, it refreshes itself.",
    updated: (time) => `As of ${time}`,
  },
  fr: {
    start: "👩‍🍳 Commencer à cuisiner",
    startLabel: (title) => `${title} : lancer le mode cuisine`,
    resume: "👩‍🍳 Continuer à cuisiner",
    step: (n, total) => `Étape ${n} sur ${total}`,
    noSteps: "Cette recette n'a pas d'étapes – les ingrédients sont en bas.",
    back: "‹ Retour",
    next: "Suivant ›",
    cooked: "✓ Cuisiné",
    hide: "Continuer plus tard",
    stop: "⏹ Arrêter la cuisson",
    stopAsk: "Terminer le mode cuisine ? Les minuteurs en cours sont arrêtés.",
    persons: (n) => `pour ${n}`,
    ingredients: (n) => `🧾 Ingrédients (${n})`,
    original: (text) => `Original : ${text}`,
    timerStart: (label) => `⏱ ${label}`,
    timerStartLabel: (label) => `Lancer le minuteur ${label}`,
    heat: (temp) => `🔥 Préchauffer à ${temp} °C`,
    heatDone: (temp) => `🔥 Script lancé : ${temp} °C.`,
    heatFailed: "Le script de préchauffage n'a pas fonctionné – existe-t-il encore ? (Recettes → 🔌 Appareils)",
    heatMode: { fan: "chaleur tournante", top_bottom: "chaleur statique", grill: "gril" },
    timerOwn: "＋ Minuteur",
    timerMinutes: "Minutes",
    timerName: "Pour quoi ?",
    timerGo: "Lancer",
    timerDone: (name) => `⏰ ${name} terminé`,
    timerCancel: (name) => `Arrêter le minuteur ${name}`,
    timerFull: "Six minuteurs tournent déjà.",
    failed: "Cela n'a pas marché – la connexion est-elle là ?",
    kitchenTitle: "Cuisine",
    question: "🎙 Question",
    yes: "Oui",
    no: "Non",
    answered: "C'est fait.",
    questionGone: "La question a déjà eu une réponse ou est terminée.",
    menuKitchen: "🖥 Vue cuisine",
    today: "Aujourd'hui",
    tomorrow: "Demain",
    nothingPlanned: "Rien de prévu",
    missing: (items) => `Manque : ${items}`,
    soon: "Périme bientôt",
    soonNone: "Rien ne périme bientôt 👍",
    thaw: "Décongeler",
    cooking: "Mode cuisine",
    cookingStep: (title, n, total) => `${title} · étape ${n} sur ${total}`,
    shopping: "Liste de courses",
    shoppingOpen: (n) => (n === 1 ? "1 article ouvert" : `${n} articles ouverts`),
    kioskHint: "Pour une tablette murale : ouvre cette page avec ?view=kitchen&kiosk=1 – sans en-tête ni barre, elle s'actualise seule.",
    updated: (time) => `État ${time}`,
  },
  nl: {
    start: "👩‍🍳 Beginnen met koken",
    startLabel: (title) => `${title}: kookmodus starten`,
    resume: "👩‍🍳 Verder koken",
    step: (n, total) => `Stap ${n} van ${total}`,
    noSteps: "Dit recept heeft geen stappen – de ingrediënten staan hieronder.",
    back: "‹ Terug",
    next: "Verder ›",
    cooked: "✓ Gekookt",
    hide: "Later verder",
    stop: "⏹ Koken beëindigen",
    stopAsk: "Kookmodus stoppen? Lopende timers worden gestopt.",
    persons: (n) => `voor ${n}`,
    ingredients: (n) => `🧾 Ingrediënten (${n})`,
    original: (text) => `Origineel: ${text}`,
    timerStart: (label) => `⏱ ${label}`,
    timerStartLabel: (label) => `Timer ${label} starten`,
    heat: (temp) => `🔥 Voorverwarmen op ${temp} °C`,
    heatDone: (temp) => `🔥 Script gestart: ${temp} °C.`,
    heatFailed: "Het script om voor te verwarmen liep niet – bestaat het nog? (Recepten → 🔌 Apparaten)",
    heatMode: { fan: "hete lucht", top_bottom: "boven-/onderwarmte", grill: "grill" },
    timerOwn: "＋ Timer",
    timerMinutes: "Minuten",
    timerName: "Waarvoor?",
    timerGo: "Starten",
    timerDone: (name) => `⏰ ${name} klaar`,
    timerCancel: (name) => `Timer ${name} stoppen`,
    timerFull: "Er lopen al zes timers.",
    failed: "Dat is niet gelukt – is er verbinding?",
    kitchenTitle: "Keuken",
    question: "🎙 Vraag",
    yes: "Ja",
    no: "Nee",
    answered: "Klaar.",
    questionGone: "De vraag is al beantwoord of verlopen.",
    menuKitchen: "🖥 Keukenweergave",
    today: "Vandaag",
    tomorrow: "Morgen",
    nothingPlanned: "Niets gepland",
    missing: (items) => `Ontbreekt: ${items}`,
    soon: "Verloopt binnenkort",
    soonNone: "Niets verloopt binnenkort 👍",
    thaw: "Ontdooien",
    cooking: "Kookmodus",
    cookingStep: (title, n, total) => `${title} · stap ${n} van ${total}`,
    shopping: "Boodschappenlijst",
    shoppingOpen: (n) => (n === 1 ? "1 item open" : `${n} items open`),
    kioskHint: "Voor een wandtablet: open deze pagina met ?view=kitchen&kiosk=1 – zonder kop en balk, ververst zichzelf.",
    updated: (time) => `Stand ${time}`,
  },
};

export function kitchenTexts(hass) {
  return pickLang(TEXT, hass);
}

/** 7.1 (#351): "3:05" or "1:02:00" */
export function clock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Did only the thermometers change? */
function onlyProbes(before, after) {
  if (!before || !after || !(after.probes || []).length || (before.probes || []).length !== after.probes.length) return false;
  const rest = (s) => JSON.stringify({ ...s, probes: s.probes.map((p) => [p.session, p.entity_id, p.target]), timers: (s.timers || []).map((x) => [x.id, x.done]) });
  return rest(before) === rest(after);
}

export function installKitchen(Dashboard, { el, DOMAIN, texts, daysLabel, scopeOfKind }) {
  const proto = Dashboard.prototype;
  // ----- the session (shared with every view and the voice assistant) -----

  proto._setCooking = function _setCooking(session) {
    const before = this._cooking;
    // 7.51 (#505): a thermometer has just reached its target
    if (before && session && (session.probes || []).some((p) => p.reached && !(before.probes || []).some((b) => b.session === p.session && b.reached))) this._ring();
    if (onlyProbes(before, session) && this._cookEl && !this._cookEl.hidden) {
      // 7.51 (#505): a new temperature draws only the thermometers – nothing somebody is typing gets lost
      this._cooking = session;
      this._cookingAt = Date.now();
      const box = this._cookEl.querySelector("[data-role=cook-probes]");
      if (box) box.replaceWith(this.probeChips(session));
      return;
    }
    this._cooking = session || null;
    this._cookingAt = Date.now();
    // a timer just finished: ring once (sound and vibration) – the speaker blueprint is the loud one
    const doneBefore = new Set(((before && before.timers) || []).filter((t) => t.done).map((t) => t.id));
    const fresh = ((session && session.timers) || []).filter((t) => t.done && !doneBefore.has(t.id));
    if (fresh.length) this._ring();
    if (this._cookEl && !this._cookEl.hidden) this._renderCooking();
    if (this._view === "kitchen") {
      this._sig = "";
      this._update();
    }
  };

  /** Live updates of the cooking session (a WebSocket subscription; without one the command answers keep it current). */
  proto.watchCooking = async function watchCooking() {
    const hass = this._hass;
    if (this._cookingSub || !hass || !hass.connection || !hass.connection.subscribeMessage) return;
    this._cookingSub = "pending";
    try {
      this._cookingSub = await hass.connection.subscribeMessage((ev) => this._setCooking(ev && ev.session), { type: `${DOMAIN}/cooking_subscribe` });
    } catch {
      this._cookingSub = null;
    }
  };

  proto.unwatchCooking = function unwatchCooking() {
    if (typeof this._cookingSub === "function") this._cookingSub();
    this._cookingSub = null;
    clearInterval(this._cookTick);
    this._cookTick = null;
    clearInterval(this._resumeTick); // 7.62 (#516)
    clearInterval(this._kitchenTimer);
    this._kitchenTimer = null;
    if (typeof this._questionSub === "function") this._questionSub();
    this._questionSub = null;
    this._releaseWake();
    if (this._wakeVisible) document.removeEventListener("visibilitychange", this._wakeVisible);
    this._wakeVisible = null;
  };

  proto._cookCall = async function _cookCall(msg) {
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/${msg.type}`, ...msg.data });
      return res;
    } catch {
      this.showNotice(kitchenTexts(this._hass).failed);
      return undefined;
    }
  };

  /** Start the cooking mode for a recipe of the recipe book (servings as chosen on the recipe). */
  proto.openCooking = async function openCooking(recipe, persons = null, { add = null } = {}) {
    if (!recipe || !recipe.id) return;
    this.watchCooking();
    const beside = add === null ? await this.askAddDish() : add; // 7.50 (#504)
    if (beside === null) return;
    const tin = !persons && (this._recipeTins || {})[recipe.id]; // 7.51 (#505)
    if (!persons && !tin) {
      persons = this.plannedPersons(recipe.id); // 7.62 (#516): as planned for today
      if (persons) this.plannedNotice(persons);
    }
    const session = await this._cookCall({ type: "cooking_start", data: { recipe_id: recipe.id, ...(tin ? { scale: tin.scale, tin: tin.label } : {}), ...(persons ? { servings: persons } : {}), ...this.recipeChoices(recipe), ...(beside ? { add: true } : {}) } });
    if (session === undefined) return;
    this._cookRecipe = recipe;
    this._setCooking(session);
    this.showCooking();
  };

  proto.showCooking = function showCooking() {
    if (!this._cooking) return;
    if (!this._cookEl) {
      this._cookEl = el("div", "cookmode");
      this._cookEl.setAttribute("role", "dialog");
      this._cookEl.setAttribute("aria-modal", "true");
      this._cookEl.setAttribute("aria-labelledby", "cookmode-title");
      this._cookEl.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") this.hideCooking();
        if (ev.key === "ArrowRight") this._cookMove(1);
        if (ev.key === "ArrowLeft") this._cookMove(-1);
      });
      this.shadowRoot.append(this._cookEl);
    }
    this._cookEl.hidden = false;
    this._renderCooking();
    this._keepAwake();
    clearInterval(this._cookTick);
    this._cookTick = setInterval(() => this._tickTimers(), 1000);
    const heading = this._cookEl.querySelector("h2");
    if (heading) heading.focus();
  };

  proto.hideCooking = function hideCooking() {
    if (this._cookEl) this._cookEl.hidden = true;
    clearInterval(this._cookTick);
    this._cookTick = null;
    this._releaseWake();
    this._sig = "";
    this._update();
  };

  /** The dish on the screen – another device may have switched meanwhile (7.50, #504). */
  proto._cookId = function _cookId() {
    return this._cooking && this._cooking.dishes ? { session: this._cooking.id } : {};
  };

  proto._cookMove = async function _cookMove(move) {
    const session = await this._cookCall({ type: "cooking_step", data: { move, ...this._cookId() } });
    if (session) this._setCooking(session);
  };

  proto._cookTimer = async function _cookTimer(seconds, name) {
    const t = kitchenTexts(this._hass);
    const res = await this._cookCall({ type: "cooking_timer", data: { seconds, ...(name ? { name } : {}), ...this._cookId() } });
    if (res && !res.timer) this.showNotice(t.timerFull);
  };

  proto._cookStop = async function _cookStop(stay = false) {
    const rest = await this._cookCall({ type: "cooking_stop", data: this._cookId() });
    this._setCooking(rest || null);
    if (!rest || !stay) this.hideCooking();
  };

  /** Seconds left of a timer, counted on from the last update. */
  proto._timerLeft = function _timerLeft(timer) {
    if (timer.done) return 0;
    return Math.max(0, timer.left - (Date.now() - (this._cookingAt || Date.now())) / 1000);
  };

  proto._tickTimers = function _tickTimers() {
    if (!this._cookEl || this._cookEl.hidden) return;
    for (const node of this._cookEl.querySelectorAll("[data-timer]")) {
      const timer = ((this._cooking && this._cooking.timers) || []).find((x) => x.id === node.dataset.timer);
      if (timer && !timer.done) node.querySelector(".left").textContent = clock(this._timerLeft(timer));
    }
  };

  proto._ring = function _ring() {
    try {
      if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      [0, 0.4, 0.8].forEach((at) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.value = 0.2;
        osc.connect(gain).connect(ctx.destination);
        osc.start(ctx.currentTime + at);
        osc.stop(ctx.currentTime + at + 0.25);
      });
      setTimeout(() => ctx.close && ctx.close(), 1500);
    } catch {
      /* no sound – the timer still shows */
    }
  };

  proto._keepAwake = async function _keepAwake() {
    try {
      if (navigator.wakeLock && !this._wake) {
        this._wake = await navigator.wakeLock.request("screen");
        this._wake.addEventListener && this._wake.addEventListener("release", () => (this._wake = null));
      }
    } catch {
      this._wake = null; // not allowed (battery saver, no HTTPS) – cooking works anyway
    }
    if (!this._wakeVisible) {
      this._wakeVisible = () => {
        if (document.visibilityState === "visible" && this._cookEl && !this._cookEl.hidden) this._keepAwake();
      };
      document.addEventListener("visibilitychange", this._wakeVisible);
    }
  };

  proto._releaseWake = function _releaseWake() {
    if (this._wake && this._wake.release) this._wake.release().catch(() => {});
    this._wake = null;
  };

  proto._timerChips = function _timerChips(t, session, withCancel) {
    const box = el("div", "cooktimers");
    box.dataset.role = "cook-timers";
    for (const timer of session.timers || []) {
      const called = timer.dish && timer.dish !== timer.name ? `${timer.name} · ${timer.dish}` : timer.name; // 7.50 (#504)
      const chip = el("div", `cooktimer${timer.done ? " done" : ""}`);
      chip.dataset.timer = timer.id;
      if (timer.done) chip.append(el("span", "name", t.timerDone(called)));
      else chip.append(el("span", "name", `⏱ ${called}`), el("span", "left", clock(this._timerLeft(timer))));
      if (withCancel) {
        const x = button("timerx", "✕", () => this._cookCall({ type: "cooking_timer", data: { cancel: timer.id } }), "cook-timer-cancel");
        x.setAttribute("aria-label", t.timerCancel(called));
        chip.append(x);
      }
      box.append(chip);
    }
    return box;
  };

  proto._renderCooking = function _renderCooking() {
    const t = kitchenTexts(this._hass);
    const session = this._cooking;
    const root = this._cookEl;
    if (!root) return;
    if (!session) {
      root.hidden = true;
      return;
    }
    const steps = session.steps || [];
    const at = Math.min(session.step || 0, Math.max(0, steps.length - 1));
    const step = steps[at];
    const last = !steps.length || at >= steps.length - 1;

    const head = el("div", "cookhead");
    const title = el("h2", "", session.title);
    title.id = "cookmode-title";
    title.tabIndex = -1;
    const persons = session.servings ? el("span", "sub", t.persons(session.servings)) : null;
    // 7.54 (#508): two lines – the title, then dishes, servings and buttons
    const tools = el("div", "cooktools");
    head.append(title, tools);
    tools.append(...(persons ? [persons] : []), this.cookAddButton(root), button("", t.hide, () => this.hideCooking(), "cook-hide"), button("", session.dishes ? dishesTexts(this._hass).stopDish : t.stop, () => {
      if (!(session.timers || []).some((x) => !x.done && (!x.session || x.session === session.id)) || window.confirm(t.stopAsk)) this._cookStop(true);
    }, "cook-stop"));

    const body = el("div", "cookbody");
    let quietCore = null;
    // 7.7 (#388): the photo of the recipe, small beside the step
    const cookRecipe = this._cookRecipe && this._cookRecipe.id === session.recipe_id ? this._cookRecipe : (this._recipes || []).find((r) => r.id === session.recipe_id);
    const fresh = cookRecipe && (this._recipes || []).find((r) => r.id === cookRecipe.id);
    const cookPic = this.recipeImage ? this.recipeImage(fresh || cookRecipe, "cookpic") : null;
    if (cookPic) body.append(cookPic);
    if (step) {
      const counter = el("p", "cookcount", t.step(at + 1, steps.length));
      counter.dataset.role = "cook-count";
      const text = el("p", "cookstep", step.text);
      text.dataset.role = "cook-step";
      text.setAttribute("aria-live", "polite");
      body.append(counter, text);
      const stepIngredients = this.stepIngredientsNode ? this.stepIngredientsNode(step) : null; // 7.8 (#396)
      if (stepIngredients) body.append(stepIngredients);
      const notes = at === 0 && this.cookingNotes ? this.cookingNotes(session) : null; // 7.18 (#416)
      if (notes) body.prepend(notes);
      const ready = at === 0 && this.cookReady ? this.cookReady(session) : null; // 7.49 (#503)
      if (ready) body.prepend(ready);
      if (at === 0 && session.scale && this.tinHint) body.prepend(this.tinHint(session)); // 7.51 (#505)
      const timers = el("div", "cookstarts");
      if (step.heat) {
        // 7.17 (#415): the script of the equipment, only by tap
        const mode = t.heatMode[step.heat.mode];
        const heat = button("", `${t.heat(step.heat.temperature)}${mode ? ` · ${mode}` : ""}`, async () => {
          heat.disabled = true;
          try {
            await this._hass.callWS({ type: `${DOMAIN}/cooking_heat`, step: at, ...this._cookId() });
            this.showNotice(t.heatDone(step.heat.temperature));
          } catch {
            this.showNotice(t.heatFailed);
          }
          heat.disabled = false;
        }, "cook-heat");
        timers.append(heat);
      }
      for (const timer of step.timers || []) {
        const b = button("", t.timerStart(timer.label), () => this._cookTimer(timer.seconds, session.title), "cook-timer-start");
        b.setAttribute("aria-label", t.timerStartLabel(timer.label));
        timers.append(b);
      }
      if (this.coreNode) {
        const core = this.coreNode(session, step); // 7.51 (#505)
        // 7.62 (#516): in every recipe; where nothing speaks for it, below the own timer
        if (!step.core && !session.core_kind && !(session.probes || []).length) {
          core.classList.add("link");
          quietCore = core;
          body.append(timers);
        } else if (step.core) body.append(timers, core);
        else {
          if (core) timers.append(core);
          body.append(timers);
        }
      } else body.append(timers);
    } else {
      body.append(el("p", "hint", t.noSteps));
    }

    // an own timer: minutes and what for
    const own = el("details", "cookown");
    own.append(el("summary", "", t.timerOwn));
    const minutes = el("input");
    minutes.type = "number";
    minutes.min = "1";
    minutes.max = "1440";
    minutes.value = "10";
    minutes.dataset.f = "cook-timer-minutes";
    minutes.setAttribute("aria-label", t.timerMinutes);
    const name = el("input");
    name.type = "text";
    name.maxLength = 40;
    name.placeholder = t.timerName;
    name.dataset.f = "cook-timer-name";
    name.setAttribute("aria-label", t.timerName);
    own.append(minutes, name, button("", t.timerGo, () => {
      const m = Number(minutes.value);
      if (m > 0) this._cookTimer(Math.round(m * 60), name.value.trim() || session.title);
    }, "cook-timer-own"));
    body.append(own);
    if (quietCore) body.append(quietCore);

    // all steps and the ingredients for the chosen servings, to tick off (7.50, #504)
    body.append(this.cookIngredients(session));
    const all = this.cookAllSteps(session);
    if (all) body.append(all);

    const nav = el("div", "cooknav");
    nav.append(button("", t.back, () => this._cookMove(-1), "cook-back"));
    if (last) {
      nav.append(button("submit", t.cooked, async () => {
        if (!this.timersDone()) return; // 7.62 (#516)
        const recipe = cookRecipe || { id: session.recipe_id, title: session.title };
        await this._cookStop();
        if (this.openCookDialog) this.openCookDialog(recipe, session.scale || session.servings || session.choices ? { ...(session.scale ? { scale: session.scale } : session.servings ? { servings: session.servings } : this.recipeScale(recipe)), ...(session.choices ? { choices: session.choices } : {}) } : null);
      }, "cook-done"));
    } else {
      nav.append(button("submit", t.next, () => this._cookMove(1), "cook-next"));
    }
    nav.querySelector("[data-role=cook-back]").disabled = at === 0;

        // a tick draws everything anew: the focus stays where it was
    const at0 = this.shadowRoot.activeElement;
    const key = at0 && root.contains(at0) && at0.dataset.role ? `[data-role="${at0.dataset.role}"]${at0.dataset.index ? `[data-index="${at0.dataset.index}"]` : ""}` : null;
    root.replaceChildren(head, ...[this.cookTabs(session)].filter((n) => n.childElementCount), this._timerChips(t, session, true), this.probeChips(session), body, nav);
    const again = key && !root.contains(at0) ? root.querySelector(key) : null;
    if (again) again.focus({ preventScroll: true });
  };

  // ----- 7.1 (#55): the kitchen view for a wall tablet -----

  proto.kitchenTitle = function kitchenTitle() {
    return kitchenTexts(this._hass).kitchenTitle;
  };

  proto.kitchenSig = function kitchenSig() {
    return [this._cooking, this._kitchenStamp || 0, this._voiceQuestions || [], this._questionReply || ""];
  };

  /** 7.13 (#387): open voice follow-up questions, live (a WebSocket subscription). */
  proto.watchQuestions = async function watchQuestions() {
    const hass = this._hass;
    if (this._questionSub || !hass || !hass.connection || !hass.connection.subscribeMessage) return;
    this._questionSub = "pending";
    try {
      this._questionSub = await hass.connection.subscribeMessage((ev) => {
        this._voiceQuestions = (ev && ev.questions) || [];
        if (this._view === "kitchen") {
          this._sig = "";
          this._update();
        }
      }, { type: `${DOMAIN}/voice_questions_subscribe` });
    } catch {
      this._questionSub = null;
    }
  };

  proto._answerQuestion = async function _answerQuestion(question, answer) {
    const t = kitchenTexts(this._hass);
    this._voiceQuestions = (this._voiceQuestions || []).filter((q) => q.id !== question.id);
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/voice_question_answer`, question_id: question.id, answer: String(answer) });
      this._questionReply = (res && res.speech) || t.answered;
    } catch {
      this._questionReply = t.questionGone;
    }
    clearTimeout(this._questionReplyTimer);
    this._questionReplyTimer = setTimeout(() => {
      this._questionReply = "";
      this._sig = "";
      this._update();
    }, 8000);
    this._sig = "";
    this._update();
  };

  proto._questionTile = function _questionTile() {
    const t = kitchenTexts(this._hass);
    const now = Date.now();
    const open = (this._voiceQuestions || []).filter((q) => !q.until || q.until > now);
    if (!open.length && !this._questionReply) return null;
    const box = el("section", "ktile kquestion");
    box.dataset.role = "kitchen-question";
    box.setAttribute("aria-live", "polite");
    box.append(el("h3", "", t.question));
    if (!open.length) box.append(el("p", "big", this._questionReply));
    for (const q of open.slice(0, 1)) {
      box.append(el("p", "big", q.question));
      const answers = el("div", "kanswers");
      const choices = q.kind === "yes_no" ? [["yes", t.yes], ["no", t.no]] : q.options.map((o, i) => [String(i), o]);
      for (const [id, label] of choices) {
        const b = button(id === "no" ? "" : "submit", label, () => this._answerQuestion(q, id), "kitchen-answer");
        b.dataset.answer = id;
        answers.append(b);
      }
      box.append(answers);
    }
    return box;
  };

  proto.enterKitchen = function enterKitchen() {
    this.watchCooking();
    this.watchQuestions(); // 7.13 (#387)
    if (this.loadPlans) this.loadPlans();
    if (this.loadRecipes && !this._recipes) this.loadRecipes(); // the dishes of today can be cooked from here
    clearInterval(this._kitchenTimer);
    // refresh by itself: plans, the date ("today" after midnight) and the timers
    this._kitchenTimer = setInterval(() => {
      if (this._view !== "kitchen") {
        clearInterval(this._kitchenTimer);
        return;
      }
      this._kitchenStamp = Date.now();
      if (this.loadPlans) this.loadPlans();
      this._sig = "";
      this._update();
    }, REFRESH_MS);
  };

  proto._renderKitchen = function _renderKitchen(rows) {
    const hass = this._hass;
    const t = kitchenTexts(hass);
    const tt = texts(hass);
    const lang = this._lang();
    const grid = el("div", "kitchen");
    const tile = (role, title) => {
      const box = el("section", "ktile");
      box.dataset.role = role;
      box.append(el("h3", "", title));
      grid.append(box);
      return box;
    };
    const iso = (offset) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    };
    const question = this._questionTile(); // 7.13 (#387): first, with big answer buttons
    if (question) grid.append(question);
    const plans = (this._plans && this._plans.plans) || [];
    for (const [role, label, day] of [["kitchen-today", t.today, iso(0)], ["kitchen-tomorrow", t.tomorrow, iso(1)]]) {
      const box = tile(role, label);
      const todays = plans.filter((p) => p.date === day);
      if (!todays.length) box.append(el("p", "empty", t.nothingPlanned));
      for (const plan of todays) {
        const line = el("div", "kplan");
        line.append(el("span", "dish", `${plan.meal ? `${plan.meal}: ` : ""}${plan.title}`));
        const recipe = plan.recipe_id && (this._recipes || []).find((r) => r.id === plan.recipe_id);
        const kpic = recipe && this.recipeImage ? this.recipeImage(recipe, "kpic") : null; // 7.7 (#388)
        if (kpic) line.prepend(kpic);
        if (recipe && role === "kitchen-today") {
          const go = button("", t.start, () => {
            this.setRecipeChoices(recipe.id, plan.choices); // 7.59 (#513)
            this.openCooking(recipe, plan.servings || null);
          }, "kitchen-cook");
          go.setAttribute("aria-label", t.startLabel(recipe.title));
          line.append(go);
        }
        if ((plan.missing || []).length) line.append(el("span", "sub warn", t.missing(plan.missing.join(", "))));
        const taken = this.planTakenNode(plan); // 7.59 (#513)
        if (taken) line.append(taken);
        box.append(line);
      }
    }
    // the cooking mode, when one runs
    if (this._cooking) {
      const s = this._cooking;
      const box = tile("kitchen-cooking", t.cooking);
      for (const d of s.dishes || [{ title: s.title, step: s.step || 0, steps: (s.steps || []).length }]) {
        const steps = Math.max(1, d.steps);
        box.append(el("p", "", t.cookingStep(d.title, Math.min(d.step + 1, steps), steps))); // 7.50 (#504): every dish
      }
      box.append(this.probeChips(s, false), this._timerChips(t, s, false), button("submit", t.resume, () => this.showCooking(), "kitchen-resume"));
    }
    const soon = tile("kitchen-soon", t.soon);
    const expiring = rows
      .filter((r) => r.content && scopeOfKind(r.kind) === "food" && r.days !== null && r.days !== undefined && r.days <= (r.soon ?? 3) && !r.frozen)
      .sort((a, b) => a.days - b.days)
      .slice(0, 8);
    if (!expiring.length) soon.append(el("p", "empty", t.soonNone));
    const list = el("ul", "klist");
    for (const row of expiring) {
      const li = el("li", row.days < 0 ? "past" : row.days === 0 ? "today" : "");
      li.append(el("span", "what", row.content), el("span", "when", daysLabel(tt, row)), el("span", "sub", [row.areaName, row.compartment].filter(Boolean).join(" · ")));
      list.append(li);
    }
    if (expiring.length) soon.append(list);
    const thaw = (this._plans && this._plans.thaw) || [];
    if (thaw.length) {
      const box = tile("kitchen-thaw", t.thaw);
      const ul = el("ul", "klist");
      for (const item of thaw) ul.append(el("li", "", tt.thawItem ? tt.thawItem(item) : item.content));
      box.append(ul);
    }
    const open = this._shopCount ? this._shopCount() : 0;
    const shop = tile("kitchen-shopping", t.shopping);
    shop.append(el("p", "big", t.shoppingOpen(open)));
    const foot = el("p", "hint kfoot", t.updated(new Date().toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" })));
    this._main.replaceChildren(grid, foot);
    if (!this.hasAttribute("kiosk")) this._main.append(el("p", "hint", t.kioskHint));
  };
}
