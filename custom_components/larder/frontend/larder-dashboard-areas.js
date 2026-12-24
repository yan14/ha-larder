/**
 * 7.28 (#481): managing areas, their kind of storage and their scope – split off from larder-dashboard.js, unchanged.
 */
const { addMethods } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);

export function installAreas(Dashboard, deps) {
  const { DOMAIN, STORAGE_ICONS, el, isAdmin, isLarderLabel, isScopeLabel, leisureInfo, texts } = deps;
  addMethods(Dashboard, class {
  // ----- Managing areas -----

  setAreaEdit(on) {
    this._areaEdit = !!on && isAdmin(this._hass);
    if (this._areaEdit) {
      this._loadLabels();
      this.loadScopes();
      this.loadAreaStorage();
    }
    this._update();
  }

  /** Load all labels of Home Assistant (for the storage kind and display when editing). */
  async _loadLabels() {
    const hass = this._hass;
    try {
      const labels = await hass.callWS({ type: "config/label_registry/list" });
      this._labels = Array.isArray(labels) ? labels : [];
    } catch {
      this._labels = [];
    }
    this._labelNames = this._labels.filter(isLarderLabel).map((l) => [l.label_id, l.name]);
    this._update();
    return this._labels;
  }

  /** "Larder: Freezer" → "Freezer"; the plain "Larder" stays. */
  _kindName(label) {
    const name = String((label && label.name) || "").trim();
    const short = name.replace(/^larder\s*:\s*/i, "");
    return short || name;
  }

  /** 6.7 (#196): fridge, freezer … per area – recognised by Larder or chosen here. */
  async loadAreaStorage() {
    try {
      const res = await this._hass.callWS({ type: `${DOMAIN}/area_storage` });
      this._areaStorage = Object.fromEntries(((res && res.areas) || []).map((a) => [a.area_id, a]));
    } catch {
      this._areaStorage = {};
    }
    this._sig = "";
    this._update();
    return this._areaStorage;
  }

  _storageText(areaId, t) {
    const info = (this._areaStorage || {})[areaId];
    if (!info) return null;
    const kind = info.own || info.recognised;
    if (kind) return `${STORAGE_ICONS[kind] || ""} ${t.storageKinds[kind]}`.trim();
    // household and pharmacy areas need no storage kind
    return ["household", "pharmacy"].includes((this._scopes || {})[areaId]) ? null : t.storageUnknown;
  }

  _areaKindText(areaId, t) {
    const area = (this._hass.areas || {})[areaId];
    const larder = (this._labels || []).filter(isLarderLabel);
    const kinds = larder
      .filter((l) => !isScopeLabel(l) && area && (area.labels || []).includes(l.label_id))
      .map((l) => this._kindName(l));
    const scope = (this._scopes || {})[areaId];
    const storage = this._storageText(areaId, t);
    // 6.27 (newbie test): a label "Larder: Fridge" says the same as the storage kind – shown once, in the user's language
    if (storage) {
      const same = /^(fridge|kühlschrank|koelkast|réfrigérateur|refrigerateur|freezer|gefrierschrank|tiefkühl\w*|diepvries|congélateur|congelateur|pantry|vorrat\w*|voorraad\w*|garde-manger|0\s*°\s*c\w*)$/i;
      for (let i = kinds.length - 1; i >= 0; i -= 1) if (same.test(String(kinds[i]).trim())) kinds.splice(i, 1);
    }
    if (!kinds.length && !scope) return [storage, t.areaKindNone].filter(Boolean).join(" · ");
    return [storage, ...kinds, scope ? t.scopeNames[scope] : null].filter(Boolean).join(" · ");
  }

  /** Create an area (without ID) or edit one: name, storage kind (Larder label) and use. */
  async openAreaDialog(areaId = null) {
    const hass = this._hass;
    if (!isAdmin(hass)) return;
    const t = texts(hass);
    const area = areaId ? (hass.areas || {})[areaId] : null;
    const labels = this._labels || (await this._loadLabels());
    // the scope labels ("Larder: Household", "Larder: Food") are extra and set with their own dropdown
    const larder = labels.filter((l) => isLarderLabel(l) && !isScopeLabel(l));
    const form = this._form;
    this._editing = null;
    const field = (label, control) => {
      const wrap = el("label", "", label);
      wrap.append(control);
      return wrap;
    };
    const name = el("input");
    name.type = "text";
    name.maxLength = 100;
    name.dataset.f = "name";
    name.value = area ? area.name : "";
    const kind = el("select");
    kind.dataset.f = "kind";
    const option = (value, text) => {
      const o = el("option", "", text);
      o.value = value;
      return o;
    };
    kind.append(option("", t.areaKindNone), ...larder.map((l) => option(l.label_id, this._kindName(l))), option("__new", t.areaKindNew));
    const current = area ? larder.find((l) => (area.labels || []).includes(l.label_id)) : null;
    // new area: if there are Larder labels, suggest the first one right away (otherwise it does not show in the lists)
    kind.value = current ? current.label_id : !area && larder.length ? larder[0].label_id : "";
    const newName = el("input");
    newName.type = "text";
    newName.maxLength = 60;
    newName.dataset.f = "newkind";
    newName.placeholder = t.areaKindNewName;
    const newWrap = field(t.areaKindNewName, newName);
    newWrap.dataset.w = "newkind";
    newWrap.hidden = true;
    kind.addEventListener("change", () => (newWrap.hidden = kind.value !== "__new"));
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    let link = null;
    if (area) {
      const ha = el("button", "link", `${t.areaOpenHa} ›`);
      ha.type = "button";
      ha.dataset.role = "area-open-ha";
      ha.addEventListener("click", () => {
        this._closeDialog();
        window.history.pushState(null, "", `/config/areas/area/${area.area_id}`);
        window.dispatchEvent(new Event("location-changed"));
      });
      link = ha;
    }
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", t.save);
    submit.type = "submit";
    buttons.append(cancel, submit);
    const scope = el("select");
    scope.dataset.f = "scope";
    for (const key of ["both", "food", "household", "pharmacy", "leisure"]) scope.append(option(key, t.scopeNames[key]));
    scope.value = (area && (this._scopes || {})[area.area_id]) || "both";
    // 7.8.1 (#419): who sees "Genuss / Hobby"
    const who = el("select");
    who.dataset.f = "leisure-who";
    who.append(option("admins", t.leisureWho.admins), option("everyone", t.leisureWho.everyone));
    who.value = leisureInfo().everyone ? "everyone" : "admins";
    const whoField = field(t.leisureWho.label, who);
    const showWho = () => (whoField.hidden = scope.value !== "leisure");
    scope.addEventListener("change", showWho);
    showWho();
    // 6.7 (#196): what Larder recognised, with a choice when nothing (or the wrong thing) was recognised
    const storageInfo = area ? ((this._areaStorage || (await this.loadAreaStorage())) || {})[area.area_id] || {} : {};
    const storage = el("select");
    storage.dataset.f = "storage";
    const recognised = storageInfo.recognised ? t.storageKinds[storageInfo.recognised] : null;
    storage.append(option("", t.storageAuto(recognised)), ...["fridge", "zero", "freezer", "pantry"].map((k) => option(k, t.storageKinds[k])));
    storage.value = storageInfo.own || "";
    form.replaceChildren(
      el("h2", "", area ? t.areaEditTitle : t.areaAdd),
      field(t.areaName, name),
      field(t.storageKind, storage),
      el("p", "hint", t.storageHint),
      field(t.areaKind, kind),
      newWrap,
      field(t.areaScope, scope),
      whoField,
      el("p", "hint", t.areaKindHint),
      ...(link ? [link] : []),
      error,
      buttons,
    );
    this._submit = () => this._submitArea(area, larder);
    this._overlay.hidden = false;
    name.focus();
  }

  async _submitArea(area, larder) {
    const hass = this._hass;
    const t = texts(hass);
    const form = this._form;
    const error = form.querySelector(".error");
    const name = form.querySelector('[data-f="name"]').value.trim();
    const kind = form.querySelector('[data-f="kind"]').value;
    if (!name) {
      error.textContent = t.areaNeedName;
      return;
    }
    const submit = form.querySelector("button.submit");
    submit.disabled = true;
    try {
      let labelId = kind;
      if (kind === "__new") {
        const kindName = form.querySelector('[data-f="newkind"]').value.trim();
        if (!kindName) {
          error.textContent = t.areaNeedName;
          return;
        }
        const created = await hass.callWS({ type: "config/label_registry/create", name: `Larder: ${kindName}`, icon: "mdi:fridge-outline" });
        labelId = created.label_id;
      }
      // foreign labels stay, only the Larder labels are replaced
      const larderIds = larder.map((l) => l.label_id);
      const labels = [...((area && area.labels) || []).filter((l) => !larderIds.includes(l)), ...(labelId ? [labelId] : [])];
      let id = area && area.area_id;
      if (area) {
        await hass.callWS({ type: "config/area_registry/update", area_id: area.area_id, name, labels });
      } else {
        id = ((await hass.callWS({ type: "config/area_registry/create", name, labels })) || {}).area_id;
      }
      const scope = form.querySelector('[data-f="scope"]').value;
      const before = (area && (this._scopes || {})[area.area_id]) || "both";
      // only with a Larder label the area is offered at all, so only then the scope matters
      if (id && scope !== before && (labelId || scope !== "both")) {
        await hass.callWS({ type: `${DOMAIN}/area_scope_set`, area_id: id, scope });
      }
      // 7.8.1 (#419): who sees "Genuss / Hobby"
      const who = form.querySelector('[data-f="leisure-who"]');
      if (scope === "leisure" && who && (who.value === "everyone") !== leisureInfo().everyone) {
        await hass.callWS({ type: `${DOMAIN}/leisure_set`, everyone: who.value === "everyone" });
      }
      const storage = form.querySelector('[data-f="storage"]').value || null;
      const storageBefore = ((area && (this._areaStorage || {})[area.area_id]) || {}).own || null;
      if (id && storage !== storageBefore) {
        await hass.callWS({ type: `${DOMAIN}/area_storage_set`, area_id: id, kind: storage });
      }
      await this.loadAreaStorage();
      this._closeDialog();
      this._labels = null;
      await this._loadLabels();
      if (this._classic.loadAreaLabel) await this._classic.loadAreaLabel();
      await this.loadScopes();
      await this.loadLeisureInfo(true);
    } catch (err) {
      error.textContent = t.areaSaveFailed((err && err.message) || String(err));
    } finally {
      submit.disabled = false;
    }
    this._sig = "";
    this._update();
  }
  });
}
