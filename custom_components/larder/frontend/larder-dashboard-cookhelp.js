/**
 * Larder dashboard (7.62, #516): cooking made easier – what is there and what is missing at each recipe, a filter for the
 * time, what can stand in for a missing ingredient, the servings of the meal plan in the cooking mode, the timer in the
 * line "Continue cooking", and marks for what is past its date when a dish is planned.
 */
const { button } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    there: (names) => `Da: ${names}`, more: (n) => `und ${n} weitere`, expired: (names) => `MHD vorbei: ${names}`,
    rest: (n) => `Andere Rezepte (${n})`, restHint: "Davon ist nichts im Vorrat, oder es fehlt ein Gerät.",
    timeLabel: "Zeit", timeAll: "⏱ Jede Zeit", time: (n) => `⏱ bis ${n} Min.`, timeChip: "⏱ bis 30 Min.",
    timeUnknown: (n) => (n === 1 ? "Bei 1 Rezept steht keine Zeit, es ist hier nicht dabei." : `Bei ${n} Rezepten steht keine Zeit, sie sind hier nicht dabei.`),
    timeNone: (n) => `Kein Rezept bis ${n} Minuten.`, timeOff: "Alle Zeiten zeigen",
    instead: "Stattdessen", ideas: "Vorschläge",
    timerAsk: (names) => `Es läuft noch ein Timer: ${names}. Trotzdem fertig? Der Timer wird gestoppt.`,
    timerOver: "⏱ abgelaufen",
    planned: (n) => `Für ${n} Personen, wie geplant.`,
    past: "⚠ MHD vorbei", pastThen: "⚠ MHD läuft bis dahin ab",
  },
  en: {
    there: (names) => `There: ${names}`, more: (n) => `and ${n} more`, expired: (names) => `past its date: ${names}`,
    rest: (n) => `Other recipes (${n})`, restHint: "Nothing of them is in stock, or a device is missing.",
    timeLabel: "Time", timeAll: "⏱ Any time", time: (n) => `⏱ up to ${n} min`, timeChip: "⏱ up to 30 min",
    timeUnknown: (n) => (n === 1 ? "1 recipe has no time, it is left out here." : `${n} recipes have no time, they are left out here.`),
    timeNone: (n) => `No recipe up to ${n} minutes.`, timeOff: "Show any time",
    instead: "Instead", ideas: "Suggestions",
    timerAsk: (names) => `A timer is still running: ${names}. Finished anyway? The timer is stopped.`,
    timerOver: "⏱ finished",
    planned: (n) => `For ${n}, as planned.`,
    past: "⚠ past its date", pastThen: "⚠ past its date by then",
  },
  fr: {
    there: (names) => `En stock : ${names}`, more: (n) => `et ${n} autres`, expired: (names) => `date dépassée : ${names}`,
    rest: (n) => `Autres recettes (${n})`, restHint: "Rien n'est en stock, ou il manque un appareil.",
    timeLabel: "Durée", timeAll: "⏱ Toutes les durées", time: (n) => `⏱ jusqu'à ${n} min`, timeChip: "⏱ jusqu'à 30 min",
    timeUnknown: (n) => (n === 1 ? "1 recette n'a pas de durée, elle n'apparaît pas ici." : `${n} recettes n'ont pas de durée, elles n'apparaissent pas ici.`),
    timeNone: (n) => `Aucune recette jusqu'à ${n} minutes.`, timeOff: "Afficher toutes les durées",
    instead: "À la place", ideas: "Suggestions",
    timerAsk: (names) => `Un minuteur tourne encore : ${names}. Terminer quand même ? Le minuteur est arrêté.`,
    timerOver: "⏱ terminé",
    planned: (n) => `Pour ${n} personnes, comme prévu.`,
    past: "⚠ date dépassée", pastThen: "⚠ date dépassée d'ici là",
  },
  nl: {
    there: (names) => `In huis: ${names}`, more: (n) => `en nog ${n}`, expired: (names) => `THT voorbij: ${names}`,
    rest: (n) => `Andere recepten (${n})`, restHint: "Daarvan is niets in huis, of er ontbreekt een apparaat.",
    timeLabel: "Tijd", timeAll: "⏱ Elke tijd", time: (n) => `⏱ tot ${n} min`, timeChip: "⏱ tot 30 min",
    timeUnknown: (n) => (n === 1 ? "Bij 1 recept staat geen tijd, het staat hier niet bij." : `Bij ${n} recepten staat geen tijd, ze staan hier niet bij.`),
    timeNone: (n) => `Geen recept tot ${n} minuten.`, timeOff: "Alle tijden tonen",
    instead: "In plaats daarvan", ideas: "Suggesties",
    timerAsk: (names) => `Er loopt nog een timer: ${names}. Toch klaar? De timer wordt gestopt.`,
    timerOver: "⏱ afgelopen",
    planned: (n) => `Voor ${n} personen, zoals gepland.`,
    past: "⚠ THT voorbij", pastThen: "⚠ THT dan voorbij",
  },
};
export const cookhelpTexts = (hass) => pickLang(TEXT, hass);

