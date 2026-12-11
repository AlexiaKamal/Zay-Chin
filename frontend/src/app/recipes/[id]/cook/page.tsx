"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { getRecipeDetail } from "@/lib/api";
import { RecipeDetail } from "@/types";
import { CheckIcon, CookingPotIcon } from "@/components/ui/Icons";
import recipeImagesData from "@/data/recipe_images.json";

function CookModeContent() {
  const params = useParams();
  const { language, city, t } = useApp();

  const recipeId = params.id as string;
  const [recipe, setRecipe] = useState<RecipeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});

  const imgInfo = (recipeImagesData as Record<string, { image_url: string; fallback_local?: string }>)[recipeId];

  useEffect(() => {
    async function loadDetail() {
      try {
        setLoading(true);
        setError(null);
        const data = await getRecipeDetail(recipeId, 1, city);
        setRecipe(data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load recipe.");
      } finally {
        setLoading(false);
      }
    }
    if (recipeId) loadDetail();
  }, [recipeId, city]);

  const toggleStepDone = (stepNum: number) => {
    setCompletedSteps((prev) => ({ ...prev, [stepNum]: !prev[stepNum] }));
  };

  if (loading && !recipe) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-medium text-stone-500">
          {language === "mm" ? "ချက်ပြုတ်နည်း အဆင့်ဆင့် ပြင်ဆင်နေပါသည်..." : "Preparing cooking instructions..."}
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
          href={`/recipes/${recipeId}`}
          className="inline-block px-5 py-2.5 bg-emerald-800 text-white rounded-xl text-xs font-bold"
        >
          {t.btn_back_to_recipes}
        </Link>
      </div>
    );
  }

  const primaryName = language === "mm" ? recipe.name_mm : recipe.name_en;
  const secondaryName = language === "mm" ? recipe.name_en : recipe.name_mm;
  const doneCount = Object.values(completedSteps).filter(Boolean).length;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 animate-in fade-in duration-300">
      <div>
        <Link
          href={`/recipes/${recipe.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline"
        >
          {language === "mm" ? "← ဟင်းချက်နည်း အသေးစိတ်သို့ ပြန်သွားမည်" : "← Back to Recipe Details"}
        </Link>
      </div>

      {/* Dish Header with Relevant Picture */}
      <div className="bg-white rounded-3xl border border-[var(--color-border)] p-5 sm:p-7 shadow-md space-y-4">
        {imgInfo && (
          <div className="relative aspect-[21/9] w-full rounded-2xl overflow-hidden bg-stone-100 border border-stone-200">
            <img
              src={imgError && imgInfo.fallback_local ? imgInfo.fallback_local : imgInfo.image_url}
              alt={primaryName}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)] flex items-center gap-1.5">
              <CookingPotIcon className="w-4 h-4" />
              <span>{language === "mm" ? "ချက်ပြုတ်ကြမယ်" : "Let's Cook"}</span>
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 mt-1">
              {primaryName}
            </h1>
            <p className="text-xs sm:text-sm text-stone-500 font-medium">{secondaryName}</p>
          </div>

          <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-[var(--color-muted)] text-[var(--color-primary)]">
            {doneCount} / {recipe.instructions.length}{" "}
            {language === "mm" ? "ဆင့် ပြီးစီး" : "steps done"}
          </span>
        </div>
      </div>

      {/* Cooking Instructions */}
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-8 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
          <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
            {t.details_instructions_title}
          </h2>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[var(--color-muted)] text-[var(--color-primary)]">
            {doneCount} / {recipe.instructions.length}{" "}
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
                className={`w-full text-left flex items-start gap-3.5 p-3.5 sm:p-4 rounded-2xl border transition-all ${
                  isDone
                    ? "bg-emerald-50/50 border-emerald-200"
                    : "bg-stone-50/60 border-stone-200/70 hover:bg-stone-50"
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 mt-0.5 transition-colors ${
                    isDone ? "bg-emerald-600 text-white" : "text-white"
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
                    className={`text-sm sm:text-base leading-relaxed ${
                      isDone ? "line-through text-stone-400" : "text-stone-800 font-medium"
                    }`}
                  >
                    {language === "mm" ? ins.instruction_mm : ins.instruction_en}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-2 flex justify-start">
          <Link
            href={`/recipes/${recipe.id}`}
            className="px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm border border-stone-200 bg-white hover:bg-stone-50 text-stone-800 shadow-xs transition-all inline-flex items-center gap-1.5"
          >
            <span>{language === "mm" ? "← နောက်သို့" : "← Back"}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CookModePage() {
  return (
    <React.Suspense fallback={<div className="max-w-4xl mx-auto p-12 text-center text-stone-400">Loading cooking instructions...</div>}>
      <CookModeContent />
    </React.Suspense>
  );
}
