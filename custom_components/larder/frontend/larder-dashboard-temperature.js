/**
 * Larder dashboard (7.40, Block 125, #188): too warm in the freezer or fridge – what is wrong right now on top of the
 * start page, the question after a gap (power cut?), and per place the list what to do with the food.
 * The rules and their sources are in food_safety.py; nothing here says that something is safe.
 */
const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const TEXT = {
  de: {
    title: "🌡 Zu warm",
    now: (c, l) => `${c} – erlaubt sind höchstens ${l}`,
    cold: (c) => `wieder kalt (${c})`,
    since: (d) => `seit ${d}`,
    was: (d, p) => `war ${d} zu warm, höchstens ${p}`,
    show: "Was jetzt tun?",
    done: "Erledigt",
    silentLine: (n, d) => `⚠️ ${n}: Der Temperatursensor meldet seit ${d} nichts. Larder weiß nicht, ob es kalt ist.`,
    ask: "⚡ War der Strom weg?",
    askGap: (a, b, d) => `Home Assistant war von ${a} bis ${b} aus (${d}).`,
    askPlace: (n, a, b) => `${n}: vorher ${a}, danach ${b}`,
    unknown: "unbekannt",
    yes: "Ja, Stromausfall",
    no: "Nein",
    door: "Tür zulassen, damit die Kälte bleibt.",
    intro: (n) => `${n}: Was jetzt tun?`,
    basis: (p, d) => `Gemessen: höchstens ${p}, ${d} zu warm.`,
    outage: "Nach dem Stromausfall gerechnet, als wäre es die ganze Zeit so warm gewesen.",
    levels: { discard: "🗑 Besser wegwerfen", today: "🍳 Heute kochen oder verbrauchen", stay: "❄️ Kann bleiben", ask: "💊 In der Apotheke nachfragen" },
    reasons: { fridge_long: "über 2 Stunden zu warm", fridge_short: "leicht verderblich", fridge_raw: "heute gut durchgaren", robust: "hält auch ohne Kühlung eine Weile", firm: "noch durchgefroren", soft: "angetaut, bald verbrauchen", ice_cream: "angetautes Eis nicht wieder einfrieren", thawed_long: "aufgetaut und über 2 Stunden zu warm", thawed_raw: "aufgetaut: heute gut durchgaren, danach darf es wieder einfrieren", thawed: "aufgetaut: heute verbrauchen oder gleich wieder einfrieren", vegetable_long: "aufgetaut und über 6 Stunden zu warm", thawed_vegetable: "aufgetaut: heute gut erhitzen", thawed_fruit: "aufgetaut: heute verbrauchen, Beeren gut erhitzen, bei Schimmel oder Gärgeruch weg", medicine: "Arzneimittel, die gekühlt werden müssen, wirken nach Wärme eventuell nicht mehr" },
    notKnown: "kennt Larder nicht, deshalb streng bewertet",
    none: "Hier ist nichts eingetragen.",
    caution: "Das ist ein Hinweis, keine Entwarnung. Der Sensor misst die Luft, nicht das Essen. Fühl nach, ob es noch gefroren ist. Riecht, klebt oder sieht etwas anders aus: weg damit, nicht probieren. Im Zweifel wegwerfen.",
    sources: "Quellen:",
    discard: (n) => (n === 1 ? "1 Eintrag wegwerfen" : `${n} Einträge wegwerfen`),
    sure: (n) => (n === 1 ? "1 Eintrag wirklich als weggeworfen buchen?" : `${n} Einträge wirklich als weggeworfen buchen?`),
    yesDiscard: "Ja, wegwerfen",
    cancel: "Abbrechen",
    move: (n) => (n === 1 ? "1 Eintrag umräumen …" : `${n} Einträge umräumen …`),
    moveTo: "Wohin?",
    moveGo: "Umräumen",
    moved: (n, a) => `${n} nach ${a} umgeräumt.`,
    thrown: (n) => `${n} als weggeworfen gebucht.`,
    close: "Schließen",
    failed: "Das hat gerade nicht geklappt.",
    changed: "Da hat sich etwas geändert. Bitte noch einmal ansehen.",
    span: ["Minute", "Minuten", "Stunde", "Stunden", "Tag", "Tage"],
    spanIn: ["Minute", "Minuten", "Stunde", "Stunden", "Tag", "Tagen"],
  },
  en: {
    title: "🌡 Too warm",
    now: (c, l) => `${c} – at most ${l} is allowed`,
    cold: (c) => `cold again (${c})`,
    since: (d) => `for ${d}`,
    was: (d, p) => `was too warm for ${d}, at most ${p}`,
    show: "What to do now?",
    done: "Done",
    silentLine: (n, d) => `⚠️ ${n}: the temperature sensor has said nothing for ${d}. Larder does not know whether it is cold.`,
    ask: "⚡ Was the power out?",
    askGap: (a, b, d) => `Home Assistant was off from ${a} to ${b} (${d}).`,
    askPlace: (n, a, b) => `${n}: ${a} before, ${b} after`,
    unknown: "unknown",
    yes: "Yes, power cut",
    no: "No",
    door: "Keep the door closed so that the cold stays in.",
    intro: (n) => `${n}: what to do now?`,
    basis: (p, d) => `Measured: at most ${p}, too warm for ${d}.`,
    outage: "After the power cut, counted as if it had been this warm all the time.",
    levels: { discard: "🗑 Better throw away", today: "🍳 Cook or use today", stay: "❄️ Can stay", ask: "💊 Ask the pharmacy" },
    reasons: { fridge_long: "too warm for more than 2 hours", fridge_short: "perishable", fridge_raw: "cook through today", robust: "keeps without cooling for a while", firm: "still frozen solid", soft: "softened, use it soon", ice_cream: "do not refreeze softened ice cream", thawed_long: "thawed and too warm for more than 2 hours", thawed_raw: "thawed: cook through today, then it may be frozen again", thawed: "thawed: use today or refreeze right away", vegetable_long: "thawed and too warm for more than 6 hours", thawed_vegetable: "thawed: heat through today", thawed_fruit: "thawed: use today, heat berries through, throw away if mouldy or yeasty", medicine: "medicines that need cooling may no longer work after getting warm" },
    notKnown: "not known to Larder, so rated strictly",
    none: "Nothing is entered here.",
    caution: "This is a hint, not an all-clear. The sensor measures the air, not the food. Feel whether it is still frozen. If something smells, sticks or looks different: throw it away, do not taste it. When in doubt, throw it out.",
    sources: "Sources:",
    discard: (n) => (n === 1 ? "Throw away 1 entry" : `Throw away ${n} entries`),
    sure: (n) => (n === 1 ? "Really book 1 entry as thrown away?" : `Really book ${n} entries as thrown away?`),
    yesDiscard: "Yes, throw away",
    cancel: "Cancel",
    move: (n) => (n === 1 ? "Move 1 entry …" : `Move ${n} entries …`),
    moveTo: "Where to?",
    moveGo: "Move",
    moved: (n, a) => `${n} moved to ${a}.`,
    thrown: (n) => `${n} booked as thrown away.`,
    close: "Close",
    failed: "That did not work just now.",
    changed: "Something has changed. Please look again.",
    span: ["minute", "minutes", "hour", "hours", "day", "days"],
    spanIn: ["minute", "minutes", "hour", "hours", "day", "days"],
  },
  fr: {
    title: "🌡 Trop chaud",
    now: (c, l) => `${c} – ${l} au maximum`,
    cold: (c) => `de nouveau froid (${c})`,
    since: (d) => `depuis ${d}`,
    was: (d, p) => `trop chaud pendant ${d}, ${p} au plus`,
    show: "Que faire maintenant ?",
    done: "C'est fait",
    silentLine: (n, d) => `⚠️ ${n} : le capteur de température ne dit rien depuis ${d}. Larder ignore s'il fait froid.`,
    ask: "⚡ Y a-t-il eu une coupure de courant ?",
    askGap: (a, b, d) => `Home Assistant était arrêté de ${a} à ${b} (${d}).`,
    askPlace: (n, a, b) => `${n} : ${a} avant, ${b} après`,
    unknown: "inconnu",
    yes: "Oui, coupure",
    no: "Non",
    door: "Laissez la porte fermée pour garder le froid.",
    intro: (n) => `${n} : que faire maintenant ?`,
    basis: (p, d) => `Mesuré : ${p} au plus, trop chaud pendant ${d}.`,
    outage: "Après la coupure, compté comme s'il avait fait aussi chaud tout le temps.",
    levels: { discard: "🗑 Mieux vaut jeter", today: "🍳 À cuire ou consommer aujourd'hui", stay: "❄️ Peut rester", ask: "💊 Demander à la pharmacie" },
    reasons: { fridge_long: "trop chaud plus de 2 heures", fridge_short: "périssable", fridge_raw: "bien cuire aujourd'hui", robust: "se garde un moment sans froid", firm: "encore bien congelé", soft: "ramolli, à consommer bientôt", ice_cream: "ne pas recongeler une glace ramollie", thawed_long: "décongelé et trop chaud plus de 2 heures", thawed_raw: "décongelé : bien cuire aujourd'hui, ensuite recongélation possible", thawed: "décongelé : consommer aujourd'hui ou recongeler tout de suite", vegetable_long: "décongelé et trop chaud plus de 6 heures", thawed_vegetable: "décongelé : bien chauffer aujourd'hui", thawed_fruit: "décongelé : consommer aujourd'hui, bien chauffer les baies, jeter si moisi ou fermenté", medicine: "un médicament à conserver au froid peut ne plus agir après avoir eu chaud" },
    notKnown: "inconnu de Larder, donc évalué strictement",
    none: "Rien n'est inscrit ici.",
    caution: "C'est une indication, pas un feu vert. Le capteur mesure l'air, pas les aliments. Touchez pour savoir si c'est encore congelé. Si l'odeur, l'aspect ou la texture a changé : jetez sans goûter. En cas de doute, jetez.",
    sources: "Sources :",
    discard: (n) => (n === 1 ? "Jeter 1 élément" : `Jeter ${n} éléments`),
    sure: (n) => (n === 1 ? "Vraiment inscrire 1 élément comme jeté ?" : `Vraiment inscrire ${n} éléments comme jetés ?`),
    yesDiscard: "Oui, jeter",
    cancel: "Annuler",
    move: (n) => (n === 1 ? "Déplacer 1 élément …" : `Déplacer ${n} éléments …`),
    moveTo: "Où ?",
    moveGo: "Déplacer",
    moved: (n, a) => `${n} déplacé(s) vers ${a}.`,
    thrown: (n) => `${n} inscrit(s) comme jeté(s).`,
    close: "Fermer",
    failed: "Cela n'a pas fonctionné.",
    changed: "Quelque chose a changé. Veuillez regarder à nouveau.",
    span: ["minute", "minutes", "heure", "heures", "jour", "jours"],
    spanIn: ["minute", "minutes", "heure", "heures", "jour", "jours"],
  },
  nl: {
    title: "🌡 Te warm",
    now: (c, l) => `${c} – hoogstens ${l} is toegestaan`,
    cold: (c) => `weer koud (${c})`,
    since: (d) => `sinds ${d}`,
    was: (d, p) => `was ${d} te warm, hoogstens ${p}`,
    show: "Wat nu te doen?",
    done: "Klaar",
    silentLine: (n, d) => `⚠️ ${n}: de temperatuursensor meldt al ${d} niets. Larder weet niet of het koud is.`,
    ask: "⚡ Was de stroom uitgevallen?",
    askGap: (a, b, d) => `Home Assistant was uit van ${a} tot ${b} (${d}).`,
    askPlace: (n, a, b) => `${n}: ervoor ${a}, erna ${b}`,
    unknown: "onbekend",
    yes: "Ja, stroomuitval",
    no: "Nee",
    door: "Houd de deur dicht, dan blijft de kou erin.",
    intro: (n) => `${n}: wat nu te doen?`,
    basis: (p, d) => `Gemeten: hoogstens ${p}, ${d} te warm.`,
    outage: "Na de stroomuitval gerekend alsof het de hele tijd zo warm was.",
    levels: { discard: "🗑 Beter weggooien", today: "🍳 Vandaag koken of gebruiken", stay: "❄️ Kan blijven", ask: "💊 Vraag het de apotheek" },
    reasons: { fridge_long: "langer dan 2 uur te warm", fridge_short: "bederfelijk", fridge_raw: "vandaag goed doorgaren", robust: "blijft ook zonder koeling even goed", firm: "nog hard bevroren", soft: "zacht geworden, snel gebruiken", ice_cream: "zacht geworden ijs niet opnieuw invriezen", thawed_long: "ontdooid en langer dan 2 uur te warm", thawed_raw: "ontdooid: vandaag goed doorgaren, daarna mag het weer de vriezer in", thawed: "ontdooid: vandaag gebruiken of meteen weer invriezen", vegetable_long: "ontdooid en langer dan 6 uur te warm", thawed_vegetable: "ontdooid: vandaag goed verhitten", thawed_fruit: "ontdooid: vandaag gebruiken, bessen goed verhitten, weggooien bij schimmel of gistgeur", medicine: "medicijnen die koel moeten blijven, werken na warmte misschien niet meer" },
    notKnown: "onbekend bij Larder, daarom streng beoordeeld",
    none: "Hier is niets ingevoerd.",
    caution: "Dit is een aanwijzing, geen garantie. De sensor meet de lucht, niet het eten. Voel of het nog bevroren is. Ruikt, plakt of oogt iets anders: weg ermee, niet proeven. Bij twijfel weggooien.",
    sources: "Bronnen:",
    discard: (n) => (n === 1 ? "1 item weggooien" : `${n} items weggooien`),
    sure: (n) => (n === 1 ? "1 item echt als weggegooid boeken?" : `${n} items echt als weggegooid boeken?`),
    yesDiscard: "Ja, weggooien",
    cancel: "Annuleren",
    move: (n) => (n === 1 ? "1 item verplaatsen …" : `${n} items verplaatsen …`),
    moveTo: "Waarheen?",
    moveGo: "Verplaatsen",
    moved: (n, a) => `${n} verplaatst naar ${a}.`,
    thrown: (n) => `${n} als weggegooid geboekt.`,
    close: "Sluiten",
    failed: "Dat is net niet gelukt.",
    changed: "Er is iets veranderd. Kijk nog een keer.",
    span: ["minuut", "minuten", "uur", "uur", "dag", "dagen"],
    spanIn: ["minuut", "minuten", "uur", "uur", "dag", "dagen"],
  },
};

