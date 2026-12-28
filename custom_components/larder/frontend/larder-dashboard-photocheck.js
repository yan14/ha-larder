/**
 * Larder dashboard (7.21, Block 107): check what the AI saw on a photo of the shopping before it is put away.
 *
 * #442 a list with ticks – nothing is booked before "Put away", #443 the photo above it with marks and zoom,
 * #444 what an unsure product could be and a barcode for its row, #445 remembered corrections, #446 the shopping list.
 * The photo stays in this browser tab (an object URL) and is gone when the dialog closes.
 * `installPhotoCheck` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { norm } = await import(`./larder-tools.js${new URL(import.meta.url).search}`); // 7.27

const TEXT = {
  de: {
    title: "📸 Vom Foto – bitte prüfen",
    hint: "Noch ist nichts eingeräumt. Häkchen, Name, Anzahl und MHD kannst du ändern.",
    hintMark: "Tippe auf 🔍, um das Produkt auf dem Foto zu sehen, oder auf eine Markierung im Foto.",
    book: (n) => `📥 ${n} ${n === 1 ? "Produkt" : "Produkte"} einräumen`,
    drop: "Verwerfen",
    name: "Name",
    count: "Anzahl",
    less: (n) => `Eins weniger: ${n}`,
    more: (n) => `Eins mehr: ${n}`,
    date: "MHD",
    take: (n) => `${n} einräumen`,
    unsure: "⚠️ unsicher",
    often: "schon öfter entfernt",
    corrected: (r) => `✎ aus eurer Korrektur (gelesen: ${r})`,
    maybe: "Vielleicht:",
    scan: "📷 Strichcode",
    scanned: "📷 per Strichcode",
    noCode: "Zu diesem Strichcode wurde nichts gefunden – bitte den Namen eintippen.",
    remove: (n) => `Kein Produkt, entfernen: ${n}`,
    listed: (e, name) => (e.toLowerCase() === name.toLowerCase() ? "🛒 auf der Einkaufsliste" : `🛒 auf der Einkaufsliste (${e})`),
    unlisted: "nicht auf der Einkaufsliste",
    twice: "auf mehreren Fotos – stimmt die Anzahl?",
    missing: (n) => `🛒 Noch auf der Liste, aber nicht auf dem Foto (${n})`,
    show: (n) => `Auf dem Foto zeigen: ${n}`,
    photo: (n) => `Foto ${n}`,
    zoomIn: "Vergrößern",
    zoomOut: "Verkleinern",
    partly: "Das konnte nicht alles eingeräumt werden – der Rest steht noch hier.",
    menu: "📸 Foto-Erkennung",
    setTitle: "📸 Foto-Erkennung",
    direct: "Sicher Erkanntes sofort einräumen, ohne vorher zu prüfen",
    directHint: "Gilt für alle im Haushalt. Ändern können es Administratoren.",
    memory: "Gemerkte Korrekturen",
    memoryHint: "Liest die KI wieder genau das Gleiche, nimmt Larder euren Namen.",
    memoryNone: "Noch keine. Larder merkt sich, wenn ihr beim Prüfen einen Namen ändert – beim Einkaufsfoto und beim Kassenbon.",
    ignored: "Meist kein Produkt",
    ignoredHint: "Mehrmals entfernt, deshalb nicht mehr angehakt.",
    forget: (n) => `Vergessen: ${n}`,
    forgetAll: "Alles vergessen",
    close: "Schließen",
    failed: "Das hat nicht geklappt.",
  },
  en: {
    title: "📸 From the photo – please check",
    hint: "Nothing is put away yet. You can change ticks, name, count and best-before date.",
    hintMark: "Tap 🔍 to see the product on the photo, or a mark in the photo.",
    book: (n) => `📥 Put away ${n} ${n === 1 ? "product" : "products"}`,
    drop: "Discard",
    name: "Name",
    count: "Count",
    less: (n) => `One less: ${n}`,
    more: (n) => `One more: ${n}`,
    date: "Best before",
    take: (n) => `Put away ${n}`,
    unsure: "⚠️ not sure",
    often: "removed several times before",
    corrected: (r) => `✎ from your correction (read: ${r})`,
    maybe: "Maybe:",
    scan: "📷 Barcode",
    scanned: "📷 by barcode",
    noCode: "Nothing was found for this barcode – please type the name.",
    remove: (n) => `Not a product, remove: ${n}`,
    listed: (e, name) => (e.toLowerCase() === name.toLowerCase() ? "🛒 on the shopping list" : `🛒 on the shopping list (${e})`),
    unlisted: "not on the shopping list",
    twice: "on several photos – is the count right?",
    missing: (n) => `🛒 Still on the list, but not on the photo (${n})`,
    show: (n) => `Show on the photo: ${n}`,
    photo: (n) => `Photo ${n}`,
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    partly: "Not everything could be put away – the rest is still here.",
    menu: "📸 Photo recognition",
    setTitle: "📸 Photo recognition",
    direct: "Put away right away what is recognised for sure, without checking first",
    directHint: "Applies to everyone in the household. Administrators can change it.",
    memory: "Remembered corrections",
    memoryHint: "When the AI reads exactly the same again, Larder uses your name.",
    memoryNone: "None yet. Larder remembers when you change a name while checking – for the photo of the shopping and the receipt.",
    ignored: "Mostly not a product",
    ignoredHint: "Removed several times, therefore no longer ticked.",
    forget: (n) => `Forget: ${n}`,
    forgetAll: "Forget everything",
    close: "Close",
    failed: "That did not work.",
  },
  fr: {
    title: "📸 D'après la photo – à vérifier",
    hint: "Rien n'est encore rangé. Coches, nom, nombre et date peuvent être changés.",
    hintMark: "Touche 🔍 pour voir le produit sur la photo, ou un repère sur la photo.",
    book: (n) => `📥 Ranger ${n} produit${n === 1 ? "" : "s"}`,
    drop: "Abandonner",
    name: "Nom",
    count: "Nombre",
    less: (n) => `Un de moins : ${n}`,
    more: (n) => `Un de plus : ${n}`,
    date: "À consommer avant",
    take: (n) => `Ranger ${n}`,
    unsure: "⚠️ pas sûr",
    often: "déjà retiré plusieurs fois",
    corrected: (r) => `✎ d'après ta correction (lu : ${r})`,
    maybe: "Peut-être :",
    scan: "📷 Code-barres",
    scanned: "📷 par code-barres",
    noCode: "Rien trouvé pour ce code-barres – tape le nom.",
    remove: (n) => `Pas un produit, retirer : ${n}`,
    listed: (e, name) => (e.toLowerCase() === name.toLowerCase() ? "🛒 sur la liste de courses" : `🛒 sur la liste de courses (${e})`),
    unlisted: "pas sur la liste de courses",
    twice: "sur plusieurs photos – le nombre est-il juste ?",
    missing: (n) => `🛒 Encore sur la liste, mais pas sur la photo (${n})`,
    show: (n) => `Montrer sur la photo : ${n}`,
    photo: (n) => `Photo ${n}`,
    zoomIn: "Agrandir",
    zoomOut: "Réduire",
    partly: "Tout n'a pas pu être rangé – le reste est encore ici.",
    menu: "📸 Reconnaissance de photos",
    setTitle: "📸 Reconnaissance de photos",
    direct: "Ranger tout de suite ce qui est reconnu avec certitude, sans vérifier",
    directHint: "Vaut pour tout le foyer. Les administrateurs peuvent le changer.",
    memory: "Corrections retenues",
    memoryHint: "Si l'IA relit exactement la même chose, Larder prend ton nom.",
    memoryNone: "Aucune. Larder retient quand tu changes un nom en vérifiant – photo des courses et ticket.",
    ignored: "Le plus souvent pas un produit",
    ignoredHint: "Retiré plusieurs fois, donc plus coché.",
    forget: (n) => `Oublier : ${n}`,
    forgetAll: "Tout oublier",
    close: "Fermer",
    failed: "Cela n'a pas marché.",
  },
  nl: {
    title: "📸 Van de foto – graag controleren",
    hint: "Er is nog niets opgeruimd. Vinkjes, naam, aantal en houdbaarheid kun je aanpassen.",
    hintMark: "Tik op 🔍 om het product op de foto te zien, of op een markering in de foto.",
    book: (n) => `📥 ${n} ${n === 1 ? "product" : "producten"} opruimen`,
    drop: "Weggooien",
    name: "Naam",
    count: "Aantal",
    less: (n) => `Eén minder: ${n}`,
    more: (n) => `Eén meer: ${n}`,
    date: "Houdbaar tot",
    take: (n) => `${n} opruimen`,
    unsure: "⚠️ onzeker",
    often: "al vaker verwijderd",
    corrected: (r) => `✎ uit jullie correctie (gelezen: ${r})`,
    maybe: "Misschien:",
    scan: "📷 Streepjescode",
    scanned: "📷 via streepjescode",
    noCode: "Niets gevonden bij deze streepjescode – typ de naam.",
    remove: (n) => `Geen product, verwijderen: ${n}`,
    listed: (e, name) => (e.toLowerCase() === name.toLowerCase() ? "🛒 op de boodschappenlijst" : `🛒 op de boodschappenlijst (${e})`),
    unlisted: "niet op de boodschappenlijst",
    twice: "op meerdere foto's – klopt het aantal?",
    missing: (n) => `🛒 Nog op de lijst, maar niet op de foto (${n})`,
    show: (n) => `Op de foto tonen: ${n}`,
    photo: (n) => `Foto ${n}`,
    zoomIn: "Vergroten",
    zoomOut: "Verkleinen",
    partly: "Niet alles kon worden opgeruimd – de rest staat nog hier.",
    menu: "📸 Fotoherkenning",
    setTitle: "📸 Fotoherkenning",
    direct: "Wat zeker herkend is meteen opruimen, zonder eerst te controleren",
    directHint: "Geldt voor iedereen in huis. Beheerders kunnen het wijzigen.",
    memory: "Onthouden correcties",
    memoryHint: "Leest de AI weer precies hetzelfde, dan neemt Larder jullie naam.",
    memoryNone: "Nog geen. Larder onthoudt het als jullie bij het controleren een naam wijzigen – bij de foto van de boodschappen en de kassabon.",
    ignored: "Meestal geen product",
    ignoredHint: "Meerdere keren verwijderd, daarom niet meer aangevinkt.",
    forget: (n) => `Vergeten: ${n}`,
    forgetAll: "Alles vergeten",
    close: "Sluiten",
    failed: "Dat lukte niet.",
  },
};

export function photoCheckTexts(hass) {
  return pickLang(TEXT, hass);
}


/** The entry of the shopping list a (renamed) product fulfils: the same name, or *Milch* for *Vollmilch*. */
export function listEntry(name, expected) {
  const me = norm(name);
  if (!me) return null;
  const hit = expected.find((e) => norm(e.name) === me) || expected.find((e) => norm(e.name).length >= 4 && !norm(e.name).includes(" ") && me.split(" ").some((w) => w.endsWith(norm(e.name))));
  return hit ? hit.name : null;
}

