/**
 * Larder dashboard (7.59, #513): ingredients to choose (one of ham, cheese, salami), "fill up to" next to the minimum
 * stock, and what two planned dishes need although it is there only once.
 */
const { button, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    choose: "Zur Wahl", chooseLabel: (names) => `Zur Wahl: ${names}`, there: "da", with: (names) => `mit ${names}`,
    editHint: "Zur Wahl? Schreib es in eine Zeile: 100 g Schinken | Käse | Salami",
    fill: "Auffüllen bis", fillFor: (name) => `Auffüllen bis (${name})`, fillHint: "Leer: gekauft wird nur, was bis zum Mindestbestand fehlt.",
    fillSaved: (name, min, fill) => `${name}: mindestens ${min}, auffüllen bis ${fill}.`,
    alsoFor: (dishes) => `Auch eingeplant für ${dishes}.`, alsoLeft: (left, dishes) => `Auch eingeplant für ${dishes}, es bleiben ${left}.`,
    taken: (lines) => `⚠ Reicht nicht für alle Gerichte: ${lines}`, takenLine: (line, dishes) => `${line} (auch für ${dishes})`,
    packs: (n) => (n === 1 ? "1 Packung" : `${n} Packungen`), pieces: (n) => `${n} Stück`,
  },
  en: {
    choose: "Choose one", chooseLabel: (names) => `Choose one: ${names}`, there: "in stock", with: (names) => `with ${names}`,
    editHint: "Something to choose? Write it on one line: 100 g ham | cheese | salami",
    fill: "Fill up to", fillFor: (name) => `Fill up to (${name})`, fillHint: "Empty: only what is missing up to the minimum is bought.",
    fillSaved: (name, min, fill) => `${name}: at least ${min}, fill up to ${fill}.`,
    alsoFor: (dishes) => `Also planned for ${dishes}.`, alsoLeft: (left, dishes) => `Also planned for ${dishes}, ${left} left.`,
    taken: (lines) => `⚠ Not enough for all dishes: ${lines}`, takenLine: (line, dishes) => `${line} (also for ${dishes})`,
    packs: (n) => (n === 1 ? "1 pack" : `${n} packs`), pieces: (n) => (n === 1 ? "1 piece" : `${n} pieces`),
  },
  fr: {
    choose: "Au choix", chooseLabel: (names) => `Au choix : ${names}`, there: "en stock", with: (names) => `avec ${names}`,
    editHint: "Au choix ? Écrivez-le sur une ligne : 100 g jambon | fromage | salami",
    fill: "Compléter jusqu'à", fillFor: (name) => `Compléter jusqu'à (${name})`, fillHint: "Vide : seul ce qui manque jusqu'au stock minimum est acheté.",
    fillSaved: (name, min, fill) => `${name} : au moins ${min}, compléter jusqu'à ${fill}.`,
    alsoFor: (dishes) => `Prévu aussi pour ${dishes}.`, alsoLeft: (left, dishes) => `Prévu aussi pour ${dishes}, il reste ${left}.`,
    taken: (lines) => `⚠ Pas assez pour tous les plats : ${lines}`, takenLine: (line, dishes) => `${line} (aussi pour ${dishes})`,
    packs: (n) => (n === 1 ? "1 paquet" : `${n} paquets`), pieces: (n) => (n === 1 ? "1 pièce" : `${n} pièces`),
  },
  nl: {
    choose: "Naar keuze", chooseLabel: (names) => `Naar keuze: ${names}`, there: "in huis", with: (names) => `met ${names}`,
    editHint: "Naar keuze? Schrijf het op één regel: 100 g ham | kaas | salami",
    fill: "Aanvullen tot", fillFor: (name) => `Aanvullen tot (${name})`, fillHint: "Leeg: alleen wat tot de minimumvoorraad ontbreekt wordt gekocht.",
    fillSaved: (name, min, fill) => `${name}: minstens ${min}, aanvullen tot ${fill}.`,
    alsoFor: (dishes) => `Ook gepland voor ${dishes}.`, alsoLeft: (left, dishes) => `Ook gepland voor ${dishes}, er blijft ${left}.`,
    taken: (lines) => `⚠ Niet genoeg voor alle gerechten: ${lines}`, takenLine: (line, dishes) => `${line} (ook voor ${dishes})`,
    packs: (n) => (n === 1 ? "1 pak" : `${n} pakken`), pieces: (n) => (n === 1 ? "1 stuk" : `${n} stuks`),
  },
};
export const choicesTexts = (hass) => pickLang(TEXT, hass);

