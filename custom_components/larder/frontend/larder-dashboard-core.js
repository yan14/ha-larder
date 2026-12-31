/**
 * 7.51 (Block 136, #505): the temperature inside meat, poultry and fish.
 *
 * - The step of the cooking mode shows what the recipe says and the safe values (table: core_temp.py, with sources).
 * - A temperature sensor of Home Assistant can be watched per dish: how warm, how far to go, said when it is reached.
 *   Larder only reads the sensor.
 */
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { button, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    title: "🌡 Kerntemperatur",
    kinds: { poultry: "Geflügel", minced: "Hackfleisch, Bratwurst", beef: "Rind, Kalb (am Stück)", pork: "Schwein (am Stück)", lamb: "Lamm (am Stück)", game: "Wild, Kaninchen", fish: "Fisch", leftovers: "Reste aufwärmen" },
    levels: { safe: "durch", pink: "rosa", done: "durch" },
    rest: (n) => `, dann ${n} Min. ruhen`,
    hold: (n) => `, ${n} Min. halten`,
    recipe: (temp) => `Laut Rezept: ${temp}`,
    below: (temp) => `Das liegt unter dem Wert, der als sicher gilt (${temp}). Für Kinder, Schwangere, Ältere und Kranke besser ganz durchgaren.`,
    hint: "Richtwerte, keine Garantie. An der dicksten Stelle messen, nicht am Knochen.",
    sources: "Quellen:",
    connect: "Thermometer verbinden",
    change: "Thermometer ändern",
    sensor: "Temperatur-Sensor",
    noSensor: "Ohne Thermometer",
    noneFound: "Home Assistant hat keinen Temperatur-Sensor.",
    target: (unit) => `Ziel (${unit})`,
    pick: "Antippen übernimmt den Wert als Ziel.",
    go: (left) => `noch ${left}`,
    reached: "erreicht",
    lost: "Thermometer meldet sich nicht",
    quiet: (n) => `seit ${n} Min. kein neuer Wert`,
    remove: (dish) => `${dish}: Thermometer trennen`,
    needTarget: "Bitte ein Ziel zwischen 30 und 100 °C eintragen.",
    only: "Larder liest nur den Sensor und schaltet nichts. Ist das Ziel erreicht, klingelt es wie bei einem Timer.",
    all: "Alle Werte",
    save: "Speichern",
    cancel: "Schließen",
    failed: "Das hat nicht geklappt.",
  },
  en: {
    title: "🌡 Core temperature",
    kinds: { poultry: "Poultry", minced: "Minced meat, sausages", beef: "Beef, veal (whole piece)", pork: "Pork (whole piece)", lamb: "Lamb (whole piece)", game: "Game, rabbit", fish: "Fish", leftovers: "Reheating leftovers" },
    levels: { safe: "done", pink: "pink", done: "well done" },
    rest: (n) => `, then rest ${n} min`,
    hold: (n) => `, hold ${n} min`,
    recipe: (temp) => `The recipe says: ${temp}`,
    below: (temp) => `That is below the value considered safe (${temp}). For children, pregnant, elderly and ill people better cook it through.`,
    hint: "Guide values, no guarantee. Measure at the thickest part, not at the bone.",
    sources: "Sources:",
    connect: "Connect a thermometer",
    change: "Change the thermometer",
    sensor: "Temperature sensor",
    noSensor: "Without a thermometer",
    noneFound: "Home Assistant has no temperature sensor.",
    target: (unit) => `Target (${unit})`,
    pick: "Tapping takes the value as the target.",
    go: (left) => `${left} to go`,
    reached: "reached",
    lost: "the thermometer does not answer",
    quiet: (n) => `no new value for ${n} min`,
    remove: (dish) => `${dish}: disconnect the thermometer`,
    needTarget: "Please enter a target between 30 and 100 °C.",
    only: "Larder only reads the sensor and switches nothing. When the target is reached it rings like a timer.",
    all: "All values",
    save: "Save",
    cancel: "Close",
    failed: "That did not work.",
  },
  fr: {
    title: "🌡 Température à cœur",
    kinds: { poultry: "Volaille", minced: "Viande hachée, saucisses", beef: "Bœuf, veau (pièce entière)", pork: "Porc (pièce entière)", lamb: "Agneau (pièce entière)", game: "Gibier, lapin", fish: "Poisson", leftovers: "Réchauffer des restes" },
    levels: { safe: "cuit", pink: "rosé", done: "bien cuit" },
    rest: (n) => `, puis ${n} min de repos`,
    hold: (n) => `, tenir ${n} min`,
    recipe: (temp) => `Selon la recette : ${temp}`,
    below: (temp) => `C'est en dessous de la valeur jugée sûre (${temp}). Pour les enfants, femmes enceintes, personnes âgées ou malades, mieux vaut bien cuire.`,
    hint: "Valeurs indicatives, sans garantie. Mesurer à l'endroit le plus épais, pas contre l'os.",
    sources: "Sources :",
    connect: "Connecter un thermomètre",
    change: "Changer de thermomètre",
    sensor: "Capteur de température",
    noSensor: "Sans thermomètre",
    noneFound: "Home Assistant n'a pas de capteur de température.",
    target: (unit) => `Objectif (${unit})`,
    pick: "Toucher une valeur la prend comme objectif.",
    go: (left) => `encore ${left}`,
    reached: "atteint",
    lost: "le thermomètre ne répond pas",
    quiet: (n) => `pas de nouvelle valeur depuis ${n} min`,
    remove: (dish) => `${dish} : déconnecter le thermomètre`,
    needTarget: "Saisissez un objectif entre 30 et 100 °C.",
    only: "Larder lit seulement le capteur et ne commande rien. L'objectif atteint, il sonne comme un minuteur.",
    all: "Toutes les valeurs",
    save: "Enregistrer",
    cancel: "Fermer",
    failed: "Cela n'a pas marché.",
  },
  nl: {
    title: "🌡 Kerntemperatuur",
    kinds: { poultry: "Gevogelte", minced: "Gehakt, braadworst", beef: "Rund, kalf (heel stuk)", pork: "Varken (heel stuk)", lamb: "Lam (heel stuk)", game: "Wild, konijn", fish: "Vis", leftovers: "Restjes opwarmen" },
    levels: { safe: "gaar", pink: "rosé", done: "doorbakken" },
    rest: (n) => `, dan ${n} min rusten`,
    hold: (n) => `, ${n} min aanhouden`,
    recipe: (temp) => `Volgens het recept: ${temp}`,
    below: (temp) => `Dat ligt onder de waarde die als veilig geldt (${temp}). Voor kinderen, zwangeren, ouderen en zieken liever helemaal garen.`,
    hint: "Richtwaarden, geen garantie. Meet op het dikste punt, niet bij het bot.",
    sources: "Bronnen:",
    connect: "Thermometer verbinden",
    change: "Thermometer wijzigen",
    sensor: "Temperatuursensor",
    noSensor: "Zonder thermometer",
    noneFound: "Home Assistant heeft geen temperatuursensor.",
    target: (unit) => `Doel (${unit})`,
    pick: "Tikken neemt de waarde als doel over.",
    go: (left) => `nog ${left}`,
    reached: "bereikt",
    lost: "de thermometer meldt zich niet",
    quiet: (n) => `al ${n} min geen nieuwe waarde`,
    remove: (dish) => `${dish}: thermometer loskoppelen`,
    needTarget: "Vul een doel tussen 30 en 100 °C in.",
    only: "Larder leest alleen de sensor en schakelt niets. Is het doel bereikt, dan gaat het af als een timer.",
    all: "Alle waarden",
    save: "Opslaan",
    cancel: "Sluiten",
    failed: "Dat lukte niet.",
  },
};

