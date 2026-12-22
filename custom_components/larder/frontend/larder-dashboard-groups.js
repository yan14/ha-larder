/**
 * Larder dashboard (7.20, Block 108): product groups on one page.
 *
 * #447 all groups with their products, #448 dissolve with undo, #449/#450 suggestions (by word, on request by the AI)
 * that can be changed before accepting, #451 several products of the stock view at once, #452 declined suggestions.
 * `installGroups` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    title: "📦 Gruppen",
    intro: "Eine Gruppe fasst Produkte zusammen, die füreinander einspringen (Vollmilch und fettarme Milch → Milch). Die Produkte bleiben getrennt.",
    none: "Noch keine Gruppen.",
    line: (n, count, min) => `${n} ${n === 1 ? "Produkt" : "Produkte"} · ${count} im Bestand${min ? ` · Mindestbestand ${min}` : ""}`,
    rename: "Umbenennen",
    renameTo: (g) => `Neuer Name für „${g}“`,
    dissolve: "Gruppe auflösen",
    dissolveMin: (g, n) => `„${g}“ auflösen? Der Mindestbestand der Gruppe (${n}) fällt damit weg. Die Produkte bleiben.`,
    remove: (p) => `${p} aus der Gruppe nehmen`,
    add: "＋ Produkt",
    addLabel: (g) => `Produkt zu „${g}“ hinzufügen`,
    fixed: "Heißt wie die Gruppe und gehört deshalb dazu",
    absent: "gerade nicht im Bestand",
    elsewhere: (n) => `${n} weitere im anderen Bereich (Genuss / Hobby)`,
    save: "Speichern",
    cancel: "Abbrechen",
    close: "Schließen",
    suggestTitle: "✨ Vorschläge",
    suggestHint: "Häkchen und Namen kannst du ändern. Gruppiert wird erst, wenn du es übernimmst.",
    suggestNone: "Keine Vorschläge nach gleichen Wörtern.",
    suggestAi: "✨ Mit KI suchen",
    suggestAiHint: "Findet auch Gruppen, die man am Namen nicht erkennt (Penne, Fusilli → Nudeln). Die KI bekommt nur die Produktnamen.",
    suggestAiBusy: "Die KI sucht …",
    suggestAiNone: "Die KI hat keine weiteren Gruppen gefunden.",
    suggestAiFailed: "Die KI hat nicht geantwortet – bitte später noch einmal.",
    byAi: "KI",
    groupName: "Name der Gruppe",
    accept: "Übernehmen",
    decline: "Nein",
    needTwo: "Bitte mindestens ein Produkt anhaken und einen Namen eintragen.",
    declinedTitle: (n) => `Abgelehnte Vorschläge (${n})`,
    declinedAgain: "Wieder vorschlagen",
    declinedAll: "Alle wieder vorschlagen",
    undo: "↩ Rückgängig",
    undone: "Wieder wie vorher.",
    failed: "Das hat nicht geklappt.",
    didRename: (g) => `Umbenannt in „${g}“.`,
    didDissolve: (g) => `„${g}“ ist aufgelöst, die Produkte bleiben.`,
    didAdd: (n, g) => `${n} ${n === 1 ? "Produkt" : "Produkte"} in „${g}“.`,
    didRemove: (n) => `${n} ${n === 1 ? "Produkt" : "Produkte"} aus der Gruppe genommen.`,
    didDecline: "Vorschlag abgelehnt.",
    select: "☑ Auswählen",
    selectEnd: "Fertig",
    selected: (n) => `${n} ausgewählt`,
    toGroup: "📦 In Gruppe …",
    outOfGroup: "Aus Gruppe nehmen",
    toGroupTitle: "In welche Gruppe?",
    toGroupHint: "Eine vorhandene Gruppe wählen oder einen neuen Namen eintippen.",
    pick: (p) => `${p} auswählen`,
  },
  en: {
    title: "📦 Groups",
    intro: "A group brings together products that can stand in for each other (whole milk and low-fat milk → milk). The products stay separate.",
    none: "No groups yet.",
    line: (n, count, min) => `${n} ${n === 1 ? "product" : "products"} · ${count} in stock${min ? ` · minimum stock ${min}` : ""}`,
    rename: "Rename",
    renameTo: (g) => `New name for “${g}”`,
    dissolve: "Dissolve group",
    dissolveMin: (g, n) => `Dissolve “${g}”? The minimum stock of the group (${n}) goes with it. The products stay.`,
    remove: (p) => `Take ${p} out of the group`,
    add: "＋ Product",
    addLabel: (g) => `Add a product to “${g}”`,
    fixed: "Has the name of the group and therefore belongs to it",
    absent: "not in stock right now",
    elsewhere: (n) => `${n} more in the other area (leisure / hobby)`,
    save: "Save",
    cancel: "Cancel",
    close: "Close",
    suggestTitle: "✨ Suggestions",
    suggestHint: "You can change the ticks and the name. Nothing is grouped until you accept it.",
    suggestNone: "No suggestions by the same words.",
    suggestAi: "✨ Search with AI",
    suggestAiHint: "Also finds groups the names do not show (penne, fusilli → pasta). The AI only gets the product names.",
    suggestAiBusy: "The AI is searching …",
    suggestAiNone: "The AI found no further groups.",
    suggestAiFailed: "The AI did not answer – please try again later.",
    byAi: "AI",
    groupName: "Name of the group",
    accept: "Accept",
    decline: "No",
    needTwo: "Please tick at least one product and enter a name.",
    declinedTitle: (n) => `Declined suggestions (${n})`,
    declinedAgain: "Suggest again",
    declinedAll: "Suggest all again",
    undo: "↩ Undo",
    undone: "As it was before.",
    failed: "That did not work.",
    didRename: (g) => `Renamed to “${g}”.`,
    didDissolve: (g) => `“${g}” is dissolved, the products stay.`,
    didAdd: (n, g) => `${n} ${n === 1 ? "product" : "products"} in “${g}”.`,
    didRemove: (n) => `${n} ${n === 1 ? "product" : "products"} taken out of the group.`,
    didDecline: "Suggestion declined.",
    select: "☑ Select",
    selectEnd: "Done",
    selected: (n) => `${n} selected`,
    toGroup: "📦 To a group …",
    outOfGroup: "Take out of group",
    toGroupTitle: "Which group?",
    toGroupHint: "Choose an existing group or type a new name.",
    pick: (p) => `Select ${p}`,
  },
  fr: {
    title: "📦 Groupes",
    intro: "Un groupe réunit des produits qui se remplacent (lait entier et lait demi-écrémé → lait). Les produits restent séparés.",
    none: "Pas encore de groupes.",
    line: (n, count, min) => `${n} produit${n === 1 ? "" : "s"} · ${count} en stock${min ? ` · stock minimum ${min}` : ""}`,
    rename: "Renommer",
    renameTo: (g) => `Nouveau nom pour « ${g} »`,
    dissolve: "Dissoudre le groupe",
    dissolveMin: (g, n) => `Dissoudre « ${g} » ? Le stock minimum du groupe (${n}) disparaît aussi. Les produits restent.`,
    remove: (p) => `Retirer ${p} du groupe`,
    add: "＋ Produit",
    addLabel: (g) => `Ajouter un produit à « ${g} »`,
    fixed: "Porte le nom du groupe et en fait donc partie",
    absent: "pas en stock en ce moment",
    elsewhere: (n) => `${n} autres dans l'autre espace (plaisir / loisirs)`,
    save: "Enregistrer",
    cancel: "Annuler",
    close: "Fermer",
    suggestTitle: "✨ Suggestions",
    suggestHint: "Tu peux changer les coches et le nom. Rien n'est groupé avant que tu acceptes.",
    suggestNone: "Aucune suggestion par mots identiques.",
    suggestAi: "✨ Chercher avec l'IA",
    suggestAiHint: "Trouve aussi des groupes que les noms ne montrent pas (penne, fusilli → pâtes). L'IA ne reçoit que les noms des produits.",
    suggestAiBusy: "L'IA cherche …",
    suggestAiNone: "L'IA n'a pas trouvé d'autres groupes.",
    suggestAiFailed: "L'IA n'a pas répondu – réessaie plus tard.",
    byAi: "IA",
    groupName: "Nom du groupe",
    accept: "Accepter",
    decline: "Non",
    needTwo: "Coche au moins un produit et indique un nom.",
    declinedTitle: (n) => `Suggestions refusées (${n})`,
    declinedAgain: "Proposer à nouveau",
    declinedAll: "Tout proposer à nouveau",
    undo: "↩ Annuler",
    undone: "Comme avant.",
    failed: "Cela n'a pas marché.",
    didRename: (g) => `Renommé en « ${g} ».`,
    didDissolve: (g) => `« ${g} » est dissous, les produits restent.`,
    didAdd: (n, g) => `${n} produit${n === 1 ? "" : "s"} dans « ${g} ».`,
    didRemove: (n) => `${n} produit${n === 1 ? "" : "s"} retiré${n === 1 ? "" : "s"} du groupe.`,
    didDecline: "Suggestion refusée.",
    select: "☑ Sélectionner",
    selectEnd: "Terminé",
    selected: (n) => `${n} sélectionné${n === 1 ? "" : "s"}`,
    toGroup: "📦 Dans un groupe …",
    outOfGroup: "Retirer du groupe",
    toGroupTitle: "Dans quel groupe ?",
    toGroupHint: "Choisis un groupe existant ou tape un nouveau nom.",
    pick: (p) => `Sélectionner ${p}`,
  },
  nl: {
    title: "📦 Groepen",
    intro: "Een groep brengt producten samen die elkaar kunnen vervangen (volle melk en halfvolle melk → melk). De producten blijven apart.",
    none: "Nog geen groepen.",
    line: (n, count, min) => `${n} product${n === 1 ? "" : "en"} · ${count} op voorraad${min ? ` · minimumvoorraad ${min}` : ""}`,
    rename: "Hernoemen",
    renameTo: (g) => `Nieuwe naam voor "${g}"`,
    dissolve: "Groep opheffen",
    dissolveMin: (g, n) => `"${g}" opheffen? De minimumvoorraad van de groep (${n}) vervalt dan ook. De producten blijven.`,
    remove: (p) => `${p} uit de groep halen`,
    add: "＋ Product",
    addLabel: (g) => `Product aan "${g}" toevoegen`,
    fixed: "Heet net als de groep en hoort er daarom bij",
    absent: "nu niet op voorraad",
    elsewhere: (n) => `${n} meer in het andere deel (genot / hobby)`,
    save: "Opslaan",
    cancel: "Annuleren",
    close: "Sluiten",
    suggestTitle: "✨ Voorstellen",
    suggestHint: "Vinkjes en naam kun je aanpassen. Er wordt pas gegroepeerd als je het overneemt.",
    suggestNone: "Geen voorstellen op basis van dezelfde woorden.",
    suggestAi: "✨ Zoeken met AI",
    suggestAiHint: "Vindt ook groepen die je niet aan de naam ziet (penne, fusilli → pasta). De AI krijgt alleen de productnamen.",
    suggestAiBusy: "De AI zoekt …",
    suggestAiNone: "De AI heeft geen andere groepen gevonden.",
    suggestAiFailed: "De AI heeft niet geantwoord – probeer het later nog eens.",
    byAi: "AI",
    groupName: "Naam van de groep",
    accept: "Overnemen",
    decline: "Nee",
    needTwo: "Vink minstens één product aan en vul een naam in.",
    declinedTitle: (n) => `Afgewezen voorstellen (${n})`,
    declinedAgain: "Opnieuw voorstellen",
    declinedAll: "Alles opnieuw voorstellen",
    undo: "↩ Ongedaan maken",
    undone: "Weer zoals het was.",
    failed: "Dat lukte niet.",
    didRename: (g) => `Hernoemd naar "${g}".`,
    didDissolve: (g) => `"${g}" is opgeheven, de producten blijven.`,
    didAdd: (n, g) => `${n} product${n === 1 ? "" : "en"} in "${g}".`,
    didRemove: (n) => `${n} product${n === 1 ? "" : "en"} uit de groep gehaald.`,
    didDecline: "Voorstel afgewezen.",
    select: "☑ Selecteren",
    selectEnd: "Klaar",
    selected: (n) => `${n} geselecteerd`,
    toGroup: "📦 In een groep …",
    outOfGroup: "Uit groep halen",
    toGroupTitle: "In welke groep?",
    toGroupHint: "Kies een bestaande groep of typ een nieuwe naam.",
    pick: (p) => `${p} selecteren`,
  },
};

export function groupTexts(hass) {
  return pickLang(TEXT, hass);
}

const keyOf = (name) => String(name || "").toLocaleLowerCase().split(/\s+/).filter(Boolean).join(" ");

export function installGroups(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const named = (b, label) => {
    b.title = label;
    b.setAttribute("aria-label", label);
    return b;
  };
  /** A text field that offers names (existing groups or products). */
  const offering = (names, value = "") => {
    const input = el("input");
    input.type = "text";
    input.maxLength = 80;
    input.value = value;
    input.autocomplete = "off";
    const list = el("datalist");
    list.id = `larder-g-${Math.random().toString(36).slice(2, 8)}`;
    for (const name of names) {
      const o = el("option");
      o.value = name;
      list.append(o);
    }
    input.setAttribute("list", list.id);
    return { input, list };
  };

  proto._groupsLeisure = function _groupsLeisure() {
    return this._opts.scope === "leisure" ? { leisure: true } : {};
  };

  /** One change; the answer has the page and the id to undo it. */
  proto._changeGroups = async function _changeGroups(msg) {
    const res = await this._hass.callWS({ type: `${DOMAIN}/groups_change`, ...msg, ...this._groupsLeisure() });
    this._dataGaps = null; // data care shows suggestions too
    if (this._view === "stock") this.loadStock();
    return res;
  };

  proto._undoGroups = async function _undoGroups(id) {
    const res = await this._hass.callWS({ type: `${DOMAIN}/groups_undo`, undo: id, ...this._groupsLeisure() });
    this._dataGaps = null;
    if (this._view === "stock") this.loadStock();
    return res;
  };

  /** 📦 The page: groups, suggestions, declined suggestions. */
  proto.openGroups = async function openGroups() {
    const hass = this._hass;
    const t = groupTexts(hass);
    const admin = isAdmin(hass);
    let page;
    try {
      page = await hass.callWS({ type: `${DOMAIN}/groups_get`, ...this._groupsLeisure() });
    } catch {
      this.showNotice(t.failed);
      return;
    }
    const view = { ai: null, aiState: "", editing: null, notice: null, drafts: new Map(), declinedOpen: false };
    const root = el("div", "groupspage");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog(), "groups-close"));

    const notice = (text, undo = null) => {
      view.notice = { text, undo };
    };
    const change = async (msg, done) => {
      try {
        const res = await this._changeGroups(msg);
        page = res;
        view.editing = null;
        // accepted or declined: also gone from the AI's list; products now grouped are no longer free
        if (view.ai) {
          const free = new Set(page.products.filter((p) => !p.group).map((p) => p.name));
          const names = new Set(page.groups.map((g) => keyOf(g.name)));
          view.ai = view.ai
            .filter((s) => s.key !== msg.key)
            .map((s) => ({ ...s, members: s.members.filter((m) => free.has(m)) }))
            .filter((s) => s.members.length >= (names.has(keyOf(s.group)) ? 1 : 2));
        }
        notice(done, res.undo);
      } catch {
        notice(t.failed);
      }
      draw();
    };

    const groupBox = (g) => {
      const box = el("section", "groupcard");
      box.dataset.group = g.key;
      const absent = g.absent || [];
      const head = el("div", "groupcardhead");
      const text = el("div", "grouptitle");
      text.append(el("span", "name", g.name), el("span", "sub", t.line(g.members.length + absent.length + (g.elsewhere || 0), g.count, g.min)));
      head.append(text);
      if (admin) {
        head.append(
          named(button("icon", "✏️", () => {
            view.editing = { key: g.key, what: "rename" };
            draw();
            root.querySelector('[data-role="group-new-name"]')?.focus();
          }, "group-rename"), `${t.rename}: ${g.name}`),
          named(button("icon", "🗑", () => {
            if (!g.min) {
              change({ action: "dissolve", group: g.name }, t.didDissolve(g.name));
              return;
            }
            view.editing = { key: g.key, what: "dissolve" };
            draw();
          }, "group-dissolve"), `${t.dissolve}: ${g.name}`),
        );
      }
      box.append(head);
      const what = view.editing && view.editing.key === g.key ? view.editing.what : null;
      const cancel = () => {
        view.editing = null;
        draw();
      };
      if (what === "rename") {
        const { input, list } = offering(page.groups.map((o) => o.name).filter((n) => n !== g.name), g.name);
        input.dataset.role = "group-new-name";
        input.setAttribute("aria-label", t.renameTo(g.name));
        const save = () => {
          const name = input.value.trim();
          if (!name || name === g.name) cancel();
          else change({ action: "rename", group: g.name, name }, t.didRename(name));
        };
        input.addEventListener("keydown", (ev) => {
          if (ev.key !== "Enter") return;
          ev.preventDefault();
          save();
        });
        const row = el("div", "groupedit");
        row.append(input, list, button("primary", t.save, save, "group-rename-save"), button("", t.cancel, cancel));
        box.append(row);
      } else if (what === "dissolve") {
        const row = el("div", "groupedit");
        row.append(
          el("p", "hint", t.dissolveMin(g.name, g.min)),
          button("primary", t.dissolve, () => change({ action: "dissolve", group: g.name }, t.didDissolve(g.name)), "group-dissolve-yes"),
          button("", t.cancel, cancel),
        );
        box.append(row);
      }
      const chips = el("div", "groupchips");
      const chip = (name, shown, { fixed = false, absentNow = false } = {}) => {
        const c = el("span", `gchip${absentNow ? " absent" : ""}`, shown);
        if (absentNow) c.title = t.absent;
        if (fixed) c.title = t.fixed;
        else if (admin) c.append(named(button("", "✕", () => change({ action: "assign", group: null, members: [name] }, t.didRemove(1)), "group-remove"), t.remove(name)));
        chips.append(c);
      };
      for (const m of g.members) chip(m.name, `${m.name} · ${m.count}`, { fixed: m.fixed });
      for (const key of absent) chip(key, `${key} · 0`, { absentNow: true });
      if (g.elsewhere) chips.append(el("span", "gchip absent", t.elsewhere(g.elsewhere)));
      if (admin && what !== "add") {
        chips.append(named(button("gadd", t.add, () => {
          view.editing = { key: g.key, what: "add" };
          draw();
          root.querySelector('[data-role="group-add-name"]')?.focus();
        }, "group-add"), t.addLabel(g.name)));
      }
      box.append(chips);
      if (what === "add") {
        const others = page.products.filter((p) => keyOf(p.group) !== g.key).map((p) => p.name);
        const { input, list } = offering(others);
        input.dataset.role = "group-add-name";
        input.setAttribute("aria-label", t.addLabel(g.name));
        const save = () => {
          const name = others.find((n) => keyOf(n) === keyOf(input.value));
          if (name) change({ action: "assign", group: g.name, members: [name] }, t.didAdd(1, g.name));
          else input.focus();
        };
        // choosing from the list is enough
        input.addEventListener("change", () => others.includes(input.value) && save());
        input.addEventListener("keydown", (ev) => ev.key === "Enter" && ev.preventDefault());
        const row = el("div", "groupedit");
        row.append(input, list, button("", t.cancel, cancel));
        box.append(row);
      }
      return box;
    };

    const suggestionBox = (s) => {
      const box = el("section", "groupcard suggestion");
      box.dataset.key = s.key;
      // what the person changed stays when the page is drawn again
      if (!view.drafts.has(s.key)) view.drafts.set(s.key, { name: s.group, off: new Set() });
      const draft = view.drafts.get(s.key);
      const { input, list } = offering(page.groups.map((g) => g.name), draft.name);
      input.dataset.role = "suggest-name";
      input.setAttribute("aria-label", t.groupName);
      input.addEventListener("input", () => (draft.name = input.value));
      const head = el("div", "groupedit");
      head.append(el("span", "", s.ai ? `📦 ${t.byAi}` : "📦"), input, list);
      const picks = el("div", "grouppicks");
      for (const m of s.members) {
        const label = el("label", "check");
        const tick = el("input");
        tick.type = "checkbox";
        tick.checked = !draft.off.has(m);
        tick.value = m;
        tick.addEventListener("change", () => (tick.checked ? draft.off.delete(m) : draft.off.add(m)));
        label.append(tick, el("span", "", m));
        picks.append(label);
      }
      const accept = () => {
        const members = s.members.filter((m) => !draft.off.has(m));
        const group = draft.name.trim();
        if (!members.length || !group) {
          notice(t.needTwo);
          draw();
          return;
        }
        change({ action: "accept", key: s.key, group, members, left_out: s.members.filter((m) => draft.off.has(m)) }, t.didAdd(members.length, group));
      };
      const row = el("div", "groupedit end");
      row.append(
        button("", t.decline, () => change({ action: "decline", key: s.key }, t.didDecline), "suggest-no"),
        button("primary", t.accept, accept, "suggest-yes"),
      );
      box.append(head, picks, row);
      return box;
    };

    const askAi = async () => {
      view.aiState = "busy";
      draw();
      try {
        const res = await this._hass.callWS({ type: `${DOMAIN}/groups_suggest_ai`, ...this._groupsLeisure() });
        view.ai = res.suggestions || [];
        view.aiState = view.ai.length ? "" : "none";
      } catch {
        view.aiState = "failed";
      }
      if (root.isConnected) draw();
    };
    const bringBack = async (keys) => {
      try {
        page = await this._hass.callWS({ type: `${DOMAIN}/groups_declined`, ...(keys ? { keys } : {}), ...this._groupsLeisure() });
        this._dataGaps = null;
        view.notice = null;
      } catch {
        notice(t.failed);
      }
      draw();
    };

    const draw = () => {
      const parts = [];
      const status = el("div", "groupnotice");
      status.setAttribute("role", "status");
      if (view.notice) {
        status.append(el("span", "", view.notice.text));
        const undo = view.notice.undo;
        if (undo) {
          status.append(button("link", t.undo, async () => {
            try {
              page = await this._undoGroups(undo);
              view.drafts.clear();
              notice(t.undone);
            } catch {
              notice(t.failed);
            }
            draw();
          }, "groups-undo"));
        }
      }
      parts.push(status);
      if (admin) {
        const byWord = page.suggestions || [];
        const words = new Set(byWord.map((s) => keyOf(s.group)));
        const all = [...byWord, ...(view.ai || []).filter((s) => !words.has(keyOf(s.group)))];
        const box = el("div", "groupsection");
        box.dataset.role = "group-suggestions";
        box.append(el("h3", "", t.suggestTitle), el("p", "hint", all.length ? t.suggestHint : t.suggestNone));
        for (const s of all) box.append(suggestionBox(s));
        if (page.ai || view.ai) {
          const ask = button("", view.aiState === "busy" ? t.suggestAiBusy : t.suggestAi, askAi, "groups-ai");
          ask.disabled = view.aiState === "busy";
          box.append(ask, el("p", "hint", view.aiState === "none" ? t.suggestAiNone : view.aiState === "failed" ? t.suggestAiFailed : t.suggestAiHint));
        }
        parts.push(box);
      }
      const groups = el("div", "groupsection");
      groups.dataset.role = "group-list";
      groups.append(el("h3", "", t.title));
      if (!page.groups.length) groups.append(el("p", "hint", t.none));
      for (const g of page.groups) groups.append(groupBox(g));
      // groups first when there are some, else the suggestions
      if (page.groups.length) parts.splice(1, 0, groups);
      else parts.push(groups);
      const declined = page.declined || [];
      if (declined.length) {
        const box = el("details", "groupsection");
        box.dataset.role = "groups-declined";
        box.open = view.declinedOpen;
        box.addEventListener("toggle", () => (view.declinedOpen = box.open));
        box.append(el("summary", "", t.declinedTitle(declined.length)));
        for (const d of declined) {
          const row = el("div", "boughtrow");
          row.append(
            el("span", "name", d.product ? `${d.product} → ${d.group}` : `📦 ${d.group}${d.ai ? ` (${t.byAi})` : ""}`),
            button("", t.declinedAgain, () => bringBack([d.key]), "declined-again"),
          );
          box.append(row);
        }
        if (declined.length > 1) box.append(button("link", t.declinedAll, () => bringBack(null), "declined-all"));
        parts.push(box);
      }
      root.replaceChildren(...parts);
    };
    draw();
    this._form.replaceChildren(el("h2", "", t.title), el("p", "hint", t.intro), root, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };

  // ----- #451: several products of the stock view -----

  /** The buttons in the bar of the stock view. */
  proto.groupBarButtons = function groupBarButtons(products, groups) {
    const t = groupTexts(this._hass);
    const admin = isAdmin(this._hass);
    const out = [];
    if (admin || (groups || []).some((g) => g.members.length)) out.push(button("", t.title, () => this.openGroups(), "stock-groups"));
    if (admin && products.length) {
      const on = !!this._stockSelect;
      const select = button(on ? "on" : "", on ? t.selectEnd : t.select, () => {
        this._stockSelect = on ? null : new Set();
        this._sig = "";
        this._update();
      }, "stock-select");
      select.setAttribute("aria-pressed", String(on));
      out.push(select);
    }
    return out;
  };

  /** While selecting: a tick in front of every product. */
  proto.stockTick = function stockTick(p) {
    if (!this._stockSelect) return null;
    const tick = el("input", "stocktick");
    tick.type = "checkbox";
    tick.checked = this._stockSelect.has(p.name);
    tick.dataset.role = "stock-tick";
    tick.setAttribute("aria-label", groupTexts(this._hass).pick(p.name));
    tick.addEventListener("change", () => {
      if (tick.checked) this._stockSelect.add(p.name);
      else this._stockSelect.delete(p.name);
      this._syncStockSelect();
    });
    return tick;
  };

  proto._syncStockSelect = function _syncStockSelect() {
    const bar = this._main.querySelector('[data-role="stock-select-bar"]');
    if (!bar) return;
    bar.querySelector(".count").textContent = groupTexts(this._hass).selected(this._stockSelect.size);
    for (const b of bar.querySelectorAll("button")) b.disabled = !this._stockSelect.size;
  };

  proto.stockSelectBar = function stockSelectBar(products) {
    if (!this._stockSelect) return null;
    const t = groupTexts(this._hass);
    // products that are gone (or on another tab) are not selected any more
    const there = new Set(products.map((p) => p.name));
    for (const name of [...this._stockSelect]) if (!there.has(name)) this._stockSelect.delete(name);
    const bar = el("div", "selbar");
    bar.dataset.role = "stock-select-bar";
    const run = async (group) => {
      const members = [...this._stockSelect];
      try {
        const res = await this._changeGroups({ action: "assign", group, members });
        this._stockSelect = null;
        this.showNotice(group ? t.didAdd(members.length, group) : t.didRemove(members.length), res.undo
          ? { label: t.undo, role: "groups-undo", run: () => this._undoGroups(res.undo).then(() => this.showNotice(t.undone), () => this.showNotice(t.failed)) }
          : null);
        return true;
      } catch {
        this.showNotice(t.failed);
        return false;
      }
    };
    const to = button("primary", t.toGroup, () => {
      const { input, list } = offering(((this._stock && this._stock.groups) || []).map((g) => g.name));
      input.dataset.role = "select-group-name";
      input.setAttribute("aria-label", t.groupName);
      const buttons = el("div", "buttons");
      const submit = button("submit", t.save, null, "select-group-save");
      submit.type = "submit";
      buttons.append(button("cancel", t.cancel, () => this._closeDialog()), submit);
      this._form.replaceChildren(el("h2", "", t.toGroupTitle), el("p", "hint", `${t.selected(this._stockSelect.size)}: ${[...this._stockSelect].join(", ")}`), input, list, el("p", "hint", t.toGroupHint), buttons);
      this._submit = async () => {
        if (!input.value.trim()) return input.focus();
        submit.disabled = true;
        if (await run(input.value.trim())) this._closeDialog();
        submit.disabled = false;
      };
      this._overlay.hidden = false;
      input.focus();
    }, "stock-to-group");
    const out = button("", t.outOfGroup, () => run(null), "stock-out-of-group");
    bar.append(el("span", "count", t.selected(this._stockSelect.size)), to, out);
    for (const b of [to, out]) b.disabled = !this._stockSelect.size;
    return bar;
  };
}
