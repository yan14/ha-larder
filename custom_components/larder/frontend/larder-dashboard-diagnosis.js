/**
 * Larder dashboard (7.30, #475): how long Larder needs – start, loading, requests, amount of data. For administrators.
 * Nothing is sent anywhere; 📋 copies a short text without names of products, places or people.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);
const { MEASURE } = await import(`./larder-tools.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    menu: "⏱ Diagnose",
    title: "⏱ Diagnose",
    intro: "Wie lange Larder braucht. Alles bleibt hier, nichts wird gesendet.",
    start: "Start mit Home Assistant",
    startLine: (s, n) => `${s} für ${n} Einträge`,
    startHa: (s) => `Home Assistant zeigt ${s} unter „Startzeit der Integrationen“.`,
    startNone: "Wird beim nächsten Neustart von Home Assistant gemessen.",
    earlier: "Letzte Starts",
    device: "Dashboard auf diesem Gerät",
    files: "Dateien geladen",
    shown: "Startseite sichtbar",
    complete: "Alles da",
    slow: "Langsamste Anfragen",
    slowHint: "Mittlere Zeit je Anfrage seit dem Start: so lange arbeitet Larder, so lange wartet es dabei auf anderes, so lange dauerte die erste nach dem Start, und hin und zurück auf diesem Gerät. Fotos, Rezepte und neue Strichcodes warten auf die KI oder das Internet.",
    request: "Anfrage",
    inside: "Larder",
    waiting: "Warten",
    first: "Erste",
    here: "Gerät",
    data: "Daten",
    kinds: { container: "Dosen", bag: "Beutel", pack: "Packungen", household: "Haushalt", medicine: "Medikamente", voucher: "Gutscheine" },
    records: { history: "Verlauf", journal: "Journal", log: "Protokoll" },
    stored: (kb) => `Gespeichert: ${kb}`,
    copy: "📋 Kopieren",
    copied: "Kopiert.",
    again: "Neu messen",
    close: "Schließen",
    failed: "Die Diagnose konnte nicht geladen werden.",
  },
  en: {
    menu: "⏱ Diagnosis",
    title: "⏱ Diagnosis",
    intro: "How long Larder needs. Everything stays here, nothing is sent.",
    start: "Start with Home Assistant",
    startLine: (s, n) => `${s} for ${n} entries`,
    startHa: (s) => `Home Assistant shows ${s} under “Integration startup time”.`,
    startNone: "Measured at the next restart of Home Assistant.",
    earlier: "Last starts",
    device: "Dashboard on this device",
    files: "Files loaded",
    shown: "Start page visible",
    complete: "Everything there",
    slow: "Slowest requests",
    slowHint: "Average time per request since the start: how long Larder works, how long it waits for something else meanwhile, how long the first one after the start took, and there and back on this device. Photos, recipes and new barcodes wait for the AI or the internet.",
    request: "Request",
    inside: "Larder",
    waiting: "Waiting",
    first: "First",
    here: "Device",
    data: "Data",
    kinds: { container: "containers", bag: "bags", pack: "packs", household: "household", medicine: "medicines", voucher: "vouchers" },
    records: { history: "history", journal: "journal", log: "log" },
    stored: (kb) => `Stored: ${kb}`,
    copy: "📋 Copy",
    copied: "Copied.",
    again: "Measure again",
    close: "Close",
    failed: "The diagnosis could not be loaded.",
  },
  fr: {
    menu: "⏱ Diagnostic",
    title: "⏱ Diagnostic",
    intro: "Le temps dont Larder a besoin. Tout reste ici, rien n’est envoyé.",
    start: "Démarrage avec Home Assistant",
    startLine: (s, n) => `${s} pour ${n} entrées`,
    startHa: (s) => `Home Assistant indique ${s} sous « Temps de démarrage des intégrations ».`,
    startNone: "Mesuré au prochain redémarrage de Home Assistant.",
    earlier: "Derniers démarrages",
    device: "Tableau de bord sur cet appareil",
    files: "Fichiers chargés",
    shown: "Page d’accueil visible",
    complete: "Tout est là",
    slow: "Requêtes les plus lentes",
    slowHint: "Temps moyen par requête depuis le démarrage : le travail de Larder, son attente d’autre chose, la première requête après le démarrage, et l’aller-retour sur cet appareil. Les photos, recettes et nouveaux codes-barres attendent l’IA ou Internet.",
    request: "Requête",
    inside: "Larder",
    waiting: "Attente",
    first: "Première",
    here: "Appareil",
    data: "Données",
    kinds: { container: "boîtes", bag: "sachets", pack: "paquets", household: "ménage", medicine: "médicaments", voucher: "bons" },
    records: { history: "historique", journal: "journal", log: "registre" },
    stored: (kb) => `Enregistré : ${kb}`,
    copy: "📋 Copier",
    copied: "Copié.",
    again: "Mesurer à nouveau",
    close: "Fermer",
    failed: "Le diagnostic n’a pas pu être chargé.",
  },
  nl: {
    menu: "⏱ Diagnose",
    title: "⏱ Diagnose",
    intro: "Hoelang Larder nodig heeft. Alles blijft hier, er wordt niets verstuurd.",
    start: "Start met Home Assistant",
    startLine: (s, n) => `${s} voor ${n} items`,
    startHa: (s) => `Home Assistant toont ${s} onder "Opstarttijd van integraties".`,
    startNone: "Wordt gemeten bij de volgende herstart van Home Assistant.",
    earlier: "Laatste starts",
    device: "Dashboard op dit apparaat",
    files: "Bestanden geladen",
    shown: "Startpagina zichtbaar",
    complete: "Alles aanwezig",
    slow: "Traagste verzoeken",
    slowHint: "Gemiddelde tijd per verzoek sinds de start: hoe lang Larder werkt, hoe lang het intussen op iets anders wacht, hoe lang het eerste na de start duurde, en heen en terug op dit apparaat. Foto’s, recepten en nieuwe streepjescodes wachten op de AI of het internet.",
    request: "Verzoek",
    inside: "Larder",
    waiting: "Wachten",
    first: "Eerste",
    here: "Apparaat",
    data: "Gegevens",
    kinds: { container: "dozen", bag: "zakjes", pack: "verpakkingen", household: "huishouden", medicine: "medicijnen", voucher: "bonnen" },
    records: { history: "geschiedenis", journal: "journaal", log: "logboek" },
    stored: (kb) => `Opgeslagen: ${kb}`,
    copy: "📋 Kopiëren",
    copied: "Gekopieerd.",
    again: "Opnieuw meten",
    close: "Sluiten",
    failed: "De diagnose kon niet worden geladen.",
  },
};

export const diagnosisTexts = (hass) => pickLang(TEXT, hass);
const ROWS = 10;

/** The requests of Larder and of this device, one row per command, the slowest first. */
export function slowRequests(server, device = MEASURE.requests) {
  const rows = new Map((server || []).map((r) => [r.command, { command: r.command, count: r.count, inside: r.average_ms, work: r.work_ms ?? r.average_ms, first: r.first_ms ?? null, here: null }]));
  for (const [type, r] of device) {
    if (!type.startsWith("larder/")) continue;
    const command = type.slice(7);
    const row = rows.get(command) || { command, count: r.count, inside: null, work: null, first: null, here: null };
    row.here = r.sum / r.count;
    rows.set(command, row);
  }
  return [...rows.values()].sort((a, b) => Math.max(b.inside || 0, b.here || 0) - Math.max(a.inside || 0, a.here || 0) || a.command.localeCompare(b.command)).slice(0, ROWS);
}

