// 7.53 (#507): more answers for the online demo – what the third user test ran into. The demo has no Home Assistant
// behind it; here moving a planned meal, buying for the week, cooking from the stock and the like work until the page
// is loaded again.

const words = (text) => String(text || "").toLowerCase().split(/[^a-zäöüßéèçñ]+/).filter((w) => w.length >= 4);

/** Title, ingredients (lines with an amount) and steps of a pasted recipe – much simpler than Larder itself. */
export function splitRecipe(text) {
  // "Pancakes: 250 g flour, 3 eggs. Stir and bake." in one line
  const one = /^([^:.\d][^:.]{1,79}):\s+(.+?)(?:\.\s+(.+))?$/.exec(String(text || "").trim());
  const source = one && /,/.test(one[2]) ? [one[1], ...one[2].split(/,\s+/), one[3] || ""].join("\n") : text;
  const lines = String(source || "").split(/\r?\n/).map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
  if (lines.length < 2) return null;
  const [title, ...rest] = lines;
  const body = rest.filter((l) => !/^(zutaten|zubereitung|ingredients|method|steps)\s*:?$/i.test(l));
  const ingredients = body.filter((l) => /^(\d|½|¼|¾|prise|pinch)/i.test(l) && l.length < 60);
  return { title, ingredients, steps: body.filter((l) => !ingredients.includes(l)).map((l) => l.replace(/^\d+[.)]\s*/, "")), source: "text" };
}

/** 7.59 (#513): "100 g ham | cheese" – what is chosen, else the first one in stock, else the first one. */
const choiceOf = (line, choices, there) => {
  const parts = line.split("|").map((p) => p.trim());
  if (parts.length < 2) return null;
  const amount = (/^[\d.,½]+\s*(?:g|ml|kg|l)?\s+/.exec(parts[0]) || [""])[0];
  const options = parts.map((p) => ({ name: p.replace(amount, ""), there: there(p.replace(amount, "")) }));
  const key = options.map((o) => o.name.toLowerCase()).join("|");
  const chosen = (choices || {})[key] || (options.find((o) => o.there) || options[0]).name;
  return { key, chosen, auto: !(choices || {})[key], options, line: `${amount}${chosen}`, open: line };
};

