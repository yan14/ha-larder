/**
 * Larder dashboard (6.20, Block 59): shopping together and quick access.
 *
 * #247 templates (Barbecue, Pizza night) – one tap puts them onto the list; #248 "I am going shopping" tells the
 * household (event for the blueprint); #303 quick access – links that open put away, take out or add right away
 * (Companion app widget/tile, iOS Shortcut) and NFC tags as shortcuts.
 * `installTogether` attaches the methods to the dashboard class.
 */

const { button } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    going: "📣 Ich gehe einkaufen",
    goingDone: (store) => `📣 Dem Haushalt gesagt${store ? ` (${store})` : ""} – Neues erscheint hier sofort.`,
    goingFailed: "Konnte den Haushalt nicht benachrichtigen.",
    finish: "🏁 Einkauf fertig",
    finishDone: (count, total) => `🏁 Einkauf fertig: ${count} ${count === 1 ? "Eintrag" : "Einträge"}${total ? ` · ca. ${total}` : ""}.`,
    templatesLabel: "Vorlagen:",
    templatesMenu: "📋 Vorlagen",
    templatesTitle: "📋 Einkaufsvorlagen",
    templatesIntro: "Feste Sets wie „Grillen“ oder „Pizza-Abend“ – ein Tipp setzt alles auf die Liste, nur was noch nicht drauf steht.",
    templatesNone: "Noch keine Vorlage.",
    templateNew: "＋ Neue Vorlage",
    templateName: "Name (z. B. Grillen)",
    templateItems: "Einträge – einer pro Zeile",
    templateFromList: "Offene Einträge übernehmen",
    templateSave: "Speichern",
    templateEdit: "✏️",
    templateDelete: "🗑",
    templateApply: "Auf die Liste",
    templateFailed: "Speichern fehlgeschlagen – Name und mindestens ein Eintrag nötig.",
    applied: (r) => `📋 ${r.name}: ${r.added.length} auf die Liste${r.already.length ? `, ${r.already.length} standen schon drauf` : ""}.`,
    cancel: "Abbrechen",
    close: "Schließen",
    quickMenu: "📲 Widget, Kurzbefehl, NFC",
    quickTitle: "📲 Widget, Kurzbefehl, NFC",
    quickIntro: "Diese Links öffnen Larder direkt im richtigen Schritt – für ein Widget oder eine Kachel der Home-Assistant-App, einen Kurzbefehl auf dem iPhone oder ein Lesezeichen.",
    quickPutaway: "📥 Einräumen (Kamera startet)",
    quickTake: "📷 Scannen und entnehmen",
    quickAdd: "✍️ Von Hand hinzufügen",
    quickShopping: "🛒 Einkaufen",
    quickApp: "In der App (iOS-Kurzbefehl „URL öffnen“):",
    quickWeb: "Im Browser / Android-Widget:",
    copy: "Kopieren",
    copied: "✓ Kopiert",
    quickNfc: "NFC-Tag als Kurzbefehl: einen neuen Tag scannen – Larder fragt, was er ist – und „📲 Als Kurzbefehl“ wählen.",
    quickTags: "Tags mit Kurzbefehl",
    quickRemove: "Entfernen",
    quickHelp: "Anleitung",
    shortcutTitle: "📲 Als Kurzbefehl",
    shortcutHint: "Der Tag öffnet auf dem Handy, das ihn scannt, direkt:",
    shortcutDone: (label) => `📲 Tag öffnet jetzt: ${label}`,
    takeNoScanner: "Der Scanner geht nur in der Home-Assistant-App – hier die Suche.",
  },
  en: {
    going: "📣 I am going shopping",
    goingDone: (store) => `📣 Told the household${store ? ` (${store})` : ""} – new items show up here right away.`,
    goingFailed: "Could not notify the household.",
    finish: "🏁 Shopping done",
    finishDone: (count, total) => `🏁 Shopping done: ${count} ${count === 1 ? "item" : "items"}${total ? ` · about ${total}` : ""}.`,
    templatesLabel: "Templates:",
    templatesMenu: "📋 Templates",
    templatesTitle: "📋 Shopping templates",
    templatesIntro: "Fixed sets like “Barbecue” or “Pizza night” – one tap puts all of them onto the list, only what is not on it yet.",
    templatesNone: "No template yet.",
    templateNew: "＋ New template",
    templateName: "Name (e.g. Barbecue)",
    templateItems: "Items – one per line",
    templateFromList: "Take the open items",
    templateSave: "Save",
    templateEdit: "✏️",
    templateDelete: "🗑",
    templateApply: "Onto the list",
    templateFailed: "Saving failed – a name and at least one item are needed.",
    applied: (r) => `📋 ${r.name}: ${r.added.length} onto the list${r.already.length ? `, ${r.already.length} were on it already` : ""}.`,
    cancel: "Cancel",
    close: "Close",
    quickMenu: "📲 Widget, shortcut, NFC",
    quickTitle: "📲 Widget, shortcut, NFC",
    quickIntro: "These links open Larder right at the step – for a widget or tile of the Home Assistant app, an iPhone Shortcut or a bookmark.",
    quickPutaway: "📥 Put away (camera starts)",
    quickTake: "📷 Scan and take out",
    quickAdd: "✍️ Add by hand",
    quickShopping: "🛒 Shopping",
    quickApp: "In the app (iOS Shortcut “Open URL”):",
    quickWeb: "In the browser / Android widget:",
    copy: "Copy",
    copied: "✓ Copied",
    quickNfc: "An NFC tag as a shortcut: scan a new tag – Larder asks what it is – and choose “📲 As a shortcut”.",
    quickTags: "Tags with a shortcut",
    quickRemove: "Remove",
    quickHelp: "How to",
    shortcutTitle: "📲 As a shortcut",
    shortcutHint: "On the phone that scans it, the tag opens right away:",
    shortcutDone: (label) => `📲 The tag now opens: ${label}`,
    takeNoScanner: "The scanner only works in the Home Assistant app – here is the search.",
  },
  fr: {
    going: "📣 Je vais faire les courses",
    goingDone: (store) => `📣 Le foyer est prévenu${store ? ` (${store})` : ""} – les nouveaux articles apparaissent ici tout de suite.`,
    goingFailed: "Impossible de prévenir le foyer.",
    finish: "🏁 Courses terminées",
    finishDone: (count, total) => `🏁 Courses terminées : ${count} ${count === 1 ? "article" : "articles"}${total ? ` · env. ${total}` : ""}.`,
    templatesLabel: "Modèles :",
    templatesMenu: "📋 Modèles",
    templatesTitle: "📋 Modèles de courses",
    templatesIntro: "Des ensembles fixes comme « Barbecue » ou « Soirée pizza » – un appui met tout sur la liste, seulement ce qui n'y est pas encore.",
    templatesNone: "Aucun modèle pour l'instant.",
    templateNew: "＋ Nouveau modèle",
    templateName: "Nom (p. ex. Barbecue)",
    templateItems: "Articles – un par ligne",
    templateFromList: "Reprendre les articles ouverts",
    templateSave: "Enregistrer",
    templateEdit: "✏️",
    templateDelete: "🗑",
    templateApply: "Sur la liste",
    templateFailed: "Échec – il faut un nom et au moins un article.",
    applied: (r) => `📋 ${r.name} : ${r.added.length} sur la liste${r.already.length ? `, ${r.already.length} y étaient déjà` : ""}.`,
    cancel: "Annuler",
    close: "Fermer",
    quickMenu: "📲 Widget, raccourci, NFC",
    quickTitle: "📲 Widget, raccourci, NFC",
    quickIntro: "Ces liens ouvrent Larder directement à la bonne étape – pour un widget ou une tuile de l'app Home Assistant, un raccourci iPhone ou un favori.",
    quickPutaway: "📥 Ranger (la caméra démarre)",
    quickTake: "📷 Scanner et retirer",
    quickAdd: "✍️ Ajouter à la main",
    quickShopping: "🛒 Courses",
    quickApp: "Dans l'app (raccourci iOS « Ouvrir l'URL ») :",
    quickWeb: "Dans le navigateur / widget Android :",
    copy: "Copier",
    copied: "✓ Copié",
    quickNfc: "Un tag NFC comme raccourci : scannez un nouveau tag – Larder demande ce que c'est – et choisissez « 📲 Comme raccourci ».",
    quickTags: "Tags avec raccourci",
    quickRemove: "Retirer",
    quickHelp: "Mode d'emploi",
    shortcutTitle: "📲 Comme raccourci",
    shortcutHint: "Sur le téléphone qui le scanne, le tag ouvre directement :",
    shortcutDone: (label) => `📲 Le tag ouvre maintenant : ${label}`,
    takeNoScanner: "Le scanner ne fonctionne que dans l'app Home Assistant – voici la recherche.",
  },
  nl: {
    going: "📣 Ik ga boodschappen doen",
    goingDone: (store) => `📣 Het huishouden weet het${store ? ` (${store})` : ""} – nieuwe items verschijnen hier meteen.`,
    goingFailed: "Kon het huishouden niet laten weten.",
    finish: "🏁 Boodschappen klaar",
    finishDone: (count, total) => `🏁 Boodschappen klaar: ${count} ${count === 1 ? "artikel" : "artikelen"}${total ? ` · ca. ${total}` : ""}.`,
    templatesLabel: "Sjablonen:",
    templatesMenu: "📋 Sjablonen",
    templatesTitle: "📋 Boodschappensjablonen",
    templatesIntro: "Vaste sets zoals „Barbecue” of „Pizza-avond” – één tik zet alles op de lijst, alleen wat er nog niet op staat.",
    templatesNone: "Nog geen sjabloon.",
    templateNew: "＋ Nieuw sjabloon",
    templateName: "Naam (bijv. Barbecue)",
    templateItems: "Items – één per regel",
    templateFromList: "Open items overnemen",
    templateSave: "Opslaan",
    templateEdit: "✏️",
    templateDelete: "🗑",
    templateApply: "Op de lijst",
    templateFailed: "Opslaan mislukt – een naam en minstens één item nodig.",
    applied: (r) => `📋 ${r.name}: ${r.added.length} op de lijst${r.already.length ? `, ${r.already.length} stonden er al op` : ""}.`,
    cancel: "Annuleren",
    close: "Sluiten",
    quickMenu: "📲 Widget, snelkoppeling, NFC",
    quickTitle: "📲 Widget, snelkoppeling, NFC",
    quickIntro: "Deze links openen Larder meteen bij de juiste stap – voor een widget of tegel van de Home Assistant-app, een iPhone-opdracht of een bladwijzer.",
    quickPutaway: "📥 Opbergen (camera start)",
    quickTake: "📷 Scannen en uitnemen",
    quickAdd: "✍️ Met de hand toevoegen",
    quickShopping: "🛒 Boodschappen",
    quickApp: "In de app (iOS-opdracht „Open URL”):",
    quickWeb: "In de browser / Android-widget:",
    copy: "Kopiëren",
    copied: "✓ Gekopieerd",
    quickNfc: "Een NFC-tag als snelkoppeling: scan een nieuwe tag – Larder vraagt wat het is – en kies „📲 Als snelkoppeling”.",
    quickTags: "Tags met snelkoppeling",
    quickRemove: "Verwijderen",
    quickHelp: "Uitleg",
    shortcutTitle: "📲 Als snelkoppeling",
    shortcutHint: "Op de telefoon die hem scant, opent de tag meteen:",
    shortcutDone: (label) => `📲 De tag opent nu: ${label}`,
    takeNoScanner: "De scanner werkt alleen in de Home Assistant-app – hier is het zoeken.",
  },
};

