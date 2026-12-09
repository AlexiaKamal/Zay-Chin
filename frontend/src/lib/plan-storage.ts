import type {
  DailyNutritionSummary,
  MealPlanGenerateResponse,
  MealSlotRecommendation,
} from "@/types";

export interface PlanRecipeInput {
  id: string;
  name_en: string;
  name_mm: string;
  category: string;
  servings?: number | null;
  cooking_time_minutes?: number | null;
  estimated_cost_mmk?: number | null;
  calories_kcal_per_serving?: number | null;
  protein_g_per_serving?: number | null;
  tags?: {
    dietary?: string[];
  };
}

const WEEKLY_PLAN_KEY = "zaychin_weekly_plan";
const GROCERY_RECIPES_KEY = "zaychin_grocery_recipes";
const PENDING_PLAN_RECIPES_KEY = "zaychin_pending_plan_recipes";
const PINNED_PLAN_IDS_KEY = "zaychin_pinned_plan_ids";

function getPinnedPlanIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PINNED_PLAN_IDS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function savePinnedPlanIds(ids: string[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PINNED_PLAN_IDS_KEY, JSON.stringify(Array.from(new Set(ids))));
}

export function clearPinnedPlanIds(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(PINNED_PLAN_IDS_KEY);
}

/**
 * Recompute daily nutrition/cost summaries, weekly totals, and per-person averages
 * after modifying or replacing slots in a saved meal plan.
 */
export function recomputeMealPlanMetrics(plan: MealPlanGenerateResponse): MealPlanGenerateResponse {
  const days = plan.days_count || 7;
  const hh = Math.max(1, plan.household_size || 2);

  const dailySummaries: DailyNutritionSummary[] = [];
  for (let d = 1; d <= days; d++) {
    const daySlots = plan.schedule.filter((s) => s.day_of_week === d);
    const totalCalories = daySlots.reduce((sum, s) => sum + (s.calories_kcal || 0), 0);
    dailySummaries.push({
      day_of_week: d,
      total_calories_kcal: Math.round(totalCalories),
      total_protein_g: Math.round(daySlots.reduce((sum, s) => sum + (s.protein_g || 0), 0)),
      total_carbs_g: Math.round(totalCalories * 0.12),
      total_fat_g: Math.round(totalCalories * 0.04),
      total_sodium_mg: Math.round(daySlots.length * 680),
      total_cost_mmk: Math.round(daySlots.reduce((sum, s) => sum + (s.estimated_cost_mmk || 0), 0)),
    });
  }

  const newTotal = Math.round(
    plan.schedule.reduce((acc, curr) => acc + (curr.estimated_cost_mmk || 0), 0)
  );
  const variance = plan.target_budget_mmk ? Math.round(plan.target_budget_mmk - newTotal) : null;
  const avgCaloriesPerPerson = Math.round(
    dailySummaries.reduce((a, b) => a + b.total_calories_kcal, 0) / (days * hh)
  );
  const avgProteinPerPerson = Math.round(
    dailySummaries.reduce((a, b) => a + b.total_protein_g, 0) / (days * hh)
  );

  return {
    ...plan,
    estimated_total_cost_mmk: newTotal,
    budget_variance_mmk: variance,
    is_budget_exceeded: variance !== null ? variance < 0 : false,
    daily_summaries: dailySummaries,
    average_daily_calories_per_person: avgCaloriesPerPerson,
    average_daily_protein_per_person: avgProteinPerPerson,
  };
}

/**
 * Insert or place a recipe cleanly into a 7-day meal plan without duplicating recipe IDs
 * or creating duplicate meal_type slots on the same day.
 */
