/**
 * Zay Chin (ဈေးခြင်း) — Retail Packaging & Grocery Purchasing Engine
 * 
 * Bridges the gap between:
 * 1. "Recipe Ingredient Cost" (portion prorated, e.g. 22.5g salt, 0.6 cucumber)
 * 2. "Grocery Retail Pack Cost" (cashier out-of-pocket, e.g. 1 pack 400g salt, 1 whole cucumber)
 * 3. "Pantry Staples" (items households typically keep in stock: salt, oil, sugar, fish sauce, spices)
 */

export interface PurchasableItemCalculation {
  ingredient_id: string;
  name_en: string;
  name_mm: string;
  required_quantity: number;
  required_unit: string;
  purchasable_quantity: number;
  purchasable_unit_en: string;
  purchasable_unit_mm: string;
  package_description_en: string;
  package_description_mm: string;
  is_pantry_staple: boolean;
  is_discrete_count: boolean;
  portion_cost_mmk: number;
  retail_package_price_mmk: number;
}

// Universal household pantry staples in Myanmar kitchens
export const PANTRY_STAPLE_IDS = new Set([
  "I0003", // Cooking oil (ဆီ)
  "I0004", // Salt (ဆား)
  "I0005", // Sugar (သကြား)
  "I0012", // Hot water (ရေနွေး)
  "I0017", // Water (ရေ)
  "I0023", // Light soy sauce (ပဲငံပြာရည်အကြည်)
  "I0024", // Dark soy sauce (ပဲငံပြာရည်အနောက်)
  "I0039", // Ground black pepper (ငရုတ်ကောင်းမှုန့်)
  "I0041", // Dried red chili (ငရုတ်သီးခြောက်)
  "I0049", // Vinegar (ရှာလကာရည်)
  "I0050", // Soy sauce (ပဲငံပြာရည်)
  "I0054", // Coriander seeds (နံနံစေ့)
  "I0055", // Cumin seeds (ဇီယာ)
  "I0062", // Mustard seeds (မုန်ညင်းစေ့)
  "I0067", // Sesame oil (နှမ်းဆီ)
  "I0114", // Turmeric powder (နနွင်းမှုန့်)
  "I0115", // Fish sauce (ငံပြာရည်)
]);

interface KnownPackageRule {
  pack_size_grams?: number;
  min_pieces?: number;
  default_price_mmk?: number;
  unit_en: string;
  unit_mm: string;
  desc_en: string;
  desc_mm: string;
  is_pantry: boolean;
}