export const TIMES = [15, 30, 45, 60, 90];

const clock = (seconds) => {
  const s = Math.max(0, Math.round(seconds));
  const pad = (n) => String(n).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
};

export function installCookhelp(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;

  // ----- what fits the stock -----

  /** Below "✓ 2/4 there": which ones, and which of them are past their date. */
  proto.fitThere = function fitThere(fit) {
    const t = cookhelpTexts(this._hass);
    const names = fit.there || [];
    if (!names.length) return null;
    const more = names.length > 6 ? ` ${t.more(names.length - 6)}` : "";
    const line = el("div", "sub fit", t.there(names.slice(0, 6).join(", ")) + more);
    line.dataset.role = "recipe-there";
    if ((fit.expired || []).length) line.append(el("span", "warn", ` · ⚠ ${t.expired(fit.expired.join(", "))}`));
    return line;
  };

  /** Recipes of which nothing is there: folded, open when one of them was opened from elsewhere. */
  proto.fitRest = function fitRest(recipes, draw) {
    if (!recipes.length) return null;
    const t = cookhelpTexts(this._hass);
    const box = this.foldNode("recipe-rest", t.rest(recipes.length));
    if (recipes.some((r) => r.id === this._openRecipe)) box.open = true;
    box.append(el("p", "hint", t.restHint), ...recipes.map(draw));
    return box;
  };

  // ----- time -----

  const setTime = (self, minutes) => {
    self._recipeTime = minutes || null;
    self._sig = "";
    self._update();
  };

  /** One tap: under 30 minutes. */
  proto.timeChip = function timeChip() {
    const t = cookhelpTexts(this._hass);
    const on = !!this._recipeTime;
    const chip = button(`chip${on ? " active" : ""}`, on ? t.time(this._recipeTime) : t.timeChip, () => setTime(this, on ? null : 30), "recipe-quick");
    chip.setAttribute("aria-pressed", String(on));
    return chip;
  };

  /** Next to the devices and tins: up to 15 … 90 minutes. */
  proto.timeSelect = function timeSelect() {
    const t = cookhelpTexts(this._hass);
    const select = el("select");
    select.dataset.role = "recipe-time";
    select.setAttribute("aria-label", t.timeLabel);
    for (const n of [0, ...TIMES]) {
      const option = el("option", "", n ? t.time(n) : t.timeAll);
      option.value = String(n);
      select.append(option);
    }
    select.value = String(this._recipeTime || 0);
    select.addEventListener("change", () => setTime(this, Number(select.value)));
    return select;
  };

  /** The recipes up to the chosen time, and a line about those without one. */
  proto.timeFilter = function timeFilter(list) {
    const max = this._recipeTime;
    if (!max) return { list, node: null };
    const t = cookhelpTexts(this._hass);
    const fits = list.filter((r) => r.minutes && r.minutes <= max);
    const unknown = list.filter((r) => !r.minutes).length;
    if (fits.length && !unknown) return { list: fits, node: null };
    const node = el("div", "note");
    node.dataset.role = "recipe-time-note";
    node.append(el("p", "", [fits.length ? "" : t.timeNone(max), unknown ? t.timeUnknown(unknown) : ""].filter(Boolean).join(" ")));
    if (!fits.length) node.append(button("link", t.timeOff, () => setTime(this, null), "recipe-time-off"));
    return { list: fits, node };
  };

  // ----- what can stand in -----

  /** "Instead: apple sauce (60 g per egg) · …" – from the table, also when it is not in stock. */
  proto.ideasNode = function ideasNode(ideas) {
    if (!(ideas || []).length) return null;
    const node = el("span", "sub", `↔ ${cookhelpTexts(this._hass).instead}: ${ideas.map((i) => `${i.use}${i.note ? ` (${i.note})` : ""}`).join(" · ")}`);
    node.dataset.role = "cook-ideas";
    return node;
  };

  /** In "Own substitutes": what the table suggests for the ingredient typed in, to take over with a tap. */
  proto.ideaChips = function ideaChips(what, use, note) {
    const box = el("div", "chips");
    box.dataset.role = "swap-ideas";
    box.hidden = true;
    let asked = "";
    const load = async () => {
      const name = what.value.trim();
      if (name === asked) return;
      asked = name;
      let ideas = [];
      if (name) {
        try {
          ideas = ((await this._hass.callWS({ type: `${DOMAIN}/substitute_ideas`, name: name.slice(0, 60) })) || {}).ideas || [];
        } catch {
          /* without suggestions */
        }
      }
      if (asked !== name) return;
      box.replaceChildren(el("span", "sub", `${cookhelpTexts(this._hass).ideas}:`), ...ideas.map((i) => button("chip", i.use, () => {
        use.value = i.use;
        note.value = i.note || "";
      }, "swap-idea")));
      box.hidden = !ideas.length;
    };
    what.addEventListener("input", load);
    what.addEventListener("change", load);
    return box;
  };

  // ----- the meal plan in the cooking mode -----

  /** The servings planned for this recipe today, when none were chosen. */
  proto.plannedPersons = function plannedPersons(recipeId) {
    const d = new Date();
    const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const plan = ((this._plans && this._plans.plans) || []).find((p) => p.recipe_id === recipeId && p.date === today && p.servings);
    return plan ? plan.servings : null;
  };

  /** Servings of a planned dish go along to its recipe (and from there into the cooking mode and "Cooked"). */
  proto.takePersons = function takePersons(recipeId, persons) {
    if (persons && !(this._recipeTins || {})[recipeId]) this._recipePersons = { ...(this._recipePersons || {}), [recipeId]: persons };
  };

  proto.plannedNotice = function plannedNotice(persons) {
    this.showNotice(cookhelpTexts(this._hass).planned(persons));
  };

  // ----- timers -----

  const running = (self, own = false) => {
    const s = self._cooking;
    return ((s && s.timers) || []).filter((x) => !x.done && self._timerLeft(x) > 0 && (!own || !x.session || x.session === s.id));
  };

  /** Before "Cooked" ends a dish: its timer is still running. */
  proto.timersDone = function timersDone() {
    const open = running(this, true);
    return !open.length || window.confirm(cookhelpTexts(this._hass).timerAsk(open.map((x) => `${x.name} (${clock(this._timerLeft(x))})`).join(", ")));
  };

  /** " · ⏱ 3:20": the timer that ends next. */
  proto.nextTimer = function nextTimer() {
    const timers = (this._cooking && this._cooking.timers) || [];
    if (!timers.length) return "";
    if (timers.some((x) => x.done || this._timerLeft(x) <= 0)) return ` · ${cookhelpTexts(this._hass).timerOver}`;
    return ` · ⏱ ${clock(Math.min(...timers.map((x) => this._timerLeft(x))))}`;
  };

  /** The remaining time in "Continue cooking" counts on while the line is on the screen. */
  proto.tickResume = function tickResume(node, label) {
    const draw = () => (node.textContent = `${label}${this.nextTimer()}`);
    draw();
    clearInterval(this._resumeTick);
    if (!running(this).length) return node;
    let seen = false;
    this._resumeTick = setInterval(() => {
      if (!node.isConnected && seen) {
        clearInterval(this._resumeTick);
        return;
      }
      seen = seen || node.isConnected;
      draw();
    }, 1000);
    if (this._resumeTick.unref) this._resumeTick.unref(); // in the tests (Node) it must not keep the process alive
    return node;
  };

  // ----- planning: what is past its date -----

  /** "⚠ past its date" for an entry on a day (frozen food keeps, its date is only the best quality). */
  proto.pastMark = function pastMark(row, date) {
    if (!row || row.frozen || typeof row.days !== "number") return "";
    const t = cookhelpTexts(this._hass);
    if (row.days < 0) return t.past;
    const now = new Date();
    const until = Math.round((new Date(`${date}T12:00:00`) - new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12)) / 86400000);
    return until > row.days ? t.pastThen : "";
  };

  proto.planPastNode = function planPastNode(plan) {
    const rows = this._homeRows();
    const marked = (plan.containers || []).map((c) => [c, this.pastMark(rows.find((r) => r.id === c.device_id), plan.date)]).filter(([, mark]) => mark);
    if (!marked.length) return null;
    const node = el("span", "used warn", marked.map(([c, mark]) => `${mark}: ${c.content || c.name}`).join(" · "));
    node.dataset.role = "plan-past";
    return node;
  };
}