export function mergeRecipesIntoPlan(
  plan: MealPlanGenerateResponse,
  recipes: PlanRecipeInput[]
): MealPlanGenerateResponse {
  if (!recipes.length || !Array.isArray(plan.schedule)) return plan;

  const hh = Math.max(1, plan.household_size || 2);
  const nextSchedule = [...plan.schedule];
  const pinnedIds = new Set(getPinnedPlanIds());
  let changed = false;

  for (const recipe of recipes) {
    if (!recipe || !recipe.id) continue;
    if (nextSchedule.some((s) => s.recipe_id === recipe.id)) {
      pinnedIds.add(recipe.id);
      continue;
    }

    const baseServings = recipe.servings && recipe.servings > 0 ? recipe.servings : 1;
    const costPerSlot = Math.round(((recipe.estimated_cost_mmk || 2500) / baseServings) * hh);
    const kcalPerSlot = Math.round((recipe.calories_kcal_per_serving || 280) * hh);
    const protPerSlot = Math.round((recipe.protein_g_per_serving || 14) * hh);
    const dietary = (recipe.tags?.dietary || []).map((d) => d.toLowerCase());

    const makeSlot = (template: MealSlotRecommendation): MealSlotRecommendation => ({
      ...template,
      recipe_id: recipe.id,
      recipe_name_en: recipe.name_en,
      recipe_name_mm: recipe.name_mm,
      category: recipe.category,
      servings: hh,
      cook_time_minutes: recipe.cooking_time_minutes || template.cook_time_minutes || 30,
      estimated_cost_mmk: costPerSlot,
      calories_kcal: kcalPerSlot,
      protein_g: protPerSlot,
      is_vegetarian: dietary.some((d) => d.includes("veg")),
      is_vegan: dietary.some((d) => d.includes("vegan")),
      is_gluten_free: dietary.some((d) => d.includes("gluten")),
    });

    // Replace the first unpinned dinner slot, keeping breakfast/lunch/dinner layout intact
    let idxToUse = nextSchedule.findIndex(
      (s) => s.meal_type === "dinner" && !pinnedIds.has(s.recipe_id)
    );
    if (idxToUse === -1) {
      idxToUse = nextSchedule.findIndex((s) => !pinnedIds.has(s.recipe_id));
    }
    if (idxToUse === -1) {
      idxToUse = nextSchedule.findIndex((s) => s.meal_type === "dinner");
    }

    if (idxToUse !== -1) {
      nextSchedule[idxToUse] = makeSlot(nextSchedule[idxToUse]);
      pinnedIds.add(recipe.id);
      changed = true;
    }
  }

  savePinnedPlanIds(Array.from(pinnedIds));

  if (!changed) return plan;
  return recomputeMealPlanMetrics({
    ...plan,
    schedule: nextSchedule,
  });
}

export function getPendingPlanRecipeIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PENDING_PLAN_RECIPES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function clearPendingPlanRecipeIds(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(PENDING_PLAN_RECIPES_KEY);
}

/**
 * Persist a recipe into both the saved Weekly Plan (if present, or queued for Planner mount)
 * and the synchronized Grocery List recipe set.
 */
export function addRecipeToWeeklyPlan(recipe: PlanRecipeInput): string[] {
  let currentIds: string[] = [];
  try {
    const raw = localStorage.getItem(GROCERY_RECIPES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) currentIds = parsed;
  } catch {
    currentIds = [];
  }

  if (!currentIds.includes(recipe.id)) {
    currentIds.push(recipe.id);
    localStorage.setItem(GROCERY_RECIPES_KEY, JSON.stringify(currentIds));
  }

  let updatedInExistingPlan = false;
  try {
    const savedPlanRaw = localStorage.getItem(WEEKLY_PLAN_KEY);
    if (savedPlanRaw) {
      const parsed = JSON.parse(savedPlanRaw) as MealPlanGenerateResponse;
      if (parsed && Array.isArray(parsed.schedule) && parsed.schedule.length > 0) {
        const updatedPlan = mergeRecipesIntoPlan(parsed, [recipe]);
        localStorage.setItem(WEEKLY_PLAN_KEY, JSON.stringify(updatedPlan));
        const planIds = Array.from(new Set(updatedPlan.schedule.map((s) => s.recipe_id)));
        currentIds = planIds;
        localStorage.setItem(GROCERY_RECIPES_KEY, JSON.stringify(planIds));
        updatedInExistingPlan = true;
      }
    }
  } catch {
    updatedInExistingPlan = false;
  }

  if (!updatedInExistingPlan) {
    const pending = getPendingPlanRecipeIds();
    if (!pending.includes(recipe.id)) {
      pending.push(recipe.id);
      localStorage.setItem(PENDING_PLAN_RECIPES_KEY, JSON.stringify(pending));
    }
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("zaychin_recipes_updated", {
        detail: { recipeIds: currentIds },
      })
    );
  }

  return currentIds;
}