export function moreAnswers(hass, { de, day }) {
  const answer = hass.callWS;
  const moved = {};
  const gone = new Set();
  const settings = {
    money: { waste_goal: 15, monthly_budget: 400 },
    shopping: { todo_entity: "todo.einkauf", todo_household: "todo.drogerie", todo_pharmacy: null, todo_pets: null, todo_leisure: null, stock_lead_days: 7, shopping_details: true, reorder_shopping: false },
    dates: { soon_days: 3, long_soon_days: 60, opened_days: 3, thawed_days: 2 },
  };
  const low = new Map([[de ? "Haselnusscreme" : "Hazelnut spread", ["notify.mobile_app_yan"]]]);
  const daily = new Map(); // 7.63 (#517): phone → time
  const alerts = () => [...low].map(([name, phones]) => ({ name, phones }));
  const rows = () => Object.values(hass.entities).filter((e) => /_c$/.test(e.entity_id) && hass.states[e.entity_id].state)
    .map((e) => ({ id: e.device_id, content: hass.states[e.entity_id].state, kind: hass.states[e.entity_id].attributes.kind, date: (hass.states[`date.${e.device_id}_b`] || {}).state }))
    .filter((r) => ["container", "bag", "pack", undefined].includes(r.kind));
  const shift = (date, days) => {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  // 7.62 (#516): boiled eggs are no eggs for a cake
  const boiled = (text) => /gekochte? ei|boiled egg/i.test(text);
  const named = (name) => rows().filter((r) => words(r.content).some((x) => words(name).includes(x)) && (!boiled(r.content) || boiled(name)));
  const inStock = (name) => named(name).length > 0;
  const bare = (line) => line.replace(/^[\d.,½]+\s*(?:g|kg|ml|l|EL|TL|tbsp|tsp|cups?)?\s+/, "");
  const ideasFor = (line) => (/^(ei|eier|eggs?)$/i.test(bare(line)) ? (de
    ? [{ use: "Apfelmus", note: "zum Backen: 60 g je Ei" }, { use: "reife Banane", note: "zum Backen: ½ zerdrückte je Ei" }]
    : [{ use: "apple sauce", note: "for baking: 60 g per egg" }, { use: "ripe banana", note: "for baking: ½ mashed per egg" }])
    : /^(sahne|cream)$/i.test(bare(line)) ? [{ use: de ? "Milch mit Butter" : "milk with butter", note: de ? "zum Kochen, nicht zum Schlagen: 180 ml mit 60 g je 250 ml" : "for cooking, not for whipping: 180 ml with 60 g per 250 ml" }] : []);
  const picked = (ingredients, choices) => {
    const found = [];
    const lines = ingredients.map((line) => {
      const c = choiceOf(line, choices, inStock);
      if (c) found.push(c);
      return c ? c.line : line;
    });
    return { lines, choices: found.map(({ key, chosen, auto, options }) => ({ key, chosen, auto, options })), parts: lines.map((line) => ({ line, ...(found.some((c) => c.line === line) ? { choice: found.find((c) => c.line === line).key, open: found.find((c) => c.line === line).open } : {}) })) };
  };
  const check = async (msg) => {
    const { recipes } = await answer({ type: "larder/recipes" });
    const found = recipes.find((r) => r.id === msg.recipe_id) || { ingredients: msg.ingredients || [] };
    const chosen = picked(found.ingredients, msg.choices);
    const recipe = { ...found, ingredients: chosen.lines };
    return {
      for: msg.servings || recipe.servings || null,
      ...(chosen.choices.length ? { choices: chosen.choices } : {}),
      ingredients: recipe.ingredients.map((line) => {
        const matches = named(line)
          .map((r) => ({ device_id: r.id, content: r.content, area: (hass.areas[hass.devices[r.id].area_id] || {}).name, best_before: r.date === "unknown" ? null : r.date }));
        return { line, matches, ...(!matches.length && ideasFor(line).length ? { ideas: ideasFor(line) } : {}), pick: matches.length ? matches[0].device_id : null, ...(/^(salz|pfeffer|wasser|öl|salt|pepper|water|oil)\b/i.test(line) ? { staple: true } : {}) };
      }),
    };
  };
  // 7.60 (#514): an empty box has been at grandma's for a while
  const lent = new Map();
  const always_ = new Map([[de ? "wasserkiste" : "crate of water", "Aldi"]]);
  const once = new Map();
  const names = [de ? "Oma" : "Grandma"];
  const textOf = (id) => `text.${id}_c`;
  const show = (redraw = true) => {
    for (const e of Object.values(hass.entities)) {
      if (!/_c$/.test(e.entity_id) || !hass.states[e.entity_id]) continue;
      const { lent: _had, ...attributes } = hass.states[e.entity_id].attributes;
      if (_had || lent.has(e.device_id)) hass.states[e.entity_id] = { ...hass.states[e.entity_id], attributes: { ...attributes, ...(lent.has(e.device_id) ? { lent: lent.get(e.device_id) } : {}) } };
    }
    const el = document.querySelector("larder-dashboard");
    if (redraw && el) setTimeout(() => { el.hass = { ...hass }; }, 0);
  };
  const box = Object.values(hass.devices).find((d) => /^(Behälter|Box) 12$/.test(d.name));
  if (box) lent.set(box.id, { to: names[0], since: day(-9), until: day(-2) });
  show(false);
  const lentList = async () => {
    const own = (await answer({ type: "larder/appliances" })).appliances || [];
    const out = [...lent].map(([id, l]) => {
      const a = own.find((x) => x.id === id);
      const days = l.until ? Math.round((new Date(`${l.until}T12:00:00`) - new Date(`${day(0)}T12:00:00`)) / 86400000) : null;
      return { ...(a ? { kind: "appliance", appliance_id: id, name: a.name, content: "" } : { kind: "container", device_id: id, name: hass.devices[id].name, content: hass.states[textOf(id)].state }), ...l, days };
    }).sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999));
    return { lent: out, due: out.filter((i) => i.days !== null && i.days <= 0), names };
  };
  // 7.64 (#518): away – the period, what the first days need, recipes that use up what expires
  let away = null;
  let basics = de ? ["Milch", "Brot"] : ["Milk", "Bread"];
  const phaseOf = () => away && { ...away, phase: day(0) < away.start ? "planned" : day(0) < away.back ? "away" : "back" };
  const trip = async (what, msg) => {
    if (what === "set") {
      away = { start: msg.start, back: msg.back };
      basics = msg.basics || basics;
    } else if (what === "end" && away) {
      const { phase } = phaseOf();
      away = phase === "away" && away.start < day(0) ? { ...away, back: day(0) } : null;
    }
    const h = phaseOf();
    const book = ((await answer({ type: "larder/recipes" })).recipes || []).slice(0, 2);
    return {
      holiday: h, basics, automations: [],
      ...(h && h.phase !== "back" ? { freezable: Object.values(hass.entities).filter((e) => /_c$/.test(e.entity_id) && /lachs|curry|gouda|käse|salmon|cheese/i.test((hass.states[e.entity_id] || {}).state)).map((e) => e.device_id) } : {}),
      ...(h && h.phase === "planned" ? { recipes: book.map((r, i) => ({ recipe_id: r.id, title: r.title, have: 5 - i, total: 6, soon: 2 - i })) } : {}),
      ...(h && h.phase !== "planned" ? { needed: [...basics.map((name) => ({ name, why: "basic" })), { name: de ? "Joghurt" : "Yoghurt", why: "expired" }, { name: de ? "Klopapier" : "Toilet paper", why: "low" }] } : {}),
    };
  };
  hass.callWS = async (msg) => {
    const what = String(msg.type || "").replace("larder/", "");
    if (what === "plan_list") {
      const res = await answer(msg);
      if (!res.plans) return res;
      const plans = res.plans.filter((p) => !gone.has(p.id)).map((p) => (moved[p.id] ? { ...p, date: shift(p.date, moved[p.id]) } : p)).sort((a, b) => a.date.localeCompare(b.date));
      return { ...res, plans };
    }
    // 7.55 (#509): settings on their pages and "tell me when it runs low"
    if (what === "page_settings") return { values: { ...settings[msg.group] }, currency: "EUR", lists: [{ entity_id: "todo.einkauf", name: de ? "Einkaufsliste" : "Shopping list" }, { entity_id: "todo.drogerie", name: de ? "Drogerie" : "Drugstore" }] };
    if (what === "page_settings_save") {
      Object.assign(settings[msg.group], msg.values);
      return { values: { ...settings[msg.group] } };
    }
    if (what === "settings") return { ...(await answer(msg)), soon_days: settings.dates.soon_days, lent_due: (await lentList()).due, ...(away ? { holiday: phaseOf() } : {}) };
    if (what === "lent") return lentList();
    if (what === "holiday" || what === "holiday_set" || what === "holiday_end") return trip(what.slice(8), msg);
    if (what === "lend" || what === "lend_back") {
      const id = msg.device_id || msg.appliance_id;
      const was = lent.get(id) || null;
      if (what === "lend") {
        lent.set(id, { to: msg.to, since: msg.since || day(0), ...(msg.until ? { until: msg.until } : {}) });
        if (!names.includes(msg.to)) names.unshift(msg.to);
      } else lent.delete(id);
      show();
      return { ...(await lentList()), ...(what === "lend_back" ? { was } : {}) };
    }
    if (what === "appliances") return { appliances: (await answer(msg)).appliances.map((a) => (lent.has(a.id) ? { ...a, lent: lent.get(a.id) } : a)) };
    if (what === "daily_reminder" || what === "daily_reminder_set") {
      if (what === "daily_reminder_set") {
        if (msg.time) daily.set(msg.phone, msg.time);
        else daily.delete(msg.phone);
      }
      return { reminders: [...daily].map(([phone, time]) => ({ phone, time })), automations: [] };
    }
    if (what === "daily_reminder_test") return { sent: true, nothing: false };
    if (what === "low_alerts") return { alerts: alerts() };
    if (what === "low_alert_set") {
      if (msg.phones.length) low.set(msg.content, msg.phones);
      else low.delete(msg.content);
      return { phones: msg.phones, low: false, alerts: alerts() };
    }
    if (what === "product_history") {
      const res = await answer(msg);
      if (!res.product) {
        // 7.58 (#512): what is on the page Products is known here as well
        const { products } = await answer({ type: "larder/stock" });
        res.product = (products || []).find((p) => p.name.toLowerCase() === String(msg.content || "").toLowerCase());
      }
      const always_store = always_.get(String((res.product && res.product.name) || msg.content).toLowerCase());
      return { ...res, ...(always_store ? { always_store } : {}), low_alert: low.get((res.product && res.product.name) || msg.content) || [], lead_days: settings.shopping.stock_lead_days };
    }
    if (what === "plan_move") {
      moved[msg.plan_id] = (moved[msg.plan_id] || 0) + (msg.days || 1);
      return { moved: true };
    }
    if (what === "plan_delete" || what === "plan_cooked") {
      gone.add(msg.plan_id);
      return what === "plan_cooked" ? { emptied: 0, taken: 0 } : {};
    }
    if (what === "plan_week_shopping") return { added: de ? ["Linsen", "Karotten", "Zwiebel"] : ["Lentils", "Carrots", "Onion"], already: [] };
    if (what === "shopping_add_many") return { added: msg.items, already: [], failed: [] };
    // 7.61 (#515): the shop of a product, already in the trolley
    if (what === "shopping_mode") {
      const res = await answer(msg);
      return { ...res, items: res.items.map((i) => {
        const key = i.summary.split(" (")[0].toLowerCase();
        const always = always_.get(key);
        const prefer = once.get(key) || always;
        return { ...i, ...(always ? { always } : {}), ...(prefer ? { prefer } : {}), ...(msg.store ? { here: prefer ? prefer === msg.store : null } : {}) };
      }) };
    }
    if (what === "product_store") {
      always_.delete(msg.content.toLowerCase());
      once.delete(msg.content.toLowerCase());
      if (msg.store) always_.set(msg.content.toLowerCase(), msg.store);
      return { content: msg.content, store: msg.store };
    }
    if (what === "shopping_missed" && msg.action === "store") {
      once.set(msg.summary.split(" (")[0].toLowerCase(), msg.target);
      return { content: msg.summary, missing: 1 };
    }
    if (what === "stores") return { stores: [{ name: "Rewe", products: 6 }, { name: "Aldi", products: 3 }] };
    if (what === "shopping_trolley") {
      const { products } = await answer({ type: "larder/stock" });
      const p = (products || []).find((x) => x.name.toLowerCase() === msg.name.toLowerCase());
      const place = p && p.places[0];
      return place ? { status: "added", matched: false, content: p.name, device_id: place.device_id, added: msg.packs || 1, count: p.count + (msg.packs || 1), area: place.area, compartment: place.compartment, price: (p.price || {}).price } : { status: "unknown", name: msg.name, count: msg.packs || 1 };
    }
    if (what === "cook_check") return check(msg);
    // 7.62 (#516): what fits the stock
    if (what === "cook_ranking") {
      const { recipes } = await answer({ type: "larder/recipes" });
      const out = recipes.map((r) => {
        const lines = picked(r.ingredients, null).lines;
        const there = lines.filter(inStock);
        const past = (line) => named(line).every((x) => x.date && x.date !== "unknown" && x.date < day(0));
        return { recipe_id: r.id, title: r.title, have: there.length, total: lines.length, soon: 0, missing: lines.filter((l) => !inStock(l)), short: [], there: there.map(bare), expired: there.filter(past).map(bare) };
      });
      return { recipes: out.filter((r) => r.have).sort((a, b) => b.have / b.total - a.have / a.total) };
    }
    if (what === "substitute_ideas") return { ideas: ideasFor(msg.name) };
    if (what === "recipe_info" || what === "cooking_start") {
      const res = await answer(msg);
      const recipe = (await answer({ type: "larder/recipes" })).recipes.find((r) => r.id === msg.recipe_id);
      if (res && what === "cooking_start") {
        for (const line of res.lines) if (!inStock(line) && !res.swaps[line] && ideasFor(line).length) res.swaps[line] = { ...ideasFor(line)[0], idea: true };
        if (msg.servings) res.servings = msg.servings;
      }
      if (res && what === "recipe_info" && recipe) res.there = (res.lines || recipe.ingredients).filter(inStock);
      if (!recipe || !recipe.ingredients.some((l) => l.includes("|"))) return res;
      const chosen = picked((res && res.lines) || recipe.ingredients, msg.choices);
      if (what === "cooking_start") return Object.assign(res, { lines: chosen.lines, parts: chosen.parts, ...(msg.choices ? { choices: msg.choices } : {}) });
      return { servings: null, for: null, steps: recipe.steps, ...(res || {}), ...chosen, there: chosen.lines.filter(inStock) };
    }
    if (what === "cook_done") return { emptied: (msg.device_ids || []).length, taken: 0 };
    if (what === "recipe_from_text") {
      const recipe = splitRecipe(msg.text);
      if (!recipe) throw Object.assign(new Error("no recipe"), { code: "no_recipe" });
      return { recipe };
    }
    if (what === "stock_code" && msg.content) {
      const { products } = await answer({ type: "larder/stock" });
      const p = (products || []).find((x) => x.name.toLowerCase() === msg.content.toLowerCase());
      if (p && p.key !== "ketchup") {
        return { name: p.name, entries: p.places.map((e) => ({ ...e, kind: p.kind || "pack" })), known: { content: p.name, kind: p.kind || "pack", product: { brand: p.brand, package: p.package } } };
      }
      const row = rows().find((r) => r.content.toLowerCase() === msg.content.toLowerCase());
      if (!p && row) {
        const area = hass.devices[row.id].area_id;
        return { name: row.content, entries: [{ device_id: row.id, area: (hass.areas[area] || {}).name, area_id: area, compartment: (hass.states[`text.${row.id}_compartment`] || {}).state || "", count: 1, best_before: row.date === "unknown" ? null : row.date, kind: "pack" }], known: { content: row.content, kind: "pack", product: {} } };
      }
    }
    if (what === "appliance_save" && msg.bought && msg.warranty_months) {
      const res = await answer(msg);
      const until = new Date(`${msg.bought}T12:00:00`);
      until.setMonth(until.getMonth() + msg.warranty_months);
      const left = Math.round((until - Date.now()) / 86400000);
      return { ...res, appliance: { ...res.appliance, until: until.toISOString().slice(0, 10), days_left: left, status: left < 0 ? "ended" : left <= 30 ? "soon" : "ok" } };
    }
    if (what === "put_away_save") return { saved: (msg.rows || []).length };
    if (what === "battery_replaced") {
      const { devices } = await answer({ type: "larder/batteries" });
      const d = devices.find((x) => x.device_id === msg.device_id) || {};
      return { name: d.name, type: d.type, taken: d.in_stock ? d.count || 1 : 0, missing: d.in_stock ? 0 : d.count || 1 };
    }
    if (what === "recent_add") return { status: "added", content: msg.content, device_id: "demo12", count: 1, area: de ? "Vorratskammer" : "Pantry", compartment: de ? "Schrank" : "Cupboard" };
    if (what === "create_items") return { items: (msg.items || []).map((it, i) => ({ device_id: `demo-new-${i}`, name: `${de ? "Packung" : "Pack"} ${6 + i}`, content: it.content })) };
    if (what === "undo_recent") return { record: null };
    if (what === "price_check" && !msg.price && /milch|milk/i.test(msg.content || "")) return { known: 4, size: { amount: 1, unit: "l" } };
    if (what === "price_check" && /\b(l|ml|liter)\b/i.test(msg.package || "") && msg.price) {
      const [, n, unit] = /([\d.,]+)\s*(ml|l)/i.exec(msg.package) || [];
      const value = msg.price / (Number(String(n).replace(",", ".")) * (/ml/i.test(unit) ? 0.001 : 1));
      const lowest = { day: day(-120), price: 1.09, store: "Aldi", package: "1 l", unit_price: 1.09, per: "l" };
      return { known: 4, size: { amount: 1, unit: "l" }, basis: "l", value, usual: 1.25, low: 1.09, lowest, last: lowest, count: 4, percent: Math.round((value / 1.25 - 1) * 100), level: value <= 1.09 ? "best" : value <= 1.19 ? "good" : value <= 1.31 ? "usual" : "high" };
    }
    return answer(msg);
  };
}
