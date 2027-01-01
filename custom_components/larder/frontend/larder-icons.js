/** Larder: icons shared by the dashboard and the Lovelace cards. */

// 6.29.1: an icon per row of the shelf-life table – sauces are no spices, butter is no cheese
export const FOOD_ICONS = {
  ketchup: "🍅", mustard: "🫗", mayonnaise: "🫗", soy_sauce: "🫗", worcester: "🫗", bbq_sauce: "🫗", hot_sauce: "🌶️", dressing: "🥗",
  horseradish: "🫗", hoisin: "🫗", olives: "🫒", pickles: "🥒", curry_paste: "🍛", curry_powder: "🧂", oil: "🫒", pesto_dip: "🫗",
  milk: "🥛", cream: "🥛", butter: "🧈", yogurt: "🥣", juice: "🧃", hard_cheese: "🧀", soft_cheese: "🧀",
  coconut_milk: "🥥", yeast: "🍞", falafel_hummus: "🧆", tofu: "🌱", dry_protein: "🌱",
  jam: "🍯", stable: "🍯", chocolate: "🍫", cookies: "🍪", chips: "🍿", cake: "🍰", bread: "🍞", dough: "🥟",
  nut_butter: "🥜", nuts: "🥜", pasta: "🍝", soup_pasta: "🍜", rice: "🍚", rice_raw: "🍚", brown_rice: "🍚", flour: "🌾",
  cereal: "🥣", legumes: "🫘", dried_fruit: "🍇", tea: "🍵", coffee: "☕", coffee_ground: "☕",
  egg: "🥚", egg_boiled: "🥚", egg_cooked: "🍳", egg_separated: "🥚",
  soup: "🍲", dish: "🍲", salad_dish: "🥗", sandwich: "🥪",
  berries: "🍓", apple: "🍎", citrus: "🍋", fruit: "🍑", leafy: "🥬", root: "🥕", mushroom: "🍄", herbs: "🌿", vegetables: "🥦",
  bacon: "🥓", deli: "🥓", sausage_raw: "🌭", poultry: "🍗", ground_meat: "🥩", meat: "🥩", marinated_meat: "🥩", game: "🥩",
  acid_vegetables: "🥫", canned_vegetables: "🥫", canned_fruit: "🥫", canned_meat: "🥫", canned_dish: "🥫", // 7.29
  plant_drink: "🥛", fresh_juice: "🧃", soft_drink: "🥤", water: "💧", beer: "🍺", // 7.33
  uht_milk: "🥛", milk_powder: "🥛", dry_mix: "🥣", dried_vegetables: "🍄", crispbread: "🍞",
  fish: "🐟", smoked_fish: "🐟", canned_fish: "🐟",
};

/**
 * 6.29.2: dishes with an emoji of their own beat the row of the table (pizza is no stew).
 * A word matches at the start of a word ("salat" in "Kartoffel Salat", not in "Eisbergsalat"); "~" anywhere
 * ("~pizza" also in "Steinofenpizza"); "=" only the whole word.
 */
export const NAME_ICONS = [
  ["~pizza|flammkuchen", "🍕"],
  ["~pommes|fritten|fries|wedges|kroketten", "🍟"],
  ["~burger", "🍔"],
  ["=hotdog|=hot dog", "🌭"],
  ["döner|doener|kebab|gyros|falafel", "🥙"],
  ["burrito|wrap", "🌯"],
  ["taco|nachos|tortilla ?chips", "🌮"],
  ["~tortillas?(?![\\p{L}])", "🫓"],
  ["sushi", "🍣"],
  ["ramen|pho|nudelsuppe", "🍜"],
  ["curry|dal|dhal", "🍛"],
  ["lasagne|lasagna|auflauf|gratin", "🫕"],
  ["~maultasche|~ravioli|~tortel+[io]n+[ei]|~agnolotti|~cappelletti|dumpling|gyoza|pierogi|teigtasche", "🥟"], // 7.45.1: "Käsetortelloni", "Tortelini"
  ["croissant|hörnchen", "🥐"],
  ["brezel|breze|laugen", "🥨"],
  ["pfannkuchen|pancake|crêpe|crepe|eierkuchen", "🥞"],
  ["~waffel", "🧇"],
  ["=eis|eiscreme|speiseeis|ice cream|gelato|sorbet", "🍨"],
  ["popcorn", "🍿"],
  ["fischstäbchen|fish fingers", "🐟"],
  ["salat", "🥗"],
  ["~suppe|eintopf|soup", "🍲"],
];

const patternsOf = (list) => list.map(([words, icon]) => [
  new RegExp(
    words
      .split("|")
      .map((w) => (w.startsWith("~") ? w.slice(1) : w.startsWith("=") ? `(?:^|[^\\p{L}])${w.slice(1)}(?![\\p{L}])` : `(?:^|[^\\p{L}])${w}`))
      .join("|"),
    "iu",
  ),
  icon,
]);
const NAME_PATTERNS = patternsOf(NAME_ICONS);

// 7.60.1: "Genuss / Hobby" has names of its own ("040 Hamburg", "ByCandy") – they are not looked up as food
export const LEISURE_ICONS = [
  ["sekt|prosecco|champagner|champagne|cava|crémant", "🍾"],
  ["~wein(?![\\p{L}])|wine|=vin|wijn|merlot|riesling|rosé", "🍷"],
  ["~bier(?![\\p{L}])|=beer|bière|=ipa|=pils", "🍺"],
  ["whisk|=rum|=gin|wodka|vodka|likör|liqueur|schnaps|tequila|cognac|brandy|grappa|=spirituosen|=spirits", "🥃"],
  ["shisha|hookah|tabak|tobacco|tabac|zigarr|zigarett|cigar|=vape|=liquid", "💨"],
  ["filament|=pla|=petg", "🧵"],
];

/** The icon for a content: its own name first, then the row of the table, else null (the caller picks the category). */
export function foodIcon(content, food) {
  const text = String(content || "");
  for (const [pattern, icon] of NAME_PATTERNS) if (pattern.test(text)) return icon;
  return (food && FOOD_ICONS[food]) || null;
}

const LEISURE_PATTERNS = patternsOf(LEISURE_ICONS);

/** 7.60.1: in "Genuss / Hobby" the name or else the place says what it is ("Shisha Keller"), never the table for food. */
export function leisureIcon(content, place = "") {
  for (const text of [content, place]) for (const [pattern, icon] of LEISURE_PATTERNS) if (pattern.test(String(text || ""))) return icon;
  return "📦";
}
