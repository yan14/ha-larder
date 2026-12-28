/**
 * 7.27: small helpers the panel and several dashboard parts need – in one place instead of a copy in each file.
 */

export const isAdmin = (hass) => !!(hass && hass.user && hass.user.is_admin);

/** 7.46: a button – one for all dialogs instead of a copy in each file. */
export function button(cls, label, run = null, role = null) {
  const b = document.createElement("button");
  if (cls) b.className = cls;
  if (label) b.textContent = label;
  b.type = "button";
  if (run) b.addEventListener("click", run);
  if (role) b.dataset.role = role;
  return b;
}

/** 7.46: a control with its name around it. */
export function field(label, control) {
  const wrap = document.createElement("label");
  if (label) wrap.textContent = label;
  wrap.append(control);
  return wrap;
}

/**
 * 7.46.1: a date field with its name inside while it is empty, like a placeholder – date fields have none of their own,
 * and on the iPhone an empty one is a blank box. `field.hidden` hides both.
 */
export function dateField(input, label) {
  const field = document.createElement("label");
  field.className = "datefield";
  const name = document.createElement("span");
  name.textContent = label;
  field.append(input, name);
  const own = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value");
  const show = () => field.classList.toggle("filled", !!own.get.call(input));
  // a date set by the page (an estimate, a photo) fires no event
  Object.defineProperty(input, "value", {
    configurable: true,
    get: () => own.get.call(input),
    set: (value) => {
      own.set.call(input, value);
      show();
    },
  });
  input.addEventListener("input", show);
  input.addEventListener("change", show);
  show();
  return field;
}

export function navigate(path) {
  window.history.pushState(null, "", path);
  window.dispatchEvent(new Event("location-changed"));
}

/** Lower case with single spaces, for comparing names. */
export const norm = (s) => String(s || "").toLowerCase().split(/\s+/).filter(Boolean).join(" ");

/** "1,49", "1.49 €", "1.234,50" → number with two decimals; empty, 0 or not a number → null. */
export function parsePrice(value) {
  let text = String(value || "").replace(/[^\d.,]/g, "");
  const last = Math.max(text.lastIndexOf(","), text.lastIndexOf("."));
  if (text.includes(",") && text.includes(".")) text = `${text.slice(0, last).replace(/[.,]/g, "")}.${text.slice(last + 1)}`;
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

/** 7.28 (#481): the methods of `part` become methods of `Dashboard` – so a class can be split over several files. */
export function addMethods(Dashboard, part) {
  for (const name of Object.getOwnPropertyNames(part.prototype)) {
    if (name !== "constructor") Object.defineProperty(Dashboard.prototype, name, Object.getOwnPropertyDescriptor(part.prototype, name));
  }
}

/** 7.30 (#475): times of this page on this device, for *Diagnosis*. Kept in memory only, names of commands and times. */
export const MEASURE = { began: null, files: null, shown: null, complete: null, open: 0, requests: new Map() };

const now = () => (globalThis.performance ? globalThis.performance.now() : Date.now());

/** A request of the page: `ask()` sends it, its answer is passed on untouched. */
export function measured(type, ask) {
  const started = now();
  MEASURE.open += 1;
  const done = () => {
    const ms = now() - started;
    MEASURE.open -= 1;
    const row = MEASURE.requests.get(type) || { count: 0, sum: 0, longest: 0 };
    MEASURE.requests.set(type, { count: row.count + 1, sum: row.sum + ms, longest: Math.max(row.longest, ms) });
    // the start page is complete when everything it asked for at first has arrived
    if (MEASURE.shown !== null && MEASURE.complete === null && MEASURE.open === 0) MEASURE.complete = now();
  };
  let answer;
  try {
    answer = ask();
  } catch (err) {
    done();
    throw err;
  }
  if (answer && typeof answer.then === "function") answer.then(done, done);
  else done();
  return answer;
}

/** "files" (all parts loaded) or "shown" (first drawing): the first time counts. */
/** 7.36 (#491): the first requests come in waves – complete is only what comes after the last one. */
export function untilDone(run) {
  return measured("", run);
}

export function mark(what, began = null) {
  if (began !== null && MEASURE.began === null) MEASURE.began = began;
  if (MEASURE[what] === null) MEASURE[what] = now();
}
