"use client";

import React, { Suspense, useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/context/AppContext";
import {
  CalendarIcon,
  SparklesIcon,
  CookingPotIcon,
  CoinsIcon,
  ScaleIcon,
  SearchIcon,
  CheckCircleIcon
} from "@/components/ui/Icons";
import { generateMealPlan, getMealReplacementOptions, getRecipeDetail } from "@/lib/api";
import { completeKitchenQuest } from "@/lib/gamification";
import {
  recomputeMealPlanMetrics,
  mergeRecipesIntoPlan,
  getPendingPlanRecipeIds,
  clearPendingPlanRecipeIds,
  clearPinnedPlanIds,
  PlanRecipeInput,
} from "@/lib/plan-storage";
import { MealPlanGenerateResponse, MealSlotRecommendation, ReplacementOption } from "@/types";

const DAYS_EN = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAYS_MM = ["တနင်္လာ", "အင်္ဂါ", "ဗုဒ္ဓဟူး", "ကြာသပတေး", "သောကြာ", "စနေ", "တနင်္ဂနွေ"];

function PlannerContent() {
  const { language, city, setCity, t } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const addRecipeParam = searchParams.get("addRecipe");

  // Form State
  const [householdSize, setHouseholdSize] = useState<number>(2);
  const [weeklyBudget, setWeeklyBudget] = useState<number | "">("");
  const [mealsPerDay, setMealsPerDay] = useState<number>(3);
  const [selectedDietary, setSelectedDietary] = useState<string[]>([]);
  const [showOtherInput, setShowOtherInput] = useState<boolean>(false);
  const [otherInputText, setOtherInputText] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [planError, setPlanError] = useState<string | null>(null);
  const [plan, setPlan] = useState<MealPlanGenerateResponse | null>(null);
  // Replacement Modal State
  const [activeSlot, setActiveSlot] = useState<MealSlotRecommendation | null>(null);
  const [replacementCandidates, setReplacementCandidates] = useState<ReplacementOption[]>([]);
  const [loadingReplacements, setLoadingReplacements] = useState<boolean>(false);

  const hasInitializedRef = useRef<boolean>(false);
  const prevCityRef = useRef<string>(city);

  const persistPlan = useCallback((nextPlan: MealPlanGenerateResponse, hh: number, resetChecks = false) => {
    setPlan(nextPlan);
    if (nextPlan && nextPlan.schedule && nextPlan.schedule.length > 0) {
      completeKitchenQuest("plannedWeek", 25);
      localStorage.setItem("zaychin_weekly_plan", JSON.stringify(nextPlan));
      const uniqueIds = Array.from(new Set(nextPlan.schedule.map((s) => s.recipe_id)));
      localStorage.setItem("zaychin_grocery_recipes", JSON.stringify(uniqueIds));
      localStorage.setItem("zaychin_grocery_household", hh.toString());
      if (resetChecks) {
        localStorage.removeItem(`zaychin_checked_${nextPlan.city}`);
        localStorage.removeItem("zaychin_grocery_checked");
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("zaychin_recipes_updated", { detail: { recipeIds: uniqueIds, household: hh } }));
      }
    }
  }, []);

  const fetchPlan = useCallback(async (overrides?: Record<string, unknown>) => {
    setLoading(true);
    setPlanError(null);
    try {
      const targetCity = (overrides?.city as string) || city;
      const targetHh = (overrides?.household_size as number) || householdSize;
      const budgetNum = weeklyBudget !== "" ? Number(weeklyBudget) : undefined;
      const res = await generateMealPlan({
        city,
        household_size: householdSize,
        weekly_budget_mmk: budgetNum,
        meals_per_day: mealsPerDay,
        dietary_preferences: selectedDietary,
        plan_duration_days: 7,
        ...overrides,
      });
      clearPinnedPlanIds();
      clearPendingPlanRecipeIds();
      prevCityRef.current = targetCity;
      persistPlan(res, targetHh, true);
      return res;
    } catch (err) {
      console.error("Error generating meal plan:", err);
      setPlanError(
        language === "mm"
          ? "အစားအစာဇယား တွက်ချက်ရာတွင် အခက်အခဲ ဖြစ်ပေါ်နေပါသည်။ ထပ်မံကြိုးစားကြည့်ပါ။"
          : "Unable to generate meal plan right now. Please try again."
      );
      return null;
    } finally {
      setLoading(false);
    }
  }, [city, householdSize, weeklyBudget, mealsPerDay, selectedDietary, language, persistPlan]);

  // Helper to resolve recipe IDs into PlanRecipeInput objects for merging
  const loadPendingInputs = useCallback(async (ids: string[], targetCity: string): Promise<PlanRecipeInput[]> => {
    const resolved: PlanRecipeInput[] = [];
    for (const id of ids) {
      try {
        const detail = await getRecipeDetail(id, 1, targetCity);
        resolved.push({
          id: detail.id,
          name_en: detail.name_en,
          name_mm: detail.name_mm,
          category: detail.category,
          servings: detail.servings || 1,
          cooking_time_minutes: detail.cooking_time_minutes,
          estimated_cost_mmk: detail.cost_breakdown?.estimated_cost_mmk ?? detail.estimated_cost_mmk,
          calories_kcal_per_serving: detail.nutrition_breakdown?.per_serving?.calories_kcal ?? detail.calories_kcal_per_serving,
          protein_g_per_serving: detail.nutrition_breakdown?.per_serving?.protein_g ?? detail.protein_g_per_serving,
          tags: detail.tags,
        });
      } catch {
        // Skip invalid recipe IDs without breaking planner
      }
    }
    return resolved;
  }, []);

  // Restore saved plan across Browser Back / Nav transitions, and apply ?addRecipe= or queued additions
  useEffect(() => {
    let active = true;
    async function initPlanner() {
      const pendingIds = Array.from(
        new Set([
          ...getPendingPlanRecipeIds(),
          ...(addRecipeParam ? [addRecipeParam] : []),
        ])
      );

      let restored: MealPlanGenerateResponse | null = null;
      const savedPlan = localStorage.getItem("zaychin_weekly_plan");
      if (savedPlan) {
        try {
          const parsed = JSON.parse(savedPlan) as MealPlanGenerateResponse;
          if (parsed && Array.isArray(parsed.schedule) && parsed.schedule.length > 0) {
            restored = parsed;
          }
        } catch {
          restored = null;
        }
      }

      if (restored) {
        const hh = restored.household_size || 2;
        const distinctMeals = new Set(restored.schedule.map((s) => s.meal_type)).size;
        setHouseholdSize(hh);
        setMealsPerDay(distinctMeals === 2 ? 2 : 3);
        if (restored.target_budget_mmk) {
          setWeeklyBudget(restored.target_budget_mmk);
        }
        prevCityRef.current = restored.city || city;

        if (pendingIds.length > 0) {
          const inputs = await loadPendingInputs(pendingIds, restored.city || city);
          if (!active) return;
          const merged = mergeRecipesIntoPlan(restored, inputs);
          clearPendingPlanRecipeIds();
          persistPlan(merged, hh, false);
        } else {
          setPlan(restored);
        }
        setLoading(false);
        hasInitializedRef.current = true;
        if (addRecipeParam) {
          router.replace("/planner", { scroll: false });
        }
        return;
      }

      const generated = await fetchPlan();
      if (!active) return;
      if (generated && pendingIds.length > 0) {
        const inputs = await loadPendingInputs(pendingIds, generated.city || city);
        if (!active) return;
        const merged = mergeRecipesIntoPlan(generated, inputs);
        clearPendingPlanRecipeIds();
        persistPlan(merged, generated.household_size || householdSize, false);
      }
      hasInitializedRef.current = true;
      if (addRecipeParam) {
        router.replace("/planner", { scroll: false });
      }
    }

    initPlanner();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addRecipeParam]);

  // If city changes externally (e.g. via Navbar sidebar), recalculate plan pricing for new city
  useEffect(() => {
    if (!hasInitializedRef.current) return;
    if (prevCityRef.current !== city) {
      prevCityRef.current = city;
      fetchPlan({ city });
    }
  }, [city, fetchPlan]);

  // Dismiss swap modal on Escape key
  useEffect(() => {
    if (!activeSlot) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveSlot(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeSlot]);

  const handleToggleDietary = (key: string) => {
    const updated = selectedDietary.includes(key)
      ? selectedDietary.filter((k) => k !== key)
      : [...selectedDietary, key];
    setSelectedDietary(updated);
    fetchPlan({ dietary_preferences: updated });
  };

  const handleAddCustomDietary = () => {
    const trimmed = otherInputText.trim();
    if (!trimmed) return;
    if (!selectedDietary.includes(trimmed)) {
      const updated = [...selectedDietary, trimmed];
      setSelectedDietary(updated);
      fetchPlan({ dietary_preferences: updated });
    }
    setOtherInputText("");
    setShowOtherInput(false);
  };

  const handleRemoveCustomDietary = (tag: string) => {
    const updated = selectedDietary.filter((t) => t !== tag);
    setSelectedDietary(updated);
    fetchPlan({ dietary_preferences: updated });
  };

  const openReplaceModal = async (slot: MealSlotRecommendation) => {
    setActiveSlot(slot);
    setLoadingReplacements(true);
    try {
      const candidates = await getMealReplacementOptions({
        city,
        household_size: householdSize,
        day_of_week: slot.day_of_week,
        meal_type: slot.meal_type,
        current_recipe_id: slot.recipe_id,
        dietary_preferences: selectedDietary,
      });
      setReplacementCandidates(candidates);
    } catch (err) {
      console.error("Error fetching replacements:", err);
    } finally {
      setLoadingReplacements(false);
    }
  };

  const applyReplacement = (cand: ReplacementOption) => {
    if (!plan || !activeSlot) return;

    const updatedSchedule = plan.schedule.map((item) => {
      if (item.day_of_week === activeSlot.day_of_week && item.meal_type === activeSlot.meal_type) {
        return {
          ...item,
          recipe_id: cand.recipe_id,
          recipe_name_en: cand.name_en,
          recipe_name_mm: cand.name_mm,
          category: cand.category,
          estimated_cost_mmk: cand.estimated_cost_mmk,
          calories_kcal: cand.calories_kcal,
          protein_g: cand.protein_g,
          is_vegetarian: cand.is_vegetarian,
          is_vegan: cand.is_vegan,
          is_gluten_free: cand.is_gluten_free,
        };
      }
      return item;
    });

    const updatedPlan = recomputeMealPlanMetrics({
      ...plan,
      schedule: updatedSchedule,
    });
    persistPlan(updatedPlan, householdSize, false);

    setActiveSlot(null);
  };

  const handleExportToGroceryList = () => {
    if (!plan) return;
    const uniqueIds = Array.from(new Set(plan.schedule.map((s) => s.recipe_id)));
    localStorage.setItem("zaychin_grocery_recipes", JSON.stringify(uniqueIds));
    localStorage.setItem("zaychin_grocery_household", householdSize.toString());
    router.push(`/grocery-list?household=${householdSize}&recipes=${uniqueIds.join(",")}&updated=${Date.now()}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 space-y-5 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200/80 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-stone-900 tracking-tight">
            {language === "mm" ? "အပတ်စဉ် အစားအစာ စီစဉ်ရေး" : "Weekly Meal Planner"}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {plan && (
            <button
              type="button"
              onClick={handleExportToGroceryList}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border border-stone-200 bg-white hover:bg-stone-50 text-stone-800 shadow-2xs transition-all flex items-center gap-1.5"
            >
              <CookingPotIcon className="w-4 h-4 text-[var(--color-primary)]" />
              <span>{language === "mm" ? "ဈေးဝယ်စာရင်း ကြည့်မည်" : "View Grocery List"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Controls Form Drawer */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[var(--color-border)] shadow-md hover:shadow-lg transition-all duration-300 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {/* Household Size */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-stone-700 uppercase tracking-wider block">
              {language === "mm" ? "စားသုံးသူ မိသားစုဝင် ဦးရေ" : "Household Members"}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const newHh = Math.max(1, householdSize - 1);
                  setHouseholdSize(newHh);
                  fetchPlan({ household_size: newHh });
                }}
                className="w-10 h-10 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-lg text-stone-700 flex items-center justify-center transition-all active:scale-90"
              >
                -
              </button>
              <div className="flex-1 py-2 px-3 bg-[var(--color-muted)]/30 border border-[var(--color-border)] rounded-xl text-center font-bold text-[var(--color-primary)]">
                {householdSize} {language === "mm" ? "ဦး" : "Persons"}
              </div>
              <button
                type="button"
                onClick={() => {
                  const newHh = Math.min(10, householdSize + 1);
                  setHouseholdSize(newHh);
                  fetchPlan({ household_size: newHh });
                }}
                className="w-10 h-10 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-lg text-stone-700 flex items-center justify-center transition-all active:scale-90"
              >
                +
              </button>
            </div>
          </div>

          {/* City Selection */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-stone-700 uppercase tracking-wider block">
              {language === "mm" ? "ဈေးဝယ်မည့် မြို့" : "Shopping Location"}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  prevCityRef.current = "Yangon";
                  setCity("Yangon");
                  fetchPlan({ city: "Yangon" });
                }}
                className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all ${city === "Yangon"
                  ? "text-white shadow-md"
                  : "bg-stone-100 hover:bg-stone-200 text-stone-700"
                  }`}
                style={city === "Yangon" ? { backgroundColor: "var(--color-primary)" } : {}}
              >
                {language === "mm" ? "ရန်ကုန်" : "Yangon"}
              </button>
              <button
                type="button"
                onClick={() => {
                  prevCityRef.current = "Mandalay";
                  setCity("Mandalay");
                  fetchPlan({ city: "Mandalay" });
                }}
                className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all ${city === "Mandalay"
                  ? "text-white shadow-md"
                  : "bg-stone-100 hover:bg-stone-200 text-stone-700"
                  }`}
                style={city === "Mandalay" ? { backgroundColor: "var(--color-primary)" } : {}}
              >
                {language === "mm" ? "မန္တလေး" : "Mandalay"}
              </button>
            </div>
          </div>

          {/* Weekly Budget */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-700 uppercase tracking-wider block">
                {language === "mm" ? "အပတ်စဉ် သုံးစွဲလိုသော ဘတ်ဂျက်" : "Target Weekly Budget"}
              </label>
              {weeklyBudget !== "" && (
                <button
                  type="button"
                  onClick={() => {
                    setWeeklyBudget("");
                    fetchPlan({ weekly_budget_mmk: null });
                  }}
                  className="text-[10px] text-emerald-700 hover:underline font-semibold"
                >
                  {language === "mm" ? "ဘတ်ဂျက် ဖျက်မည်" : "Clear limit"}
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type="number"
                placeholder={language === "mm" ? "ဥပမာ- 80000" : "e.g. 80,000"}
                value={weeklyBudget}
                onChange={(e) => setWeeklyBudget(e.target.value ? Number(e.target.value) : "")}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    fetchPlan();
                  }
                }}
                className="w-full py-2.5 px-3 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
              <span className="absolute right-3 top-2.5 text-xs text-stone-400 font-semibold">MMK</span>
            </div>

            {/* Quick Budget Presets */}
            <div className="flex items-center gap-1.5 pt-1">
              {[
                { key: "econ", factor: 30000, label_en: "Economy", label_mm: "ချွေတာ" },
                { key: "bal", factor: 50000, label_en: "Balanced", label_mm: "မျှတ" },
                { key: "comf", factor: 75000, label_en: "Comfort", label_mm: "ကောင်းမွန်" },
              ].map((preset) => {
                const amount = preset.factor * householdSize;
                const isActive = weeklyBudget === amount;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => {
                      setWeeklyBudget(amount);
                      fetchPlan({ weekly_budget_mmk: amount });
                    }}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all border ${isActive
                      ? "bg-emerald-800 text-white border-emerald-800 shadow-xs"
                      : "bg-stone-100 hover:bg-stone-200 text-stone-600 border-transparent"
                      }`}
                    title={`${amount.toLocaleString()} MMK / week`}
                  >
                    {language === "mm" ? preset.label_mm : preset.label_en} ({Math.round(amount / 1000)}k)
                  </button>
                );
              })}
            </div>
          </div>

          {/* Meals Per Day */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-stone-700 uppercase tracking-wider block">
              {language === "mm" ? "တစ်နေ့လျှင် စားသုံးချိန်" : "Meals Per Day"}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMealsPerDay(3);
                  fetchPlan({ meals_per_day: 3 });
                }}
                className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all ${mealsPerDay === 3
                  ? "bg-emerald-800 text-white shadow-sm"
                  : "bg-stone-100 hover:bg-stone-200 text-stone-700"
                  }`}
              >
                {language === "mm" ? "၃ ချိန် (နံနက်/နေ့/ည)" : "3 Meals"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMealsPerDay(2);
                  fetchPlan({ meals_per_day: 2 });
                }}
                className={`py-2.5 px-3 rounded-xl font-bold text-xs transition-all ${mealsPerDay === 2
                  ? "bg-emerald-800 text-white shadow-sm"
                  : "bg-stone-100 hover:bg-stone-200 text-stone-700"
                  }`}
              >
                {language === "mm" ? "၂ ချိန် (နေ့/ည)" : "2 Meals"}
              </button>
            </div>
          </div>
        </div>

        {/* Dietary Rules & Submit */}
        <div className="pt-4 border-t border-[var(--color-border)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-stone-500 mr-1">
              {language === "mm" ? "အစားအသောက် စည်းကမ်း:" : "Dietary Filter:"}
            </span>
            {[
              { id: "vegetarian", label_en: "Vegetarian", label_mm: "သက်သတ်လွတ်" },
              { id: "vegan", label_en: "Vegan", label_mm: "တိရစ္ဆာန်ထွက်ပစ္စည်းမပါ" },
              { id: "gluten_free", label_en: "Gluten-Free", label_mm: "ဂျုံမှုန့်မပါ" },
            ].map((d) => {
              const active = selectedDietary.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleToggleDietary(d.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-200 shadow-2xs hover:scale-105 active:scale-95 ${active
                    ? "bg-[var(--color-muted)] border-[var(--color-primary)] text-[var(--color-primary)] font-bold shadow-xs"
                    : "bg-white border-stone-200 text-stone-600 hover:bg-stone-50"
                    }`}
                >
                  {language === "mm" ? d.label_mm : d.label_en}
                </button>
              );
            })}

            {/* Custom "Other" Dietary Tags */}
            {selectedDietary
              .filter((d) => !["vegetarian", "vegan", "gluten_free"].includes(d))
              .map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[var(--color-muted)] border border-[var(--color-primary)] text-[var(--color-primary)] shadow-xs animate-in fade-in zoom-in-95"
                >
                  <span>{tag}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomDietary(tag)}
                    className="hover:text-red-600 font-extrabold ml-0.5 text-xs"
                    title="Remove custom preference"
                  >
                    ×
                  </button>
                </span>
              ))}

            {/* "Other" button & input toggler */}
            {!showOtherInput ? (
              <button
                type="button"
                onClick={() => setShowOtherInput(true)}
                className="px-3 py-1.5 rounded-full text-xs font-semibold border border-dashed border-stone-300 text-stone-600 hover:border-[var(--color-primary)] hover:text-[var(--color-primary)] bg-stone-50 hover:bg-white transition-all shadow-2xs flex items-center gap-1"
              >
                <span>+</span>
                <span>{language === "mm" ? "အခြား (ကိုယ်ပိုင်ထည့်ရန်)" : "Other"}</span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-[var(--color-primary)] shadow-sm animate-in fade-in zoom-in-95">
                <input
                  type="text"
                  value={otherInputText}
                  onChange={(e) => setOtherInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddCustomDietary();
                    } else if (e.key === "Escape") {
                      setShowOtherInput(false);
                    }
                  }}
                  autoFocus
                  placeholder={language === "mm" ? "ဥပမာ- အမဲသားမစား, Halal..." : "e.g. Halal, No pork..."}
                  className="px-2.5 py-1 text-xs text-stone-800 bg-transparent focus:outline-none w-36 sm:w-44"
                />
                <button
                  type="button"
                  onClick={handleAddCustomDietary}
                  className="px-2.5 py-1 text-xs font-bold rounded-full bg-[var(--color-primary)] text-white hover:opacity-90 transition-opacity"
                >
                  {language === "mm" ? "ထည့်မည်" : "Add"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowOtherInput(false)}
                  className="px-1.5 text-stone-400 hover:text-stone-600 font-bold text-xs"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => fetchPlan()}
            disabled={loading}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-white font-bold text-xs sm:text-sm shadow-md hover:shadow-lg transition-all duration-200 active:scale-95 flex items-center justify-center gap-2 hover:opacity-95"
            style={{ backgroundColor: "var(--color-primary)" }}
          >
            <SparklesIcon className={`w-4 h-4 text-amber-300 ${loading ? "animate-spin" : ""}`} />
            <span>
              {loading
                ? language === "mm"
                  ? "တွက်ချက်နေပါသည်..."
                  : "Calculating..."
                : language === "mm"
                  ? "အပတ်စဉ် ဇယား အသစ်ပြန်ဆွဲမည်"
                  : "Regenerate Plan"}
            </span>
          </button>
        </div>
      </div>

      {/* Plan Summary Bar */}
      {plan && (
        <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-emerald-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
                {language === "mm" ? "ခန့်မှန်း အပတ်စဉ် စုစုပေါင်း ကုန်ကျစရိတ်" : "Estimated Weekly Budget Total"}
              </h2>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-3xl sm:text-4xl font-extrabold text-amber-300">
                  {plan.estimated_total_cost_mmk.toLocaleString()}
                </span>
                <span className="text-sm font-semibold text-emerald-200">MMK / Week</span>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 gap-4 bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/10 text-center">
              <div>
                <span className="text-[11px] text-emerald-200 block uppercase font-bold">
                  {language === "mm" ? "တစ်နေ့ ကယ်လိုရီ/ဦး" : "Daily Calories"}
                </span>
                <span className="text-lg font-extrabold text-white">
                  {plan.average_daily_calories_per_person} kcal
                </span>
              </div>
              <div>
                <span className="text-[11px] text-emerald-200 block uppercase font-bold">
                  {language === "mm" ? "တစ်နေ့ ပရိုတင်း/ဦး" : "Daily Protein"}
                </span>
                <span className="text-lg font-extrabold text-white">
                  {plan.average_daily_protein_per_person} g
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7-Day Meal Calendar - Vertical Layout */}
      {loading ? (
        <div className="p-16 text-center text-stone-400 space-y-3">
          <div className="w-10 h-10 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold">
            {language === "mm" ? "အစားအစာဇယား တွက်ချက်နေပါသည်..." : "Constructing optimized meal schedule..."}
          </p>
        </div>
      ) : planError && !plan ? (
        <div className="bg-white rounded-3xl border border-red-200 p-8 text-center space-y-4">
          <p className="text-sm font-bold text-red-700">{planError}</p>
          <button
            type="button"
            onClick={() => fetchPlan()}
            className="px-6 py-2.5 rounded-xl text-white font-bold text-xs shadow-sm"
            style={{ backgroundColor: "var(--color-primary)" }}
          >
            {language === "mm" ? "အပတ်စဉ် ဇယား အသစ်ပြန်ဆွဲမည်" : "Regenerate Plan"}
          </button>
        </div>
      ) : plan ? (
        <div id="weekly-schedule" className="space-y-4">
          {[1, 2, 3, 4, 5, 6, 7].map((dayNum) => {
            const dayMeals = plan.schedule.filter((s) => s.day_of_week === dayNum);
            const daySummary = plan.daily_summaries.find((d) => d.day_of_week === dayNum);
            const dayEn = DAYS_EN[dayNum - 1];
            const dayMm = DAYS_MM[dayNum - 1];

            return (
              <div
                key={dayNum}
                className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs hover:border-[var(--color-primary)] transition-all space-y-4"
              >
                {/* Day Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm text-white shadow-2xs"
                      style={{ backgroundColor: "var(--color-primary)" }}
                    >
                      {dayNum}
                    </span>
                    <div>
                      <h3 className="font-black text-base sm:text-lg text-stone-900">
                        {language === "mm" ? dayMm : dayEn}
                      </h3>
                      <span className="text-xs text-stone-400">
                        Day {dayNum} • {dayMeals.length} {language === "mm" ? "နပ်စာ" : "meals"}
                      </span>
                    </div>
                  </div>

                  {daySummary && (
                    <div className="flex items-center gap-4 text-xs font-bold text-stone-600">
                      <div>
                        <span className="text-stone-400 font-medium mr-1">
                          {language === "mm" ? "ကုန်ကျစရိတ်:" : "Cost:"}
                        </span>
                        <span className="text-sm font-black text-[var(--color-primary)]">
                          {daySummary.total_cost_mmk.toLocaleString()} MMK
                        </span>
                      </div>
                      <div className="hidden sm:block text-stone-400">•</div>
                      <div>
                        <span className="text-stone-400 font-medium mr-1">
                          {language === "mm" ? "စွမ်းအင်:" : "Calories:"}
                        </span>
                        <span className="text-stone-700">
                          {daySummary.total_calories_kcal} kcal
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Vertical / Responsive Grid for the Day's Meals */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {dayMeals.map((meal, idx) => (
                    <div
                      key={`${meal.day_of_week}-${meal.meal_type}-${meal.recipe_id}-${idx}`}
                      className="p-4 bg-stone-50/70 hover:bg-[var(--color-muted)]/15 rounded-2xl border border-stone-200/80 space-y-2.5 transition-all flex flex-col justify-between"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-extrabold tracking-wider px-2 py-0.5 rounded-md bg-stone-200/70 text-stone-700">
                            {meal.meal_type === "breakfast"
                              ? language === "mm" ? "မနက်စာ" : "Breakfast"
                              : meal.meal_type === "lunch"
                                ? language === "mm" ? "နေ့လယ်စာ" : "Lunch"
                                : language === "mm" ? "ညနေစာ" : "Dinner"}
                          </span>
                          <span className="text-xs font-black text-[var(--color-primary)]">
                            {meal.estimated_cost_mmk.toLocaleString()} MMK
                          </span>
                        </div>

                        <Link
                          href={`/recipes/${meal.recipe_id}`}
                          className="font-bold text-sm text-stone-900 hover:text-[var(--color-primary)] block line-clamp-1 transition-colors"
                        >
                          {language === "mm" ? meal.recipe_name_mm : meal.recipe_name_en}
                        </Link>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-stone-200/60 text-xs">
                        <span className="text-stone-400 text-[11px]">
                          {meal.calories_kcal} kcal • {meal.protein_g}g prot
                        </span>

                        <button
                          type="button"
                          onClick={() => openReplaceModal(meal)}
                          className="text-xs text-stone-600 hover:text-[var(--color-primary)] font-bold transition-colors flex items-center gap-1"
                        >
                          <span>{language === "mm" ? "အစားထိုးမည်" : "Swap"}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}

          {/* Bottom CTA: Export to Grocery List */}
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleExportToGroceryList}
              className="w-full sm:w-auto px-6 py-3.5 bg-amber-400 hover:bg-amber-300 text-stone-900 font-extrabold text-sm rounded-xl shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-2"
            >
              <CookingPotIcon className="w-5 h-5 text-emerald-900" />
              <span>
                {language === "mm" ? "ဈေးဝယ်စာရင်း အဆင်သင့်ရယူမည်" : "Generate Grocery List"}
              </span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Meal Replacement Modal */}
      {activeSlot && (
        <div
          className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveSlot(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-stone-200 space-y-5 animate-in fade-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <span className="text-xs uppercase font-extrabold text-emerald-700 block">
                  {language === "mm" ? "အစားထိုး ဟင်းလျာ ရွေးချယ်ရန်" : "Swap Meal"}
                </span>
                <h3 className="text-lg font-extrabold text-stone-900">
                  {language === "mm" ? activeSlot.recipe_name_mm : activeSlot.recipe_name_en} (Day {activeSlot.day_of_week} {activeSlot.meal_type})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveSlot(null)}
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-500 font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-stone-600">
              {language === "mm"
                ? "အောက်ဖော်ပြပါ အစားထိုးဟင်းလျာများသည် သင့်သတ်မှတ်ချက်များနှင့် ကိုက်ညီပြီး ဈေးနှုန်းကွာခြားချက်ကို တိုက်ရိုက် နှိုင်းယှဉ်နိုင်ပါသည်:"
                : "Select an alternative recipe with dynamic MMK cost variance comparison:"}
            </p>

            {loadingReplacements ? (
              <div className="py-12 text-center text-stone-400 space-y-2">
                <div className="w-8 h-8 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs">Finding best options...</p>
              </div>
            ) : replacementCandidates.length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-500">
                {language === "mm" ? "အစားထိုးရန် ဟင်းလျာ မတွေ့ရှိပါ။" : "No replacement options available."}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                {replacementCandidates.map((cand) => {
                  const diff = cand.cost_difference_mmk;
                  const diffColor = diff > 0 ? "text-amber-700 bg-amber-50" : "text-emerald-700 bg-emerald-50";
                  const diffLabel = diff > 0 ? `+${diff.toLocaleString()} K` : `${diff.toLocaleString()} K`;

                  return (
                    <div
                      key={cand.recipe_id}
                      className="p-3 rounded-2xl border border-stone-200 hover:border-emerald-600 flex items-center justify-between gap-3 transition-colors bg-stone-50/50"
                    >
                      <div className="space-y-1">
                        <span className="font-bold text-xs sm:text-sm text-stone-900 block">
                          {language === "mm" ? cand.name_mm : cand.name_en}
                        </span>
                        <div className="flex items-center gap-2 text-[10px] text-stone-500">
                          <span>{cand.category}</span>
                          <span>•</span>
                          <span>{cand.calories_kcal} kcal</span>
                          <span>•</span>
                          <span className="font-semibold text-stone-800">{cand.estimated_cost_mmk.toLocaleString()} MMK</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${diffColor}`}>
                          {diffLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() => applyReplacement(cand)}
                          className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold text-xs rounded-xl shadow-xs transition-transform active:scale-95"
                        >
                          {language === "mm" ? "ရွေးချယ်မည်" : "Choose"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PlannerPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-stone-400">Loading planner...</div>}>
      <PlannerContent />
    </Suspense>
  );
}
