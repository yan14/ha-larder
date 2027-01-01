/**
 * Larder dashboard (7.22, #436): own mixes – muesli, spice and baking mixes – from the stock into one container.
 * `installMixes` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { norm } = await import(`./larder-tools.js${new URL(import.meta.url).search}`); // 7.27

const TEXT = {
  de: {
    title: "🥣 Mischungen",
    intro: "Eigene Mischungen wie Müsli, Gewürz- oder Backmischungen: Larder nimmt die Zutaten aus dem Vorrat und füllt einen Behälter.",
    none: "Noch keine Mischungen.",
    add: "＋ Neue Mischung",
    mix: "🥣 Mischen",
    again: "🥣 Nochmal mischen",
    edit: (n) => `Bearbeiten: ${n}`,
    remove: (n) => `Löschen: ${n}`,
    removeAsk: (n) => `Mischung „${n}“ löschen? Was in Behältern ist, bleibt.`,
    left: (g) => `noch ${g}`,
    low: "geht zur Neige",
    per: (p) => `${p} je 100 g`,
    newTitle: "Neue Mischung",
    editTitle: "Mischung bearbeiten",
    name: "Name",
    unit: "Mengen in",
    units: { percent: "Prozent", grams: "Gramm" },
    unitHint: "Es zählt nur das Verhältnis – die Menge wählst du beim Mischen.",
    product: "Zutat",
    amount: "Menge",
    addPart: "＋ Zutat",
    removePart: "Zutat entfernen",
    sum: (n) => `Zusammen ${n} %`,
    save: "Speichern",
    cancel: "Abbrechen",
    close: "Schließen",
    back: "Zurück",
    needs: "Bitte einen Namen und mindestens eine Zutat mit Menge eintragen. Die Mischung darf nicht wie eine Zutat heißen.",
    mixTitle: (n) => `${n} mischen`,
    grams: "Wie viel? (g)",
    into: "In diesen Behälter",
    noBox: "Kein leerer Behälter frei. Leere einen Behälter oder lege einen neuen an.",
    rest: (g) => `Rest ${g} – wird aufgefüllt`,
    need: (n, h) => `${n} von ${h} im Vorrat`,
    short: (n, h) => `${n} nötig, ${h} da`,
    unknown: "fehlt – oder die Packungsgröße ist nicht bekannt",
    asMuch: (g) => `So viel wie möglich (${g})`,
    go: "Mischen",
    done: (n, g) => `${n}: ${g} gemischt.`,
    doneCost: (p) => ` Kosten ca. ${p}.`,
    undo: "↩ Rückgängig",
    undone: "Die Zutaten sind wieder im Vorrat.",
    undoChanged: "Geht nicht mehr – inzwischen hat sich etwas geändert.",
    shortError: "Dafür reicht der Vorrat nicht. Es wurde nichts entnommen.",
    failed: "Das hat nicht geklappt. Es wurde nichts entnommen.",
    startLow: (names) => `🥣 Geht zur Neige: ${names} – nochmal mischen`,
  },
  en: {
    title: "🥣 Mixes",
    intro: "Own mixes like muesli, spice or baking mixes: Larder takes the ingredients from the stock and fills a container.",
    none: "No mixes yet.",
    add: "＋ New mix",
    mix: "🥣 Mix",
    again: "🥣 Mix again",
    edit: (n) => `Edit: ${n}`,
    remove: (n) => `Delete: ${n}`,
    removeAsk: (n) => `Delete the mix “${n}”? What is in containers stays.`,
    left: (g) => `${g} left`,
    low: "running low",
    per: (p) => `${p} per 100 g`,
    newTitle: "New mix",
    editTitle: "Edit mix",
    name: "Name",
    unit: "Amounts in",
    units: { percent: "percent", grams: "grams" },
    unitHint: "Only the proportion counts – you choose the amount when mixing.",
    product: "Ingredient",
    amount: "Amount",
    addPart: "＋ Ingredient",
    removePart: "Remove ingredient",
    sum: (n) => `Together ${n} %`,
    save: "Save",
    cancel: "Cancel",
    close: "Close",
    back: "Back",
    needs: "Please enter a name and at least one ingredient with an amount. The mix must not have the name of an ingredient.",
    mixTitle: (n) => `Mix ${n}`,
    grams: "How much? (g)",
    into: "Into this container",
    noBox: "No empty container. Empty one or add a new one.",
    rest: (g) => `${g} left – will be topped up`,
    need: (n, h) => `${n} of ${h} in stock`,
    short: (n, h) => `${n} needed, ${h} there`,
    unknown: "missing – or the package size is not known",
    asMuch: (g) => `As much as possible (${g})`,
    go: "Mix",
    done: (n, g) => `${n}: ${g} mixed.`,
    doneCost: (p) => ` Cost about ${p}.`,
    undo: "↩ Undo",
    undone: "The ingredients are back in the stock.",
    undoChanged: "Not possible any more – something has changed since.",
    shortError: "The stock is not enough for this. Nothing was taken.",
    failed: "That did not work. Nothing was taken.",
    startLow: (names) => `🥣 Running low: ${names} – mix again`,
  },
  fr: {
    title: "🥣 Mélanges",
    intro: "Tes mélanges comme muesli, épices ou préparations : Larder prend les ingrédients du stock et remplit un contenant.",
    none: "Pas encore de mélanges.",
    add: "＋ Nouveau mélange",
    mix: "🥣 Mélanger",
    again: "🥣 Refaire le mélange",
    edit: (n) => `Modifier : ${n}`,
    remove: (n) => `Supprimer : ${n}`,
    removeAsk: (n) => `Supprimer le mélange « ${n} » ? Ce qui est dans les contenants reste.`,
    left: (g) => `reste ${g}`,
    low: "bientôt vide",
    per: (p) => `${p} les 100 g`,
    newTitle: "Nouveau mélange",
    editTitle: "Modifier le mélange",
    name: "Nom",
    unit: "Quantités en",
    units: { percent: "pour cent", grams: "grammes" },
    unitHint: "Seule la proportion compte – tu choisis la quantité en mélangeant.",
    product: "Ingrédient",
    amount: "Quantité",
    addPart: "＋ Ingrédient",
    removePart: "Retirer l'ingrédient",
    sum: (n) => `Au total ${n} %`,
    save: "Enregistrer",
    cancel: "Annuler",
    close: "Fermer",
    back: "Retour",
    needs: "Indique un nom et au moins un ingrédient avec sa quantité. Le mélange ne doit pas porter le nom d'un ingrédient.",
    mixTitle: (n) => `Mélanger ${n}`,
    grams: "Combien ? (g)",
    into: "Dans ce contenant",
    noBox: "Aucun contenant vide. Vide un contenant ou ajoutes-en un.",
    rest: (g) => `reste ${g} – sera complété`,
    need: (n, h) => `${n} sur ${h} en stock`,
    short: (n, h) => `${n} nécessaires, ${h} disponibles`,
    unknown: "manque – ou la taille du paquet est inconnue",
    asMuch: (g) => `Autant que possible (${g})`,
    go: "Mélanger",
    done: (n, g) => `${n} : ${g} mélangés.`,
    doneCost: (p) => ` Coût environ ${p}.`,
    undo: "↩ Annuler",
    undone: "Les ingrédients sont de retour dans le stock.",
    undoChanged: "Plus possible – quelque chose a changé entre-temps.",
    shortError: "Le stock ne suffit pas. Rien n'a été pris.",
    failed: "Cela n'a pas marché. Rien n'a été pris.",
    startLow: (names) => `🥣 Bientôt vide : ${names} – refaire le mélange`,
  },
  nl: {
    title: "🥣 Mengsels",
    intro: "Eigen mengsels zoals muesli, kruiden- of bakmengsels: Larder neemt de ingrediënten uit de voorraad en vult een doos.",
    none: "Nog geen mengsels.",
    add: "＋ Nieuw mengsel",
    mix: "🥣 Mengen",
    again: "🥣 Opnieuw mengen",
    edit: (n) => `Bewerken: ${n}`,
    remove: (n) => `Verwijderen: ${n}`,
    removeAsk: (n) => `Mengsel "${n}" verwijderen? Wat in dozen zit, blijft.`,
    left: (g) => `nog ${g}`,
    low: "bijna op",
    per: (p) => `${p} per 100 g`,
    newTitle: "Nieuw mengsel",
    editTitle: "Mengsel bewerken",
    name: "Naam",
    unit: "Hoeveelheden in",
    units: { percent: "procent", grams: "gram" },
    unitHint: "Alleen de verhouding telt – de hoeveelheid kies je bij het mengen.",
    product: "Ingrediënt",
    amount: "Hoeveelheid",
    addPart: "＋ Ingrediënt",
    removePart: "Ingrediënt verwijderen",
    sum: (n) => `Samen ${n} %`,
    save: "Opslaan",
    cancel: "Annuleren",
    close: "Sluiten",
    back: "Terug",
    needs: "Vul een naam en minstens één ingrediënt met hoeveelheid in. Het mengsel mag niet heten als een ingrediënt.",
    mixTitle: (n) => `${n} mengen`,
    grams: "Hoeveel? (g)",
    into: "In deze doos",
    noBox: "Geen lege doos. Maak er een leeg of voeg een nieuwe toe.",
    rest: (g) => `rest ${g} – wordt aangevuld`,
    need: (n, h) => `${n} van ${h} op voorraad`,
    short: (n, h) => `${n} nodig, ${h} aanwezig`,
    unknown: "ontbreekt – of de verpakkingsgrootte is onbekend",
    asMuch: (g) => `Zoveel mogelijk (${g})`,
    go: "Mengen",
    done: (n, g) => `${n}: ${g} gemengd.`,
    doneCost: (p) => ` Kosten ca. ${p}.`,
    undo: "↩ Ongedaan maken",
    undone: "De ingrediënten zijn terug in de voorraad.",
    undoChanged: "Kan niet meer – er is intussen iets veranderd.",
    shortError: "Daarvoor is er te weinig voorraad. Er is niets gepakt.",
    failed: "Dat lukte niet. Er is niets gepakt.",
    startLow: (names) => `🥣 Bijna op: ${names} – opnieuw mengen`,
  },
};

export function mixTexts(hass) {
  return pickLang(TEXT, hass);
}

const number = (v) => Number(String(v || "").replace(",", ".")) || 0;

export function installMixes(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick, role, title) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    if (title) {
      b.title = title;
      b.setAttribute("aria-label", title);
    }
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const labelled = (text, input) => {
    const l = el("label", "", text);
    l.append(input);
    return l;
  };
  const show = (dash, nodes, submit = null) => {
    dash._form.replaceChildren(...nodes);
    dash._submit = submit;
    dash._overlay.hidden = false;
  };

  proto._gramText = function _gramText(g) {
    const lang = (this._hass && this._hass.language) || "en";
    return g >= 1000 ? `${(g / 1000).toLocaleString(lang, { maximumFractionDigits: 2 })} kg` : `${Number(g).toLocaleString(lang, { maximumFractionDigits: 1 })} g`;
  };

  /** For the line on the start page. */
  proto.loadMixes = async function loadMixes() {
    if (this.feature && !this.feature("containers")) return;
    try {
      this._mixes = ((await this._hass.callWS({ type: `${DOMAIN}/mixes` })) || {}).mixes || [];
    } catch {
      this._mixes = [];
    }
    if (this._mixes.some((m) => m.low)) {
      this._sig = "";
      this._update();
    }
  };

  proto.mixLine = function mixLine() {
    const low = (this._mixes || []).filter((m) => m.low);
    if (!low.length || (this.feature && !this.feature("containers"))) return null;
    const p = el("p", "goalline");
    p.append(button("link", mixTexts(this._hass).startLow(low.map((m) => m.name).join(", ")), () => (low.length === 1 ? this.openMix(low[0]) : this.openMixes()), "mix-low"));
    return p;
  };

  proto.mixesButton = function mixesButton() {
    if (this.feature && !this.feature("containers")) return null;
    return button("", mixTexts(this._hass).title, () => this.openMixes(), "mixes-open");
  };

  /** The list of mixes. */
  proto.openMixes = async function openMixes(page = null) {
    const t = mixTexts(this._hass);
    const admin = isAdmin(this._hass);
    let mixes;
    try {
      mixes = (page || (await this._hass.callWS({ type: `${DOMAIN}/mixes` }))).mixes || [];
    } catch {
      this.showNotice(t.failed);
      return;
    }
    this._mixes = mixes;
    const list = el("div", "groupspage");
    if (!mixes.length) list.append(el("p", "hint", t.none));
    for (const m of mixes) {
      const card = el("section", "groupcard");
      card.dataset.mix = m.id;
      const head = el("div", "groupcardhead");
      const text = el("div", "grouptitle");
      const facts = [m.left ? t.left(this._gramText(m.left)) : null, m.low ? `⚠️ ${t.low}` : null, m.per_100g && (!this.feature || this.feature("prices")) ? t.per(this._euro(m.per_100g)) : null];
      text.append(el("span", "name", m.name), el("span", "sub", m.parts.map((p) => `${p.product} ${p.percent} %`).join(", ")));
      if (facts.some(Boolean)) text.append(el("span", "sub", facts.filter(Boolean).join(" · ")));
      head.append(text);
      if (admin) {
        head.append(
          button("icon", "✏️", () => this.openMixEdit(m), "mix-edit", t.edit(m.name)),
          button("icon", "🗑", async () => {
            if (!window.confirm(t.removeAsk(m.name))) return;
            try {
              this.openMixes(await this._hass.callWS({ type: `${DOMAIN}/mix_delete`, mix_id: m.id }));
            } catch {
              this.showNotice(t.failed);
            }
          }, "mix-delete", t.remove(m.name)),
        );
      }
      const row = el("div", "groupedit end");
      row.append(button("primary", m.times ? t.again : t.mix, () => this.openMix(m), "mix-start"));
      card.append(head, row);
      list.append(card);
    }
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    if (admin) buttons.append(button("submit primary", t.add, () => this.openMixEdit(null), "mix-add"));
    show(this, [el("h2", "", t.title), el("p", "hint", t.intro), list, buttons]);
  };

  /** Create or change a mix (administrators). */
  proto.openMixEdit = function openMixEdit(mix) {
    const t = mixTexts(this._hass);
    const name = el("input");
    name.type = "text";
    name.maxLength = 80;
    name.value = mix ? mix.name : "";
    name.dataset.f = "mix-name";
    const unit = el("select");
    unit.dataset.f = "mix-unit";
    for (const [value, label] of Object.entries(t.units)) {
      const o = el("option", "", label);
      o.value = value;
      unit.append(o);
    }
    unit.value = (mix && mix.unit) || "percent";
    const names = el("datalist");
    names.id = "larder-mix-products";
    for (const content of [...new Set(this._homeRows().filter((r) => r.content && !r.leisure && !["household", "medicine", "voucher"].includes(r.kind)).map((r) => r.content))].sort((a, b) => a.localeCompare(b))) {
      const o = el("option");
      o.value = content;
      names.append(o);
    }
    const parts = el("div", "mixparts");
    const sum = el("p", "hint");
    sum.dataset.role = "mix-sum";
    const recount = () => {
      const total = [...parts.querySelectorAll('[data-f="part-amount"]')].reduce((n, i) => n + number(i.value), 0);
      sum.textContent = unit.value === "percent" && total ? t.sum(Math.round(total * 10) / 10) : "";
    };
    const addRow = (p = {}) => {
      const row = el("div", "groupedit mixpart");
      const product = el("input");
      product.type = "text";
      product.maxLength = 255;
      product.setAttribute("list", names.id);
      product.placeholder = t.product;
      product.setAttribute("aria-label", t.product);
      product.value = p.product || "";
      product.dataset.f = "part-product";
      const amount = el("input");
      amount.type = "text";
      amount.inputMode = "decimal";
      amount.placeholder = t.amount;
      amount.setAttribute("aria-label", t.amount);
      amount.value = p.amount ? String(p.amount) : "";
      amount.dataset.f = "part-amount";
      amount.addEventListener("input", recount);
      row.append(product, amount, button("icon", "✕", () => {
        row.remove();
        recount();
      }, "part-remove", t.removePart));
      parts.append(row);
      return product;
    };
    for (const p of mix ? mix.parts : [{}, {}]) addRow(p);
    unit.addEventListener("change", recount);
    recount();
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const submit = button("submit", t.save, null, "mix-save");
    submit.type = "submit";
    buttons.append(button("cancel", t.back, () => this.openMixes()), submit);
    show(
      this,
      [el("h2", "", mix ? t.editTitle : t.newTitle), labelled(t.name, name), labelled(t.unit, unit), el("p", "hint", t.unitHint), names, parts, button("link", t.addPart, () => addRow().focus(), "part-add"), sum, error, buttons],
      async () => {
        const rows = [...parts.children].map((r) => ({ product: r.querySelector('[data-f="part-product"]').value.trim(), amount: number(r.querySelector('[data-f="part-amount"]').value) })).filter((r) => r.product && r.amount > 0);
        if (!name.value.trim() || !rows.length || rows.some((r) => norm(r.product) === norm(name.value))) {
          error.textContent = t.needs;
          return;
        }
        submit.disabled = true;
        try {
          this.openMixes(await this._hass.callWS({ type: `${DOMAIN}/mix_save`, ...(mix ? { mix_id: mix.id } : {}), name: name.value.trim(), unit: unit.value, parts: rows }));
        } catch (err) {
          error.textContent = err && err.code === "invalid" ? t.needs : t.failed;
          submit.disabled = false;
        }
      },
    );
  };

  /** "Mix 800 g": check against the stock, choose the container, mix – with one undo. */
  proto.openMix = function openMix(mix) {
    const hass = this._hass;
    const t = mixTexts(hass);
    const grams = el("input");
    grams.type = "number";
    grams.min = "1";
    grams.max = "50000";
    grams.inputMode = "numeric";
    grams.value = String(mix.last_grams || (mix.unit === "grams" ? Math.round(mix.parts.reduce((n, p) => n + p.amount, 0)) : 500));
    grams.dataset.f = "mix-grams";
    const own = (mix.boxes || []).filter((b) => b.device_id);
    const empty = this._homeRows().filter((r) => r.content === "" && r.kind === "container");
    const target = el("select");
    target.dataset.f = "mix-target";
    const option = (id, label) => {
      const o = el("option", "", label);
      o.value = id;
      target.append(o);
    };
    for (const b of own) option(b.device_id, `${b.name || mix.name} (${t.rest(this._gramText(b.grams))})`);
    for (const r of empty) option(r.id, [r.name, r.areaName].filter(Boolean).join(" · "));
    const list = el("ul", "mixcheck");
    list.dataset.role = "mix-check";
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const submit = button("submit", t.go, null, "mix-go");
    submit.type = "submit";
    const most = button("", "", () => make(true), "mix-most");
    most.hidden = true;
    buttons.append(button("cancel", t.back, () => this.openMixes()), most, submit);
    let asked = 0;
    const check = async () => {
      const wanted = number(grams.value);
      const mine = (asked += 1);
      submit.disabled = true;
      most.hidden = true;
      if (wanted < 1) return;
      let plan;
      try {
        plan = await hass.callWS({ type: `${DOMAIN}/mix_check`, mix_id: mix.id, grams: wanted });
      } catch {
        error.textContent = t.failed;
        return;
      }
      if (mine !== asked) return; // typed on meanwhile
      list.replaceChildren(
        ...plan.parts.map((p) => {
          const li = el("li", p.short ? "short" : "");
          const text = !p.have ? t.unknown : (p.short ? t.short : t.need)(this._gramText(p.need), this._gramText(p.have));
          li.append(el("span", "name", `${p.short ? "⚠️ " : "✓ "}${p.product}`), el("span", "sub", text));
          return li;
        }),
      );
      const short = plan.parts.some((p) => p.short);
      submit.disabled = short || !target.value;
      most.hidden = !(short && plan.max >= 1 && target.value);
      most.textContent = t.asMuch(this._gramText(plan.max));
    };
    const make = async (partial) => {
      submit.disabled = true;
      most.disabled = true;
      error.textContent = "";
      try {
        const res = await hass.callWS({ type: `${DOMAIN}/mix_make`, mix_id: mix.id, grams: number(grams.value), device_id: target.value, ...(partial ? { partial: true } : {}) });
        this._mixes = res.mixes || this._mixes;
        this._closeDialog();
        const cost = res.cost && (!this.feature || this.feature("prices")) ? t.doneCost(this._euro(res.cost)) : "";
        this.showNotice(`${t.done(mix.name, this._gramText(res.grams))}${cost}`, {
          label: t.undo,
          role: "mix-undo",
          run: async () => {
            try {
              this._mixes = ((await hass.callWS({ type: `${DOMAIN}/mix_undo`, undo: res.undo })) || {}).mixes || this._mixes;
              this.showNotice(t.undone);
            } catch (err) {
              this.showNotice(err && err.code === "changed" ? t.undoChanged : t.failed);
            }
          },
        });
        if (this._view === "stock") this.loadStock();
      } catch (err) {
        error.textContent = err && err.code === "short" ? t.shortError : t.failed;
        most.disabled = false;
        check();
      }
    };
    grams.addEventListener("input", check);
    show(
      this,
      [el("h2", "", t.mixTitle(mix.name)), labelled(t.grams, grams), list, ...(target.options.length ? [labelled(t.into, target)] : [el("p", "hint", t.noBox)]), error, buttons],
      () => (submit.disabled ? null : make(false)),
    );
    check();
  };
}
