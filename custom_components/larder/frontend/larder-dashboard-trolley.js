/**
 * Larder dashboard (7.61, #515): shopping and putting away – "2 butter" are two packs, something that is in the trolley
 * already, the shop where a product is always bought, what a chosen shop hides, what is left of the budget, where a new
 * list is made, and a place of its own for each row entered by hand.
 */
const { button, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const { shoppingTexts } = await import(`./larder-dashboard-shopping.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    packsAdded: (n, name) => `${n} Packungen ${name} stehen auf der Liste.`, timesAdded: (n, name) => `${name} steht auf der Liste (${n}×).`,
    trolley: "🛒 Schon im Wagen", trolleyTitle: "Schon im Wagen", trolleyName: "Was", trolleyPacks: "Packungen", trolleySave: "In den Vorrat", cancel: "Abbrechen",
    trolleyHint: "Für etwas, das nicht auf der Liste steht. Es kommt gleich in den Vorrat, wie beim Abhaken. Steht es doch auf der Liste, wird es dort abgehakt.",
    undo: "Rückgängig", undone: (name) => `${name}: wieder aus dem Vorrat genommen.`, failed: "Das hat nicht geklappt.",
    always: "Immer in diesem Laden kaufen", anywhere: "egal wo", otherStore: "＋ anderer Laden …", otherName: "Name des Ladens",
    alwaysHint: "Bist du in einem anderen Laden, steht es dort zusammengeklappt am Ende der Liste.",
    thisTime: (store) => `Dieses Mal bei ${store}, bis es abgehakt ist.`,
    alwaysSaved: (name, store) => (store ? `${name}: immer bei ${store}.` : `${name}: egal in welchem Laden.`),
    onceHint: "Gilt nur, bis es abgehakt ist. Immer dort kaufen? Tippe in der Liste auf den Namen.",
    hidden: (n, store) => (n === 1 ? `1 Eintrag gibt es nicht bei ${store} – er steht ganz unten` : `${n} Einträge gibt es nicht bei ${store} – sie stehen ganz unten`),
    nothingHidden: (n, store) => (n === 1 ? `Für ${store} ist nichts ausgeblendet.` : `Für ${store} ist nichts ausgeblendet: Alle ${n} Einträge stehen hier.`),
    left: (left, amount) => `💶 Noch ${left} von ${amount} Budget in diesem Monat`, over: (by, amount) => `💶 ${by} über dem Monatsbudget von ${amount}`,
    leftShort: (left) => ` · noch ${left}`, overShort: (by) => ` · ${by} darüber`,
    newList: "Neue Liste? Lege sie in Home Assistant unter „To-do-Listen“ an: oben auf den Namen der Liste tippen, dann „Liste erstellen“. Danach steht sie hier zur Wahl.",
    openLists: "To-do-Listen öffnen",
    placeAll: "wie alle", placeLabel: "Ort für diese Zeile", placeCompartment: "Fach", placeSame: "wie alle (unten)", placeBefore: "wie zuletzt",
    placeAllHint: "Gilt für alle Zeilen ohne eigenen Ort.",
  },
  en: {
    packsAdded: (n, name) => `${n} packs of ${name} are on the list.`, timesAdded: (n, name) => `${name} is on the list (${n}×).`,
    trolley: "🛒 Already in the trolley", trolleyTitle: "Already in the trolley", trolleyName: "What", trolleyPacks: "Packs", trolleySave: "Into stock", cancel: "Cancel",
    trolleyHint: "For something that is not on the list. It goes into stock right away, as when ticking off. If it is on the list after all, it is ticked off there.",
    undo: "Undo", undone: (name) => `${name}: taken out of stock again.`, failed: "That did not work.",
    always: "Always buy it at this shop", anywhere: "anywhere", otherStore: "＋ another shop …", otherName: "Name of the shop",
    alwaysHint: "At another shop it is folded away at the end of the list.",
    thisTime: (store) => `This time at ${store}, until it is ticked off.`,
    alwaysSaved: (name, store) => (store ? `${name}: always at ${store}.` : `${name}: at any shop.`),
    onceHint: "Only until it is ticked off. Always buy it there? Tap its name on the list.",
    hidden: (n, store) => (n === 1 ? `1 item is not sold at ${store} – it is at the very bottom` : `${n} items are not sold at ${store} – they are at the very bottom`),
    nothingHidden: (n, store) => (n === 1 ? `Nothing is hidden for ${store}.` : `Nothing is hidden for ${store}: all ${n} items are here.`),
    left: (left, amount) => `💶 ${left} of ${amount} budget left this month`, over: (by, amount) => `💶 ${by} over this month's budget of ${amount}`,
    leftShort: (left) => ` · ${left} left`, overShort: (by) => ` · ${by} over`,
    newList: "A new list? Create it in Home Assistant under “To-do lists”: tap the name of the list at the top, then “Create list”. After that you can choose it here.",
    openLists: "Open to-do lists",
    placeAll: "as for all", placeLabel: "Place for this row", placeCompartment: "Compartment", placeSame: "as for all (below)", placeBefore: "as last time",
    placeAllHint: "For all rows without a place of their own.",
  },
  fr: {
    packsAdded: (n, name) => `${n} paquets de ${name} sont sur la liste.`, timesAdded: (n, name) => `${name} est sur la liste (${n}×).`,
    trolley: "🛒 Déjà dans le chariot", trolleyTitle: "Déjà dans le chariot", trolleyName: "Quoi", trolleyPacks: "Paquets", trolleySave: "Mettre en stock", cancel: "Annuler",
    trolleyHint: "Pour un article qui n'est pas sur la liste. Il va aussitôt en stock, comme en cochant. S'il est quand même sur la liste, il y est coché.",
    undo: "Annuler", undone: (name) => `${name} : retiré du stock.`, failed: "Cela n'a pas fonctionné.",
    always: "Toujours acheter dans ce magasin", anywhere: "peu importe", otherStore: "＋ autre magasin …", otherName: "Nom du magasin",
    alwaysHint: "Dans un autre magasin, l'article est replié à la fin de la liste.",
    thisTime: (store) => `Cette fois chez ${store}, jusqu'à ce qu'il soit coché.`,
    alwaysSaved: (name, store) => (store ? `${name} : toujours chez ${store}.` : `${name} : dans n'importe quel magasin.`),
    onceHint: "Seulement jusqu'à ce qu'il soit coché. Toujours l'acheter là ? Touchez son nom dans la liste.",
    hidden: (n, store) => (n === 1 ? `1 article n'est pas vendu chez ${store} – il est tout en bas` : `${n} articles ne sont pas vendus chez ${store} – ils sont tout en bas`),
    nothingHidden: (n, store) => (n === 1 ? `Rien n'est masqué pour ${store}.` : `Rien n'est masqué pour ${store} : les ${n} articles sont ici.`),
    left: (left, amount) => `💶 Encore ${left} sur ${amount} de budget ce mois-ci`, over: (by, amount) => `💶 ${by} au-dessus du budget du mois de ${amount}`,
    leftShort: (left) => ` · encore ${left}`, overShort: (by) => ` · ${by} de trop`,
    newList: "Une nouvelle liste ? Créez-la dans Home Assistant sous « Listes de tâches » : touchez le nom de la liste en haut, puis « Créer une liste ». Elle peut ensuite être choisie ici.",
    openLists: "Ouvrir les listes de tâches",
    placeAll: "comme toutes", placeLabel: "Lieu de cette ligne", placeCompartment: "Compartiment", placeSame: "comme toutes (en bas)", placeBefore: "comme la dernière fois",
    placeAllHint: "Pour toutes les lignes sans lieu propre.",
  },
  nl: {
    packsAdded: (n, name) => `${n} pakken ${name} staan op de lijst.`, timesAdded: (n, name) => `${name} staat op de lijst (${n}×).`,
    trolley: "🛒 Al in de kar", trolleyTitle: "Al in de kar", trolleyName: "Wat", trolleyPacks: "Pakken", trolleySave: "In de voorraad", cancel: "Annuleren",
    trolleyHint: "Voor iets dat niet op de lijst staat. Het gaat meteen in de voorraad, zoals bij afvinken. Staat het toch op de lijst, dan wordt het daar afgevinkt.",
    undo: "Ongedaan maken", undone: (name) => `${name}: weer uit de voorraad gehaald.`, failed: "Dat is niet gelukt.",
    always: "Altijd in deze winkel kopen", anywhere: "maakt niet uit", otherStore: "＋ andere winkel …", otherName: "Naam van de winkel",
    alwaysHint: "In een andere winkel staat het ingeklapt aan het einde van de lijst.",
    thisTime: (store) => `Deze keer bij ${store}, tot het is afgevinkt.`,
    alwaysSaved: (name, store) => (store ? `${name}: altijd bij ${store}.` : `${name}: in elke winkel.`),
    onceHint: "Alleen tot het is afgevinkt. Altijd daar kopen? Tik in de lijst op de naam.",
    hidden: (n, store) => (n === 1 ? `1 artikel is er niet bij ${store} – het staat helemaal onderaan` : `${n} artikelen zijn er niet bij ${store} – ze staan helemaal onderaan`),
    nothingHidden: (n, store) => (n === 1 ? `Voor ${store} is niets verborgen.` : `Voor ${store} is niets verborgen: alle ${n} artikelen staan hier.`),
    left: (left, amount) => `💶 Nog ${left} van ${amount} budget deze maand`, over: (by, amount) => `💶 ${by} boven het maandbudget van ${amount}`,
    leftShort: (left) => ` · nog ${left}`, overShort: (by) => ` · ${by} erboven`,
    newList: "Een nieuwe lijst? Maak die in Home Assistant onder „To-do lijsten”: tik bovenaan op de naam van de lijst en dan op „Lijst aanmaken”. Daarna kun je hem hier kiezen.",
    openLists: "To-do lijsten openen",
    placeAll: "zoals alle", placeLabel: "Plek voor deze regel", placeCompartment: "Vak", placeSame: "zoals alle (onderaan)", placeBefore: "zoals laatst",
    placeAllHint: "Voor alle regels zonder eigen plek.",
  },
};
export const trolleyTexts = (hass) => pickLang(TEXT, hass);