export function installChoices(Dashboard, { el, DOMAIN, fmtAmount }) {
  const proto = Dashboard.prototype;

  // ----- ingredients to choose -----

  /** What was chosen for a recipe here (never saved in the recipe): {choices} or nothing. */
  proto.recipeChoices = function recipeChoices(recipe) {
    const mine = (this._recipeChoices || {})[recipe && recipe.id];
    return mine && Object.keys(mine).length ? { choices: mine } : {};
  };

  proto.setRecipeChoices = function setRecipeChoices(recipeId, choices) {
    this._recipeChoices = { ...(this._recipeChoices || {}), [recipeId]: { ...(choices || {}) } };
  };

  /** One row of chips per choice; `pick(key, name)` after a tap. */
  proto.choiceRows = function choiceRows(choices, pick) {
    const t = choicesTexts(this._hass);
    return (choices || []).map((choice) => {
      const row = el("div", "choicerow");
      row.dataset.role = "recipe-choice";
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", t.chooseLabel(choice.options.map((o) => o.name).join(", ")));
      row.append(el("span", "", `${t.choose}:`));
      for (const o of choice.options) {
        const chip = button("chip", `${o.there ? "✓ " : ""}${o.name}`, () => pick(choice.key, o.name), "choice-option");
        chip.setAttribute("aria-pressed", String(o.name === choice.chosen));
        if (o.there) chip.title = t.there;
        row.append(chip);
      }
      return row;
    });
  };

  /** On the recipe: another one, and the lines, the cost and the check follow. */
  proto.recipeChoiceRows = function recipeChoiceRows(recipe, info) {
    return this.choiceRows(info.choices, (key, name) => {
      this.setRecipeChoices(recipe.id, { ...this.recipeChoices(recipe).choices, [key]: name });
      this._sig = "";
      this._update();
    });
  };

  /** In the dialog for a planned dish: asked only when the recipe has something to choose. `box.choices()` → {choices} or nothing. */
  proto.planChoices = function planChoices(recipe) {
    const box = el("div");
    box.dataset.role = "plan-choices";
    let chosen = null;
    box.choices = () => (chosen ? { choices: chosen } : {});
    const draw = (choices) => {
      box.replaceChildren(...this.choiceRows(choices, (key, name) => {
        chosen = { ...chosen, [key]: name };
        draw(choices.map((c) => (c.key === key ? { ...c, chosen: name } : c)));
      }));
    };
    const load = async () => {
      try {
        const info = await this._hass.callWS({ type: `${DOMAIN}/recipe_info`, recipe_id: recipe.id, ...this.recipeChoices(recipe) });
        if (!info || !(info.choices || []).length) return;
        chosen = Object.fromEntries(info.choices.map((c) => [c.key, c.chosen]));
        draw(info.choices);
      } catch {
        /* planned without a choice: Larder takes what is in stock */
      }
    };
    load();
    return box;
  };

  proto.planChoiceNode = function planChoiceNode(plan) {
    const names = Object.values(plan.choices || {});
    if (!names.length) return null;
    const node = el("span", "used", choicesTexts(this._hass).with(names.join(", ")));
    node.dataset.role = "plan-choice";
    return node;
  };

  // ----- one stock for all planned dishes -----

  proto._dishNames = function _dishNames(dishes) {
    const day = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString(this._lang(), { weekday: "short" }).replace(/\.$/, "");
    return dishes.map((d) => `${d.title} (${day(d.date)})`).join(", ");
  };

  /** "Also planned for Lasagne (Wed), 50 ml left." – for a line of a recipe. */
  proto.plannedText = function plannedText(planned) {
    const t = choicesTexts(this._hass);
    const dishes = this._dishNames(planned.for);
    if (!planned.left || !planned.unit) return t.alsoFor(dishes);
    const comma = /^(de|fr|nl)/.test(this._lang());
    const left = planned.unit === "packs" ? t.packs(planned.left) : planned.unit === "pcs" ? t.pieces(planned.left) : fmtAmount(planned.left, planned.unit, comma);
    return t.alsoLeft(left, dishes);
  };

  proto.planTakenNode = function planTakenNode(plan) {
    if (!(plan.taken || []).length) return null;
    const t = choicesTexts(this._hass);
    const node = el("span", "used warn", t.taken(plan.taken.map((r) => t.takenLine(r.line, this._dishNames(r.for))).join(" · ")));
    node.dataset.role = "plan-taken";
    return node;
  };

  /** What a planned dish still needs: not chosen for it, or needed by another dish. */
  proto.planLacking = (plan) => [...new Set([...(plan.missing || []), ...(plan.taken || []).map((r) => r.line)])];

  // ----- fill up to -----

  proto.fillInput = function fillInput(value, name) {
    const input = el("input");
    input.type = "number";
    input.min = "0";
    input.max = "999";
    input.inputMode = "numeric";
    input.placeholder = "–";
    input.value = value ? String(value) : "";
    input.setAttribute("aria-label", choicesTexts(this._hass).fillFor(name));
    return input;
  };

  proto.fillValue = (input) => Math.max(0, Math.min(999, parseInt(input.value, 10) || 0)) || null;

  /** Next to a minimum stock in the list; only when there is one. */
  proto.fillWrap = function fillWrap(item, save) {
    if (!item.min) return null;
    const input = this.fillInput(item.fill, item.name);
    input.dataset.role = "stock-fill";
    input.addEventListener("change", () => save(this.fillValue(input)));
    const wrap = el("label", "stockmin", choicesTexts(this._hass).fill);
    wrap.append(input);
    return wrap;
  };

  proto.fillField = function fillField(product, name) {
    const t = choicesTexts(this._hass);
    const input = this.fillInput(product && product.fill, name);
    input.dataset.f = "fill";
    return { input, parts: [field(t.fill, input), el("p", "hint", t.fillHint)] };
  };
}