export function installDiagnosis(Dashboard, { el }) {
  const proto = Dashboard.prototype;

  proto.openDiagnosis = async function openDiagnosis() {
    const hass = this._hass;
    const t = diagnosisTexts(hass);
    const lang = String(hass.language || "en");
    const fmt = (n, digits = 0) => new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(n);
    const ms = (v) => (v === null || v === undefined ? "–" : v >= 1000 ? `${fmt(v / 1000, 1)} s` : `${fmt(v)} ms`);
    const size = (kb) => (kb >= 1024 ? `${fmt(kb / 1024, 1)} MB` : `${fmt(kb)} KB`);
    const button = (cls, text, run, role) => {
      const b = el("button", cls, text);
      b.type = "button";
      b.dataset.role = role;
      b.addEventListener("click", run);
      return b;
    };
    const close = button("cancel", t.close, () => this._closeDialog(), "diagnosis-close");
    let d = null;
    try {
      d = await hass.callWS({ type: "larder/diagnosis" });
    } catch {
      d = null;
    }
    const buttons = el("div", "buttons");
    this._submit = null;
    if (!d) {
      buttons.append(close);
      this._form.replaceChildren(el("h2", "", t.title), el("p", "hint", t.failed), buttons);
      this._overlay.hidden = false;
      return;
    }
    const copy = [`Larder ${d.version} · Home Assistant ${d.home_assistant}`];
    const parts = [el("h2", "", t.title), el("p", "hint", t.intro), el("p", "", copy[0])];
    const section = (title, role) => {
      const box = el("section", "stat");
      box.dataset.role = role;
      box.append(el("h3", "", title));
      copy.push("", title);
      parts.push(box);
      return (text, cls = "") => {
        box.append(el("p", cls, text));
        copy.push(text);
      };
    };

    const start = section(t.start, "diagnosis-start");
    if (d.start) {
      start(t.startLine(`${fmt(d.start.seconds, 1)} s`, d.start.entries));
      if (d.start.ha_seconds) start(t.startHa(`${fmt(d.start.ha_seconds, 1)} s`), "hint");
    } else start(t.startNone, "hint");
    const earlier = (d.starts || []).filter((s) => !d.start || s.at !== d.start.at).slice(0, 5);
    if (earlier.length) {
      start(`${t.earlier}:`, "hint");
      for (const s of earlier) start(`${new Date(s.at).toLocaleDateString(lang)} · ${s.version} · ${t.startLine(`${fmt(s.seconds, 1)} s`, s.entries)}`);
    }

    const device = section(t.device, "diagnosis-device");
    const since = (at) => ms(at === null || MEASURE.began === null ? null : Math.max(0, at - MEASURE.began));
    device(`${t.files}: ${since(MEASURE.files)} · ${t.shown}: ${since(MEASURE.shown)} · ${t.complete}: ${since(MEASURE.complete)}`);

    const rows = slowRequests(d.requests);
    if (rows.length) {
      section(t.slow, "diagnosis-requests");
      const table = el("table", "slowtable");
      const line = (cells, tag) => {
        const tr = el("tr");
        for (const c of cells) tr.append(el(tag, "", c));
        table.append(tr);
        copy.push(cells.join(" | "));
      };
      line([t.request, "×", t.inside, t.waiting, t.first, t.here], "th");
      for (const r of rows) line([r.command, String(r.count), ms(r.work), ms(r.inside === null ? null : Math.max(0, r.inside - r.work)), ms(r.first), ms(r.here)], "td");
      parts[parts.length - 1].append(table, el("p", "hint", t.slowHint));
    }

    const data = section(t.data, "diagnosis-data");
    data(Object.entries(d.entries || {}).map(([k, n]) => `${fmt(n)} ${t.kinds[k] || k}`).join(" · ") || "0");
    data(Object.entries(d.records || {}).map(([k, n]) => `${t.records[k] || k}: ${fmt(n)}`).join(" · "));
    const files = d.files || [];
    data(`${t.stored(size(files.reduce((sum, f) => sum + f.kb, 0)))} (${files.slice(0, 4).map((f) => `${f.name} ${size(f.kb)}`).join(", ")})`);

    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const text = copy.join("\n");
    buttons.append(
      close,
      button("", t.again, () => this.openDiagnosis(), "diagnosis-again"),
      button("submit", t.copy, async () => {
        try {
          await navigator.clipboard.writeText(text);
          status.textContent = t.copied;
        } catch {
          // no clipboard without https: show the text to copy it by hand
          const area = el("textarea");
          area.readOnly = true;
          area.rows = 8;
          area.value = text;
          status.replaceChildren(area);
          area.select();
        }
      }, "diagnosis-copy"),
    );
    this._form.replaceChildren(...parts, status, buttons);
    this._overlay.hidden = false;
  };
}