export function togetherTexts(hass) {
  return pickLang(TEXT, hass);
}

/** #303: what a quick-access link opens – the same keys as the shortcut tags (nfc.py SHORTCUTS). */
export const QUICK = [
  ["putaway", "?scan=putaway", "quickPutaway"],
  ["take", "?scan=take", "quickTake"],
  ["add", "?scan=add", "quickAdd"],
  ["shopping", "?view=shopping", "quickShopping"],
];

export function installTogether(Dashboard, { viewTexts, el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const docs = (lang) => `https://github.com/yan14/ha-larder/blob/main/docs/${lang === "de" ? "de/gut-zu-wissen.md#schnellzugriff" : "en/good-to-know.md#quick-access"}`;

  /** #303: `?scan=putaway|take|add` – called from _handleViewParam. */
  proto.openQuickParam = function openQuickParam(what) {
    if (what === "putaway") {
      if (this.openPutAway) this.openPutAway();
    } else if (what === "take") {
      if (this._hasQrScanner && this._hasQrScanner()) this.scanOne();
      else {
        if (this.showNotice) this.showNotice(togetherTexts(this._hass).takeNoScanner);
        if (this.openSearch) this.openSearch();
      }
    } else if (what === "add") {
      if (this.openAddMenu) this.openAddMenu();
    }
  };

  // ---------- #247 templates, #248 going shopping: on the Shopping page ----------

  proto.loadTemplates = async function loadTemplates() {
    try {
      this._shopTemplates = ((await this._hass.callWS({ type: `${DOMAIN}/shopping_templates` })) || {}).templates || [];
    } catch {
      this._shopTemplates = [];
    }
    return this._shopTemplates;
  };

  proto.applyTemplate = async function applyTemplate(tpl) {
    const t = togetherTexts(this._hass);
    let res;
    try {
      res = await this._hass.callWS({ type: `${DOMAIN}/shopping_template_apply`, key: tpl.key });
    } catch (err) {
      this.showNotice((err && err.message) || t.templateFailed);
      return;
    }
    this.showNotice(t.applied(res));
    if (this.loadShopping) await this.loadShopping({ keep: true });
  };

  /** The row below the store chips: 📣 I am going shopping and the templates as chips. */
  proto._togetherBar = function _togetherBar(data) {
    const t = togetherTexts(this._hass);
    const bar = el("div", "togetherbar");
    bar.dataset.role = "shop-together";
    // 7.54 (#508): it stays visible that the others know
    const on = !!this._shopGoing && Date.now() - this._shopGoing < 3 * 3600 * 1000;
    const going = button(`chip going${on ? " on" : ""}`, on ? viewTexts(this._hass).goingOn : t.going, async () => {
      going.disabled = true;
      try {
        await this._hass.callWS({ type: `${DOMAIN}/shopping_started`, ...(data && data.store ? { store: data.store } : {}) });
        this.showNotice(t.goingDone(data && data.store));
        this._shopGoing = Date.now();
        this._sig = "";
        this._update();
      } catch {
        this.showNotice(t.goingFailed);
      }
      going.disabled = false;
    });
    going.dataset.role = "shop-going";
    going.setAttribute("aria-pressed", String(on));
    bar.append(going);
    const templates = this._shopTemplates || [];
    if (templates.length) {
      bar.append(el("span", "lbl", t.templatesLabel));
      for (const tpl of templates) {
        const chip = button("chip", `📋 ${tpl.name}`, () => this.applyTemplate(tpl));
        chip.dataset.role = "shop-template";
        chip.title = tpl.items.join(", ");
        bar.append(chip);
      }
    }
    return bar;
  };

  /** 7.17 (#414): "Shopping done" once something is ticked off – the event for automations, then a fresh list. */
  proto.shopFinishButton = function shopFinishButton(data, packsOf) {
    const t = togetherTexts(this._hass);
    const done = this._shopDone || {};
    const items = ((data && data.items) || []).filter((i) => done[i.uid] && !done[i.uid].busy);
    const count = items.length + (this._shopExtra || []).length;
    if (!count) return null;
    const total = Math.round(items.reduce((sum, i) => sum + (i.price ? i.price * packsOf(i) : 0), (this._shopExtra || []).reduce((sum, x) => sum + (x.price || 0) * (x.packs || 1), 0)) * 100) / 100;
    const finish = button("", t.finish, async () => {
      finish.disabled = true;
      try {
        await this._hass.callWS({ type: `${DOMAIN}/shopping_done`, count, ...(total ? { total } : {}), ...(data.store ? { store: data.store } : {}) });
      } catch {
        this.showNotice(t.goingFailed);
        finish.disabled = false;
        return;
      }
      const money = total ? new Intl.NumberFormat(this._hass.language || "de", { style: "currency", currency: "EUR" }).format(total) : null;
      this._shopGoing = 0;
      this.showNotice(t.finishDone(count, money));
      await this.loadShopping();
    });
    finish.dataset.role = "shop-finish";
    return finish;
  };

  proto.openTemplates = async function openTemplates() {
    const t = togetherTexts(this._hass);
    const templates = await this.loadTemplates();
    const list = el("div", "templatelist");
    if (!templates.length) list.append(el("p", "hint", t.templatesNone));
    for (const tpl of templates) {
      const row = el("div", "templaterow");
      row.dataset.key = tpl.key;
      const name = el("span", "name");
      name.append(el("span", "", tpl.name), el("span", "sub", tpl.items.join(", ")));
      const apply = button("", t.templateApply, () => {
        this._closeDialog();
        this.applyTemplate(tpl);
      });
      apply.dataset.role = "template-apply";
      const edit = button("", t.templateEdit, () => this.openTemplateEdit(tpl));
      edit.dataset.role = "template-edit";
      edit.setAttribute("aria-label", tpl.name);
      const del = button("", t.templateDelete, async () => {
        await this._hass.callWS({ type: `${DOMAIN}/shopping_template_delete`, key: tpl.key }).catch(() => {});
        await this.openTemplates();
        this._sig = "";
        this._update();
      });
      del.dataset.role = "template-delete";
      del.setAttribute("aria-label", tpl.name);
      row.append(name, apply, edit, del);
      list.append(row);
    }
    const add = button("", t.templateNew, () => this.openTemplateEdit(null));
    add.dataset.role = "template-new";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()), add);
    this._form.replaceChildren(el("h2", "", t.templatesTitle), el("p", "hint", t.templatesIntro), list, buttons);
    this._submit = null;
    this._overlay.hidden = false;
  };

  proto.openTemplateEdit = function openTemplateEdit(tpl) {
    const t = togetherTexts(this._hass);
    const nameWrap = el("label", "field");
    const name = el("input");
    name.type = "text";
    name.maxLength = 60;
    name.value = tpl ? tpl.name : "";
    name.dataset.f = "template-name";
    nameWrap.append(el("span", "", t.templateName), name);
    const itemsWrap = el("label", "field");
    const items = el("textarea");
    items.rows = 8;
    items.value = tpl ? tpl.items.join("\n") : "";
    items.dataset.f = "template-items";
    itemsWrap.append(el("span", "", t.templateItems), items);
    const open = ((this._shopping && this._shopping.items) || []).map((i) => String(i.summary || "").split(" (")[0]).filter(Boolean);
    const parts = [el("h2", "", t.templatesTitle), nameWrap, itemsWrap];
    if (open.length) {
      const take = button("link", t.templateFromList, () => {
        const have = new Set(items.value.split("\n").map((x) => x.trim()).filter(Boolean));
        items.value = [...have, ...open.filter((x) => !have.has(x))].join("\n");
      });
      take.dataset.role = "template-from-list";
      parts.push(take);
    }
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const save = button("submit", t.templateSave, async () => {
      const lines = items.value.split("\n").map((x) => x.trim()).filter(Boolean);
      try {
        await this._hass.callWS({ type: `${DOMAIN}/shopping_template_save`, name: name.value.trim(), items: lines, ...(tpl ? { key: tpl.key } : {}) });
      } catch {
        error.textContent = t.templateFailed;
        return;
      }
      await this.openTemplates();
      this._sig = "";
      this._update();
    });
    save.dataset.role = "template-save";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.cancel, () => this.openTemplates()), save);
    parts.push(error, buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  };

  // ---------- #303 quick access ----------

  proto.openQuickAccess = async function openQuickAccess() {
    const hass = this._hass;
    const t = togetherTexts(hass);
    const origin = (window.location && window.location.origin) || "";
    const copyButton = (text) => {
      const b = button("chip", t.copy, async () => {
        try {
          await navigator.clipboard.writeText(text);
          b.textContent = t.copied;
        } catch {
          /* select it instead */
        }
      });
      b.dataset.role = "quick-copy";
      return b;
    };
    const line = (text) => {
      const row = el("div", "quickline");
      const code = el("code", "", text);
      row.append(code, copyButton(text));
      return row;
    };
    const list = el("div", "quicklist");
    for (const [key, query, label] of QUICK) {
      const box = el("div", "quickitem");
      box.dataset.quick = key;
      box.append(el("h3", "", t[label]), el("p", "sub", t.quickApp), line(`homeassistant://navigate/larder${query}`), el("p", "sub", t.quickWeb), line(`${origin}/larder${query}`));
      list.append(box);
    }
    const parts = [el("h2", "", t.quickTitle), el("p", "hint", t.quickIntro), list, el("p", "note", t.quickNfc)];
    let shortcuts = {};
    try {
      shortcuts = ((await hass.callWS({ type: `${DOMAIN}/tag_shortcuts` })) || {}).shortcuts || {};
    } catch {
      shortcuts = {};
    }
    if (Object.keys(shortcuts).length) {
      const tags = el("div", "quicktags");
      tags.append(el("h3", "", t.quickTags));
      for (const [tag, action] of Object.entries(shortcuts)) {
        const label = (QUICK.find(([k]) => k === action) || [])[2];
        const row = el("div", "quickline");
        row.append(el("span", "", `🏷 ${tag} → ${label ? t[label] : action}`));
        if (isAdmin(hass)) {
          const remove = button("chip", t.quickRemove, async () => {
            await hass.callWS({ type: `${DOMAIN}/tag_shortcut`, tag_id: tag, action: null }).catch(() => {});
            this.openQuickAccess();
          });
          remove.dataset.role = "quick-tag-remove";
          row.append(remove);
        }
        tags.append(row);
      }
      parts.push(tags);
    }
    const help = el("a", "link", t.quickHelp);
    help.href = docs(String(hass.language || "en").slice(0, 2));
    help.target = "_blank";
    help.rel = "noopener";
    const buttons = el("div", "buttons");
    buttons.append(help, button("cancel", t.close, () => this._closeDialog()));
    parts.push(buttons);
    this._form.replaceChildren(...parts);
    this._submit = null;
    this._overlay.hidden = false;
  };

  /** For the "new tag" dialog: make the tag a shortcut. */
  proto._shortcutChoices = function _shortcutChoices(tagId) {
    const t = togetherTexts(this._hass);
    const box = el("div", "shortcutchoices");
    box.append(el("h3", "", t.shortcutTitle), el("p", "hint", t.shortcutHint));
    const row = el("div", "buttons");
    for (const [key, , label] of QUICK) {
      const b = button("outline", t[label], async () => {
        try {
          await this._hass.callWS({ type: `${DOMAIN}/tag_shortcut`, tag_id: tagId, action: key });
        } catch {
          return;
        }
        this._closeDialog();
        this.showNotice(t.shortcutDone(t[label]));
      });
      b.dataset.role = `assign-shortcut-${key}`;
      row.append(b);
    }
    box.append(row);
    return box;
  };
}
