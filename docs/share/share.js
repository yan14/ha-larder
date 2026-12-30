/**
 * 7.52 (#506): shows a recipe that is packed into the address (see custom_components/larder/recipe_share.py).
 *
 * Anybody can write such a link, so everything in it is untrusted: it is only ever put on the page as text, with limits
 * for size and length, and only an http(s) address becomes a link.
 */
const MAX_CODE = 12000;
const MAX_UNPACKED = 64000;
const MAX_LINES = 100;
const MAX_LINE = 300;

/** "45 min", from two hours on "13 h" or "2 h 30 min". */
const time = (n, hours, minutes) => (n < 120 ? `${n} ${minutes}` : `${Math.floor(n / 60)} ${hours}${n % 60 ? ` ${n % 60} ${minutes}` : ""}`);

const TEXT = {
  de: {
    ingredients: "Zutaten", steps: "Zubereitung", servings: (n) => `Für ${n} ${n === 1 ? "Person" : "Personen"}`, minutes: (n) => time(n, "Std.", "Min."), work: (n) => `${n} Min. Arbeit`,
    source: "Quelle", copy: "Link kopieren", copied: "Kopiert ✓", print: "Drucken",
    useTitle: "Du nutzt Larder?", use: "Scanne den QR-Code in Larder mit 📷, oder kopiere den Link und füge ihn unter Rezepte → 🔗 Link ein. Auf dem Handy mit der Home-Assistant-App geht es auch direkt:",
    open: "In Larder öffnen", foot: "Das Rezept steckt im Link selbst und wurde nicht hochgeladen. Es kommt von der Person, die dir den Link gegeben hat; Larder hat es nicht geprüft.",
    about: "Larder ist eine kostenlose Vorratsverwaltung für Home Assistant.", more: "Mehr dazu",
    none: "Kein Rezept", noneText: "In diesem Link steckt kein Rezept.", broken: "Das Rezept ist unvollständig", brokenText: "Der Link wurde vermutlich abgeschnitten. Bitte ihn dir noch einmal schicken lassen oder den QR-Code neu scannen.",
    version: "Neueres Format", versionText: "Dieses Rezept wurde mit einer neueren Version geteilt. Lade die Seite neu.", old: "Browser zu alt", oldText: "Dieser Browser kann das Rezept nicht auspacken. Bitte einen aktuellen Browser nehmen.",
  },
  en: {
    ingredients: "Ingredients", steps: "Method", servings: (n) => `Serves ${n}`, minutes: (n) => time(n, "h", "min"), work: (n) => `${n} min work`,
    source: "Source", copy: "Copy link", copied: "Copied ✓", print: "Print",
    useTitle: "Do you use Larder?", use: "Scan the QR code in Larder with 📷, or copy the link and paste it under Recipes → 🔗 Link. On a phone with the Home Assistant app it also works directly:",
    open: "Open in Larder", foot: "The recipe is in the link itself and was not uploaded. It comes from the person who gave you the link; Larder has not checked it.",
    about: "Larder is a free pantry manager for Home Assistant.", more: "Learn more",
    none: "No recipe", noneText: "There is no recipe in this link.", broken: "The recipe is incomplete", brokenText: "The link was probably cut off. Please ask for it again or scan the QR code once more.",
    version: "Newer format", versionText: "This recipe was shared with a newer version. Please reload the page.", old: "Browser too old", oldText: "This browser cannot unpack the recipe. Please use a current one.",
  },
  fr: {
    ingredients: "Ingrédients", steps: "Préparation", servings: (n) => `Pour ${n} ${n === 1 ? "personne" : "personnes"}`, minutes: (n) => time(n, "h", "min"), work: (n) => `${n} min de travail`,
    source: "Source", copy: "Copier le lien", copied: "Copié ✓", print: "Imprimer",
    useTitle: "Vous utilisez Larder ?", use: "Scannez le QR code dans Larder avec 📷, ou copiez le lien et collez-le sous Recettes → 🔗 Lien. Sur un téléphone avec l'application Home Assistant, cela marche aussi directement :",
    open: "Ouvrir dans Larder", foot: "La recette est dans le lien lui-même et n'a pas été envoyée en ligne. Elle vient de la personne qui vous a donné le lien ; Larder ne l'a pas vérifiée.",
    about: "Larder est un gestionnaire de provisions gratuit pour Home Assistant.", more: "En savoir plus",
    none: "Pas de recette", noneText: "Ce lien ne contient pas de recette.", broken: "La recette est incomplète", brokenText: "Le lien a sans doute été coupé. Demandez-le à nouveau ou scannez encore le QR code.",
    version: "Format plus récent", versionText: "Cette recette a été partagée avec une version plus récente. Rechargez la page.", old: "Navigateur trop ancien", oldText: "Ce navigateur ne peut pas ouvrir la recette. Utilisez-en un récent.",
  },
  nl: {
    ingredients: "Ingrediënten", steps: "Bereiding", servings: (n) => `Voor ${n} ${n === 1 ? "persoon" : "personen"}`, minutes: (n) => time(n, "uur", "min"), work: (n) => `${n} min werk`,
    source: "Bron", copy: "Link kopiëren", copied: "Gekopieerd ✓", print: "Afdrukken",
    useTitle: "Gebruik je Larder?", use: "Scan de QR-code in Larder met 📷, of kopieer de link en plak hem onder Recepten → 🔗 Link. Op een telefoon met de Home Assistant-app gaat het ook rechtstreeks:",
    open: "Openen in Larder", foot: "Het recept zit in de link zelf en is niet geüpload. Het komt van degene die je de link gaf; Larder heeft het niet gecontroleerd.",
    about: "Larder is gratis voorraadbeheer voor Home Assistant.", more: "Meer weten",
    none: "Geen recept", noneText: "In deze link zit geen recept.", broken: "Het recept is onvolledig", brokenText: "De link is waarschijnlijk afgekapt. Vraag hem opnieuw of scan de QR-code nog eens.",
    version: "Nieuwer formaat", versionText: "Dit recept is gedeeld met een nieuwere versie. Laad de pagina opnieuw.", old: "Browser te oud", oldText: "Deze browser kan het recept niet uitpakken. Gebruik een recente browser.",
  },
};

