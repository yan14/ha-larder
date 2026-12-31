// 7.13 (#386): an optional five-step tour of the online demo – fill a container → put away → recipe idea →
// shopping mode → ask by voice. Each step opens the place in the real dashboard and marks what to look at.
// Skippable; whether it was done or skipped is remembered per browser (localStorage "larder-demo-tour").
// Started with ?tour=1 (link on the start page and in the README) or the 🧭 button in the demo bar.

export const TOUR_KEY = "larder-demo-tour";

export const TOUR_TEXT = {
  de: {
    offer: "Neu hier? Eine kurze Tour zeigt Larder in fünf Schritten.",
    start: "🧭 Tour starten",
    later: "Nein, danke",
    step: (i, n) => `Schritt ${i} von ${n}`,
    back: "Zurück",
    next: "Weiter",
    done: "Fertig",
    skip: "Tour beenden",
    button: "🧭 Tour",
    steps: [
      ["Behälter befüllen", "Ein leerer Behälter: Inhalt, Menge und Ort eintragen – das MHD schlägt Larder selbst vor. Der NFC-Tag am Deckel öffnet genau diesen Behälter."],
      ["Einräumen", "Nach dem Einkauf: Barcode scannen oder ein Foto vom Einkauf machen. Larder legt die Packungen an und merkt sich den Platz."],
      ["Rezeptidee", "Was kann ich kochen? Rezepte aus dem Vorrat – was bald abläuft zuerst. Mit Wochenplan, Kochmodus und Einkaufsliste."],
      ["Einkaufsmodus", "Im Laden: alles nach Abteilungen sortiert. Abhaken bucht es gleich in den Vorrat."],
      ["Per Sprache fragen", "„Was läuft bald ab?“ – Larder antwortet über Assist, Alexa oder den Voice PE. Hier kannst du einen Satz ausprobieren."],
    ],
    voiceSample: "Was läuft bald ab?",
  },
  en: {
    offer: "New here? A short tour shows Larder in five steps.",
    start: "🧭 Start the tour",
    later: "No, thanks",
    step: (i, n) => `Step ${i} of ${n}`,
    back: "Back",
    next: "Next",
    done: "Done",
    skip: "End the tour",
    button: "🧭 Tour",
    steps: [
      ["Fill a container", "An empty container: enter the contents, amount and place – Larder suggests the best-before date itself. The NFC tag on the lid opens exactly this container."],
      ["Put away", "After shopping: scan the barcode or take a photo of the shopping. Larder creates the packs and remembers the place."],
      ["Recipe idea", "What can I cook? Recipes from the stock – what expires soon first. With week plan, cooking mode and shopping list."],
      ["Shopping mode", "In the shop: everything sorted by aisle. Ticking off books it into the stock right away."],
      ["Ask by voice", "“What expires soon?” – Larder answers through Assist, Alexa or the Voice PE. Try a sentence here."],
    ],
    voiceSample: "What expires soon?",
  },
  fr: {
    offer: "Nouveau ici ? Une courte visite montre Larder en cinq étapes.",
    start: "🧭 Commencer la visite",
    later: "Non, merci",
    step: (i, n) => `Étape ${i} sur ${n}`,
    back: "Retour",
    next: "Suivant",
    done: "Terminé",
    skip: "Arrêter la visite",
    button: "🧭 Visite",
    steps: [
      ["Remplir un contenant", "Un contenant vide : saisis le contenu, la quantité et l'espace – Larder propose lui-même la date. Le tag NFC sur le couvercle ouvre exactement ce contenant."],
      ["Ranger", "Après les courses : scanne le code-barres ou prends une photo des courses. Larder crée les emballages et retient l'emplacement."],
      ["Idée de recette", "Que puis-je cuisiner ? Des recettes avec le stock – ce qui périme bientôt d'abord. Avec planning, mode cuisine et liste de courses."],
      ["Mode courses", "Au magasin : tout trié par rayon. Cocher l'ajoute aussitôt au stock."],
      ["Demander à voix haute", "« Qu'est-ce qui périme bientôt ? » – Larder répond via Assist, Alexa ou le Voice PE. Essaie une phrase ici."],
    ],
    voiceSample: "Qu'est-ce qui périme bientôt ?",
  },
  nl: {
    offer: "Nieuw hier? Een korte rondleiding toont Larder in vijf stappen.",
    start: "🧭 Rondleiding starten",
    later: "Nee, bedankt",
    step: (i, n) => `Stap ${i} van ${n}`,
    back: "Terug",
    next: "Verder",
    done: "Klaar",
    skip: "Rondleiding stoppen",
    button: "🧭 Rondleiding",
    steps: [
      ["Doos vullen", "Een lege doos: inhoud, hoeveelheid en plek invullen – de THT stelt Larder zelf voor. De NFC-tag op het deksel opent precies deze doos."],
      ["Opruimen", "Na het boodschappen doen: barcode scannen of een foto van de boodschappen maken. Larder maakt de verpakkingen aan en onthoudt de plek."],
      ["Receptidee", "Wat kan ik koken? Recepten uit de voorraad – wat binnenkort verloopt eerst. Met weekplan, kookmodus en boodschappenlijst."],
      ["Boodschappenmodus", "In de winkel: alles op afdeling gesorteerd. Afvinken boekt het meteen in de voorraad."],
      ["Met je stem vragen", "„Wat verloopt binnenkort?” – Larder antwoordt via Assist, Alexa of de Voice PE. Probeer hier een zin."],
    ],
    voiceSample: "Wat verloopt binnenkort?",
  },
};