// "2 l milk", "500 g mince", "2 tins of tomatoes": a size or a container, not a number of packs of "l milk"
const NO_PACKS = /^(?:m?g|kg|gr?|gramm?|grammes?|gram|lb|oz|m?l|cl|dl|liters?|litres?|cm|mm?|%|€|euro|up|min(?:uten?|utes?|uuts?)?|x|stück|stk|pcs|pieces?|dosen?|tins?|cans?|bo[iî]tes?|blik(?:ken)?|flaschen?|bottles?|bouteilles?|flessen?|fles|gläser|glas|jars?|pots?|becher|tüten?|bags?|sachets?|zak(?:ken)?|beutel|kisten?|crates?|krat(?:ten)?|tuben?|tubes?|rollen?|rolls?|bund|bunches|netze?|tafeln?|bars)\.?(?=\s|$)/iu;
const PACK_WORD = /^(?:packungen|packung|packs?|pck\.?|pkg\.?|päckchen|paquets?|pakken|pakjes?|pak)\s+(?:of\s+|de\s+|d['’])?/iu;

/** "2 butter", "2x Butter", "2 packs of butter" → { name: "butter", packs: 2 }; a product called so stays as it is. */
export function splitCount(text, known = []) {
  const whole = String(text || "").trim().replace(/\s+/g, " ");
  const same = (a) => known.find((k) => String(k).toLowerCase() === a.toLowerCase());
  const m = /^(\d{1,2})(?:\s*[x×]\s+|\s*×\s*|\s+)(\p{L}.*)$/iu.exec(whole);
  if (!m || same(whole)) return { name: whole, packs: 1, known: !!same(whole) };
  const packs = Number(m[1]);
  const name = m[2].replace(PACK_WORD, "");
  if (!name || packs < 1 || packs > 50 || NO_PACKS.test(name)) return { name: whole, packs: 1, known: false };
  return { name: same(name) || name, packs, known: !!same(name) };
}

const base = (summary) => String(summary || "").split(" (", 1)[0].trim().toLowerCase();

export function installTrolley(Dashboard, { el, DOMAIN, navigate, listAreas, isLeisureArea, scopeOfKind, attachCompartmentChips, knownCompartments }) {
  const proto = Dashboard.prototype;

  const knownNames = (self) => (self._shopSuggest && self._shopSuggest.known) || [];

  // ----- onto the list: "2 butter" -----

  proto.splitCount = function splitCountHere(text) {
    return splitCount(text, knownNames(this));
  };

  proto.shopAddOne = async function shopAddOne(text) {
    const t = shoppingTexts(this._hass);
    const mine = trolleyTexts(this._hass);
    const { name, packs, known } = this.splitCount(text);
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/shopping_add`, item: name, ...(packs > 1 ? { packs } : {}) });
      if (res && res.created === false && !res.updated) this.showNotice(t.addAlready(name));
      else this.showNotice(packs > 1 ? (known ? mine.packsAdded : mine.timesAdded)(packs, name) : t.addDone(name));
      await this.loadShopping({ keep: true });
    } catch {
      this.showNotice(t.addFailed);
    }
  };

  // ----- already in the trolley -----

  /** `text`: "butter" or "2 butter". On the list: ticked off there; else into stock; unknown: collected for later. */
  proto.shopTrolley = async function shopTrolley(text, count = 0) {
    const t = shoppingTexts(this._hass);
    const mine = trolleyTexts(this._hass);
    const split = this.splitCount(text);
    const { name } = split;
    const packs = count > 1 ? count : split.packs;
    if (!name) return;
    const item = ((this._shopping && this._shopping.items) || []).find((i) => base(i.summary) === name.toLowerCase() && !this._shopDone[i.uid]);
    if (item && packs === 1) {
      await this._shopCheck(item);
      return;
    }
    let res;
    try {
      res = await this._hass.callWS({ type: `${DOMAIN}/shopping_trolley`, name, ...(packs > 1 ? { packs } : {}), ...(this._shopStore ? { store: this._shopStore } : {}) });
    } catch (err) {
      this.showNotice((err && err.message) || mine.failed);
      return;
    }
    if (res.status === "unknown") {
      if (res.matched) this._shopDone[res.uid] = { text: t.unknown };
      this._shopUnknown.push({ content: res.name || name, ...(packs > 1 ? { count: packs } : {}) });
      this.showNotice(t.scanUnknown(res.name || name));
    } else if (res.matched) {
      const done = { text: t.added(res), device_id: res.device_id, added: res.added || 1, suggest: res.suggest };
      this._shopDone[res.uid] = done;
      this.showNotice(t.tickedNotice(res.content || name, res), { label: t.undo, run: () => this._shopUndo({ uid: res.uid, list: res.list, summary: res.summary }, done) });
    } else {
      const extra = { content: res.content || name, text: t.added(res), device_id: res.device_id, added: res.added || 1, suggest: res.suggest, price: res.price, packs, key: `t${Date.now()}` };
      this._shopExtra.push(extra);
      this.showNotice(t.tickedNotice(extra.content, res), {
        label: mine.undo,
        role: "trolley-undo",
        run: async () => {
          try {
            await this._hass.callWS({ type: `${DOMAIN}/undo_recent`, device_id: res.device_id });
            this._shopExtra = this._shopExtra.filter((e) => e !== extra);
            this.showNotice(mine.undone(extra.content));
          } catch {
            this.showNotice(mine.failed);
          }
          this._sig = "";
          this._update();
        },
      });
    }
    this._sig = "";
    this._update();
  };

  /** The chip next to "＋": takes what is typed, else asks. */
  proto.trolleyChip = function trolleyChip(input) {
    return button("chip", trolleyTexts(this._hass).trolley, async () => {
      const text = input.value.trim();
      if (!text) {
        this.openTrolley();
        return;
      }
      input.value = "";
      await this.shopTrolley(text);
    }, "shop-trolley");
  };

  proto.openTrolley = function openTrolley() {
    const t = trolleyTexts(this._hass);
    const name = el("input");
    name.type = "text";
    name.maxLength = 120;
    name.dataset.f = "trolley-name";
    name.setAttribute("list", "larder-trolley-known");
    const names = el("datalist");
    names.id = "larder-trolley-known";
    for (const k of knownNames(this)) {
      const o = el("option");
      o.value = k;
      names.append(o);
    }
    const packs = el("input");
    packs.type = "number";
    packs.min = "1";
    packs.max = "50";
    packs.inputMode = "numeric";
    packs.value = "1";
    packs.dataset.f = "trolley-packs";
    const buttons = el("div", "buttons");
    const save = button("submit", t.trolleySave, null, "submit");
    buttons.append(button("cancel", t.cancel, () => this._closeDialog()), save);
    this._form.replaceChildren(el("h2", "", t.trolleyTitle), el("p", "hint", t.trolleyHint), field(t.trolleyName, name), names, field(t.trolleyPacks, packs), buttons);
    this._submit = async () => {
      if (!name.value.trim()) {
        name.focus();
        return;
      }
      save.disabled = true;
      await this.shopTrolley(name.value, Math.max(1, Math.min(50, parseInt(packs.value, 10) || 1)));
      this._closeDialog();
    };
    this._overlay.hidden = false;
    name.focus();
  };

  // ----- where it is always bought -----

  /** "Always buy it at …" for a product: at its entry of the list and on its page. */
  proto.storePick = function storePick(name, current, stores, { once = null, onSaved = null } = {}) {
    const t = trolleyTexts(this._hass);
    const box = el("div", "storepick");
    box.dataset.role = "store-pick";
    const select = el("select");
    select.dataset.f = "always-store";
    const names = [...new Set([...(current ? [current] : []), ...(stores || []).map((s) => s.name || s)])];
    for (const [value, label] of [["", t.anywhere], ...names.map((n) => [n, n]), ["＋", t.otherStore]]) {
      const o = el("option", "", label);
      o.value = value;
      select.append(o);
    }
    select.value = current || "";
    const other = el("input");
    other.type = "text";
    other.maxLength = 60;
    other.placeholder = t.otherName;
    other.setAttribute("aria-label", t.otherName);
    other.dataset.f = "always-store-new";
    other.hidden = true;
    const save = async (store) => {
      try {
        const res = await this._hass.callWS({ type: `${DOMAIN}/product_store`, content: name, store: store || null });
        this.showNotice(t.alwaysSaved(name, res && res.store));
        if (onSaved) onSaved((res && res.store) || null);
      } catch {
        this.showNotice(t.failed);
      }
    };
    select.addEventListener("change", () => {
      other.hidden = select.value !== "＋";
      if (other.hidden) save(select.value);
      else other.focus();
    });
    other.addEventListener("change", () => other.value.trim() && save(other.value.trim()));
    box.append(field(t.always, select), other, el("p", "hint", once && once !== current ? `${t.thisTime(once)} ${t.alwaysHint}` : t.alwaysHint));
    return box;
  };

  /** On the page of a product. */
  proto.productStore = async function productStore(name, current) {
    let stores = (this._shopping && this._shopping.stores) || null;
    if (!stores) {
      try {
        stores = ((await this._hass.callWS({ type: `${DOMAIN}/stores` })) || {}).stores || [];
      } catch {
        stores = [];
      }
    }
    return this.storePick(name, current || null, stores);
  };

  proto.onceHint = function onceHint() {
    return el("p", "hint", trolleyTexts(this._hass).onceHint);
  };

  // ----- with a shop chosen: what is not shown -----

  proto.hiddenLine = function hiddenLine(store, shown, hidden) {
    if (!store || !(shown + hidden)) return null;
    const t = trolleyTexts(this._hass);
    if (!hidden) {
      const line = el("p", "hint", t.nothingHidden(shown, store));
      line.dataset.role = "shop-hidden";
      return line;
    }
    return button("link", `⬇ ${t.hidden(hidden, store)}`, () => {
      const box = this._main.querySelector('[data-role="shop-elsewhere"]');
      if (!box) return;
      box.open = true;
      if (box.scrollIntoView) box.scrollIntoView({ block: "start" });
    }, "shop-hidden");
  };

  // ----- what is left of the budget -----

  proto.budgetLeftShort = function budgetLeftShort(b) {
    const t = trolleyTexts(this._hass);
    if (b.left === undefined || b.left === null) return "";
    return b.left < 0 ? t.overShort(this._euro(-b.left)) : t.leftShort(this._euro(b.left));
  };

  proto.budgetLeft = function budgetLeft() {
    const b = this._spending && this._spending.budget;
    if (!b || b.left === undefined || (this.feature && !this.feature("prices"))) return null;
    const t = trolleyTexts(this._hass);
    const line = el("p", `note priceinfo goalline ${b.level === "ok" ? "ok" : "miss"}`, b.left < 0 ? t.over(this._euro(-b.left), this._euro(b.amount)) : t.left(this._euro(b.left), this._euro(b.amount)));
    line.dataset.role = "budget-left";
    return line;
  };

  // ----- where a new list is made -----

  proto.newListHint = function newListHint() {
    const t = trolleyTexts(this._hass);
    const box = el("div", "newlist");
    box.dataset.role = "new-list";
    box.append(el("p", "hint", t.newList), button("link", t.openLists, () => {
      this._closeDialog();
      navigate("/todo");
    }, "open-lists"));
    return box;
  };

  // ----- entering several by hand: a place of its own for each row -----

  /** The line "📍 as for all" of a row; fills in where the product was last time. Shown from two rows on. */
  proto.rowPlace = function rowPlace(row, { kind, rows, area, leisure = false }) {
    const hass = this._hass;
    const t = trolleyTexts(hass);
    const own = el("select");
    own.dataset.i = "area";
    own.setAttribute("aria-label", t.placeLabel);
    const all = el("option", "", t.placeSame);
    all.value = "";
    own.append(all);
    for (const a of listAreas(hass, this._classic.larderLabel, null, scopeOfKind(kind)).filter((x) => !leisure || isLeisureArea(x.id))) {
      const o = el("option", "", a.name);
      o.value = a.id;
      own.append(o);
    }
    const compartment = el("input");
    compartment.type = "text";
    compartment.maxLength = 60;
    compartment.dataset.i = "compartment";
    compartment.placeholder = t.placeCompartment;
    compartment.setAttribute("aria-label", t.placeCompartment);
    const box = el("div", "rowplacebox");
    box.hidden = true;
    box.append(own, compartment);
    const open = button("link", "", () => {
      box.hidden = !box.hidden;
      open.setAttribute("aria-expanded", String(!box.hidden));
      if (!box.hidden && box.scrollIntoView) box.scrollIntoView({ block: "nearest" });
    }, "item-place");
    open.setAttribute("aria-expanded", "false");
    const wrap = el("div", "rowplace");
    wrap.append(open, box);
    row.append(wrap);
    const chips = attachCompartmentChips ? attachCompartmentChips(compartment, () => (own.value ? knownCompartments(hass, this._classic._devices, own.value) : []), () => show()) : () => {};
    let last = false;
    const show = () => {
      compartment.hidden = !own.value;
      const place = own.value ? [own.selectedOptions[0].textContent, compartment.value.trim()].filter(Boolean).join(" · ") : t.placeAll;
      open.textContent = `📍 ${place}${last ? ` (${t.placeBefore})` : ""}`;
      wrap.hidden = rows.children.length < 2 && !own.value;
    };
    row._showPlace = show;
    let touched = false;
    const change = () => {
      touched = true;
      last = false;
      chips();
      show();
    };
    own.addEventListener("change", change);
    compartment.addEventListener("input", change);
    /** Where it was last time – only when that is not the place for all, and never over something chosen here. */
    row._suggestPlace = async () => {
      const name = row.querySelector('[data-i="content"]').value.trim();
      if (touched || !name || kind === "bag" || rows.children.length < 2) return;
      let plan;
      try {
        plan = (((await hass.callWS({ type: `${DOMAIN}/put_away_plan`, items: [{ name: name.slice(0, 120), kind }] })) || {}).items || [])[0];
      } catch {
        return;
      }
      if (touched || row.querySelector('[data-i="content"]').value.trim() !== name) return;
      const fits = plan && ["same", "before", "group"].includes(plan.reason) && [...own.options].some((o) => o.value && o.value === plan.area_id);
      const shared = fits && plan.area_id === area.area.value && (plan.compartment || "") === area.compartment.value.trim();
      last = !!fits && !shared;
      own.value = last ? plan.area_id : "";
      compartment.value = last ? plan.compartment || "" : "";
      chips();
      show();
    };
    row.querySelector('[data-i="content"]').addEventListener("change", () => row._suggestPlace());
    show();
  };

  proto.placeForAllHint = function placeForAllHint() {
    const hint = el("p", "hint", trolleyTexts(this._hass).placeAllHint);
    hint.dataset.role = "place-for-all";
    return hint;
  };
}
