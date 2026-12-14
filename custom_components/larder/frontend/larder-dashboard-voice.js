/**
 * Larder dashboard (7.0, Block 85): Larder by voice – More → 🗣 Voice.
 *
 * #348/#349: example sentences, one-tap import of the Assist blueprint and a field to try a sentence right here
 * (it goes through Home Assistant's own conversation agent). #350: the script blueprint for Alexa and other
 * speakers. AI conversation agents know Larder's intents without any setup – the dialog says so.
 * `installVoice` attaches the methods to the dashboard class.
 */

const { pickLang } = await import(`./larder-lang.js${new URL(import.meta.url).search}`);

const BASE = "https://github.com/yan14/ha-larder/blob/main/blueprints/";
const IMPORT = "https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=";
export const VOICE_BLUEPRINTS = { assist: "automation/larder/voice.yaml", speaker: "script/larder/speaker_answer.yaml" };

export function voiceImportUrl(which) {
  return `${IMPORT}${encodeURIComponent(`${BASE}${VOICE_BLUEPRINTS[which]}`)}`;
}

const TEXT = {
  de: {
    quotes: ["„", "“"],
    menu: "🗣 Per Sprache",
    title: "🗣 Larder per Sprache",
    intro: "Frag Larder oder buche per Sprache – mit Assist am Handy, an der Uhr, mit Voice PE oder einem KI-Assistenten. Buchungen stehen im Journal als „per Sprache“ und lassen sich dort rückgängig machen.",
    askTitle: "Fragen",
    ask: ["Haben wir noch Milch?", "Wo ist der Ketchup?", "Was läuft bald ab?", "Was ist in Dose 3?", "Was koche ich heute?", "Was geht zur Neige?", "Was steht auf der Einkaufsliste?", "Was haben wir im Kühlschrank?", "Wie lange hält offene Sahne?", "Was ist hier?", "Was gibt es morgen?", "Was fehlt noch bei dm?", "Welche Batterien braucht der Rauchmelder?"],
    bookTitle: "Buchen",
    book: ["Ich habe 2 Joghurts gegessen.", "Der Salat ist schlecht.", "Ich habe den Ketchup angebrochen.", "Butter auf die Einkaufsliste.", "Ich habe Milch gekauft.", "Ich habe das Chili eingefroren.", "Fülle Dose 3 mit Chili.", "Mach das rückgängig.", "Plane Lasagne für Freitag.", "Wir haben gekocht.", "Wasserfilter gewechselt."],
    unclear: "Passt ein Name zu mehreren Produkten (Heinz Ketchup, Curry Ketchup), fragt Larder nach, statt zu raten. Auf Voice PE und anderen Satelliten fragt Larder direkt zurück („Auf die Einkaufsliste?“ – „Ja“), und „hier“ ist der Bereich des Lautsprechers.",
    assistTitle: "Assist (eingebauter Sprachassistent)",
    assistHint: "Einmal den Blueprint importieren und eine Automatisierung daraus erstellen – dann versteht Assist die Sätze auf Deutsch, Englisch, Französisch und Niederländisch.",
    aiTitle: "KI-Assistent",
    aiHint: "Nutzt du einen KI-Gesprächsagenten (OpenAI, Anthropic, Google, Ollama) mit der Steuerung über Assist, kennt er Larder schon – ganz ohne Einrichtung und mit freien Formulierungen.",
    speakerTitle: "Alexa und andere Lautsprecher",
    speakerHint: "Feste Fragen (Was läuft bald ab? Was koche ich heute?) über ein Skript: Alexa-Routine mit deinem Satz → Skript starten → das Echo sagt die Antwort. Produktnamen kann eine Routine nicht weitergeben – dafür Assist nutzen.",
    importLink: "Blueprint importieren",
    adminOnly: "Den Blueprint importiert ein Administrator.",
    tryTitle: "Ausprobieren",
    tryPlaceholder: "z. B. Haben wir noch Milch?",
    tryButton: "Fragen",
    tryLabel: "Satz zum Ausprobieren",
    tryNoMatch: "Das hat Assist nicht verstanden – ist der Blueprint importiert und eine Automatisierung daraus erstellt?",
    tryFailed: "Assist ist gerade nicht erreichbar.",
    close: "Schließen",
  },
  en: {
    quotes: ["“", "”"],
    menu: "🗣 By voice",
    title: "🗣 Larder by voice",
    intro: "Ask Larder or book by voice – with Assist on the phone, the watch, Voice PE or an AI assistant. Bookings are in the journal as “by voice” and can be undone there.",
    askTitle: "Ask",
    ask: ["Do we have milk?", "Where is the ketchup?", "What expires soon?", "What is in box 3?", "What shall I cook today?", "What is running low?", "What is on the shopping list?", "What do we have in the fridge?", "How long does opened cream keep?", "What is here?", "What's for dinner tomorrow?", "What do we need at Aldi?", "Which batteries does the smoke detector need?"],
    bookTitle: "Book",
    book: ["I ate 2 yoghurts.", "The salad is bad.", "I opened the ketchup.", "Put butter on the shopping list.", "I bought milk.", "I froze the chili.", "Fill box 3 with chili.", "Undo that.", "Plan lasagne for Friday.", "We cooked.", "Water filter changed."],
    unclear: "If a name fits several products (Heinz Ketchup, Curry Ketchup), Larder asks back instead of guessing. On Voice PE and other satellites Larder asks back right away (“Onto the shopping list?” – “Yes”), and “here” is the speaker's area.",
    assistTitle: "Assist (built-in voice assistant)",
    assistHint: "Import the blueprint once and create an automation from it – then Assist understands the sentences in English, German, French and Dutch.",
    aiTitle: "AI assistant",
    aiHint: "If you use an AI conversation agent (OpenAI, Anthropic, Google, Ollama) with Assist control, it already knows Larder – no setup, and you can phrase things freely.",
    speakerTitle: "Alexa and other speakers",
    speakerHint: "Fixed questions (What expires soon? What shall I cook today?) through a script: an Alexa routine with your phrase → start the script → the Echo says the answer. A routine cannot pass product names – use Assist for those.",
    importLink: "Import blueprint",
    adminOnly: "An administrator imports the blueprint.",
    tryTitle: "Try it",
    tryPlaceholder: "e.g. Do we have milk?",
    tryButton: "Ask",
    tryLabel: "Sentence to try",
    tryNoMatch: "Assist did not understand that – is the blueprint imported and an automation created from it?",
    tryFailed: "Assist cannot be reached right now.",
    close: "Close",
  },
  fr: {
    quotes: ["« ", " »"],
    menu: "🗣 À la voix",
    title: "🗣 Larder à la voix",
    intro: "Interroge Larder ou réserve à la voix – avec Assist sur le téléphone, la montre, Voice PE ou un assistant IA. Les réservations figurent dans le journal comme « à la voix » et peuvent y être annulées.",
    askTitle: "Demander",
    ask: ["Est-ce qu'on a encore du lait ?", "Où est le ketchup ?", "Qu'est-ce qui périme bientôt ?", "Qu'est-ce qu'il y a dans la boîte 3 ?", "Qu'est-ce que je cuisine aujourd'hui ?", "Qu'est-ce qui va manquer ?", "Qu'est-ce qu'il y a sur la liste de courses ?", "Qu'est-ce qu'on a dans le frigo ?", "Combien de temps se conserve la crème entamée ?", "Qu'est-ce qu'il y a ici ?", "Qu'est-ce qu'on mange demain ?"],
    bookTitle: "Réserver",
    book: ["J'ai mangé le yaourt.", "J'ai jeté la salade.", "J'ai entamé le ketchup.", "Mets du beurre sur la liste de courses.", "Remplis la boîte 3 avec du chili.", "J'ai acheté du lait.", "J'ai congelé le chili.", "Annule ça.", "Prévois des lasagnes pour vendredi."],
    unclear: "Si un nom correspond à plusieurs produits, Larder demande au lieu de deviner. Sur Voice PE et les autres satellites, Larder pose la question directement (« Sur la liste de courses ? » – « Oui »), et « ici » est la pièce de l'enceinte.",
    assistTitle: "Assist (assistant vocal intégré)",
    assistHint: "Importe le blueprint une fois et crée une automatisation – Assist comprend alors les phrases en français, allemand, anglais et néerlandais.",
    aiTitle: "Assistant IA",
    aiHint: "Si tu utilises un agent de conversation IA (OpenAI, Anthropic, Google, Ollama) avec le contrôle via Assist, il connaît déjà Larder – sans configuration.",
    speakerTitle: "Alexa et autres enceintes",
    speakerHint: "Questions fixes via un script : une routine Alexa avec ta phrase → lancer le script → l'Echo lit la réponse. Une routine ne peut pas transmettre de noms de produits – utilise Assist pour cela.",
    importLink: "Importer le blueprint",
    adminOnly: "Un administrateur importe le blueprint.",
    tryTitle: "Essayer",
    tryPlaceholder: "p. ex. Est-ce qu'on a encore du lait ?",
    tryButton: "Demander",
    tryLabel: "Phrase à essayer",
    tryNoMatch: "Assist n'a pas compris – le blueprint est-il importé et une automatisation créée ?",
    tryFailed: "Assist n'est pas joignable pour le moment.",
    close: "Fermer",
  },
  nl: {
    quotes: ["„", "”"],
    menu: "🗣 Met spraak",
    title: "🗣 Larder met spraak",
    intro: "Vraag Larder iets of boek met spraak – met Assist op de telefoon, het horloge, Voice PE of een AI-assistent. Boekingen staan in het journaal als „met spraak” en kunnen daar ongedaan worden gemaakt.",
    askTitle: "Vragen",
    ask: ["Hebben we nog melk?", "Waar is de ketchup?", "Wat verloopt binnenkort?", "Wat zit er in bak 3?", "Wat kook ik vandaag?", "Wat raakt op?", "Wat staat er op de boodschappenlijst?", "Wat hebben we in de koelkast?", "Hoe lang is aangebroken room houdbaar?", "Wat ligt hier?", "Wat eten we morgen?"],
    bookTitle: "Boeken",
    book: ["Ik heb de yoghurt opgegeten.", "Ik heb de sla weggegooid.", "Ik heb de ketchup aangebroken.", "Zet boter op de boodschappenlijst.", "Vul bak 3 met chili.", "Ik heb melk gekocht.", "Ik heb de chili ingevroren.", "Maak dat ongedaan.", "Plan lasagne voor vrijdag."],
    unclear: "Past een naam bij meerdere producten, dan vraagt Larder door in plaats van te raden. Op Voice PE en andere satellieten vraagt Larder meteen terug („Op de boodschappenlijst?” – „Ja”), en „hier” is de ruimte van de speaker.",
    assistTitle: "Assist (ingebouwde spraakassistent)",
    assistHint: "Importeer de blueprint één keer en maak er een automatisering van – dan begrijpt Assist de zinnen in het Nederlands, Duits, Engels en Frans.",
    aiTitle: "AI-assistent",
    aiHint: "Gebruik je een AI-gespreksagent (OpenAI, Anthropic, Google, Ollama) met bediening via Assist, dan kent die Larder al – zonder instellen.",
    speakerTitle: "Alexa en andere speakers",
    speakerHint: "Vaste vragen via een script: een Alexa-routine met jouw zin → het script starten → de Echo zegt het antwoord. Een routine kan geen productnamen doorgeven – gebruik daarvoor Assist.",
    importLink: "Blueprint importeren",
    adminOnly: "Een beheerder importeert de blueprint.",
    tryTitle: "Uitproberen",
    tryPlaceholder: "bijv. Hebben we nog melk?",
    tryButton: "Vragen",
    tryLabel: "Zin om uit te proberen",
    tryNoMatch: "Assist begreep dat niet – is de blueprint geïmporteerd en een automatisering gemaakt?",
    tryFailed: "Assist is nu niet bereikbaar.",
    close: "Sluiten",
  },
};

