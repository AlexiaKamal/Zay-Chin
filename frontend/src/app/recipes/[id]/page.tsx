"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { getRecipeDetail } from "@/lib/api";
import { completeKitchenQuest } from "@/lib/gamification";
import { RecipeDetail } from "@/types";
import {
  CookingPotIcon,
  FlameIcon,
  ClockIcon,
  UsersIcon,
  CoinsIcon,
  CheckIcon,
  MinusIcon,
  PlusIcon,
  SparklesIcon,
  ShoppingBagIcon,
} from "@/components/ui/Icons";
import recipeImagesData from "@/data/recipe_images.json";

function RecipeDetailContent() {
  const params = useParams();
  const router = useRouter();
  const { language, city, t } = useApp();

  const recipeId = params.id as string;
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [servings] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addedGrocery, setAddedGrocery] = useState(false);
  const [addedPlan, setAddedPlan] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});

  const toggleStepDone = (stepNum: number) => {
    setCompletedSteps((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }));
  };

  const imgInfo = (recipeImagesData as Record<string, any>)[recipeId];

  // Add to Weekly Planner
  const handleAddToPlan = () => {
    if (!recipe) return;
    completeKitchenQuest("pickedDish", 15);
    const savedRecipesRaw = localStorage.getItem("zaychin_grocery_recipes");
    let currentIds: string[] = [];
    try {
      currentIds = savedRecipesRaw ? JSON.parse(savedRecipesRaw) : [];
      if (!Array.isArray(currentIds)) currentIds = [];
    } catch {
      currentIds = [];
    }
    if (!currentIds.includes(recipe.id)) {
      currentIds.push(recipe.id);
      localStorage.setItem("zaychin_grocery_recipes", JSON.stringify(currentIds));
    }

    const savedPlanRaw = localStorage.getItem("zaychin_weekly_plan");
    if (savedPlanRaw) {
      try {
        const parsed = JSON.parse(savedPlanRaw);
        if (parsed && Array.isArray(parsed.schedule)) {
          parsed.schedule.push({
            day_of_week: (parsed.schedule.length % 7) + 1,
            meal_type: "dinner",
            recipe_id: recipe.id,
            recipe_name_en: recipe.name_en,
            recipe_name_mm: recipe.name_mm,
            category: recipe.category,
            estimated_cost_mmk: recipe.estimated_cost_mmk || 2500,
            calories_kcal: recipe.calories_kcal_per_serving || 280,
            protein_g: recipe.protein_g_per_serving || 14,
          });
          localStorage.setItem("zaychin_weekly_plan", JSON.stringify(parsed));
        }
      } catch { }
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("zaychin_recipes_updated", { detail: { recipeIds: currentIds } }));
    }

    setAddedPlan(true);
    setTimeout(() => setAddedPlan(false), 2200);
  };

  const handleAddToGrocery = () => {
    if (!recipe) return;
    const singleRecipeIds = [recipe.id];
    localStorage.setItem("zaychin_grocery_recipes", JSON.stringify(singleRecipeIds));
    localStorage.setItem("zaychin_grocery_household", servings.toString());
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("zaychin_recipes_updated", {
          detail: { recipeIds: singleRecipeIds, household: servings },
        })
      );
    }
    setAddedGrocery(true);
    setTimeout(() => {
      router.push(`/grocery-list?recipes=${recipe.id}&household=${servings}&updated=${Date.now()}`);
    }, 350);
  };

  useEffect(() => {
    async function loadDetail() {
      try {
        setLoading(true);
        setError(null);
        const data = await getRecipeDetail(recipeId, servings, city);
        setRecipe(data);
      } catch (err: any) {
        console.error("Error loading recipe detail:", err);
        setError(err.message || "Failed to load recipe detail.");
      } finally {
        setLoading(false);
      }
    }
    if (recipeId) {
      loadDetail();
    }
  }, [recipeId, servings, city]);

  if (loading && !recipe) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-medium text-stone-500">
          {language === "mm" ? "ဟင်းချက်နည်း အသေးစိတ်ကို တွက်ချက်ဖော်ပြနေပါသည်..." : "Calculating recipe costs & nutrition..."}
        </p>
      </div>
    );
  }

  if (error || !recipe) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="p-4 bg-red-50 text-red-700 rounded-2xl border border-red-200">
          <p className="font-bold">{error || "Recipe not found."}</p>
        </div>
        <Link
          href="/recipes"
          className="inline-block px-5 py-2.5 bg-emerald-800 text-white rounded-xl text-xs font-bold"
        >
          {t.btn_back_to_recipes}
        </Link>
      </div>
    );
  }

  const primaryName = language === "mm" ? recipe.name_mm : recipe.name_en;
  const secondaryName = language === "mm" ? recipe.name_en : recipe.name_mm;
  const description = language === "mm" ? recipe.description_mm : recipe.description_en;

  const cost = recipe.cost_breakdown;
  const nutrition = recipe.nutrition_breakdown;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Navigation Breadcrumb */}
      <div>
        <Link
          href="/recipes"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline"
        >
          {t.btn_back_to_recipes}
        </Link>
      </div>

      {/* Header Banner */}
      <div className="bg-white rounded-3xl border border-[var(--color-border)] p-6 sm:p-10 shadow-md space-y-6">
        {imgInfo && (
          <div className="relative aspect-[21/9] sm:aspect-[24/9] w-full rounded-2xl overflow-hidden bg-stone-100 border border-stone-200 shadow-sm">
            <img
              src={imgError && imgInfo.fallback_local ? imgInfo.fallback_local : imgInfo.image_url}
              alt={primaryName}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              {recipe.category}
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <h1 className="text-2xl sm:text-4xl font-extrabold text-stone-900 tracking-tight">
            {primaryName}
          </h1>
          <p className="text-sm sm:text-base text-stone-500 font-medium">
            {secondaryName}
          </p>
        </div>

        {description && (
          <p className="text-sm sm:text-base text-stone-600 leading-relaxed max-w-3xl">
            {description}
          </p>
        )}

        {/* Quick Highlights Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-stone-100 text-xs">
          <div className="p-3 bg-stone-50 rounded-xl space-y-1">
            <span className="text-stone-400 font-medium">{t.store_checkout_pack_cost}</span>
            <div className="text-base sm:text-lg font-black text-stone-900">
              {cost?.full_retail_pack_cost_mmk ? Math.round(cost.full_retail_pack_cost_mmk).toLocaleString() : "—"}{" "}
              <span className="text-xs font-normal">MMK</span>
            </div>
            <span className="block text-[10px] text-emerald-700 font-medium">
              {cost?.pantry_adjusted_cost_mmk && cost.pantry_adjusted_cost_mmk < (cost.full_retail_pack_cost_mmk || 0)
                ? `${Math.round(cost.pantry_adjusted_cost_mmk).toLocaleString()} MMK ${language === "mm" ? "အိမ်တွင်းအရန်နုတ်ပြီး" : "with pantry"}`
                : language === "mm" ? "လက်လီအထုပ်အပြည့်ဈေး" : "Full store retail packs"}
            </span>
          </div>
          <div className="p-3 bg-stone-50 rounded-xl space-y-1">
            <span className="text-stone-400 font-medium">{t.badge_calories}</span>
            <div className="text-base sm:text-lg font-black text-orange-600">
              {nutrition?.per_serving?.calories_kcal ? `${Math.round(nutrition.per_serving.calories_kcal)}` : "—"}{" "}
              <span className="text-xs font-normal">kcal</span>
            </div>
            <span className="block text-[10px] text-stone-400">{language === "mm" ? "၁ ဦးစာ စွမ်းအင်" : "per serving"}</span>
          </div>
          <div className="p-3 bg-stone-50 rounded-xl space-y-1">
            <span className="text-stone-400 font-medium">{t.badge_protein}</span>
            <div className="text-base sm:text-lg font-black text-stone-800">
              {nutrition?.per_serving?.protein_g ? `${nutrition.per_serving.protein_g}` : "—"}{" "}
              <span className="text-xs font-normal">g</span>
            </div>
            <span className="block text-[10px] text-stone-400">{language === "mm" ? "၁ ဦးစာ ပရိုတင်း" : "per serving"}</span>
          </div>
        </div>
      </div>

      {/* Main Grid: Ingredients & Instructions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Ingredients Table */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-stone-200 p-6 sm:p-8 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
                {t.details_ingredients_title}
              </h2>
              <span className="text-xs text-stone-400 font-semibold">
                {recipe.ingredients.length} {language === "mm" ? "မျိုး" : "items"}
              </span>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-400 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="pb-3 pr-2">{t.table_ingredient}</th>
                    <th className="pb-3 pl-2 text-right">{t.table_store_pack}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {recipe.ingredients.map((ing) => {
                    const costItem = cost?.ingredient_breakdown.find(
                      (b) => b.ingredient_id === ing.ingredient_id
                    );
                    const isZeroUtility = costItem?.is_zero_cost_utility;

                    return (
                      <tr key={ing.id} className="hover:bg-stone-50/70 transition-colors">
                        <td className="py-3 pr-2 font-medium text-stone-900">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold">{language === "mm" ? ing.name_mm : ing.name_en}</span>
                              {costItem?.is_pantry_staple && (
                                <span className="px-1.5 py-0.5 text-[9px] font-extrabold bg-amber-100 text-amber-900 rounded-md border border-amber-200">
                                  {t.badge_pantry_staple}
                                </span>
                              )}
                            </div>
                            <span className="block text-[11px] text-stone-400 font-normal">
                              {language === "mm" ? ing.name_en : ing.name_mm}
                              {ing.preparation_note_mm &&
                                ` (${language === "mm" ? ing.preparation_note_mm : ing.preparation_note_en})`}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pl-2 text-right text-stone-700">
                          {isZeroUtility ? (
                            <span className="text-stone-400 text-xs italic">
                              {language === "mm" ? "အိမ်သုံးရေ" : "Household utility"}
                            </span>
                          ) : costItem?.package_description ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 font-semibold text-stone-900 text-xs">
                                {costItem.package_description}
                              </span>
                              {typeof costItem.retail_package_price_mmk === "number" && costItem.retail_package_price_mmk > 0 && (
                                <span className="block text-[10px] text-stone-400 font-medium">
                                  {Math.round(costItem.retail_package_price_mmk).toLocaleString()} MMK / unit
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-stone-400 text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Missing Ingredients Transparency Warning if partial */}
            {cost && !cost.is_cost_complete && (
              <div className="p-4 bg-amber-50/80 rounded-2xl border border-amber-200/80 text-xs text-amber-900 space-y-1 mt-4">
                <span className="font-bold block">
                  {language === "mm" ? "ဈေးနှုန်းမရရှိသေးသော ပါဝင်ပစ္စည်းများ" : "Unpriced / Wild Foraged Ingredients in " + city}:
                </span>
                <p className="text-amber-800/90 leading-relaxed">
                  {cost.missing_priced_ingredients.map((m) => (language === "mm" ? m.name_mm : m.name_en)).join(", ")}
                </p>
                <p className="text-[11px] text-amber-700 italic pt-1">
                  {language === "mm"
                    ? "* အထက်ပါ ပါဝင်ပစ္စည်းများသည် ဒေသန္တရစိုစွတ်ဈေးများတွင်သာ ရာသီပေါ်ရရှိနိုင်သဖြင့် ခန့်မှန်းကုန်ကျစရိတ်တွင် ထည့်သွင်းမထားပါ။"
                    : "* These seasonal herbs/traditional ingredients are exclusively found in local wet markets and are excluded from the calculated estimate."}
                </p>
              </div>
            )}
          </div>

          {/* Cooking Instructions */}
          <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-8 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
              <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
                {t.details_instructions_title}
              </h2>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--color-muted)] text-[var(--color-primary)]">
                {Object.values(completedSteps).filter(Boolean).length} / {recipe.instructions.length}{" "}
                {language === "mm" ? "ဆင့် ပြီးစီး" : "steps done"}
              </span>
            </div>

            <div className="space-y-3">
              {recipe.instructions.map((ins) => {
                const isDone = !!completedSteps[ins.step_number];
                return (
                  <button
                    key={ins.step_number}
                    type="button"
                    onClick={() => toggleStepDone(ins.step_number)}
                    className={`w-full text-left flex items-start gap-3.5 p-3.5 sm:p-4 rounded-2xl border transition-all ${isDone
                        ? "bg-emerald-50/50 border-emerald-200"
                        : "bg-stone-50/60 border-stone-200/70 hover:bg-stone-50"
                      }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 mt-0.5 transition-colors ${isDone ? "bg-emerald-600 text-white" : "text-white"
                        }`}
                      style={!isDone ? { backgroundColor: "var(--color-primary)" } : undefined}
                    >
                      {isDone ? <CheckIcon className="w-4 h-4" /> : ins.step_number}
                    </div>
                    <div className="space-y-0.5 min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block">
                        {language === "mm" ? `အဆင့် ${ins.step_number}` : `Step ${ins.step_number}`}
                      </span>
                      <p
                        className={`text-sm sm:text-base leading-relaxed ${isDone ? "line-through text-stone-400" : "text-stone-800 font-medium"
                          }`}
                      >
                        {language === "mm" ? ins.instruction_mm : ins.instruction_en}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Nutrition Facts & Citation */}
        <div className="space-y-6">
          {/* Nutrition Facts Card */}
          <div className="bg-white rounded-3xl border border-stone-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <FlameIcon className="w-5 h-5 text-orange-500" />
              <h3 className="font-extrabold text-base text-stone-900">
                {t.details_nutrition_title}
              </h3>
            </div>

            <div className="divide-y divide-stone-100 text-xs sm:text-sm">
              <div className="py-2.5 flex justify-between font-bold text-stone-900">
                <span>Calories</span>
                <span className="text-emerald-800 font-extrabold">
                  {nutrition?.per_serving?.calories_kcal ? `${Math.round(nutrition.per_serving.calories_kcal)} kcal` : "—"}
                </span>
              </div>
              <div className="py-2.5 flex justify-between text-stone-700">
                <span>Protein</span>
                <span className="font-semibold">{nutrition?.per_serving?.protein_g ?? "—"} g</span>
              </div>
              <div className="py-2.5 flex justify-between text-stone-700">
                <span>Total Fat</span>
                <span className="font-semibold">{nutrition?.per_serving?.fat_g ?? "—"} g</span>
              </div>
              <div className="py-2.5 flex justify-between text-stone-700">
                <span>Carbohydrates</span>
                <span className="font-semibold">{nutrition?.per_serving?.carbohydrates_g ?? "—"} g</span>
              </div>
              <div className="py-2.5 flex justify-between text-stone-700">
                <span>Dietary Fiber</span>
                <span className="font-semibold">{nutrition?.per_serving?.fiber_g ?? "—"} g</span>
              </div>
              <div className="py-2.5 flex justify-between text-stone-700">
                <span>Sodium</span>
                <span className="font-semibold">{nutrition?.per_serving?.sodium_mg ?? "—"} mg</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recipe Action Bar: Add to Weekly Planner & Generate Grocery List */}
      <div className="bg-white border border-stone-200 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-center gap-3 shadow-xs">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleAddToPlan}
            className={`flex-1 sm:flex-none px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm border transition-all flex items-center justify-center gap-1.5 ${addedPlan
              ? "bg-emerald-600 text-white border-emerald-600"
              : "border-stone-200 bg-white hover:bg-stone-50 text-stone-800"
              }`}
          >
            {addedPlan ? (
              <>
                <CheckIcon className="w-4 h-4 text-white" />
                <span>{language === "mm" ? "အပတ်စဉ်ဇယားသို့ ထည့်ပြီး" : "Added to Plan"}</span>
              </>
            ) : (
              <>
                <PlusIcon className="w-4 h-4 text-[var(--color-primary)]" />
                <span>{language === "mm" ? "အပတ်စဉ်ဇယားသို့ ထည့်မည်" : "Add to Weekly Plan"}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleAddToGrocery}
            className="flex-1 sm:flex-none px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm text-white shadow-xs transition-all flex items-center justify-center gap-1.5 active:scale-95"
            style={{ backgroundColor: "var(--color-primary)" }}
          >
            <ShoppingBagIcon className="w-4 h-4 text-amber-200" />
            <span>{language === "mm" ? "ဈေးဝယ်စာရင်း ထုတ်မည်" : "Generate Grocery List"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function RecipeDetailPage() {
  return (
    <React.Suspense fallback={<div className="max-w-4xl mx-auto p-12 text-center text-stone-400">Loading recipe...</div>}>
      <RecipeDetailContent />
    </React.Suspense>
  );
}