export function installPhotoCheck(Dashboard, { el, DOMAIN, isAdmin }) {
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

  /**
   * The part of the put-away dialog that waits for the check.
   * `book(rows)` puts the ticked rows away and returns the ones that failed; `changed()` runs when the list appears or goes.
   */
  proto.createPhotoCheck = function createPhotoCheck({ book, changed }) {
    const hass = this._hass;
    const t = photoCheckTexts(hass);
    const node = el("div", "photocheck");
    const photos = []; // { url, node, img, layer }
    let rows = [];
    let removed = [];
    let expected = [];
    let zoom = 1;
    let active = null;

    const free = () => {
      for (const p of photos) if (p.url && globalThis.URL && URL.revokeObjectURL) URL.revokeObjectURL(p.url);
      photos.length = 0;
    };
    const clear = () => {
      free();
      rows = [];
      removed = [];
      expected = [];
      zoom = 1;
      active = null;
      node.replaceChildren();
      changed();
    };

    const rowNode = (row) => node.querySelector(`.checkrow[data-id="${row.id}"]`);
    const mark = (row, from) => {
      active = row;
      for (const m of node.querySelectorAll(".photomark")) m.classList.toggle("on", m.dataset.id === row.id);
      for (const r of node.querySelectorAll(".checkrow")) r.classList.toggle("on", r.dataset.id === row.id);
      const spot = row.spots.find((s) => s.box) || row.spots[0];
      if (from === "photo") {
        const target = rowNode(row);
        if (target && target.scrollIntoView) target.scrollIntoView({ block: "center", behavior: "smooth" });
        return;
      }
      const p = spot && photos[spot.photo];
      if (!p) return;
      const strip = p.node.parentElement;
      if (strip) strip.scrollLeft = p.node.offsetLeft - strip.offsetLeft;
      if (spot.box) {
        const [l, top, r, b] = spot.box;
        p.node.scrollLeft = ((l + r) / 2000) * p.node.scrollWidth - p.node.clientWidth / 2;
        p.node.scrollTop = ((top + b) / 2000) * p.node.scrollHeight - p.node.clientHeight / 2;
      }
      if (node.scrollIntoView) node.scrollIntoView({ block: "start", behavior: "smooth" });
    };

    const photoStrip = () => {
      const shown = photos.filter((p) => p.url);
      if (!shown.length) return null;
      const box = el("div", "photostrip");
      const strip = el("div", "photos");
      photos.forEach((p, i) => {
        if (!p.url) return;
        const view = el("div", "photoview");
        const inner = el("div", "photoinner");
        inner.style.width = `${zoom * 100}%`;
        const img = el("img");
        img.src = p.url;
        img.alt = t.photo(i + 1);
        inner.append(img);
        for (const row of rows) {
          for (const s of row.spots) {
            if (s.photo !== i || !s.box) continue;
            const [l, top, r, b] = s.box;
            const m = button(`photomark${row === active ? " on" : ""}`, "", () => mark(row, "photo"), "photo-mark", row.name || t.name);
            m.dataset.id = row.id;
            Object.assign(m.style, { left: `${l / 10}%`, top: `${top / 10}%`, width: `${(r - l) / 10}%`, height: `${(b - top) / 10}%` });
            inner.append(m);
          }
        }
        view.append(inner);
        p.node = view;
        strip.append(view);
      });
      const zoomTo = (z) => {
        zoom = Math.max(1, Math.min(4, z));
        for (const n of node.querySelectorAll(".photoinner")) n.style.width = `${zoom * 100}%`;
        less.disabled = zoom <= 1;
        more.disabled = zoom >= 4;
      };
      const less = button("icon", "−", () => zoomTo(zoom - 1), "photo-zoom-out", t.zoomOut);
      const more = button("icon", "＋", () => zoomTo(zoom + 1), "photo-zoom-in", t.zoomIn);
      less.disabled = zoom <= 1;
      const tools = el("div", "phototools");
      tools.append(less, more);
      box.append(strip, tools);
      return box;
    };

    const why = (row) => {
      const parts = [];
      if (row.scanned) parts.push(t.scanned);
      else if (row.corrected && row.name === row.meant) parts.push(t.corrected(row.read));
      if (row.dropped) parts.push(t.often);
      else if (row.check) parts.push(t.unsure);
      if (row.listed) parts.push(t.listed(row.listed, row.name));
      else if (expected.length) parts.push(t.unlisted);
      if (new Set(row.spots.map((s) => s.photo)).size > 1) parts.push(t.twice);
      return parts.join(" · ");
    };

    const summary = () => {
      const n = rows.filter((r) => r.on && r.name.trim()).length;
      const go = node.querySelector('[data-role="photocheck-book"]');
      if (go) {
        go.textContent = t.book(n);
        go.disabled = !n;
      }
      const box = node.querySelector('[data-role="photocheck-missing"]');
      if (box) {
        const seen = new Set(rows.filter((r) => r.on && r.listed).map((r) => norm(r.listed)));
        const missing = expected.filter((e) => e.open && !seen.has(norm(e.name)));
        box.hidden = !missing.length;
        box.replaceChildren(el("summary", "", t.missing(missing.length)), el("p", "", missing.map((e) => e.name).join(", ")));
      }
    };

    const setName = (row, name, { typed = false } = {}) => {
      row.name = name;
      // a barcode read by the AI, or of a product Larder knows, belongs to the old name
      if (typed && row.code && !(row.scanned && !row.codeKnown)) {
        row.code = "";
        row.scanned = false;
      }
      row.listed = listEntry(name, expected);
    };

    const line = (row) => {
      const box = el("div", `checkrow${row.check && !row.on ? " unsure" : ""}${row === active ? " on" : ""}`);
      box.dataset.id = row.id;
      const tick = el("input");
      tick.type = "checkbox";
      tick.checked = row.on;
      tick.dataset.role = "check-on";
      tick.setAttribute("aria-label", t.take(row.name));
      tick.addEventListener("change", () => {
        row.on = tick.checked;
        summary();
      });
      const name = el("input");
      name.type = "text";
      name.maxLength = 120;
      name.value = row.name;
      name.dataset.role = "check-name";
      name.setAttribute("aria-label", t.name);
      const sub = el("div", "sub", why(row));
      const use = () => {
        tick.checked = row.on = true;
        name.value = row.name;
        sub.textContent = why(row);
        summary();
      };
      name.addEventListener("input", () => {
        setName(row, name.value.trim(), { typed: true });
        sub.textContent = why(row);
        summary();
      });
      name.addEventListener("change", () => {
        if (row.name && norm(row.name) !== norm(row.read)) use(); // named by hand: meant to be put away
      });
      name.addEventListener("keydown", (ev) => ev.key === "Enter" && ev.preventDefault());
      const head = el("div", "checkhead");
      head.append(tick, name);
      if (photos.length && row.spots.some((s) => photos[s.photo] && photos[s.photo].url)) head.append(button("icon", "🔍", () => mark(row, "row"), "check-show", t.show(row.name)));
      head.append(button("icon", "🗑", () => {
        removed.push(row);
        rows = rows.filter((r) => r !== row);
        if (rows.length) draw();
        else clear();
      }, "check-remove", t.remove(row.name)));

      const count = el("input");
      count.type = "number";
      count.min = "1";
      count.max = "99";
      count.inputMode = "numeric";
      count.value = String(row.count);
      count.dataset.role = "check-count";
      count.setAttribute("aria-label", t.count);
      const setCount = (n) => {
        row.count = Math.max(1, Math.min(99, n || 1));
        count.value = String(row.count);
      };
      count.addEventListener("change", () => setCount(parseInt(count.value, 10)));
      const stepper = el("span", "stepper");
      stepper.append(button("", "−", () => setCount(row.count - 1), "check-less", t.less(row.name)), count, button("", "＋", () => setCount(row.count + 1), "check-more", t.more(row.name)));
      const more = el("div", "checkmore");
      more.append(stepper);
      if (!row.household) {
        const date = el("input");
        date.type = "date";
        date.value = row.date;
        date.dataset.role = "check-date";
        date.setAttribute("aria-label", t.date);
        date.addEventListener("input", () => (row.date = date.value));
        const label = el("label", "checkdate", `${t.date} `);
        label.append(date);
        more.append(label);
        if (row.dateRead && !row.date) {
          const offer = this.dateSuggestion({ source: "photo", best_before: row.dateRead }, date);
          offer.querySelector("button").addEventListener("click", () => (row.date = date.value));
          more.append(offer);
        }
      }
      box.append(head, sub, more);
      const ideas = el("div", "checkideas");
      if (row.maybe.length) ideas.append(el("span", "sub", t.maybe));
      for (const idea of row.maybe) {
        ideas.append(button("", idea, () => {
          setName(row, idea, { typed: true });
          use();
        }, "check-maybe"));
      }
      if (row.check && this._classic._hasBarcodeScanner && this._classic._hasBarcodeScanner()) {
        ideas.append(button("", t.scan, () => this._classic.scanBarcodeRaw(async (code) => {
          let found = null;
          try {
            found = await hass.callWS({ type: `${DOMAIN}/stock_code`, code: String(code) });
          } catch {
            found = null;
          }
          const known = found && found.known;
          const label = (known && known.content) || (found && found.name);
          Object.assign(row, { code: (found && found.code) || String(code), scanned: true, codeKnown: !!known, household: known ? known.kind === "household" : !!(found && found.product_type && found.product_type !== "food") || row.household });
          if (label) setName(row, label);
          else sub.textContent = t.noCode;
          if (!label) return name.focus();
          return use();
        }), "check-scan"));
      }
      if (ideas.children.length) box.append(ideas);
      return box;
    };

    const draw = () => {
      if (!rows.length) return;
      const strip = photoStrip();
      const list = el("div", "checklist");
      for (const row of rows) list.append(line(row));
      const missing = el("details", "photomissing");
      missing.dataset.role = "photocheck-missing";
      const buttons = el("div", "buttons");
      const go = button("submit primary", "", async () => {
        const chosen = rows.filter((r) => r.on && r.name.trim());
        go.disabled = true;
        drop.disabled = true;
        const failed = await book(chosen);
        const done = chosen.filter((r) => !failed.includes(r));
        // only now: what was changed, removed, kept
        const learn = {
          corrections: done.filter((r) => r.read && norm(r.name) !== norm(r.read) && norm(r.name) !== norm(r.meant)).map((r) => ({ read: r.read, meant: r.name })),
          dropped: failed.length ? [] : removed.map((r) => r.read).filter(Boolean),
          kept: done.filter((r) => r.dropped).map((r) => r.read),
        };
        if (learn.corrections.length || learn.dropped.length || learn.kept.length) hass.callWS({ type: `${DOMAIN}/photo_learn`, ...learn }).catch(() => {});
        if (!failed.length) {
          clear();
          return;
        }
        rows = rows.filter((r) => !done.includes(r));
        draw();
      }, "photocheck-book");
      const drop = button("cancel", t.drop, clear, "photocheck-drop");
      buttons.append(drop, go);
      node.replaceChildren(el("h3", "", t.title), el("p", "hint", strip ? `${t.hint} ${t.hintMark}` : t.hint), ...(strip ? [strip] : []), list, missing, buttons);
      summary();
    };

    /** One photo with what the AI read on it. */
    const add = (file, data) => {
      const index = photos.length;
      let url = null;
      try {
        url = file && globalThis.URL && URL.createObjectURL ? URL.createObjectURL(file) : null;
      } catch {
        url = null;
      }
      photos.push({ url });
      expected = data.expected || expected;
      for (const item of data.items || []) {
        const spots = (item.boxes && item.boxes.length ? item.boxes : [null]).map((box) => ({ photo: index, box }));
        const same = rows.find((r) => norm(r.name) === norm(item.name) && !r.check === !item.check);
        if (same) {
          same.count = Math.min(99, same.count + item.count);
          same.spots.push(...spots);
          if (item.best_before && (!same.dateRead || item.best_before < same.dateRead)) same.dateRead = item.best_before;
          continue;
        }
        rows.push({
          id: `${index}-${rows.length}-${Math.random().toString(36).slice(2, 7)}`,
          read: item.read || item.name,
          meant: item.corrected ? item.name : null,
          name: item.name,
          count: item.count || 1,
          household: !!item.household,
          on: !item.check,
          check: !!item.check,
          corrected: !!item.corrected,
          dropped: !!item.dropped,
          maybe: item.maybe || [],
          code: item.barcode && !item.check && !item.corrected ? item.barcode : "",
          listed: item.listed || null,
          dateRead: item.best_before || null,
          date: "",
          spots,
        });
      }
      // to look at first: what is not sure
      rows.sort((a, b) => Number(b.check) - Number(a.check));
      draw();
      changed();
    };
    return { node, add, clear, free, open: () => rows.length > 0, rows: () => rows, texts: t };
  };

  proto.correctedText = function correctedText(read) {
    return photoCheckTexts(this._hass).corrected(read);
  };

  /** More → 📸 Photo recognition: check first or not, remembered corrections. */
  proto.openPhotoMemory = async function openPhotoMemory() {
    const hass = this._hass;
    const t = photoCheckTexts(hass);
    let data;
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const root = el("div");
    const call = async (msg) => {
      try {
        data = await hass.callWS(msg);
        status.textContent = "";
      } catch {
        status.textContent = t.failed;
      }
      if (data) draw();
    };
    const row = (label, forget, name) => {
      const r = el("div", "boughtrow");
      r.append(el("span", "name", label), button("strike", "✕", forget, "photo-forget", t.forget(name)));
      return r;
    };
    const draw = () => {
      const direct = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.checked = !!data.direct;
      box.disabled = !isAdmin(hass);
      box.dataset.role = "photo-direct";
      box.addEventListener("change", () => call({ type: `${DOMAIN}/photo_direct`, on: box.checked }));
      direct.append(box, el("span", "", t.direct));
      const parts = [direct, el("p", "hint", t.directHint), el("h3", "", t.memory)];
      const list = data.corrections || [];
      parts.push(el("p", "hint", list.length ? t.memoryHint : t.memoryNone));
      for (const c of list) {
        parts.push(row(`${c.source === "receipt" ? "🧾" : "📸"} ${c.read} → ${c.meant}`, () => call({ type: `${DOMAIN}/photo_forget`, read: c.read, source: c.source || "photo" }), c.read));
      }
      if ((data.dropped || []).length) {
        parts.push(el("h3", "", t.ignored), el("p", "hint", t.ignoredHint));
        for (const d of data.dropped) parts.push(row(`${d.read} (${d.n}×)`, () => call({ type: `${DOMAIN}/photo_forget`, read: d.read, source: "photo" }), d.read));
      }
      if (list.length + (data.dropped || []).length > 1) parts.push(button("link", t.forgetAll, () => call({ type: `${DOMAIN}/photo_forget` }), "photo-forget-all"));
      root.replaceChildren(...parts);
    };
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    this._form.replaceChildren(el("h2", "", t.setTitle), root, status, buttons);
    this._submit = null;
    this._overlay.hidden = false;
    await call({ type: `${DOMAIN}/photo_check` });
  };
}
