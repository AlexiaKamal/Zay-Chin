import type { GroceryItem } from "@/types";

export type UnitSystem = "metric" | "myanmar";

const GRAMS_PER_KYATTHA = 16.3293;
const KYATTHA_PER_VISS = 100;

function formatCleanNumber(val: number, decimals = 1): string {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(val * factor) / factor;
  if (Math.abs(rounded - Math.round(rounded)) < 0.05) {
    return String(Math.round(rounded));
  }
  return String(rounded);
}

/**
 * Format grams into clean metric kg or g.
 */
export function formatMetricMass(grams: number, language: "en" | "mm"): string {
  if (grams >= 1000) {
    const kg = Math.round((grams / 1000) * 100) / 100;
    return `${kg} ${language === "mm" ? "ကီလို" : "kg"}`;
  }
  return `${Math.round(grams)} ${language === "mm" ? "ဂရမ်" : "g"}`;
}

/**
 * Format milliliters into clean metric L or ml.
 */
export function formatMetricVolume(ml: number, language: "en" | "mm"): string {
  if (ml >= 1000) {
    const liters = Math.round((ml / 1000) * 100) / 100;
    return `${liters} ${language === "mm" ? "လီတာ" : "L"}`;
  }
  return `${Math.round(ml)} ${language === "mm" ? "မီလီ" : "ml"}`;
}

/**
 * Convert grams into Myanmar traditional Viss (ပိဿာ) and Kyattha (ကျပ်သား).
 * 1 Viss = 100 Kyattha = 1632.93g; 1 Kyattha = 16.3293g.
 */
export function formatMyanmarMass(grams: number, language: "en" | "mm"): string {
  const totalKyattha = grams / GRAMS_PER_KYATTHA;
  const vissLabel = language === "mm" ? "ပိဿာ" : "Viss";
  const kyatthaLabel = language === "mm" ? "ကျပ်သား" : "Kyattha";

  if (totalKyattha >= KYATTHA_PER_VISS) {
    const wholeViss = Math.floor(totalKyattha / KYATTHA_PER_VISS);
    const remainingKyattha = totalKyattha - wholeViss * KYATTHA_PER_VISS;
    if (remainingKyattha < 0.5) {
      return `${wholeViss} ${vissLabel}`;
    }
    return `${wholeViss} ${vissLabel} ${formatCleanNumber(remainingKyattha, 1)} ${kyatthaLabel}`;
  }

  const decimals = totalKyattha < 0.5 ? 2 : 1;
  return `${formatCleanNumber(totalKyattha, decimals)} ${kyatthaLabel}`;
}

/**
 * Format a GroceryItem's purchasable buy unit and optional needed weight
 * according to the active unit system (kg/g vs Myanmar Viss/Kyattha).
 */
export function formatGroceryItemUnits(
  item: GroceryItem,
  unitSystem: UnitSystem,
  language: "en" | "mm"
): { buyUnit: string; neededWeight: string | null } {
  const rawEn = item.purchasable_unit_en || "";
  const rawFallback =
    language === "mm"
      ? item.purchasable_unit_mm || rawEn || `${item.purchasable_quantity || item.total_quantity} ${item.unit}`
      : rawEn || `${item.purchasable_quantity || item.total_quantity} ${item.unit}`;

  // Calculate needed weight in grams if item recipe unit is mass
  let neededGrams: number | null = null;
  if (item.unit === "g") {
    neededGrams = item.total_quantity;
  } else if (item.unit === "kg") {
    neededGrams = item.total_quantity * 1000;
  }

  const neededWeight =
    neededGrams !== null
      ? unitSystem === "myanmar"
        ? formatMyanmarMass(neededGrams, language)
        : formatMetricMass(neededGrams, language)
      : null;

  // 1. Explicit supermarket pack format: "1 pack (500g)" or "2 packs (400g)" or "1 pack (1.5kg)" or "1 pack (500ml)"
  const packMatch = rawEn.match(/^(\d+)\s+packs?\s*\(([\d.]+)\s*(kg|g|ml|l)\)/i);
  if (packMatch) {
    const packs = parseInt(packMatch[1], 10);
    const val = parseFloat(packMatch[2]);
    const unitToken = packMatch[3].toLowerCase();
    const isLiquid = unitToken === "ml" || unitToken === "l";
    const sizeBase = unitToken === "kg" || unitToken === "l" ? val * 1000 : val;
    const packLabel = language === "mm" ? "ထုပ်" : packs > 1 ? "packs" : "pack";

    if (isLiquid) {
      const sizeText = formatMetricVolume(sizeBase, language);
      return { buyUnit: `${packs} ${packLabel} (${sizeText})`, neededWeight };
    }

    const sizeText =
      unitSystem === "myanmar"
        ? formatMyanmarMass(sizeBase, language)
        : formatMetricMass(sizeBase, language);
    const totalSuffix =
      packs > 1
        ? ` / ${
            unitSystem === "myanmar"
              ? formatMyanmarMass(sizeBase * packs, language)
              : formatMetricMass(sizeBase * packs, language)
          }`
        : "";

    return {
      buyUnit: `${packs} ${packLabel} (${sizeText}${totalSuffix})`,
      neededWeight,
    };
  }

  // 2. Wet-market bulk scoop format: "200g market portion" / "1350g market portion"
  const marketMatch = rawEn.match(/^([\d.]+)\s*g\s+market\s+portion/i);
  if (marketMatch) {
    const buyGrams = parseFloat(marketMatch[1]);
    if (item.unit === "ml" || item.unit === "L") {
      return { buyUnit: formatMetricVolume(buyGrams, language), neededWeight: null };
    }
    const formatted =
      unitSystem === "myanmar"
        ? formatMyanmarMass(buyGrams, language)
        : formatMetricMass(buyGrams, language);
    return { buyUnit: formatted, neededWeight };
  }

  // 3. Unpriced or fallback metric mass items (unit === "g" or "kg")
  if (item.unit === "g" || item.unit === "kg") {
    const qtyGrams =
      item.unit === "kg"
        ? (item.purchasable_quantity || item.total_quantity) * 1000
        : item.purchasable_quantity || item.total_quantity;
    const formatted =
      unitSystem === "myanmar"
        ? formatMyanmarMass(qtyGrams, language)
        : formatMetricMass(qtyGrams, language);
    return { buyUnit: formatted, neededWeight };
  }

  // 4. Liquids (ml / L) or piece-based items (eggs, coconuts, whole pieces) keep native format
  if (item.unit === "ml" || item.unit === "L") {
    const qtyMl = item.unit === "L" ? item.total_quantity * 1000 : item.total_quantity;
    return { buyUnit: formatMetricVolume(qtyMl, language), neededWeight: null };
  }

  return { buyUnit: rawFallback, neededWeight };
}