const STYLE = `
  #demotour { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); z-index: 20; width: min(92vw, 520px);
    padding: 14px 16px; border-radius: 14px; background: var(--card-background-color); color: var(--primary-text-color);
    box-shadow: 0 4px 18px rgba(0, 0, 0, .35); border: 2px solid var(--primary-color); font-size: 15px; }
  #demotour h2 { margin: 2px 0 6px; font-size: 18px; }
  #demotour .count { color: var(--secondary-text-color); font-size: 13px; }
  #demotour .buttons { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; margin-top: 10px; }
  #demotour button { font: inherit; min-height: 40px; padding: 4px 14px; border-radius: 10px; border: 1px solid var(--divider-color);
    background: var(--secondary-background-color); color: var(--primary-text-color); cursor: pointer; }
  #demotour button.primary { background: var(--primary-color); color: var(--text-primary-color); border-color: var(--primary-color); }
`;
const HIGHLIGHT = "[data-tour-hl] { outline: 3px solid var(--primary-color) !important; outline-offset: 3px; border-radius: 10px; }";

/** Close every open dialog: those of the dashboard and those of the container view inside it (filling a container). */
export function closeDialogs(el) {
  if (el._closeDialog) el._closeDialog();
  const inner = el._classic && el._classic.shadowRoot;
  if (inner) for (const overlay of inner.querySelectorAll(".overlay")) overlay.hidden = true;
}

/** The five steps: what each one opens in the dashboard and what it marks. */
export function tourSteps(el, t) {
  const close = () => closeDialogs(el);
  return [
    { open: async () => { close(); el.setView("containers"); const empty = (el._rows ? el._rows() : []).find((r) => r.content === ""); if (empty && el._classic) el._classic.openFillDialog(empty.id); }, mark: "form.dialog" },
    { open: async () => { close(); el.setView("containers"); if (el.openPutAway) el.openPutAway({ noScan: true }); }, mark: "form.dialog" },
    { open: async () => { close(); el.setView("recipes"); }, mark: "main" },
    { open: async () => { close(); el.setView("shopping"); }, mark: "main" },
    {
      open: async () => {
        close();
        if (!el.openVoiceSetup) return;
        el.openVoiceSetup();
        const root = el.shadowRoot;
        const input = root && root.querySelector('[data-f="voice-try"]');
        if (input) {
          input.value = t.voiceSample;
          const ask = root.querySelector('[data-role="voice-ask"]');
          if (ask) ask.click();
        }
      },
      mark: ".voicetry",
    },
  ];
}