export const SOURCES = [
  ["foodsafety.gov (USDA, FDA, CDC)", "https://www.foodsafety.gov/food-safety-charts/food-safety-during-power-outage"],
  ["CDC", "https://www.cdc.gov/food-safety/foods/keep-food-safe-after-emergency.html"],
  ["BfR", "https://www.bfr.bund.de/fragen-und-antworten/thema/korrektes-kuehlen-von-lebensmitteln-im-privathaushalt/"],
];

export function temperatureTexts(hass) {
  return pickLang(TEXT, hass);
}

/** 45 → "45 Minuten", 200 → "3 Stunden", 4000 → "3 Tage"; rounded down. */
export function spanOf(minutes, [min, mins, hour, hours, day, days]) {
  const n = Math.max(1, Math.floor(minutes));
  if (n < 120) return `${n} ${n === 1 ? min : mins}`;
  const h = Math.floor(n / 60);
  if (h < 48) return `${h} ${h === 1 ? hour : hours}`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? day : days}`;
}

export function installTemperature(Dashboard, { el, DOMAIN }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, run, role) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (role) b.dataset.role = role;
    b.addEventListener("click", run);
    return b;
  };
  const lang = (hass) => String((hass && hass.language) || "en");
  const deg = (hass, c) => (typeof c === "number" ? `${new Intl.NumberFormat(lang(hass), { minimumFractionDigits: 0, maximumFractionDigits: 1 }).format(c).replace("-", "−")} °C` : null);
  const when = (hass, iso) => new Date(iso).toLocaleString(lang(hass), { weekday: "short", hour: "2-digit", minute: "2-digit" });
  const minutesSince = (iso) => (Date.now() - new Date(iso).getTime()) / 60000;

  proto.setTemperature = function setTemperature(res) {
    const next = res && Array.isArray(res.places) ? { places: res.places, outage: res.outage || null, silent: res.silent || [] } : null;
    if (JSON.stringify(next) === JSON.stringify(this._temperature || null)) return;
    this._temperature = next;
    this._sig = "";
    this._update();
  };

  proto.loadTemperature = async function loadTemperature() {
    try {
      this.setTemperature(await this._hass.callWS({ type: `${DOMAIN}/temperature` }));
    } catch {
      /* an older backend: nothing to show */
    }
  };

  /** On top of the start page; null as long as nothing is wrong. */
  proto.temperatureBox = function temperatureBox() {
    const data = this._temperature;
    if (!data || !(data.places.length || data.outage || data.silent.length)) return null;
    const hass = this._hass;
    const t = temperatureTexts(hass);
    const box = el("section", "stat recall temperature");
    box.dataset.role = "temperature";
    if (data.places.length || data.outage) box.setAttribute("role", "alert");
    if (data.outage) {
      const o = data.outage;
      const card = el("div", "recallitem");
      card.dataset.role = "outage";
      card.append(el("h3", "", t.ask), el("div", "sub", t.askGap(when(hass, o.from), when(hass, o.to), spanOf((new Date(o.to) - new Date(o.from)) / 60000, t.span))));
      for (const a of o.areas) card.append(el("div", "sub", t.askPlace(a.name, deg(hass, a.before) || t.unknown, deg(hass, a.after) || t.unknown)));
      const answer = async (yes) => {
        try {
          this.setTemperature(await hass.callWS({ type: `${DOMAIN}/temperature_outage`, power_cut: yes }));
        } catch {
          this.showNotice(t.failed);
        }
      };
      const acts = el("div", "actions");
      acts.append(button("", t.no, () => answer(false), "outage-no"), button("primary", t.yes, () => answer(true), "outage-yes"));
      card.append(acts);
      box.append(card);
    }
    if (data.places.length) box.append(el("h3", "", t.title));
    for (const p of data.places) {
      const card = el("div", "recallitem");
      card.dataset.area = p.area_id;
      const state = p.ended ? t.cold(deg(hass, p.temperature)) : t.now(deg(hass, p.temperature), deg(hass, p.limit));
      card.append(el("div", "title", `${p.name}: ${state}`));
      card.append(el("div", "sub", p.ended ? t.was(spanOf(p.minutes, t.span), deg(hass, p.peak)) : `${t.since(spanOf(p.minutes, t.spanIn))} · ${t.door}`));
      const acts = el("div", "actions");
      if (p.ended) {
        acts.append(button("", t.done, async () => {
          try {
            this.setTemperature(await hass.callWS({ type: `${DOMAIN}/temperature_done`, area_id: p.area_id }));
          } catch {
            this.showNotice(t.failed);
          }
        }, "temperature-done"));
      }
      acts.append(button("primary", t.show, () => this.openTemperature(p.area_id), "temperature-open"));
      card.append(acts);
      box.append(card);
    }
    for (const s of data.silent) {
      const line = el("p", "sub", t.silentLine(s.name, spanOf(minutesSince(s.since), t.spanIn)));
      line.dataset.role = "sensor-silent";
      box.append(line);
    }
    return box;
  };

  /** From the push: the list of the place that is (or was) too warm, when there is exactly one. */
  proto.openTemperatureLink = async function openTemperatureLink() {
    await this.loadTemperature();
    const places = (this._temperature && this._temperature.places) || [];
    if (places.length === 1) await this.openTemperature(places[0].area_id);
  };

  /** What to do with everything in one place. */
  proto.openTemperature = async function openTemperature(areaId, note = "") {
    const hass = this._hass;
    const t = temperatureTexts(hass);
    let data;
    try {
      data = await hass.callWS({ type: `${DOMAIN}/temperature_items`, area_id: areaId });
    } catch {
      this.showNotice(t.failed);
      this.loadTemperature();
      return;
    }
    const { place, items } = data;
    const status = el("p", "error", note);
    status.setAttribute("role", "alert");
    const picked = new Set();
    const acts = el("div", "temperatureacts");
    const list = el("div");
    list.dataset.role = "temperature-items";

    const again = (text) => this.openTemperature(areaId, text);
    const drawActs = () => {
      const n = picked.size;
      if (!n) {
        acts.replaceChildren();
        return;
      }
      acts.replaceChildren(
        button("outline", t.discard(n), () => {
          // several at once only after a question
          const ask = el("p", "", t.sure(n));
          ask.setAttribute("role", "alert");
          acts.replaceChildren(ask, button("outline", t.yesDiscard, async () => {
            try {
              const res = await hass.callWS({ type: `${DOMAIN}/temperature_discard`, area_id: areaId, device_ids: [...picked] });
              await again("");
              this.showNotice(t.thrown(res.thrown), this.undoAction ? this.undoAction() : null);
            } catch (err) {
              await again(err && err.code === "changed" ? t.changed : t.failed);
            }
          }, "temperature-discard-yes"), button("link", t.cancel, drawActs, "temperature-discard-no"));
        }, "temperature-discard"),
        ...((data.areas || []).length
          ? [button("outline", t.move(n), () => {
              const to = el("select");
              to.dataset.f = "temperature-area";
              to.setAttribute("aria-label", t.moveTo);
              for (const a of data.areas) {
                const o = el("option", "", a.name);
                o.value = a.area_id;
                to.append(o);
              }
              const label = el("label", "", t.moveTo);
              label.append(to);
              acts.replaceChildren(label, button("outline", t.moveGo, async () => {
                const name = (data.areas.find((a) => a.area_id === to.value) || {}).name;
                try {
                  const res = await hass.callWS({ type: `${DOMAIN}/shelf_move`, items: [...picked].map((device_id) => ({ device_id })), area_id: to.value, compartment: "" });
                  await again("");
                  this.showNotice(t.moved(res.moved, name), this.undoAction ? this.undoAction() : null);
                } catch (err) {
                  status.textContent = (err && err.message) || t.failed;
                  drawActs();
                }
              }, "temperature-move-go"), button("link", t.cancel, drawActs));
            }, "temperature-move")]
          : []),
      );
    };

    for (const level of ["discard", "today", "stay", "ask"]) {
      const here = items.filter((i) => i.level === level);
      if (!here.length) continue;
      const group = el("section");
      group.dataset.level = level;
      const boxes = [];
      const all = el("label", "check temperaturehead");
      const every = el("input");
      every.type = "checkbox";
      every.addEventListener("change", () => {
        for (const [box, id] of boxes) {
          box.checked = every.checked;
          if (every.checked) picked.add(id);
          else picked.delete(id);
        }
        drawActs();
      });
      all.append(every, el("h3", "", `${t.levels[level]} (${here.length})`));
      group.append(all);
      for (const i of here) {
        const row = el("label", "check temperaturerow");
        row.dataset.id = i.device_id;
        const box = el("input");
        box.type = "checkbox";
        box.addEventListener("change", () => {
          if (box.checked) picked.add(i.device_id);
          else picked.delete(i.device_id);
          every.checked = boxes.every(([b]) => b.checked);
          drawActs();
        });
        boxes.push([box, i.device_id]);
        const text = el("span", "");
        text.append(el("span", "name", i.content), el("span", "sub", [i.kind === "pack" ? null : i.name, i.compartment, t.reasons[i.reason], i.unknown ? t.notKnown : null].filter(Boolean).join(" · ")));
        row.append(box, text);
        group.append(row);
      }
      list.append(group);
    }
    if (!items.length) list.append(el("p", "note", t.none));

    const sources = el("p", "hint", `${t.sources} `);
    SOURCES.forEach(([name, url], n) => {
      const a = el("a", "", name);
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      sources.append(...(n ? [", "] : []), a);
    });
    const basis = el("p", "hint", [t.basis(deg(hass, place.peak), spanOf(place.minutes, t.span)), place.outage ? t.outage : ""].filter(Boolean).join(" "));
    basis.dataset.role = "temperature-basis";
    const caution = el("p", "note warn", t.caution);
    caution.dataset.role = "temperature-caution";
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => {
      this._closeDialog();
      this.loadTemperature();
    }, "temperature-close"));
    this._submit = null;
    this._form.replaceChildren(el("h2", "", t.intro(place.name)), basis, caution, list, acts, status, sources, buttons);
    this._overlay.hidden = false;
  };
}