const KNOWN_PACKAGE_RULES: Record<string, KnownPackageRule> = {
  // Salt: 400g bag
  I0004: {
    pack_size_grams: 400,
    default_price_mmk: 1200,
    unit_en: "pack (400g)",
    unit_mm: "ထုပ် (၄၀၀ ဂရမ်)",
    desc_en: "Iodized Cooking Salt 400G Pack",
    desc_mm: "အိုင်အိုဒင်းဆား ၄၀၀ ဂရမ် ၁ ထုပ်",
    is_pantry: true,
  },
  // Sugar: 1kg pack
  I0005: {
    pack_size_grams: 1000,
    default_price_mmk: 4500,
    unit_en: "pack (1kg)",
    unit_mm: "ထုပ် (၁ ကီလို)",
    desc_en: "White Granulated Sugar 1KG Pack",
    desc_mm: "သကြားဖြူ ၁ ကီလို ၁ ထုပ်",
    is_pantry: true,
  },
  // Cooking Oil: 0.5 viss / 816.5g bottle
  I0003: {
    pack_size_grams: 816.5,
    default_price_mmk: 14750,
    unit_en: "bottle (0.5 Viss / 816.5g)",
    unit_mm: "ပုလင်း (၅၀ ကျပ်သား)",
    desc_en: "Peanut / Cooking Oil Bottle (0.5 Viss)",
    desc_mm: "မြေပဲဆီ / ချက်ဆီ ပုလင်း (၅၀ ကျပ်သား)",
    is_pantry: true,
  },
  // Sesame Oil: 0.5 viss bottle
  I0067: {
    pack_size_grams: 816.5,
    default_price_mmk: 13300,
    unit_en: "bottle (0.5 Viss)",
    unit_mm: "ပုလင်း (၅၀ ကျပ်သား)",
    desc_en: "Pure Sesame Oil Bottle",
    desc_mm: "နှမ်းဆီသန့် ပုလင်း",
    is_pantry: true,
  },
  // Fish Sauce: 700ml bottle
  I0115: {
    pack_size_grams: 700,
    default_price_mmk: 3800,
    unit_en: "bottle (700ml)",
    unit_mm: "ပုလင်း (၇၀၀ မီလီလီတာ)",
    desc_en: "Traditional Fish Sauce 700ML Bottle",
    desc_mm: "ရိုးရာငါးငံပြာရည် ပုလင်း (၇၀၀ မီလီ)",
    is_pantry: true,
  },
  // Light Soy Sauce: 500ml bottle
  I0023: {
    pack_size_grams: 500,
    default_price_mmk: 4600,
    unit_en: "bottle (500ml)",
    unit_mm: "ပုလင်း (၅၀၀ မီလီလီတာ)",
    desc_en: "Light Soy Sauce 500ML Bottle",
    desc_mm: "ပဲငံပြာရည်အကြည် ပုလင်း (၅၀၀ မီလီ)",
    is_pantry: true,
  },
  // Dark Soy Sauce: 500ml bottle
  I0024: {
    pack_size_grams: 500,
    default_price_mmk: 4900,
    unit_en: "bottle (500ml)",
    unit_mm: "ပုလင်း (၅၀၀ မီလီလီတာ)",
    desc_en: "Dark Soy Sauce 500ML Bottle",
    desc_mm: "ပဲငံပြာရည်အနောက် ပုလင်း (၅၀၀ မီလီ)",
    is_pantry: true,
  },
  // Ground Black Pepper: 35g bottle
  I0039: {
    pack_size_grams: 35,
    default_price_mmk: 3900,
    unit_en: "bottle (35g)",
    unit_mm: "ပုလင်း (၃၅ ဂရမ်)",
    desc_en: "Pure Ground Black Pepper 35G",
    desc_mm: "ငရုတ်ကောင်းမှုန့် ၃၅ ဂရမ် ပုလင်း",
    is_pantry: true,
  },
  // Turmeric Powder: 100g packet
  I0114: {
    pack_size_grams: 100,
    default_price_mmk: 1800,
    unit_en: "packet (100g)",
    unit_mm: "ထုပ် (၁၀၀ ဂရမ်)",
    desc_en: "Turmeric Powder 100G Packet",
    desc_mm: "နနွင်းမှုန့် ၁၀၀ ဂရမ် အထုပ်",
    is_pantry: true,
  },
  // Butter: 227g block
  I0002: {
    pack_size_grams: 227,
    default_price_mmk: 11500,
    unit_en: "block (227g)",
    unit_mm: "တုံး (၂၂၇ ဂရမ်)",
    desc_en: "Pure Butter Block (227g)",
    desc_mm: "ထောပတ်သန့် ၂၂၇ ဂရမ် ၁ တုံး",
    is_pantry: false,
  },
  // Chicken Egg: 1 egg minimum
  I0026: {
    min_pieces: 1,
    default_price_mmk: 450,
    unit_en: "whole egg",
    unit_mm: "လုံး",
    desc_en: "Fresh Chicken Egg",
    desc_mm: "လတ်ဆတ်သော ကြက်ဥ",
    is_pantry: false,
  },
  // Duck Egg: 1 egg minimum
  I0027: {
    min_pieces: 1,
    default_price_mmk: 550,
    unit_en: "whole egg",
    unit_mm: "လုံး",
    desc_en: "Fresh Duck Egg",
    desc_mm: "လတ်ဆတ်သော ဘဲဥ",
    is_pantry: false,
  },
  // Lime: 1 piece minimum
  I0106: {
    min_pieces: 1,
    default_price_mmk: 300,
    unit_en: "whole lime",
    unit_mm: "လုံး",
    desc_en: "Fresh Green Lime",
    desc_mm: "သံပရာသီး ၁ လုံး",
    is_pantry: false,
  },
};

export function isPantryStaple(ingredient_id: string): boolean {
  return PANTRY_STAPLE_IDS.has(ingredient_id);
}

/**
 * Water and "to taste" items have zero supermarket line-item cost, including rare
 * recipe rows whose name is Water even if tagged with a different ingredient ID.
 */
export function isZeroUtilityIngredient(
  ingredient_id: string,
  unit?: string | null,
  name_en?: string | null
): boolean {
  const lowerName = (name_en || "").trim().toLowerCase();
  return (
    ingredient_id === "I0012" ||
    ingredient_id === "I0017" ||
    unit === "to_taste" ||
    lowerName === "water" ||
    lowerName === "hot water" ||
    lowerName === "salt water"
  );
}

