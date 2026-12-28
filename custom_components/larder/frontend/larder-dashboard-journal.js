/**
 * Larder dashboard (6.16, Block 62): the journal (#262).
 *
 * More → 📒 Journal lists every booking of the last 30 days – put away, eaten, thrown away, cooked, moved,
 * opened – newest first, filtered by person, area and kind. Administrators undo a single booking as long as
 * nothing changed the entry since. `installJournal` attaches the methods to the dashboard class.
 */

/** Texts in the user's language; French and Dutch fall back to English for anything missing. */
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const { whyText } = await import(`./larder-dashboard-reasons.js${new URL(import.meta.url).search}`); // 7.22 (#434)

export const JOURNAL_ICONS = { added: "📥", taken: "➖", eaten: "😋", thrown: "🗑", cooked: "🍳", moved: "↔️", opened: "🔓", transfer: "🥫", removed: "✖️" };
const NON_FOOD = ["household", "medicine", "voucher"];

const TEXT = {
  de: {
    menu: "📒 Journal",
    title: "📒 Journal",
    intro: (days) => `Alle Buchungen der letzten ${days} Tage, die neueste zuerst.`,
    allPeople: "Alle Personen",
    allAreas: "Alle Bereiche",
    allKinds: "Alles",
    kinds: { added: "Eingeräumt", taken: "Entnommen", eaten: "Gegessen", thrown: "Weggeworfen", cooked: "Gekocht", moved: "Umgeräumt", opened: "Angebrochen", transfer: "Umgefüllt", removed: "Gelöscht" },
    usedUp: "Verbraucht",
    nobody: "Automatik",
    unnamed: "unbekannt", // 7.45 (#53)
    byVoice: "🗣 per Sprache",
    noArea: "ohne Bereich",
    none: "Keine Buchungen.",
    loading: "Lade …",
    failed: "Das Journal konnte nicht geladen werden.",
    undo: "↩ Rückgängig",
    undone: "↩ rückgängig gemacht",
    undoFailed: "Rückgängig ging nicht.",
    undoDone: (name) => `„${name}“ rückgängig gemacht.`,
    today: "heute",
    yesterday: "gestern",
    close: "Schließen",
  },
  en: {
    menu: "📒 Journal",
    title: "📒 Journal",
    intro: (days) => `Every booking of the last ${days} days, newest first.`,
    allPeople: "Everyone",
    allAreas: "All areas",
    allKinds: "Everything",
    kinds: { added: "Put away", taken: "Taken out", eaten: "Eaten", thrown: "Thrown away", cooked: "Cooked", moved: "Moved", opened: "Opened", transfer: "Transferred", removed: "Deleted" },
    usedUp: "Used up",
    nobody: "Automation",
    unnamed: "unknown", // 7.45 (#53)
    byVoice: "🗣 by voice",
    noArea: "no area",
    none: "No bookings.",
    loading: "Loading …",
    failed: "The journal could not be loaded.",
    undo: "↩ Undo",
    undone: "↩ undone",
    undoFailed: "Could not undo.",
    undoDone: (name) => `"${name}" undone.`,
    today: "today",
    yesterday: "yesterday",
    close: "Close",
  },
  fr: {
    menu: "📒 Journal",
    title: "📒 Journal",
    intro: (days) => `Toutes les opérations des ${days} derniers jours, la plus récente en premier.`,
    allPeople: "Tout le monde",
    allAreas: "Toutes les pièces",
    allKinds: "Tout",
    kinds: { added: "Rangé", taken: "Retiré", eaten: "Mangé", thrown: "Jeté", cooked: "Cuisiné", moved: "Déplacé", opened: "Entamé", transfer: "Transvasé", removed: "Supprimé" },
    usedUp: "Utilisé",
    nobody: "Automatisation",
    unnamed: "inconnu", // 7.45 (#53)
    byVoice: "🗣 à la voix",
    noArea: "sans pièce",
    none: "Aucune opération.",
    loading: "Chargement …",
    failed: "Le journal n'a pas pu être chargé.",
    undo: "↩ Annuler",
    undone: "↩ annulé",
    undoFailed: "Annulation impossible.",
    undoDone: (name) => `« ${name} » annulé.`,
    today: "aujourd'hui",
    yesterday: "hier",
    close: "Fermer",
  },
  nl: {
    menu: "📒 Journaal",
    title: "📒 Journaal",
    intro: (days) => `Alle boekingen van de laatste ${days} dagen, de nieuwste eerst.`,
    allPeople: "Iedereen",
    allAreas: "Alle ruimtes",
    allKinds: "Alles",
    kinds: { added: "Opgeborgen", taken: "Uitgenomen", eaten: "Gegeten", thrown: "Weggegooid", cooked: "Gekookt", moved: "Verplaatst", opened: "Aangebroken", transfer: "Overgeschept", removed: "Verwijderd" },
    usedUp: "Opgebruikt",
    nobody: "Automatisering",
    unnamed: "onbekend", // 7.45 (#53)
    byVoice: "🗣 met spraak",
    noArea: "geen ruimte",
    none: "Geen boekingen.",
    loading: "Laden …",
    failed: "Het journaal kon niet worden geladen.",
    undo: "↩ Ongedaan maken",
    undone: "↩ ongedaan gemaakt",
    undoFailed: "Ongedaan maken lukte niet.",
    undoDone: (name) => `"${name}" ongedaan gemaakt.`,
    today: "vandaag",
    yesterday: "gisteren",
    close: "Sluiten",
  },
};

export function journalTexts(hass) {
  return pickLang(TEXT, hass);
}