export function voiceTexts(hass) {
  return pickLang(TEXT, hass);
}

export function installVoice(Dashboard, { el, isAdmin }) {
  const proto = Dashboard.prototype;
  const button = (cls, label, onClick) => {
    const b = el("button", cls, label);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  };
  const examples = (title, sentences, [open, close]) => {
    const box = el("div", "voiceexamples");
    const list = el("ul");
    for (const s of sentences) list.append(el("li", "", `${open}${s}${close}`));
    box.append(el("h3", "", title), list);
    return box;
  };

  proto.openVoiceSetup = function openVoiceSetup() {
    const hass = this._hass;
    const t = voiceTexts(hass);
    const admin = isAdmin(hass);
    const section = (role, title, hint, which) => {
      const box = el("div", "voicesection");
      box.dataset.role = role;
      box.append(el("h3", "", title), el("p", "hint", hint));
      if (which && admin) {
        const link = el("a", "pdf", `📥 ${t.importLink}`);
        link.href = voiceImportUrl(which);
        link.target = "_blank";
        link.rel = "noopener";
        link.dataset.role = `voice-import-${which}`;
        box.append(link);
      } else if (which) {
        box.append(el("p", "hint", t.adminOnly));
      }
      return box;
    };
    // try a sentence through Home Assistant's own conversation agent
    const input = el("input");
    input.type = "text";
    input.placeholder = t.tryPlaceholder;
    input.setAttribute("aria-label", t.tryLabel);
    input.dataset.f = "voice-try";
    const answer = el("p", "voiceanswer");
    answer.dataset.role = "voice-answer";
    answer.setAttribute("aria-live", "polite");
    const ask = button("", t.tryButton, async () => {
      const text = input.value.trim();
      if (!text) {
        input.focus();
        return;
      }
      try {
        const res = await hass.callWS({ type: "conversation/process", text, language: hass.language });
        const response = (res && res.response) || {};
        const speech = ((response.speech || {}).plain || {}).speech || "";
        answer.textContent = response.response_type === "error" && (response.data || {}).code === "no_intent_match" ? t.tryNoMatch : speech || t.tryNoMatch;
      } catch {
        answer.textContent = t.tryFailed;
      }
    });
    ask.dataset.role = "voice-ask";
    const tryRow = el("div", "voicetry");
    tryRow.append(input, ask);
    const buttons = el("div", "buttons");
    buttons.append(button("cancel", t.close, () => this._closeDialog()));
    this._form.replaceChildren(
      el("h2", "", t.title),
      el("p", "hint", t.intro),
      examples(t.askTitle, t.ask, t.quotes),
      examples(t.bookTitle, t.book, t.quotes),
      el("p", "hint", t.unclear),
      section("voice-assist", t.assistTitle, t.assistHint, "assist"),
      section("voice-ai", t.aiTitle, t.aiHint, null),
      section("voice-speaker", t.speakerTitle, t.speakerHint, "speaker"),
      el("h3", "", t.tryTitle),
      tryRow,
      answer,
      buttons,
    );
    this._submit = async () => ask.click();
    this._overlay.hidden = false;
  };
}