interface ParsedStorePackage {
  packGrams: number | null;
  packPieces: number | null;
  isLiquid: boolean;
  isStoreByWeightOrVolume: boolean;
  isStoreByPiece: boolean;
}

/**
 * Parse store pack weight/volume or piece count directly from catalog product names
 * such as "Fresh Pork Spareribs 500G", "Fresh CP Chicken Eggs 10PCS", or "11G x 8".
 */
function parseStorePackage(
  productName?: string | null,
  packageUnit?: string | null
): ParsedStorePackage {
  const name = productName || "";
  const unitLower = (packageUnit || "").toLowerCase();

  let packGrams: number | null = null;
  let isLiquid = false;
  const wMatch = name.match(/(\d+(?:\.\d+)?)\s*(KG|G|ML|L)\b(?:\s*[xX*]\s*(\d+))?/i);
  if (wMatch) {
    const base = parseFloat(wMatch[1]);
    const mult = wMatch[3] ? parseInt(wMatch[3], 10) : 1;
    const unitUpper = wMatch[2].toUpperCase();
    isLiquid = unitUpper === "ML" || unitUpper === "L";
    const factor = unitUpper === "KG" || unitUpper === "L" ? 1000 : 1;
    if (base > 0) {
      packGrams = base * factor * mult;
    }
  }

  let packPieces: number | null = null;
  const pMatch = name.match(/(\d+(?:\.\d+)?)\s*(PCS|PC)\b/i);
  if (pMatch) {
    const val = parseFloat(pMatch[1]);
    if (val > 0) packPieces = val;
  }

  const isStoreByBunch =
    unitLower.includes("bunch") || (packageUnit || "").includes("ဖီး");

  const isStoreByPiece =
    isStoreByBunch ||
    unitLower.includes("piece") ||
    (packageUnit || "").includes("လုံး");

  const isStoreByWeightOrVolume =
    unitLower === "kg" ||
    unitLower === "l" ||
    unitLower.includes("viss") ||
    (packageUnit || "").includes("ပိဿာ") ||
    packGrams !== null;

  if (isStoreByPiece && packPieces === null) {
    // A Myanmar banana bunch (ဖီး) typically holds ~12 individual bananas
    packPieces = isStoreByBunch ? 12 : 1;
  }

  return {
    packGrams,
    packPieces,
    isLiquid,
    isStoreByWeightOrVolume,
    isStoreByPiece,
  };
}

/**
 * Convert recipe count units (e.g. cloves, slices, pods, whole bulbs/fruits) into
 * approximate grams when the retail catalog prices that item by weight (kg/Viss).
 */
function estimatePieceGrams(ingredientId: string, rawUnit: string, nameEn: string): number {
  const ru = rawUnit || "";
  const lowerName = nameEn.toLowerCase();

  if (ru.includes("မြွှာ") || ru.toLowerCase().includes("clove")) return 3; // garlic clove
  if (ru.includes("လွှာ") || ru.toLowerCase().includes("slice")) {
    return ingredientId === "I0074" || lowerName.includes("bread") ? 25 : 5; // bread slice vs ginger/veg slice
  }
  if (ru.includes("တုံး") || ru.includes("လက်မ")) return 15; // ginger chunk
  if (ru.includes("ပွင့်")) return ingredientId === "I0059" || lowerName.includes("anise") ? 1.5 : 0.15; // star anise vs clove
  if (ru.includes("စေ့") || ru.toLowerCase().includes("pod")) return 0.4; // cardamom pod
  if (ru.includes("ခေါက်")) return 4; // cinnamon stick
  if (ru.includes("ရွက်") || ru.toLowerCase().includes("leaf")) {
    if (ingredientId === "I0011" || lowerName.includes("bay")) return 0.5;
    if (ingredientId === "I0136" || lowerName.includes("cabbage")) return 30;
    return 15; // lettuce leaf
  }
  if (ru.includes("တောင့်")) {
    return ingredientId === "I0065" || lowerName.includes("bell") ? 80 : 4; // bell pepper vs chili
  }
  if (ru.includes("ပင်") || ru.toLowerCase().includes("stalk")) return 10; // coriander stalk
  if (ru.includes("ကောင်")) return 18; // prawn/shrimp

  const byId: Record<string, number> = {
    I0006: 45, // Onion
    I0008: 4, // Cinnamon bark
    I0009: 0.15, // Clove
    I0010: 0.4, // Cardamom
    I0011: 0.5, // Bay leaf
    I0013: 25, // Red lentils / ginger variant
    I0014: 80, // Carrot
    I0022: 25, // Whole garlic bulb
    I0026: 50, // Chicken egg
    I0027: 70, // Duck egg
    I0028: 200, // Chicken breast
    I0030: 25, // Whole ginger piece
    I0033: 45, // Raisins/Lime count
    I0039: 10, // Coriander stalk
    I0042: 80, // Tomato
    I0052: 150, // Cucumber
    I0074: 25, // Bread slice
    I0078: 120, // Eggplant
    I0093: 18, // Prawn
    I0112: 130, // Orange
    I0133: 250, // White radish
    I0136: 30, // Cabbage leaf
    I0140: 150, // Tofu block piece
    I0148: 150, // Apple
    I0159: 100, // Potato
    I0162: 800, // Pumpkin
  };

  return byId[ingredientId] ?? 50;
}

