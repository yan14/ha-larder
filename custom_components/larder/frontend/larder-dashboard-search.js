/**
 * Larder dashboard (5.0): search in the header (#118).
 *
 * Typing a product shows every match with count, places and date; a product in packs opens the places view of
 * the barcode dialog (−1, open, move, one pack more) without a scan, a container or voucher its own card.
 * Digits of a barcode (8–14) look the barcode up like a scan.
 * `installSearch` attaches the methods to the dashboard class (like larder-dashboard-items.js).
 */


/** 6.0: texts in the user's language; French and Dutch fall back to English for anything missing. */
const { button } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const { inplaceTexts } = await import(`./larder-dashboard-inplace.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    button: "Suchen",
    scan: "Scannen",
    title: "Suchen",
    placeholder: "Produkt oder Barcode …",
    hint: "Mindestens zwei Buchstaben eingeben.",
    none: (q) => `Nichts gefunden für „${q}“.`,
    barcode: (code) => `Barcode ${code} suchen`,
    places: (n) => (n === 1 ? "1 Ort" : `${n} Orte`),
    until: (date) => `MHD ${date}`,
    close: "Schließen",
    clear: "Suche löschen",
    noArea: "ohne Ort",
    related: (via) => `passt zu „${via}“`,
    addIt: (q) => `＋ ${q} einräumen`,
    listIt: (q) => `🛒 ${q} auf die Liste`,
    listed: (q) => `${q} steht auf der Einkaufsliste.`,
    leisure: "🍷 Genuss wird hier nicht durchsucht – dort nachsehen",
  },
  en: {
    button: "Search",
    scan: "Scan",
    title: "Search",
    placeholder: "Product or barcode …",
    hint: "Type at least two letters.",
    none: (q) => `Nothing found for "${q}".`,
    barcode: (code) => `Look up barcode ${code}`,
    places: (n) => (n === 1 ? "1 place" : `${n} places`),
    until: (date) => `best before ${date}`,
    close: "Close",
    clear: "Clear search",
    noArea: "no place",
    related: (via) => `fits "${via}"`,
    addIt: (q) => `＋ Put away ${q}`,
    listIt: (q) => `🛒 ${q} onto the list`,
    listed: (q) => `${q} is on the shopping list.`,
    leisure: "🍷 Leisure is not searched here – look there",
  },
  fr: {
    button: "Rechercher",
    scan: "Scanner",
    title: "Rechercher",
    placeholder: "Produit ou code-barres …",
    hint: "Tapez au moins deux lettres.",
    none: (q) => `Rien trouvé pour « ${q} ».`,
    barcode: (code) => `Chercher le code-barres ${code}`,
    places: (n) => (n === 1 ? "1 endroit" : `${n} endroits`),
    until: (date) => `à consommer avant le ${date}`,
    close: "Fermer",
    clear: "Effacer la recherche",
    noArea: "sans lieu",
    related: (via) => `correspond à « ${via} »`,
    addIt: (q) => `＋ Ranger ${q}`,
    listIt: (q) => `🛒 ${q} sur la liste`,
    listed: (q) => `${q} est sur la liste de courses.`,
    leisure: "🍷 Plaisir n’est pas inclus ici – y regarder",
  },
  nl: {
    button: "Zoeken",
    scan: "Scannen",
    title: "Zoeken",
    placeholder: "Product of barcode …",
    hint: "Typ minstens twee letters.",
    none: (q) => `Niets gevonden voor „${q}”.`,
    barcode: (code) => `Barcode ${code} opzoeken`,
    places: (n) => (n === 1 ? "1 plek" : `${n} plekken`),
    until: (date) => `houdbaar tot ${date}`,
    close: "Sluiten",
    clear: "Zoekopdracht wissen",
    noArea: "geen plek",
    related: (via) => `past bij „${via}”`,
    addIt: (q) => `＋ ${q} opbergen`,
    listIt: (q) => `🛒 ${q} op de lijst`,
    listed: (q) => `${q} staat op de boodschappenlijst.`,
    leisure: "🍷 Genot wordt hier niet doorzocht – daar kijken",
  },
};

export function searchTexts(hass) {
  return pickLang(TEXT, hass);
}

const PACK_KINDS = ["pack", "household", "medicine"];

const recipes2Head = (hass) => pickLang({ de: { h: "📖 Rezepte" }, en: { h: "📖 Recipes" }, fr: { h: "📖 Recettes" }, nl: { h: "📖 Recepten" } }, hass).h;

export function installSearch(Dashboard, { el, countText, DOMAIN = "larder" }) {
  const proto = Dashboard.prototype;
  const fmtDate = (hass, iso) => {
    if (!iso) return "";
    const [y, m, d] = String(iso).slice(0, 10).split("-");
    return String((hass && hass.language) || "en").toLowerCase().startsWith("de") ? `${d}.${m}.${y}` : String(iso).slice(0, 10);
  };

  /** Matches for a query: packs grouped by product, containers, bags and vouchers one by one. */
  proto.searchMatches = function searchMatches(query, related = null) {
    const q = String(query || "").trim().toLocaleLowerCase();
    if (q.length < 2) return [];
    const groups = new Map();
    const single = [];
    // 6.29 (#329): contents of the same kind or group ("Nudeln" → Penne), from the backend
    const via = new Map((related || []).map((r) => [String(r.content).toLocaleLowerCase(), r.via]));
    for (const row of this._rows()) {
      if (!row.content) continue;
      const low = row.content.toLocaleLowerCase();
      const field = !low.includes(q) && !via.has(low) && this.fieldHit ? this.fieldHit(row.content, q) : null; // 7.38 (#267)
      if (field) via.set(low, field);
      if (!low.includes(q) && !via.has(low)) continue;
      if (PACK_KINDS.includes(row.kind)) {
        const key = row.content.toLocaleLowerCase();
        if (!groups.has(key)) groups.set(key, { name: row.content, rows: [], via: via.get(low) || null });
        groups.get(key).rows.push(row);
      } else {
        single.push({ name: row.content, rows: [row], via: via.get(low) || null });
      }
    }
    const all = [...groups.values(), ...single];
    // what starts with the query first, then alphabetically
    all.sort((a, b) => {
      const sa = a.via ? 2 : a.name.toLocaleLowerCase().startsWith(q) ? 0 : 1;
      const sb = b.via ? 2 : b.name.toLocaleLowerCase().startsWith(q) ? 0 : 1;
      return sa - sb || a.name.localeCompare(b.name);
    });
    return all.slice(0, 30);
  };

  /** 7.19.3: a search field with ✕ to empty it (iPhones show none of their own). Same box again for the same field. */
  proto._clearable = function _clearable(input) {
    if (!input._clearBox) {
      const box = el("span", "searchbox");
      const clear = el("button", "searchclear", "✕");
      clear.type = "button";
      clear.dataset.role = "search-clear";
      const label = searchTexts(this._hass).clear;
      clear.title = label;
      clear.setAttribute("aria-label", label);
      const sync = () => (clear.hidden = !input.value);
      clear.addEventListener("click", () => {
        input.value = "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        sync();
        input.focus();
      });
      input.addEventListener("input", sync);
      box.append(input, clear);
      box._sync = sync;
      input._clearBox = box;
    }
    input._clearBox._sync();
    return input._clearBox;
  };

  /** One product onto the shopping list, with a word about it. */
  proto.putOnList = async function putOnList(name) {
    let res;
    try {
      res = await this._hass.callWS({ type: `${DOMAIN}/shopping_add`, item: name });
    } catch (err) {
      this.showNotice((err && err.message) || String(err));
      return false;
    }
    this.showNotice(res && res.created === false ? inplaceTexts(this._hass).already(name) : searchTexts(this._hass).listed(name)); // 7.55 (#509)
    return true;
  };

  proto.openSearch = function openSearch(initial = "") {
    const hass = this._hass;
    const t = searchTexts(hass);
    const form = this._form;
    const input = el("input");
    input.type = "search";
    input.dataset.f = "search-input";
    input.placeholder = t.placeholder;
    input.setAttribute("aria-label", t.title);
    input.autocomplete = "off";
    input.value = initial;
    const results = el("div", "searchlist");
    results.dataset.role = "search-results";
    if (this._fieldsForSearch) this._fieldsForSearch(input, () => draw());
    let owned = null; // the appliances, asked for with the first query
    const draw = () => {
      const q = input.value.trim();
      const parts = [];
      const digits = q.replace(/\s/g, "");
      if (/^\d{8,14}$/.test(digits)) {
        const code = button("primary", t.barcode(digits), () => this.takeByCode(digits));
        code.dataset.role = "search-barcode";
        parts.push(code);
      }
      const key = q.toLocaleLowerCase();
      const cache = (this._relatedCache = this._relatedCache || new Map());
      if (key.length >= 3 && !cache.has(key) && hass.callWS) {
        cache.set(key, null);
        hass
          .callWS({ type: `${DOMAIN}/search_related`, q: key })
          .then((res) => {
            cache.set(key, (res && res.related) || []);
            if (input.isConnected && input.value.trim().toLocaleLowerCase() === key) draw();
          })
          .catch(() => cache.set(key, []));
      }
      const matches = this.searchMatches(q, cache.get(key) || null);
      for (const match of matches) {
        const rows = match.rows;
        const packs = PACK_KINDS.includes(rows[0].kind);
        const states = hass.states || {};
        const places = [...new Set(rows.map((r) => [r.areaName, r.compartment].filter(Boolean).join(" · ") || t.noArea))];
        const dates = rows.map((r) => String((states[r.dev.entities.date] || {}).state || "")).filter((d) => /^\d{4}-\d{2}-\d{2}/.test(d)).sort();
        const sub = [
          match.via ? t.related(match.via) : null,
          packs ? countText(rows, this._lang()) : rows[0].name,
          rows[0].lent ? this.lentAt(rows[0].lent) : places.length > 2 ? t.places(places.length) : places.join(", "),
          dates.length ? t.until(fmtDate(hass, dates[0])) : null,
        ].filter(Boolean).join(" · ");
        const item = button("searchrow", "", () => {
          if (packs) this.takeByCode("", match.name);
          else this.openContainer(rows[0]);
          if (!packs && !rows[0].lent) this._closeDialog();
        });
        item.dataset.role = "search-item";
        item.append(el("span", "name", match.name), el("span", "sub", sub));
        parts.push(item);
      }
      if (this.lentSearchRows) parts.push(...this.lentSearchRows(q, matches.flatMap((m) => m.rows.map((r) => r.id)))); // 7.60 (#514)
      // 7.9 (#389): recipes too (title, ingredients, tags – tolerant)
      if (q.length >= 2 && this.recipeSearchRows) {
        if (!Array.isArray(this._recipes) && this.loadRecipes && !this._recipesAsked) {
          this._recipesAsked = true;
          Promise.resolve(this.loadRecipes()).then(() => input.isConnected && draw());
        }
        const recipes = this.recipeSearchRows(q);
        if (recipes.length) {
          if (parts.length) parts.push(el("h3", "searchhead", recipes2Head(hass)));
          parts.push(...recipes);
        }
      }
      // 7.37 (#492): appliances
      if (q.length >= 2 && this.applianceSearchRows && this.feature("appliances")) {
        if (!owned && hass.callWS) {
          owned = [];
          hass
            .callWS({ type: `${DOMAIN}/appliances` })
            .then((res) => {
              owned = (res && res.appliances) || [];
              if (input.isConnected && owned.length) draw();
            })
            .catch(() => {});
        }
        parts.push(...this.applianceSearchRows(q, owned));
      }
      const onlyRecipes = !matches.length && q.length >= 2 && parts.length > 0 && !parts.some((n) => ["search-lent", "search-appliance"].includes(n.dataset.role)) && !/^\d{8,14}$/.test(digits);
      if (!parts.length || onlyRecipes) {
        parts.push(onlyRecipes ? this.notInStock() : el("p", "hint", q.length < 2 ? t.hint : t.none(q))); // 7.63 (#517): a recipe is no stock
        if (q.length >= 2 && !/^\d{8,14}$/.test(digits)) {
          // 6.29 (#329): no dead end – put it away or onto the shopping list
          const add = button("", t.addIt(q), () => {
            this._closeDialog();
            this.openItemsDialog("pack", { rows: [{ content: q }] });
          });
          add.dataset.role = "search-add";
          const list = button("", t.listIt(q), async () => {
            list.disabled = true;
            if (await this.putOnList(q)) this._closeDialog();
            else list.disabled = false;
          });
          list.dataset.role = "search-list";
          const row = el("div", "buttons searchnone");
          row.append(add, list, this.alwaysButton(q)); // 7.63 (#517)
          parts.push(row);
        }
        // 7.53 (#507): hidden on purpose – but whoever may see the area should know that it was not searched
        if (q.length >= 2 && this.leisureShown && this.leisureShown()) {
          const look = button("link", t.leisure, () => {
            this._closeDialog();
            this.setView("containers");
            this.setScope("leisure");
            this._query = q; // 7.63 (#517): the word goes along
            this._sig = "";
            this._update();
          });
          look.dataset.role = "search-leisure";
          parts.push(look);
        }
      }
      results.replaceChildren(...parts);
      // 5.1 (#125): without a query the recently used products
      if (!q) {
        const recent = el("div", "recent");
        recent.dataset.role = "recent";
        results.prepend(recent);
        this._recentChips(recent);
      }
    };
    input.addEventListener("input", draw);
    input.addEventListener("keydown", (ev) => {
      if (ev.key !== "Enter") return;
      ev.preventDefault();
      const first = results.querySelector("button");
      if (first) first.click();
    });
    const close = button("cancel", t.close, () => this._closeDialog());
    const row = el("div", "buttons");
    row.append(close);
    form.replaceChildren(el("h2", "", t.title), this._clearable(input), results, row);
    this._submit = null;
    this._overlay.hidden = false;
    draw();
    setTimeout(() => input.focus(), 0);
    return input;
  };
}