function storage(store) {
  try {
    return store || window.localStorage;
  } catch {
    return null;
  }
}

export function tourSeen(store) {
  try {
    return Boolean(storage(store) && storage(store).getItem(TOUR_KEY));
  } catch {
    return false;
  }
}

function remember(store, value) {
  try {
    if (storage(store)) storage(store).setItem(TOUR_KEY, value);
  } catch {
    /* private mode: just not remembered */
  }
}

/** Set up the tour: the offer on the first visit (or with ?tour=1 right away) and the button in the demo bar. */
export function setupTour({ el, lang, doc = document, store, bar, autostart = false }) {
  const t = TOUR_TEXT[lang] || TOUR_TEXT.en;
  if (!doc.getElementById("demotourstyle")) {
    const style = doc.createElement("style");
    style.id = "demotourstyle";
    style.textContent = STYLE;
    doc.head.appendChild(style);
  }
  const steps = tourSteps(el, t);
  let index = 0;
  let card = null;

  const unmark = () => {
    const root = el.shadowRoot;
    if (root) for (const node of root.querySelectorAll("[data-tour-hl]")) node.removeAttribute("data-tour-hl");
  };
  const mark = (selector) => {
    unmark();
    const root = el.shadowRoot;
    if (!root) return;
    if (!root.getElementById("tourhl")) {
      const style = doc.createElement("style");
      style.id = "tourhl";
      style.textContent = HIGHLIGHT;
      root.appendChild(style);
    }
    const node = root.querySelector(selector);
    if (node) node.setAttribute("data-tour-hl", "");
  };
  const end = (value) => {
    unmark();
    if (card) closeDialogs(el); // nothing the tour opened stays behind
    if (card) card.remove();
    card = null;
    remember(store, value);
  };
  const button = (label, cls, onClick, role) => {
    const b = doc.createElement("button");
    b.type = "button";
    b.textContent = label;
    if (cls) b.className = cls;
    b.dataset.role = role;
    b.addEventListener("click", onClick);
    return b;
  };
  const frame = () => {
    if (!card) {
      card = doc.createElement("section");
      card.id = "demotour";
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-live", "polite");
      doc.body.appendChild(card);
    }
    return card;
  };
  const show = async (i) => {
    index = i;
    await steps[i].open();
    await new Promise((r) => setTimeout(r, 60));
    mark(steps[i].mark);
    const box = frame();
    const [title, text] = t.steps[i];
    const count = doc.createElement("div");
    count.className = "count";
    count.textContent = t.step(i + 1, steps.length);
    const h2 = doc.createElement("h2");
    h2.textContent = title;
    const p = doc.createElement("p");
    p.textContent = text;
    const buttons = doc.createElement("div");
    buttons.className = "buttons";
    buttons.append(button(t.skip, "", () => end("skipped"), "tour-skip"));
    if (i > 0) buttons.append(button(t.back, "", () => show(i - 1), "tour-back"));
    const last = i === steps.length - 1;
    buttons.append(button(last ? t.done : t.next, "primary", () => (last ? end("done") : show(i + 1)), last ? "tour-done" : "tour-next"));
    box.replaceChildren(count, h2, p, buttons);
  };
  const offer = () => {
    const box = frame();
    const p = doc.createElement("p");
    p.textContent = t.offer;
    const buttons = doc.createElement("div");
    buttons.className = "buttons";
    buttons.append(button(t.later, "", () => end("skipped"), "tour-later"), button(t.start, "primary", () => show(0), "tour-start"));
    box.replaceChildren(p, buttons);
  };
  if (bar) bar.appendChild(button(t.button, "", () => show(0), "tour-open"));
  if (autostart) show(0);
  else if (!tourSeen(store)) offer();
  return { show, end, get index() { return index; } };
}