/** "today 14:32", "yesterday 09:10" or "28.11. 18:05" (local time of the browser). */
export function journalWhen(iso, t, lang = "en", now = new Date()) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const time = d.toLocaleTimeString(lang, { hour: "2-digit", minute: "2-digit" });
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - day) / 86400000);
  if (diff === 0) return `${t.today} ${time}`;
  if (diff === 1) return `${t.yesterday} ${time}`;
  return `${d.toLocaleDateString(lang, { day: "2-digit", month: "2-digit" })} ${time}`;
}

/** One line of the journal: what, how many, from where to where, who and when. */
export function journalLine(r, t, lang = "en") {
  const label = r.kind === "eaten" && NON_FOOD.includes(r.item_kind) ? t.usedUp : t.kinds[r.kind] || r.kind;
  const place = (p) => (p ? [p.area || t.noArea, p.compartment].filter(Boolean).join(" · ") : "");
  const where = r.from && r.to ? `${place(r.from)} → ${place(r.to)}` : place(r.to || r.from);
  const sign = r.kind === "added" ? "+" : ["moved", "opened", "transfer"].includes(r.kind) ? "" : "−";
  return {
    icon: JOURNAL_ICONS[r.kind] || "•",
    title: `${r.content}${r.n ? ` ${sign}${r.n}` : r.grams || r.ml ? ` ${r.kind === "added" ? "+" : r.portion ? "" : "−"}${String(r.grams || r.ml)} ${r.grams ? "g" : "ml"}` : ""}${r.note ? ` · ${r.note}` : ""}`,
    // 7.0 (#349): bookings by voice name the person and say "by voice"
    sub: [label, r.why && whyText(r, { language: lang }), where, r.user || (r.unnamed ? t.unnamed : r.via === "voice" ? "" : t.nobody), r.via === "voice" ? t.byVoice : "", journalWhen(r.ts, t, lang)].filter(Boolean).join(" · "),
  };
}

export function installJournal(Dashboard, { el, DOMAIN, isAdmin }) {
  const proto = Dashboard.prototype;
  const button = (cls, text, onClick) => {
    const b = el("button", cls, text);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };

  proto.openJournal = async function openJournal() {
    const hass = this._hass;
    const t = journalTexts(hass);
    const lang = String((hass && hass.language) || "en");
    const admin = isAdmin(hass);
    const filter = { user_id: "", area_id: "", kind: "" };
    const list = el("div", "journal");
    list.dataset.role = "journal-list";
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const select = (role, all) => {
      const s = el("select");
      s.dataset.f = role;
      s.setAttribute("aria-label", all);
      return s;
    };
    const people = select("journal-user", t.allPeople);
    const areas = select("journal-area", t.allAreas);
    const kinds = select("journal-kind", t.allKinds);
    const fill = (node, all, options, value) => {
      node.replaceChildren();
      for (const [id, name] of [["", all], ...options]) {
        const o = el("option", "", name);
        o.value = id;
        node.append(o);
      }
      node.value = options.some(([id]) => id === value) ? value : "";
    };
    fill(kinds, t.allKinds, Object.entries(t.kinds), "");
    const filters = el("div", "journalfilters");
    filters.append(people, areas, kinds);

    const load = async () => {
      list.replaceChildren(el("p", "hint", t.loading));
      let res;
      try {
        res = await hass.callWS({ type: `${DOMAIN}/journal`, ...Object.fromEntries(Object.entries(filter).filter(([, v]) => v)) });
      } catch {
        list.replaceChildren(el("p", "hint", t.failed));
        return;
      }
      res = res || {};
      fill(people, t.allPeople, (res.users || []).map((u) => [u.id, u.name || "?"]), filter.user_id);
      fill(areas, t.allAreas, (res.areas || []).map((a) => [a.id, a.name]), filter.area_id);
      intro.textContent = t.intro(res.days || 30);
      const records = res.records || [];
      if (!records.length) {
        list.replaceChildren(el("p", "hint", t.none));
        return;
      }
      list.replaceChildren(
        ...records.map((r) => {
          const line = journalLine(r, t, lang);
          const row = el("div", `journalrow${r.undone ? " undone" : ""}`);
          row.dataset.role = "journal-row";
          row.dataset.kind = r.kind;
          const text = el("span", "text");
          text.append(el("span", "name", line.title), el("span", "sub", r.undone ? `${line.sub} · ${t.undone}` : line.sub));
          row.append(el("span", "ico", line.icon), text);
          const why = this.whyJournalButton ? this.whyJournalButton(r, () => this.openJournal()) : null;
          if (why) row.append(why);
          if (admin && r.can_undo) {
            const undo = button("link", t.undo, async () => {
              undo.disabled = true;
              try {
                await hass.callWS({ type: `${DOMAIN}/journal_undo`, record_id: r.id });
                status.textContent = t.undoDone(r.content);
              } catch (err) {
                status.textContent = (err && err.message) || t.undoFailed;
                undo.disabled = false;
                return;
              }
              await load();
            });
            undo.dataset.role = "journal-undo";
            row.append(undo);
          }
          return row;
        }),
      );
    };
    for (const [node, key] of [[people, "user_id"], [areas, "area_id"], [kinds, "kind"]]) {
      node.addEventListener("change", () => {
        filter[key] = node.value;
        load();
      });
    }
    const intro = el("p", "hint", t.intro(30));
    const actions = el("div", "buttons");
    actions.append(button("cancel", t.close, () => this._closeDialog()));
    this._form.replaceChildren(el("h2", "", t.title), intro, filters, status, list, actions);
    this._submit = null;
    this._overlay.hidden = false;
    await load();
  };
}