/**
 * Approximate edible/whole weight (g) when a store sells whole produce by piece/bunch
 * while a recipe measures the ingredient by grams.
 */
function estimateWholeProduceWeightG(ingredientId: string, nameEn: string): number {
  const byId: Record<string, number> = {
    I0007: 8, // Nutmeg whole
    I0018: 400, // Mature coconut
    I0026: 50, // Chicken egg
    I0027: 70, // Duck egg
    I0046: 800, // Pineapple
    I0106: 45, // Lime
    I0108: 500, // Cauliflower
    I0135: 600, // Bottle gourd
    I0149: 1000, // Banana bunch
  };
  if (byId[ingredientId]) return byId[ingredientId];
  const lower = nameEn.toLowerCase();
  if (lower.includes("coconut")) return 400;
  if (lower.includes("pineapple")) return 800;
  if (lower.includes("banana")) return 1000;
  return 250;
}

export function calculateRetailPurchasing(params: {
  ingredient_id: string;
  name_en: string;
  name_mm: string;
  unit: string;
  raw_unit?: string;
  quantity: number; // e.g. 22.5g or 0.6 piece
  unit_price_mmk?: number | null;
  normalized_price_per_kg?: number | null;
  observation_package_unit?: string | null;
  observation_package_price?: number | null;
  observation_product_name?: string | null;
}): PurchasableItemCalculation {
  const {
    ingredient_id,
    name_en,
    name_mm,
    unit,
    raw_unit,
    quantity,
    unit_price_mmk,
    normalized_price_per_kg,
    observation_package_unit,
    observation_package_price,
    observation_product_name,
  } = params;

  const isZeroUtility = isZeroUtilityIngredient(ingredient_id, unit, name_en);

  if (isZeroUtility) {
    return {
      ingredient_id,
      name_en,
      name_mm,
      required_quantity: quantity,
      required_unit: unit,
      purchasable_quantity: 0,
      purchasable_unit_en: "Utility / To taste",
      purchasable_unit_mm: "အိမ်သုံး / အရသာအတွက်",
      package_description_en: "Domestic Utility / Salt to taste",
      package_description_mm: "အိမ်သုံးရေ / မိမိစိတ်ကြိုက်",
      is_pantry_staple: true,
      is_discrete_count: false,
      portion_cost_mmk: 0,
      retail_package_price_mmk: 0,
    };
  }

  const isStaple = isPantryStaple(ingredient_id);
  const known = KNOWN_PACKAGE_RULES[ingredient_id];
  const isCount =
    unit === "piece" ||
    unit.includes("လုံး") ||
    unit.includes("စီး") ||
    unit.includes("ခေါက်") ||
    unit.includes("ပွင့်") ||
    unit.includes("စေ့");

  const pkg = parseStorePackage(observation_product_name, observation_package_unit);
  const storePackPrice = observation_package_price ?? unit_price_mmk ?? null;

  // Derive accurate per-kg / per-L rate from store-bought retail price first
  let effectiveRatePerKg: number | null =
    normalized_price_per_kg && normalized_price_per_kg > 0 ? normalized_price_per_kg : null;
  if (!effectiveRatePerKg && storePackPrice && pkg.packGrams) {
    effectiveRatePerKg = (storePackPrice / pkg.packGrams) * 1000;
  }
  if (!effectiveRatePerKg && storePackPrice && observation_package_unit) {
    const obsUnitLower = observation_package_unit.toLowerCase();
    if (obsUnitLower === "kg" || obsUnitLower === "l") {
      effectiveRatePerKg = storePackPrice;
    } else if (obsUnitLower.includes("viss") || observation_package_unit.includes("ပိဿာ")) {
      effectiveRatePerKg = storePackPrice / 1.63293;
    }
  }

  // Convert recipe quantity to grams/ml whenever store prices by weight/volume
  const effectiveGrams = isCount
    ? quantity * estimatePieceGrams(ingredient_id, raw_unit || unit, name_en)
    : quantity;

  // 1. Calculate portion cost directly from the store-bought retail price rate
  let portionCost = 0;
  if (pkg.isStoreByPiece && storePackPrice) {
    const perPieceStorePrice = storePackPrice / (pkg.packPieces || 1);
    if (isCount) {
      portionCost = Math.round(quantity * perPieceStorePrice);
    } else {
      const wholeWeightG = estimateWholeProduceWeightG(ingredient_id, name_en);
      portionCost = Math.round((quantity / wholeWeightG) * perPieceStorePrice);
    }
  } else if (storePackPrice && pkg.packGrams) {
    // Prorate directly from the actual store pack price and weight (e.g. 500G @ 13,500 MMK)
    portionCost = Math.round((effectiveGrams / pkg.packGrams) * storePackPrice);
  } else if (effectiveRatePerKg) {
    // Bulk Viss/kg/L retail observation (e.g. Garlic in Viss -> convert cloves to grams)
    portionCost = Math.round((effectiveGrams / 1000.0) * effectiveRatePerKg);
  } else if (storePackPrice && isCount) {
    portionCost = Math.round(quantity * storePackPrice);
  } else if (storePackPrice) {
    portionCost = Math.round(storePackPrice);
  }

  // 2. Calculate purchasable store package and out-of-pocket retail price
  let purchasableQty = 1;
  let purchasableUnitEn = unit;
  let purchasableUnitMm = unit;
  let packageDescEn = `${name_en} (Standard Unit)`;
  let packageDescMm = `${name_mm} (လက်လီဝယ်ယူမှု)`;
  let retailPackagePrice = portionCost;

  if (pkg.isStoreByPiece && storePackPrice) {
    const piecesNeeded = isCount
      ? Math.max(1, Math.ceil(quantity))
      : Math.max(1, Math.ceil(quantity / estimateWholeProduceWeightG(ingredient_id, name_en)));

    if ((pkg.packPieces || 1) > 1 && pkg.packPieces) {
      const packsCount = Math.max(1, Math.ceil(piecesNeeded / pkg.packPieces));
      purchasableQty = packsCount;
      retailPackagePrice = packsCount * storePackPrice;
      const baseName = observation_product_name || `${name_en} (${pkg.packPieces} pcs)`;
      purchasableUnitEn = packsCount > 1 ? `${packsCount} packs (${pkg.packPieces} pcs/pack)` : `pack (${pkg.packPieces} pcs)`;
      purchasableUnitMm = `${packsCount} ဘူး/ထုပ်`;
      packageDescEn = packsCount > 1 ? `${baseName} (x${packsCount})` : baseName;
      packageDescMm = packsCount > 1 ? `${name_mm} (${pkg.packPieces} လုံးထုပ် x${packsCount})` : `${name_mm} (${pkg.packPieces} လုံးထုပ်)`;
    } else {
      purchasableQty = piecesNeeded;
      retailPackagePrice = piecesNeeded * storePackPrice;
      const baseName = observation_product_name || name_en;
      purchasableUnitEn = piecesNeeded > 1 ? `${piecesNeeded} whole pieces` : "1 whole piece";
      purchasableUnitMm = `${piecesNeeded} လုံး အပြည့်`;
      packageDescEn = piecesNeeded > 1 ? `${piecesNeeded} x ${baseName}` : baseName;
      packageDescMm = `${name_mm} ${piecesNeeded} လုံး`;
    }
  } else if (pkg.packGrams && storePackPrice) {
    // Explicit packaged supermarket item from catalog (e.g. Fresh Pork Spareribs 500G = 13,500 MMK)
    const packsCount = Math.max(1, Math.ceil(effectiveGrams / pkg.packGrams));
    const unitLabel = pkg.isLiquid ? "ml" : "g";
    const sizeText = pkg.packGrams >= 1000
      ? `${Math.round((pkg.packGrams / 1000) * 100) / 100}${pkg.isLiquid ? "L" : "kg"}`
      : `${Math.round(pkg.packGrams)}${unitLabel}`;

    purchasableQty = packsCount;
    retailPackagePrice = packsCount * storePackPrice;
    purchasableUnitEn = `${packsCount} pack (${sizeText})`;
    purchasableUnitMm = `${packsCount} ထုပ် (${sizeText})`;
    packageDescEn =
      packsCount > 1
        ? `${observation_product_name} (x${packsCount})`
        : observation_product_name || `${name_en} (${sizeText})`;
    packageDescMm =
      packsCount > 1
        ? `${name_mm} (${sizeText} x${packsCount})`
        : `${name_mm} (${sizeText})`;
  } else if (known && known.pack_size_grams && !pkg.isStoreByWeightOrVolume) {
    // Known staple rule fallback when no catalog product pack was matched
    const packsCount = Math.max(1, Math.ceil(effectiveGrams / known.pack_size_grams));
    const singlePackPrice =
      storePackPrice ||
      (effectiveRatePerKg
        ? Math.round((known.pack_size_grams / 1000.0) * effectiveRatePerKg)
        : known.default_price_mmk || 1200);

    purchasableQty = packsCount;
    retailPackagePrice = packsCount * singlePackPrice;
    purchasableUnitEn = `${packsCount} ${known.unit_en}`;
    purchasableUnitMm = `${packsCount} ${known.unit_mm}`;
    packageDescEn = `${known.desc_en} (x${packsCount})`;
    packageDescMm = `${known.desc_mm} (${packsCount} ထုပ်)`;
  } else if (isCount && !effectiveRatePerKg) {
    purchasableQty = Math.max(1, Math.ceil(quantity));
    const piecePrice = storePackPrice || known?.default_price_mmk || 800;
    retailPackagePrice = purchasableQty * piecePrice;
    purchasableUnitEn = purchasableQty > 1 ? `${purchasableQty} whole pieces` : "1 whole piece";
    purchasableUnitMm = `${purchasableQty} လုံး အပြည့်`;
    packageDescEn = `${purchasableQty} Whole ${name_en}`;
    packageDescMm = `${name_mm} ${purchasableQty} လုံး`;
  } else if (unit === "g" || unit === "ml" || effectiveRatePerKg) {
    // Wet-market bulk item sold by Viss/kg without pre-packaged weight (e.g. Garlic, Onion, Pork Belly)
    // Wet markets sell in 10 kyattha (~163g) / clean 50g scoop increments
    const minGrams = isStaple ? 250 : 163;
    const actualGramsNeeded = Math.max(minGrams, Math.round(effectiveGrams));
    const cleanGrams = Math.ceil(actualGramsNeeded / 50) * 50;

    purchasableQty = cleanGrams;
    purchasableUnitEn = `${cleanGrams}g market portion`;
    purchasableUnitMm = `${cleanGrams} ဂရမ် (ဈေးဝယ်ယူမှု)`;
    packageDescEn = observation_product_name
      ? `${observation_product_name} (${cleanGrams}g)`
      : `Fresh ${name_en} (${cleanGrams}g)`;
    packageDescMm = `${name_mm} (${cleanGrams} ဂရမ်)`;

    if (effectiveRatePerKg) {
      retailPackagePrice = Math.round((cleanGrams / 1000.0) * effectiveRatePerKg);
    } else {
      retailPackagePrice = Math.max(portionCost, 1000);
    }
  } else {
    purchasableQty = Math.max(1, Math.ceil(quantity || 1));
    retailPackagePrice = Math.max(portionCost, 1000);
  }

  return {
    ingredient_id,
    name_en,
    name_mm,
    required_quantity: Math.round(quantity * 10) / 10,
    required_unit: unit,
    purchasable_quantity: purchasableQty,
    purchasable_unit_en: purchasableUnitEn,
    purchasable_unit_mm: purchasableUnitMm,
    package_description_en: packageDescEn,
    package_description_mm: packageDescMm,
    is_pantry_staple: isStaple,
    is_discrete_count: isCount,
    portion_cost_mmk: Math.max(0, portionCost),
    retail_package_price_mmk: Math.max(portionCost, retailPackagePrice),
  };
}