export function coreTexts(hass) {
  return pickLang(TEXT, hass);
}

const PROBE_NAMES = /probe|thermo|fleisch|meat|grill|bbq|smoker|kern|core|braten|sonde|vlees|meater|inkbird/i;
export const unitOf = (hass) => (((hass && hass.config && hass.config.unit_system) || {}).temperature === "°F" ? "°F" : "°C");
export const toUnit = (unit, c) => (unit === "°F" ? (c * 9) / 5 + 32 : c);
const toCelsius = (unit, v) => (unit === "°F" ? ((v - 32) * 5) / 9 : v);

export function installCore(Dashboard, { el, DOMAIN, saveOptions }) {
  const proto = Dashboard.prototype;

  proto._degrees = function _degrees(c) {
    const unit = unitOf(this._hass);
    return `${Math.round(toUnit(unit, c))} ${unit}`;
  };

  proto._coreLevel = function _coreLevel(row) {
    const t = coreTexts(this._hass);
    return `${t.levels[row.level] || row.level} ${this._degrees(row.c)}${row.rest ? t.rest(row.rest) : ""}${row.hold ? t.hold(row.hold) : ""} (${row.source})`;
  };

  proto.temperatureSensors = function temperatureSensors() {
    const states = (this._hass && this._hass.states) || {};
    return Object.keys(states)
      .filter((id) => id.startsWith("sensor.") && ["°C", "°F"].includes((states[id].attributes || {}).unit_of_measurement))
      .map((id) => ({ id, name: (states[id].attributes || {}).friendly_name || id }))
      .sort((a, b) => Number(PROBE_NAMES.test(b.id + b.name)) - Number(PROBE_NAMES.test(a.id + a.name)) || a.name.localeCompare(b.name));
  };

  /** At a step: what the recipe says and the safe values; without either only the button. */
  proto.coreNode = function coreNode(session, step) {
    const t = coreTexts(this._hass);
    const core = (step && step.core) || null;
    const about = core || (session.core_kind ? { kind: session.core_kind } : null);
    if (!about && !(session.probes || []).length) return null; // a cake needs no such button
    const probe = (session.probes || []).find((p) => p.session === session.id);
    const open = button("", core ? (probe ? t.change : t.connect) : t.title, () => this.openCoreDialog(session, about), "cook-core");
    if (!core) return open;
    const box = el("section", "corebox");
    box.dataset.role = "cook-core-box";
    box.append(el("strong", "", `${t.title}${core.kind ? ` · ${t.kinds[core.kind]}` : ""}`));
    if (core.recipe) box.append(el("p", "", t.recipe(this._degrees(core.recipe))));
    if (core.below) {
      const warn = el("p", "warn", `⚠️ ${t.below(this._degrees(core.below))}`);
      warn.dataset.role = "cook-core-below";
      box.append(warn);
    }
    for (const row of core.levels || []) box.append(el("p", "sub", this._coreLevel(row)));
    box.append(el("p", "sub", t.hint), open);
    return box;
  };

  /** The thermometers of all dishes, beside the timers. */
  proto.probeChips = function probeChips(session, withCancel = true) {
    const t = coreTexts(this._hass);
    const box = el("div", "cooktimers probes");
    box.dataset.role = "cook-probes";
    for (const p of session.probes || []) {
      const chip = el("div", `cooktimer${p.reached ? " done" : ""}${p.lost ? " lost" : ""}`);
      const state = p.lost ? t.lost : p.reached ? `${this._degrees(p.now)} · ${t.reached}` : `${this._degrees(p.now)} → ${this._degrees(p.target)} · ${t.go(this._span(p))}`;
      chip.append(el("span", "name", `🌡 ${p.dish}`), el("span", "left", state));
      if (p.quiet) chip.append(el("span", "sub", t.quiet(p.quiet)));
      if (withCancel) {
        const x = button("timerx", "✕", async () => {
          const next = await this._cookCall({ type: "cooking_probe", data: { entity_id: null, session: p.session } });
          if (next) this._setCooking({ ...next, ...(next.id !== session.id ? { stale: true } : {}) });
        }, "cook-probe-remove");
        x.setAttribute("aria-label", t.remove(p.dish));
        chip.append(x);
      }
      box.append(chip);
    }
    return box;
  };

  /** Degrees to go, in the unit of the household (a difference has no 32). */
  proto._span = function _span(p) {
    const unit = unitOf(this._hass);
    return `${Math.max(1, Math.round(unit === "°F" ? (p.to_go * 9) / 5 : p.to_go))} ${unit}`;
  };

  proto.openCoreDialog = async function openCoreDialog(session, core = null) {
    const t = coreTexts(this._hass);
    const unit = unitOf(this._hass);
    const probe = (session.probes || []).find((p) => p.session === session.id);
    const sensors = this.temperatureSensors();
    const select = el("select");
    select.dataset.f = "core-sensor";
    for (const s of [{ id: "", name: t.noSensor }, ...sensors]) {
      const option = el("option", "", s.name);
      option.value = s.id;
      select.append(option);
    }
    const last = this._opts && this._opts.coreSensor;
    select.value = probe ? probe.entity_id : last && sensors.some((s) => s.id === last) ? last : "";
    const target = el("input");
    target.type = "number";
    target.step = "1";
    target.inputMode = "numeric";
    target.dataset.f = "core-target";
    const propose = (levels) => {
      const named = (core && core.recipe) || (session.steps || []).map((s) => s.core && s.core.recipe).find(Boolean); // 7.58 (#512): the recipe names it in another step
      const wanted = probe ? probe.target : named ? named : core ? core.recipe || (levels.length ? levels[levels.length - 1].c : null) : null;
      if (wanted && !target.value) target.value = String(Math.round(toUnit(unit, wanted)));
    };
    propose((core && core.levels) || []);
    const table = el("div", "coretable");
    table.dataset.role = "core-table";
    const sources = el("p", "coresources");
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()));
    if (sensors.length) {
      const save = el("button", "submit", t.save);
      save.type = "submit";
      buttons.append(save);
    }
    this._editing = null;
    this._form.replaceChildren(
      el("h2", "", `${t.title} · ${session.title}`),
      ...(sensors.length ? [field(t.sensor, select), field(t.target(unit), target), el("p", "hint", t.only)] : [el("p", "hint", t.noneFound)]),
      table, el("p", "hint", t.hint), sources, error, buttons,
    );
    this._submit = async () => {
      const value = toCelsius(unit, Number(target.value));
      if (select.value && !(value >= 30 && value <= 100)) {
        error.textContent = t.needTarget;
        return;
      }
      let next;
      try {
        next = await this._hass.callWS({
          type: `${DOMAIN}/cooking_probe`, entity_id: select.value || null, ...(select.value ? { target: Math.round(value * 10) / 10 } : {}), ...(session.id ? { session: session.id } : {}),
        });
      } catch {
        error.textContent = t.failed;
        return;
      }
      if (this._opts && select.value) {
        this._opts.coreSensor = select.value;
        saveOptions(this._opts);
      }
      this._closeDialog();
      if (next) this._setCooking(next);
    };
    this._overlay.hidden = false;
    try {
      const data = await this._hass.callWS({ type: `${DOMAIN}/core_temperatures` });
      if (sensors.length) table.append(el("p", "hint", t.pick));
      // the meat of this dish at once, the rest in a fold – so that "Save" stays close
      const known = !!core && (data.kinds || []).some((k) => k.kind === core.kind);
      const rest = el("details");
      rest.append(el("summary", "", t.all));
      for (const kind of data.kinds || []) {
        if (core && core.kind === kind.kind) propose(kind.levels);
        const row = el("div", `corerow${core && core.kind === kind.kind ? " active" : ""}`);
        row.append(el("span", "name", t.kinds[kind.kind] || kind.kind));
        for (const level of kind.levels) {
          const b = button("chip", this._coreLevel(level), () => (target.value = String(Math.round(toUnit(unit, level.c)))), "core-level");
          b.disabled = !sensors.length;
          row.append(b);
        }
        (known && core.kind !== kind.kind ? rest : table).append(row);
      }
      if (known) table.append(rest);
      sources.append(`${t.sources} `);
      (data.sources || []).forEach((s, i) => {
        const a = el("a", "", s.name);
        a.href = s.url;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        sources.append(...(i ? [" · "] : []), a);
      });
    } catch {
      /* the sensor can be chosen without the table */
    }
  };
}