/** One line of text: no control characters, nothing that turns the direction of the text. */
export function plain(value, limit = MAX_LINE) {
  if (typeof value !== "string" && typeof value !== "number") return "";
  return String(value).slice(0, limit * 4).replace(/[\r\n\t]/g, " ").replace(/(?!\u200d)[\p{Cc}\p{Cf}\p{Cs}\p{Co}]/gu, "").replace(/\s+/g, " ").trim().slice(0, limit).trim();
}

const lines = (value) => (Array.isArray(value) ? value.slice(0, MAX_LINES).map((v) => plain(v)).filter(Boolean) : []);
const number = (value, most) => (Number.isInteger(value) && value >= 1 && value <= most ? value : null);

export function sourceUrl(value) {
  if (typeof value !== "string" || value.length > 500 || !/^https?:\/\/[^\s"'<>\\]+$/.test(value)) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

async function unpack(bytes) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_UNPACKED) {
      reader.cancel().catch(() => {});
      throw new Error("too big");
    }
    parts.push(value);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(await new Blob(parts).arrayBuffer());
}

/** The recipe of a code, or { error: "none" | "broken" | "version" | "old" }. */
export async function read(code) {
  if (!code) return { error: "none" };
  if (code.length > MAX_CODE || !/^[0-9][\w-]+$/.test(code)) return { error: "broken" };
  if (code[0] !== "1") return { error: "version" };
  if (typeof DecompressionStream === "undefined") return { error: "old" };
  try {
    const raw = atob(code.slice(1).replace(/-/g, "+").replace(/_/g, "/"));
    const data = JSON.parse(await unpack(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    const recipe = {
      title: plain(data.t, 120), ingredients: lines(data.i), steps: lines(data.s),
      servings: number(data.p, 100), minutes: number(data.m, 1440), work: number(data.w, 1440), url: sourceUrl(data.u),
    };
    return recipe.title && (recipe.ingredients.length || recipe.steps.length) ? recipe : { error: "broken" };
  } catch {
    return { error: "broken" };
  }
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text; // never as HTML
  return node;
}

function button(text, run) {
  const b = el("button", "", text);
  b.type = "button";
  b.addEventListener("click", () => run(b));
  return b;
}

const isHeading = (line) => /:$/.test(line) && line.length <= 60 && !/\d/.test(line);

export function show(root, recipe, code, language) {
  const lang = Object.keys(TEXT).includes(language) ? language : "en";
  const t = TEXT[lang];
  document.documentElement.lang = lang;
  const about = el("footer");
  const link = el("a", "", t.more);
  link.href = "https://github.com/yan14/ha-larder";
  link.rel = "noopener noreferrer";
  const project = el("p", "", `${t.about} `);
  project.append(link);
  if (recipe.error) {
    document.title = `${t[recipe.error]} – Larder`;
    about.append(project);
    root.replaceChildren(el("h1", "", t[recipe.error]), el("p", "", t[`${recipe.error}Text`]), about);
    return;
  }
  document.title = `${recipe.title} – Larder`;
  const meta = [recipe.servings && t.servings(recipe.servings), recipe.minutes && t.minutes(recipe.minutes), recipe.work && recipe.work !== recipe.minutes && t.work(recipe.work)].filter(Boolean);
  const out = [el("h1", "", recipe.title)];
  if (meta.length) out.push(el("p", "sub", meta.join(" · ")));
  if (recipe.ingredients.length) {
    out.push(el("h2", "", t.ingredients));
    let list = null;
    for (const line of recipe.ingredients) {
      if (isHeading(line)) {
        out.push(el("h3", "", line.replace(/\s*:$/, "")));
        list = null;
        continue;
      }
      if (!list) out.push((list = el("ul")));
      list.append(el("li", "", line));
    }
  }
  if (recipe.steps.length) {
    const list = el("ol");
    for (const step of recipe.steps) list.append(el("li", "", step));
    out.push(el("h2", "", t.steps), list);
  }
  if (recipe.url) {
    const p = el("p", "source", `${t.source}: `);
    const a = el("a", "", recipe.url.hostname);
    a.href = recipe.url.href;
    a.rel = "noopener noreferrer nofollow";
    p.append(a);
    out.push(p);
  }
  const actions = el("div", "actions");
  actions.append(
    button(t.copy, async (b) => {
      try {
        await navigator.clipboard.writeText(location.href);
        b.textContent = t.copied;
      } catch {
        /* the address bar has it too */
      }
    }),
    button(t.print, () => window.print()),
  );
  const box = el("section", "box");
  const open = el("a", "button", t.open);
  open.href = `homeassistant://navigate/larder?share=${encodeURIComponent(code)}`;
  box.append(el("h2", "", t.useTitle), el("p", "", t.use), open);
  about.append(el("p", "", t.foot), project);
  root.replaceChildren(...out, actions, box, about);
}

async function start() {
  const root = document.getElementById("recipe");
  if (!root) return;
  const code = location.hash.slice(1);
  const asked = new URLSearchParams(location.search).get("lang") || navigator.language || "en";
  show(root, await read(code), code, asked.slice(0, 2).toLowerCase());
}

if (typeof document !== "undefined" && document.getElementById("recipe")) {
  window.addEventListener("hashchange", start);
  start();
}
