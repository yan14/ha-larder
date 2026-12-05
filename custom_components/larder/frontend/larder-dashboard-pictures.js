/**
 * Larder dashboard (6.24, #309): product pictures.
 *
 * Small pictures in the stock, the product view and the shopping list – from Open Food Facts or an own photo.
 * The own photo is made small here (about 320 px, JPEG) before it is uploaded. Nothing shows while the feature
 * *Product pictures* is switched off. `installPictures` attaches the methods to the dashboard class.
 */

const LANG_CACHE = new WeakMap();
function pickLang(table, hass) {
  const lang = String((hass && hass.language) || "en").toLowerCase().slice(0, 2);
  if (lang === "en" || !table[lang]) return table.en;
  if (lang === "de") return table.de;
  let byLang = LANG_CACHE.get(table);
  if (!byLang) LANG_CACHE.set(table, (byLang = {}));
  return byLang[lang] || (byLang[lang] = { ...table.en, ...table[lang] });
}

const TEXT = {
  de: { photo: "📷 Eigenes Foto", change: "📷 Foto ändern", remove: "Foto entfernen", saved: "📷 Foto gespeichert.", removed: "Foto entfernt.", failed: "Das Foto ließ sich nicht speichern." },
  en: { photo: "📷 Own photo", change: "📷 Change photo", remove: "Remove photo", saved: "📷 Photo saved.", removed: "Photo removed.", failed: "The photo could not be saved." },
  fr: { photo: "📷 Propre photo", change: "📷 Changer la photo", remove: "Retirer la photo", saved: "📷 Photo enregistrée.", removed: "Photo retirée.", failed: "La photo n'a pas pu être enregistrée." },
  nl: { photo: "📷 Eigen foto", change: "📷 Foto wijzigen", remove: "Foto verwijderen", saved: "📷 Foto opgeslagen.", removed: "Foto verwijderd.", failed: "De foto kon niet worden opgeslagen." },
};

export function pictureTexts(hass) {
  return pickLang(TEXT, hass);
}

/** A thumbnail as JPEG data URL: the longer side at most `size` px. */
export function shrinkPicture(file, size = 320) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, size / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
      canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("no picture"));
    };
    img.src = url;
  });
}

export function installPictures(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;

  proto.picturesOn = function picturesOn() {
    return !this.feature || this.feature("pictures");
  };

  /** A small picture, or null (no picture, or switched off). */
  proto._thumb = function _thumb(src, cls = "thumb") {
    if (!src || !this.picturesOn()) return null;
    const img = el("img", cls);
    img.src = src;
    img.alt = "";
    img.loading = "lazy";
    img.addEventListener("error", () => img.remove());
    return img;
  };

  /** Product view: the picture large, with own photo / change / remove. */
  proto._pictureBox = function _pictureBox(product, onChanged) {
    if (!product || !this.picturesOn()) return null;
    const hass = this._hass;
    const t = pictureTexts(hass);
    const box = el("div", "picturebox");
    box.dataset.role = "product-picture";
    const img = this._thumb(product.image, "productpic");
    if (img) box.append(img);
    const file = el("input");
    file.type = "file";
    file.accept = "image/*";
    file.hidden = true;
    file.dataset.role = "picture-file";
    const save = async (data) => {
      try {
        await hass.callWS({ type: `${DOMAIN}/product_picture`, content: product.name, data });
      } catch {
        this.showNotice(t.failed);
        return;
      }
      this.showNotice(data ? t.saved : t.removed);
      if (onChanged) onChanged();
    };
    file.addEventListener("change", async () => {
      const picked = file.files && file.files[0];
      file.value = "";
      if (!picked) return;
      let data;
      try {
        data = await shrinkPicture(picked);
      } catch {
        this.showNotice(t.failed);
        return;
      }
      await save(data);
    });
    const take = el("button", "link", product.own_image ? t.change : t.photo);
    take.type = "button";
    take.dataset.role = "picture-take";
    take.addEventListener("click", () => file.click());
    box.append(take, file);
    if (product.own_image) {
      const remove = el("button", "link", t.remove);
      remove.type = "button";
      remove.dataset.role = "picture-remove";
      remove.addEventListener("click", () => save(null));
      box.append(remove);
    }
    return box;
  };
}
