/**
 * 7.28 (#481): export, import and QR labels – split off from larder-dashboard.js, unchanged.
 */
const { addMethods, field } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);
const { shareTexts } = await import(`./larder-dashboard-share.js${new URL(import.meta.url).search}`); // 7.52 (#506)

export function installData(Dashboard, deps) {
  const { DOMAIN, LABEL_DESIGNS, LABEL_LAYOUTS, el, isAdmin, saveOptions, texts } = deps;
  addMethods(Dashboard, class {
  // ----- Export and import -----

  /** Signed download address (valid for five minutes, also works in the app's browser). */
  async _signedUrl(path) {
    const signed = await this._hass.callWS({ type: "auth/sign_path", path, expires: 300 });
    return this._hass.hassUrl ? this._hass.hassUrl(signed.path) : signed.path;
  }

  async openDataDialog() {
    const hass = this._hass;
    if (!isAdmin(hass)) return;
    const t = texts(hass);
    const form = this._form;
    this._editing = null;
    const download = (role, text, hint) => {
      const box = el("div", "download");
      const link = el("a", "pdf", text);
      link.dataset.role = role;
      link.target = "_blank";
      link.rel = "noopener";
      box.append(link, el("p", "hint", hint));
      return box;
    };
    const inventory = download("export-inventory", t.dataInventory, t.dataInventoryHint);
    const historyLink = download("export-history", t.dataHistory, t.dataHistoryHint);
    const estimates = download("export-estimates", t.dataEstimates, t.dataEstimatesHint);
    const file = el("input");
    file.type = "file";
    file.accept = ".json,application/json";
    file.dataset.f = "file";
    const pick = el("label", "", t.dataImport);
    pick.append(file);
    const replaceWrap = el("label", "check");
    const replace = el("input");
    replace.type = "checkbox";
    replace.dataset.f = "replace";
    replaceWrap.append(replace, el("span", "", t.dataReplace));
    const status = el("p", "hint");
    status.dataset.role = "import-status";
    status.setAttribute("role", "status");
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const close = el("button", "cancel", t.close);
    close.type = "button";
    close.addEventListener("click", () => this._closeDialog());
    buttons.append(close);
    form.replaceChildren(el("h2", "", t.dataTitle), this.backupAllRow(), inventory, historyLink, estimates, ...this._recipeExportRow(), pick, el("p", "hint", t.dataImportHint), replaceWrap, status, error, buttons);
    file.addEventListener("change", () => this._importEstimates(file, replace.checked));
    this._submit = null;
    this._overlay.hidden = false;
    try {
      inventory.querySelector("a").href = await this._signedUrl(`/api/${DOMAIN}/export/containers.csv`);
      historyLink.querySelector("a").href = await this._signedUrl(`/api/${DOMAIN}/export/history.csv`);
      estimates.querySelector("a").href = await this._signedUrl(`/api/${DOMAIN}/export/estimates.json`);
    } catch {
      error.textContent = t.dataLinkFailed;
    }
  }

  /** 7.52 (#506): recipes have a file of their own. */
  _recipeExportRow() {
    if (!isAdmin(this._hass) || !this.feature("recipes")) return [];
    const t = shareTexts(this._hass);
    const open = el("button", "", t.exportLink);
    open.type = "button";
    open.dataset.role = "export-recipes";
    open.addEventListener("click", () => this.openRecipeExport());
    return [open, el("p", "hint", t.exportHint)];
  }

  async _importEstimates(input, replace) {
    const t = texts(this._hass);
    const form = this._form;
    const status = form.querySelector('[data-role="import-status"]');
    const error = form.querySelector(".error");
    status.textContent = "";
    error.textContent = "";
    const fileObj = input.files && input.files[0];
    if (!fileObj) return;
    try {
      const data = JSON.parse(await fileObj.text());
      const result = await this._hass.callWS({ type: `${DOMAIN}/estimates_import`, data, replace });
      status.textContent = t.dataImported(result);
    } catch {
      error.textContent = t.dataImportFailed;
    }
    input.value = "";
  }

  // ----- QR labels -----

  /** Dialog for the label sheet; without IDs for all containers. */
  openLabelDialog(deviceIds = null, places = null) {
    const hass = this._hass;
    const t = texts(hass);
    const form = this._form;
    this._editing = null;
    const check = (label, name, checked = false) => {
      const wrap = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.dataset.f = name;
      box.checked = checked;
      wrap.append(box, el("span", "", label));
      return wrap;
    };
    const layout = el("select");
    layout.dataset.f = "layout";
    const sheets = el("optgroup");
    sheets.label = t.labelsSheets;
    const printers = el("optgroup");
    printers.label = t.labelsPrinters;
    for (const [key, info] of Object.entries(LABEL_LAYOUTS)) {
      const [w, h] = key.split("x");
      const o = el("option", "", info.printer ? `${w} × ${h} mm (${info.size})` : `${w} × ${h} (${info.size})`);
      o.value = key;
      (info.printer ? printers : sheets).append(o);
    }
    layout.append(sheets, printers);
    layout.value = this._opts.labelLayout;
    const design = el("select");
    design.dataset.f = "design";
    for (const key of LABEL_DESIGNS) {
      const o = el("option", "", t.labelsDesigns[key]);
      o.value = key;
      design.append(o);
    }
    design.value = this._opts.labelDesign;
    const parts = this._opts.labelParts;
    const look = this._opts.labelLook || {};
    const color = el("select");
    color.dataset.f = "color";
    for (const key of ["black", "blue", "green", "red", "brown"]) {
      const o = el("option", "", t.labelsColors[key]);
      o.value = key;
      color.append(o);
    }
    color.value = look.color || "black";
    const inverted = check(t.labelsInverted, "inverted", !!look.inverted);
    const logo = check(t.labelsLogo, "logo", !!look.logo);
    const invertedHint = el("p", "hint", t.labelsInvertedHint);
    invertedHint.dataset.role = "inverted-hint";
    const syncInverted = () => {
      const on = inverted.querySelector("input").checked;
      invertedHint.hidden = !on;
      color.disabled = on;
    };
    inverted.querySelector("input").addEventListener("change", syncInverted);
    syncInverted();
    const what = el("div", "checks");
    what.dataset.role = "label-parts";
    what.append(
      check(t.labelsQr, "qr", parts.qr !== false),
      check(t.labelsName, "name", parts.name !== false),
      check(t.labelsContent, "content", !!parts.content),
      // before 2.12.1 there was only "content and date": a saved choice takes the date from the content
      check(t.labelsBestBefore, "bestBefore", parts.bestBefore === undefined ? !!parts.content : !!parts.bestBefore),
      check(t.labelsNutrition, "nutrition", !!parts.nutrition),
    );
    const skip = el("input");
    skip.type = "number";
    skip.min = "0";
    skip.inputMode = "numeric";
    skip.dataset.f = "skip";
    skip.value = "0";
    const skipField = field(t.labelsSkip, skip);
    const syncMax = () => {
      skip.max = String(LABEL_LAYOUTS[layout.value].per - 1);
      skipField.hidden = !!LABEL_LAYOUTS[layout.value].printer; // label printer: nothing to skip
    };
    syncMax();
    layout.addEventListener("change", syncMax);
    const error = el("div", "error");
    error.setAttribute("role", "alert");
    const buttons = el("div", "buttons");
    const cancel = el("button", "cancel", t.cancel);
    cancel.type = "button";
    cancel.addEventListener("click", () => this._closeDialog());
    const submit = el("button", "submit", t.labelsCreate);
    submit.type = "submit";
    buttons.append(cancel, submit);
    if (places) what.hidden = true; // compartment label: name of the compartment and QR code
    // 6.9 (#234): design, colour, inverted, logo and border folded – most print with the defaults
    const lookBox = el("details", "labellook");
    lookBox.dataset.role = "label-look";
    lookBox.append(el("summary", "", t.labelsLookSummary), field(t.labelsDesign, design), field(t.labelsColor, color), inverted, invertedHint, logo, check(t.labelsBorder, "border"));
    form.replaceChildren(
      el("h2", "", places ? t.labelsPlaceTitle : t.labelsTitle),
      el("p", "hint", places ? t.labelsForPlaces(places.map((p) => p.name).join(", ")) : t.labelsFor(deviceIds ? deviceIds.length : null)),
      field(t.labelsLayout, layout),
      skipField,
      ...(places ? [] : [el("div", "hint", t.labelsWhat)]),
      what,
      lookBox,
      el("p", "hint", t.labelsHint),
      error,
      buttons,
    );
    // changed options: drop the old link; at least one of QR code, name, content
    const syncParts = () => {
      submit.disabled = !places && !["qr", "name", "content", "bestBefore", "nutrition"].some((f) => form.querySelector(`[data-f="${f}"]`).checked);
    };
    syncParts();
    for (const control of form.querySelectorAll("[data-f]")) {
      control.addEventListener("change", () => {
        const link = form.querySelector("a.pdf");
        if (link) link.remove();
        submit.textContent = t.labelsCreate;
        syncParts();
      });
    }
    this._submit = () => this._openLabels(deviceIds, places);
    this._overlay.hidden = false;
  }

  /** URL of the PDF (signed, so it opens in the app's browser without logging in). */
  async labelUrl(deviceIds, { layout, skip, content, bestBefore = false, border, qr = true, name = true, nutrition = false, design = "plain", color = "black", inverted = false, logo = false, places = null }) {
    const params = new URLSearchParams();
    if (places && places.length) for (const p of places) params.append("place", `${p.areaId || ""}|${p.compartment || ""}`);
    else if (deviceIds && deviceIds.length) params.set("device", deviceIds.join(","));
    params.set("layout", layout);
    params.set("skip", String(skip));
    if (content) params.set("content", "1");
    if (bestBefore !== !!content) params.set("bestbefore", bestBefore ? "1" : "0"); // default: like content
    if (border) params.set("border", "1");
    if (!qr) params.set("qr", "0");
    if (!name) params.set("name", "0");
    if (nutrition) params.set("nutrition", "1");
    if (design !== "plain") params.set("design", design);
    if (inverted) params.set("inverted", "1");
    else if (color && color !== "black") params.set("color", color);
    if (logo) params.set("logo", "1");
    const path = `/api/${DOMAIN}/labels.pdf?${params}`;
    const signed = await this._hass.callWS({ type: "auth/sign_path", path, expires: 300 });
    return this._hass.hassUrl ? this._hass.hassUrl(signed.path) : signed.path;
  }

  /**
   * Create the link to the PDF and show it in the dialog. Tapping opens it (a real link also works
   * in the app and without a pop-up blocker; in the app it opens in the browser for sharing and printing).
   */
  async _openLabels(deviceIds, places = null) {
    const t = texts(this._hass);
    const form = this._form;
    const value = (name) => form.querySelector(`[data-f="${name}"]`);
    const layout = value("layout").value;
    const per = LABEL_LAYOUTS[layout].per;
    const skip = LABEL_LAYOUTS[layout].printer ? 0 : Math.min(Math.max(parseInt(value("skip").value, 10) || 0, 0), per - 1);
    const chosen = { qr: value("qr").checked, name: value("name").checked, content: value("content").checked, bestBefore: value("bestBefore").checked, nutrition: value("nutrition").checked };
    const parts = places ? { qr: true, name: true, content: false, bestBefore: false, nutrition: false } : chosen;
    const design = value("design").value;
    const look = { color: value("color").value, inverted: value("inverted").checked, logo: value("logo").checked };
    this._opts.labelLayout = layout;
    this._opts.labelDesign = design;
    if (!places) this._opts.labelParts = chosen;
    this._opts.labelLook = look;
    saveOptions(this._opts);
    const error = form.querySelector(".error");
    error.textContent = "";
    let url;
    try {
      url = await this.labelUrl(deviceIds, { layout, skip, border: value("border").checked, ...parts, design, ...look, places });
    } catch {
      error.textContent = t.labelsFailed;
      return;
    }
    let link = form.querySelector("a.pdf");
    if (!link) {
      link = el("a", "pdf", `📄 ${t.labelsOpen}`);
      link.target = "_blank";
      link.rel = "noopener";
      link.addEventListener("click", () => setTimeout(() => this._closeDialog(), 0));
      form.querySelector(".buttons").before(link);
    }
    link.href = url;
    form.querySelector("button.submit").textContent = t.labelsUpdate;
  }
  });
}
