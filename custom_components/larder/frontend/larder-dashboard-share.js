/**
 * 7.52 (Block 137, #506): recipes out of Larder and back.
 *
 * - 📤 Share: a QR code and a link with the whole recipe in it (recipe_share.py), or as text (7.9, #400).
 * - A scanned QR code or an opened link lands in the usual recipe dialog, checked before saving (administrators).
 * - 📤 Export: all recipes, a cookbook or chosen ones as one file (recipe_export.py).
 */
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { button, field, isAdmin } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { recipes2Texts, recipeText } = await import(`./larder-dashboard-recipes2.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    asCode: "🔳 QR-Code und Link",
    asText: "📋 Text",
    ways: "Wie teilen?",
    scan: "Mit der Kamera scannen",
    qrAlt: (title) => `QR-Code: ${title}`,
    intro: "Das ganze Rezept steckt im Code und im Link – auch für Leute ohne Larder. Es wird nichts hochgeladen. Foto, Notizen, Sterne und Verlauf bleiben hier.",
    tooLong: "Dieses Rezept ist zu lang für einen QR-Code. Der Link enthält alles.",
    copyLink: "🔗 Link kopieren",
    sendLink: "Link senden …",
    linkLabel: "Link zum Rezept",
    failed: "Das ging gerade nicht.",
    adminOnly: "Rezepte übernehmen können nur Administratoren.",
    broken: "Das Rezept im Code oder Link ist unvollständig. Bitte den ganzen Link kopieren oder noch einmal scannen.",
    version: "Dieses Rezept kommt aus einer neueren Version von Larder. Bitte Larder aktualisieren.",
    exportLink: "📤 Rezepte exportieren",
    exportHint: "Alle, ein Kochbuch oder ausgewählte, mit Fotos – für eine andere App oder als Sicherung.",
    exportTitle: "📤 Rezepte exportieren",
    exportIntro: "Eine Zip-Datei im offenen Format schema.org. Mealie und Tandoor lesen sie als „Nextcloud Cookbook“, Larder unter „Rezepte importieren“.",
    exportWhat: "Was?",
    exportAll: (n) => `Alle Rezepte (${n})`,
    exportBook: (name) => `📚 ${name}`,
    exportChosen: "Ausgewählte …",
    exportPersonal: "Auch Notizen, Sterne und Verlauf",
    exportPersonalHint: "Für die eigene Sicherung. Im Verlauf stehen Namen – zum Weitergeben besser ausschalten.",
    exportGo: "Datei erstellen",
    exportSave: (n) => `⬇ ${n} ${n === 1 ? "Rezept" : "Rezepte"} speichern`,
    exportNone: "Bitte mindestens ein Rezept auswählen.",
    exportShort: "📤 Exportieren",
    close: "Schließen",
  },
  en: {
    asCode: "🔳 QR code and link",
    asText: "📋 Text",
    ways: "How to share?",
    scan: "Scan with the camera",
    qrAlt: (title) => `QR code: ${title}`,
    intro: "The whole recipe is in the code and in the link – also for people without Larder. Nothing is uploaded. Photo, notes, stars and history stay here.",
    tooLong: "This recipe is too long for a QR code. The link holds everything.",
    copyLink: "🔗 Copy link",
    sendLink: "Send link …",
    linkLabel: "Link to the recipe",
    failed: "That did not work just now.",
    adminOnly: "Only administrators can take over recipes.",
    broken: "The recipe in the code or link is incomplete. Please copy the whole link or scan again.",
    version: "This recipe comes from a newer version of Larder. Please update Larder.",
    exportLink: "📤 Export recipes",
    exportHint: "All, a cookbook or chosen ones, with photos – for another app or as a backup.",
    exportTitle: "📤 Export recipes",
    exportIntro: "A zip file in the open format schema.org. Mealie and Tandoor read it as “Nextcloud Cookbook”, Larder under “Import recipes”.",
    exportWhat: "What?",
    exportAll: (n) => `All recipes (${n})`,
    exportBook: (name) => `📚 ${name}`,
    exportChosen: "Chosen ones …",
    exportPersonal: "Also notes, stars and history",
    exportPersonalHint: "For your own backup. The history contains names – better switch it off when you pass the file on.",
    exportGo: "Create file",
    exportSave: (n) => `⬇ Save ${n} ${n === 1 ? "recipe" : "recipes"}`,
    exportNone: "Please choose at least one recipe.",
    exportShort: "📤 Export",
    close: "Close",
  },
  fr: {
    asCode: "🔳 QR code et lien",
    asText: "📋 Texte",
    ways: "Comment partager ?",
    scan: "Scanner avec l'appareil photo",
    qrAlt: (title) => `QR code : ${title}`,
    intro: "Toute la recette est dans le code et dans le lien – aussi pour ceux qui n'ont pas Larder. Rien n'est envoyé en ligne. Photo, notes, étoiles et historique restent ici.",
    tooLong: "Cette recette est trop longue pour un QR code. Le lien contient tout.",
    copyLink: "🔗 Copier le lien",
    sendLink: "Envoyer le lien …",
    linkLabel: "Lien vers la recette",
    failed: "Cela n'a pas fonctionné.",
    adminOnly: "Seuls les administrateurs peuvent reprendre des recettes.",
    broken: "La recette dans le code ou le lien est incomplète. Copiez le lien entier ou scannez à nouveau.",
    version: "Cette recette vient d'une version plus récente de Larder. Mettez Larder à jour.",
    exportLink: "📤 Exporter des recettes",
    exportHint: "Toutes, un livre ou une sélection, avec photos – pour une autre application ou comme sauvegarde.",
    exportTitle: "📤 Exporter des recettes",
    exportIntro: "Un fichier zip au format ouvert schema.org. Mealie et Tandoor le lisent comme « Nextcloud Cookbook », Larder sous « Importer des recettes ».",
    exportWhat: "Quoi ?",
    exportAll: (n) => `Toutes les recettes (${n})`,
    exportBook: (name) => `📚 ${name}`,
    exportChosen: "Une sélection …",
    exportPersonal: "Aussi notes, étoiles et historique",
    exportPersonalHint: "Pour votre sauvegarde. L'historique contient des noms – à désactiver pour donner le fichier.",
    exportGo: "Créer le fichier",
    exportSave: (n) => `⬇ Enregistrer ${n} ${n === 1 ? "recette" : "recettes"}`,
    exportNone: "Choisissez au moins une recette.",
    exportShort: "📤 Exporter",
    close: "Fermer",
  },
  nl: {
    asCode: "🔳 QR-code en link",
    asText: "📋 Tekst",
    ways: "Hoe delen?",
    scan: "Scan met de camera",
    qrAlt: (title) => `QR-code: ${title}`,
    intro: "Het hele recept zit in de code en in de link – ook voor mensen zonder Larder. Er wordt niets geüpload. Foto, notities, sterren en geschiedenis blijven hier.",
    tooLong: "Dit recept is te lang voor een QR-code. De link bevat alles.",
    copyLink: "🔗 Link kopiëren",
    sendLink: "Link versturen …",
    linkLabel: "Link naar het recept",
    failed: "Dat lukte niet.",
    adminOnly: "Alleen beheerders kunnen recepten overnemen.",
    broken: "Het recept in de code of link is onvolledig. Kopieer de hele link of scan opnieuw.",
    version: "Dit recept komt uit een nieuwere versie van Larder. Werk Larder bij.",
    exportLink: "📤 Recepten exporteren",
    exportHint: "Alles, een kookboek of een keuze, met foto's – voor een andere app of als back-up.",
    exportTitle: "📤 Recepten exporteren",
    exportIntro: "Een zipbestand in het open formaat schema.org. Mealie en Tandoor lezen het als “Nextcloud Cookbook”, Larder onder “Recepten importeren”.",
    exportWhat: "Wat?",
    exportAll: (n) => `Alle recepten (${n})`,
    exportBook: (name) => `📚 ${name}`,
    exportChosen: "Een keuze …",
    exportPersonal: "Ook notities, sterren en geschiedenis",
    exportPersonalHint: "Voor je eigen back-up. In de geschiedenis staan namen – zet het uit als je het bestand doorgeeft.",
    exportGo: "Bestand maken",
    exportSave: (n) => `⬇ ${n} ${n === 1 ? "recept" : "recepten"} opslaan`,
    exportNone: "Kies minstens één recept.",
    exportShort: "📤 Exporteren",
    close: "Sluiten",
  },
};

export function shareTexts(hass) {
  return pickLang(TEXT, hass);
}

const SHARE_LINK = /https?:\/\/[a-z0-9.-]+\/ha-larder\/r\/?(?:index\.html)?(?:\?[^#\s]*)?#[0-9][\w-]+/i;
export const SHARE_PAGE = "https://yan14.github.io/ha-larder/r/";

/** The share link in a scanned code or a pasted text. */
export function shareLinkIn(text) {
  const found = String(text || "").match(SHARE_LINK);
  return found ? found[0] : null;
}

export function installShare(Dashboard, { el, DOMAIN, saveOptions }) {
  const proto = Dashboard.prototype;

  // ----- 📤 share -----

  proto.openRecipeShare = async function openRecipeShare(recipe) {
    const hass = this._hass;
    const t = shareTexts(hass);
    const words = recipes2Texts(hass);
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const copy = async (text, area) => {
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = words.copied;
      } catch {
        area.hidden = false;
        area.select();
        status.textContent = words.copyFailed;
      }
    };
    const canSend = typeof navigator !== "undefined" && !!navigator.share;
    const send = async (data) => {
      try {
        await navigator.share(data);
      } catch {
        /* cancelled */
      }
    };
    // as text, as before
    const info = this._recipeInfo instanceof Map ? this._recipeInfo.get(this.recipeScaleKey(recipe.id)) : null;
    const text = recipeText(recipe, words, { lines: info && info.parts ? info.parts.map((p) => (p.open ? { ...p, line: p.open } : p)) : null, servings: (info && info.for) || null });
    const area = el("textarea");
    area.readOnly = true;
    area.rows = 14;
    area.value = text;
    area.dataset.f = "recipe-share-text";
    area.setAttribute("aria-label", words.shareTitle);
    const asText = el("div", "shareway");
    const textButtons = el("div", "actions");
    textButtons.append(button("", words.copy, () => copy(text, area), "recipe-share-copy"));
    if (canSend) textButtons.append(button("", words.send, () => send({ title: recipe.title, text }), "recipe-share-send"));
    asText.append(el("p", "hint", words.shareHint), area, textButtons);
    // as a QR code and a link
    const asCode = el("div", "shareway");
    asCode.dataset.role = "recipe-share-code";
    const picture = el("div", "shareqr");
    const linkArea = el("textarea");
    linkArea.readOnly = true;
    linkArea.rows = 3;
    linkArea.hidden = true;
    linkArea.dataset.f = "recipe-share-link";
    linkArea.setAttribute("aria-label", t.linkLabel);
    const linkButtons = el("div", "actions");
    asCode.append(picture, linkArea, linkButtons, el("p", "hint", t.intro));

    const tabs = el("div", "segment");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", t.ways);
    const show = (way, keep) => {
      asCode.hidden = way !== "code";
      asText.hidden = way !== "text";
      for (const b of tabs.children) {
        b.classList.toggle("on", b.dataset.way === way);
        b.setAttribute("aria-pressed", b.dataset.way === way ? "true" : "false");
      }
      status.textContent = "";
      if (keep && this._opts) {
        this._opts.shareWay = way;
        saveOptions(this._opts);
      }
    };
    for (const [way, label] of [["code", t.asCode], ["text", t.asText]]) {
      const b = button("", label, () => show(way, true), `recipe-share-as-${way}`);
      b.dataset.way = way;
      tabs.append(b);
    }
    show(this._opts && this._opts.shareWay === "text" ? "text" : "code");
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", words.close, () => this._closeDialog()));
    this._editing = null;
    this._submit = null;
    this._form.replaceChildren(el("h2", "", words.shareTitle), tabs, asCode, asText, status, buttons);
    this._overlay.hidden = false;
    let shared;
    try {
      shared = await hass.callWS({ type: `${DOMAIN}/recipe_share`, recipe_id: recipe.id, ...this.recipeScale(recipe) });
    } catch {
      picture.append(el("p", "hint", t.failed));
      return;
    }
    if (shared.qr) {
      const img = el("img");
      img.src = `data:image/svg+xml,${encodeURIComponent(shared.qr)}`;
      img.alt = t.qrAlt(recipe.title);
      img.dataset.role = "recipe-share-qr";
      picture.append(img, el("strong", "", recipe.title), el("span", "sub", t.scan));
    } else {
      const long = el("p", "", t.tooLong);
      long.dataset.role = "recipe-share-long";
      picture.append(long);
    }
    linkArea.value = shared.link;
    linkButtons.append(button("", t.copyLink, () => copy(shared.link, linkArea), "recipe-share-link-copy"));
    if (canSend) linkButtons.append(button("", t.sendLink, () => send({ title: recipe.title, url: shared.link }), "recipe-share-link-send"));
  };

  /** What went wrong with a shared recipe, in words – null for other errors. */
  proto.shareError = function shareError(err) {
    const t = shareTexts(this._hass);
    const code = String((err && err.code) || "");
    if (!code.startsWith("share_")) return null;
    return code === "share_version" ? t.version : t.broken;
  };

  /** A scanned code or `?share=` – true when it holds a recipe (it opens in the recipe dialog). */
  proto.openSharedRecipe = async function openSharedRecipe(text) {
    const link = shareLinkIn(text);
    if (!link) return false;
    const t = shareTexts(this._hass);
    if (!isAdmin(this._hass)) {
      this.showNotice(t.adminOnly);
      return true;
    }
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/recipe_from_url`, url: link });
      this._recipeTab = "recipes";
      this.setView("recipes");
      this.openRecipeDialog(res.recipe);
    } catch (err) {
      this.showNotice(this.shareError(err) || t.failed);
    }
    return true;
  };

  // ----- 📤 export -----

  proto.openRecipeExport = async function openRecipeExport(cookbook = null) {
    const hass = this._hass;
    const t = shareTexts(hass);
    if (!Array.isArray(this._recipes)) await this.loadRecipes();
    const recipes = this._recipes || [];
    const what = el("select");
    what.dataset.f = "export-what";
    for (const [value, label] of [["", t.exportAll(recipes.length)], ...(this._cookbooks || []).map((b) => [`book:${b.id}`, t.exportBook(b.name)]), ["chosen", t.exportChosen]]) {
      const option = el("option", "", label);
      option.value = value;
      what.append(option);
    }
    what.value = cookbook ? `book:${cookbook.id}` : "";
    const list = el("div", "checks exportlist");
    list.dataset.role = "export-list";
    for (const r of [...recipes].sort((a, b) => a.title.localeCompare(b.title))) {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.value = r.id;
      wrap.append(box, el("span", "", r.title));
      list.append(wrap);
    }
    const personalWrap = el("label", "check");
    const personal = el("input");
    personal.type = "checkbox";
    personal.dataset.f = "export-personal";
    personalWrap.append(personal, el("span", "", t.exportPersonal));
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const link = el("a", "pdf", "");
    link.dataset.role = "recipe-export-save";
    link.target = "_blank";
    link.rel = "noopener";
    link.hidden = true;
    const go = el("button", "submit", t.exportGo);
    go.type = "submit";
    const reset = () => {
      list.hidden = what.value !== "chosen";
      link.hidden = true;
      go.hidden = false;
      go.disabled = !recipes.length;
      status.textContent = "";
    };
    // everything is a backup, a part of it is mostly for somebody else
    personal.checked = !what.value;
    what.addEventListener("change", () => {
      personal.checked = !what.value;
      reset();
    });
    for (const node of [list, personal]) node.addEventListener("change", reset);
    reset();
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()), go);
    this._editing = null;
    this._submit = async () => {
      const ids = [...list.querySelectorAll("input:checked")].map((b) => b.value);
      if (what.value === "chosen" && !ids.length) {
        status.textContent = t.exportNone;
        return;
      }
      go.disabled = true;
      try {
        const res = await hass.callWS({
          type: `${DOMAIN}/recipe_export`, personal: personal.checked,
          ...(what.value === "chosen" ? { recipe_ids: ids } : what.value ? { cookbook: what.value.slice(5) } : {}),
        });
        link.href = hass.hassUrl ? hass.hassUrl(res.path) : res.path;
        link.textContent = t.exportSave(res.count);
        link.hidden = false;
        go.hidden = true;
      } catch {
        status.textContent = t.failed;
        go.disabled = false;
      }
    };
    this._form.replaceChildren(
      el("h2", "", t.exportTitle), el("p", "hint", t.exportIntro), field(t.exportWhat, what), list,
      personalWrap, el("p", "hint", t.exportPersonalHint), link, status, buttons,
    );
    this._overlay.hidden = false;
  };
}
