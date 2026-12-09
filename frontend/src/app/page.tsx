"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { useTheme } from "@/components/ThemeProvider";
import { getRecipes } from "@/lib/api";
import { RecipeSummary } from "@/types";
import { RecipeCard } from "@/components/recipes/RecipeCard";
import { SeasonalHero } from "@/components/SeasonalHero";
import {
  SparklesIcon,
  CoinsIcon,
  CookingPotIcon,
  CalendarIcon,
  ShoppingBagIcon,
  MapPinIcon,
  CheckIcon,
  FlameIcon,
  UserIcon,
} from "@/components/ui/Icons";
import recipeImagesData from "@/data/recipe_images.json";
import { computeRecipeDifficulty } from "@/lib/recipe-difficulty";
import { loadKitchenProgress, getLevelInfo, DEFAULT_PROGRESS, KitchenProgress } from "@/lib/gamification";

export default function HomePage() {
  const { language, city, t, userProfile, bmi, bmiCategory } = useApp();
  const { theme, calendar } = useTheme();

  const [seasonalRecipes, setSeasonalRecipes] = useState<RecipeSummary[]>([]);
  const [featuredRecipes, setFeaturedRecipes] = useState<RecipeSummary[]>([]);
  const [healthRecommendedRecipes, setHealthRecommendedRecipes] = useState<RecipeSummary[]>([]);
  const [loadingSeasonal, setLoadingSeasonal] = useState(true);
  const [loadingFeatured, setLoadingFeatured] = useState(true);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [kitchenProgress, setKitchenProgress] = useState<KitchenProgress>(DEFAULT_PROGRESS);

  useEffect(() => {
    setKitchenProgress(loadKitchenProgress());
    const onUpdate = () => setKitchenProgress(loadKitchenProgress());
    window.addEventListener("zaychin_progress_updated", onUpdate);
    return () => window.removeEventListener("zaychin_progress_updated", onUpdate);
  }, []);

  const levelInfo = getLevelInfo(kitchenProgress.xp);

  // Set of recipe IDs with verified, authentic photographs
  const verifiedImageIds = useMemo(() => new Set(Object.keys(recipeImagesData)), []);

  // 1. Load Seasonal Recommendations (Filtered strictly to recipes with verified pictures)
  useEffect(() => {
    async function loadSeasonal() {
      try {
        setLoadingSeasonal(true);
        const primaryTag = theme.seasonalFoodTags[0] || "all-season";
        const isFestivalTag = theme.isFestival;

        const data = await getRecipes({
          page: 1,
          pageSize: 20,
          seasonal: !isFestivalTag ? primaryTag : undefined,
          festival: isFestivalTag ? primaryTag : undefined,
          city,
        });

        // Strictly filter to recipes that have reliable verified photographs
        let withPictures = data.recipes.filter((r) => verifiedImageIds.has(r.id));
        if (withPictures.length < 4) {
          // Fallback to top verified recipes pool
          const fallbackData = await getRecipes({ page: 1, pageSize: 50, city });
          const additional = fallbackData.recipes.filter((r) => verifiedImageIds.has(r.id));
          withPictures = Array.from(new Map([...withPictures, ...additional].map((r) => [r.id, r])).values());
        }

        setSeasonalRecipes(withPictures.slice(0, 4));
      } catch (err) {
        console.error("Error loading seasonal recipes:", err);
      } finally {
        setLoadingSeasonal(false);
      }
    }

    loadSeasonal();
  }, [theme.id, city, verifiedImageIds]);

  // 2. Load General Featured Recipes (Filtered strictly to recipes with verified pictures)
  useEffect(() => {
    async function loadFeatured() {
      try {
        setLoadingFeatured(true);
        const data = await getRecipes({ page: 1, pageSize: 50, city });
        // Strictly filter: if no relevant reliable picture, recipe is removed from featured section
        const withPictures = data.recipes.filter((r) => verifiedImageIds.has(r.id));
        setFeaturedRecipes(withPictures.slice(0, 6));
      } catch (err) {
        console.error("Error loading featured recipes:", err);
      } finally {
        setLoadingFeatured(false);
      }
    }
    loadFeatured();
  }, [city, verifiedImageIds]);

  // 3. Load Personalized Recommendations based on cooking time, preferences & physical metrics
  useEffect(() => {
    async function loadHealthRecommendations() {
      try {
        setLoadingHealth(true);
        const data = await getRecipes({ page: 1, pageSize: 80, city });
        let candidates = [...data.recipes];

        // 1. Filter / prioritize by cooking time preference (easy <= 25m, medium 25-45m, hard 45m+)
        if (userProfile.cooking_time_preference && userProfile.cooking_time_preference !== "any") {
          const prefDiff = userProfile.cooking_time_preference;
          const matchingTime = candidates.filter((r) => {
            const diff = computeRecipeDifficulty(r);
            return diff.difficulty === prefDiff;
          });
          if (matchingTime.length >= 4) {
            candidates = matchingTime;
          }
        }

        // 2. Filter / rank by BMI health needs
        if (bmi >= 25) {
          // Overweight: Prioritize soups, salads, and vegetable/fish dishes
          candidates.sort((a, b) => {
            const aLight = (a.category + " " + a.name_en).match(/soup|salad|fish/i) ? 1 : 0;
            const bLight = (b.category + " " + b.name_en).match(/soup|salad|fish/i) ? 1 : 0;
            return bLight - aLight;
          });
        } else if (bmi < 18.5) {
          // Underweight: Prioritize calorie and protein-rich curries
          candidates.sort((a, b) => {
            const aRich = (a.category + " " + a.name_en).match(/rice|biryani|butter|curry/i) ? 1 : 0;
            const bRich = (b.category + " " + b.name_en).match(/rice|biryani|butter|curry/i) ? 1 : 0;
            return bRich - aRich;
          });
        }

        // 3. Prioritize by user's preference_meal keywords (1 to 3 preferences)
        if (userProfile.preference_meal) {
          const prefs = userProfile.preference_meal.toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
          candidates.sort((a, b) => {
            const aText = (a.name_mm + " " + a.name_en + " " + a.category).toLowerCase();
            const bText = (b.name_mm + " " + b.name_en + " " + b.category).toLowerCase();
            const aScore = prefs.reduce((sum, p) => sum + (aText.includes(p) ? 1 : 0), 0);
            const bScore = prefs.reduce((sum, p) => sum + (bText.includes(p) ? 1 : 0), 0);
            return bScore - aScore;
          });
        }

        setHealthRecommendedRecipes(candidates.slice(0, 4));
      } catch (err) {
        console.error("Error loading recommendations:", err);
      } finally {
        setLoadingHealth(false);
      }
    }
    loadHealthRecommendations();
  }, [bmi, userProfile.preference_meal, userProfile.cooking_time_preference, city]);

  const monthName = language === "mm" ? theme.burmeseMonthName : theme.englishMonthName;
  const seasonalTitle = language === "mm" ? `${monthName} ရာသီစာ ဟင်းလျာများ` : `Seasonal Dishes for ${monthName}`;

  return (
    <div className="space-y-8 sm:space-y-10 pb-8 animate-in fade-in duration-300">
      {/* 1. Dynamic Seasonal Hero */}
      <SeasonalHero />

      {/* 1b. Grandparent-Friendly Quick Start + Gamified Kitchen Quests */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Big, Easy 3-Tap Quick Actions */}
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              href="/recipes"
              className="group bg-white rounded-3xl p-5 border border-[var(--color-border)] shadow-sm hover:shadow-md hover:border-[var(--color-primary)] transition-all flex items-center sm:flex-col sm:items-start gap-4 sm:gap-3"
            >
              <div
                className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform"
                style={{ backgroundColor: "var(--color-primary)" }}
              >
                <CookingPotIcon className="w-6 h-6 text-amber-200" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-stone-900">
                  {language === "mm" ? "ဟင်းချက်နည်း ရှာမည်" : "Find a Dish"}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  {language === "mm" ? "ရိုးရာဟင်းလျာများ ကြည့်ရှုရန်" : "Simple step-by-step recipes"}
                </p>
              </div>
            </Link>

            <Link
              href="/planner"
              className="group bg-white rounded-3xl p-5 border border-[var(--color-border)] shadow-sm hover:shadow-md hover:border-[var(--color-primary)] transition-all flex items-center sm:flex-col sm:items-start gap-4 sm:gap-3"
            >
              <div
                className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform"
                style={{ backgroundColor: "var(--color-primary)" }}
              >
                <CalendarIcon className="w-6 h-6 text-amber-200" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-stone-900">
                  {language === "mm" ? "တစ်ပတ်စာ စီစဉ်မည်" : "Plan My Week"}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  {language === "mm" ? "နေ့စဉ် ဟင်းလျာဇယား ဆွဲရန်" : "Easy 7-day meal schedule"}
                </p>
              </div>
            </Link>

            <Link
              href="/grocery-list"
              className="group bg-white rounded-3xl p-5 border border-[var(--color-border)] shadow-sm hover:shadow-md hover:border-[var(--color-primary)] transition-all flex items-center sm:flex-col sm:items-start gap-4 sm:gap-3"
            >
              <div
                className="w-12 h-12 rounded-2xl text-white flex items-center justify-center shrink-0 shadow-xs group-hover:scale-105 transition-transform"
                style={{ backgroundColor: "var(--color-primary)" }}
              >
                <ShoppingBagIcon className="w-6 h-6 text-amber-200" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-stone-900">
                  {language === "mm" ? "ဈေးဝယ်စာရင်း" : "Grocery List"}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  {language === "mm" ? "ဝယ်ရမည့်ပစ္စည်း ခြစ်မှတ်ရန်" : "Check off items as you shop"}
                </p>
              </div>
            </Link>
          </div>

          {/* Compact Daily Kitchen Level & Quests */}
          <div className="bg-white rounded-3xl p-5 border border-[var(--color-border)] shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-primary)] block">
                  {language === "mm" ? `အဆင့် ${levelInfo.level}` : `Level ${levelInfo.level}`}
                </span>
                <h3 className="text-base font-extrabold text-stone-900">
                  {language === "mm" ? levelInfo.titleMm : levelInfo.titleEn}
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[var(--color-muted)] text-[var(--color-primary)] text-xs font-black">
                {kitchenProgress.xp} XP
              </span>
            </div>

            <div className="w-full h-2.5 bg-stone-100 rounded-full overflow-hidden border border-stone-200">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${levelInfo.progressPct}%`, backgroundColor: "var(--color-primary)" }}
              />
            </div>

            <div className="space-y-1.5 pt-1 text-xs">
              {[
                {
                  done: kitchenProgress.quests.pickedDish,
                  href: "/recipes",
                  label: language === "mm" ? "ဟင်းလျာ ၁ မျိုး ကြည့်ရှုပါ (+15 XP)" : "Pick a dish (+15 XP)",
                },
                {
                  done: kitchenProgress.quests.plannedWeek,
                  href: "/planner",
                  label: language === "mm" ? "တစ်ပတ်စာ စီစဉ်ပါ (+25 XP)" : "Plan your week (+25 XP)",
                },
                {
                  done: kitchenProgress.quests.finishedShopping,
                  href: "/grocery-list",
                  label: language === "mm" ? "ဈေးဝယ်စာရင်း အပြီးခြစ်ပါ (+50 XP)" : "Finish grocery list (+50 XP)",
                },
              ].map((q) => (
                <Link
                  key={q.label}
                  href={q.href}
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl transition-colors ${q.done
                    ? "bg-emerald-50 text-emerald-800 font-bold"
                    : "bg-stone-50 hover:bg-[var(--color-muted)]/50 text-stone-700 font-semibold"
                    }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${q.done ? "bg-emerald-600 text-white" : "border border-stone-300 bg-white"
                      }`}
                  >
                    {q.done && <CheckIcon className="w-2.5 h-2.5" />}
                  </span>
                  <span className={q.done ? "line-through" : ""}>{q.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Seasonal Food Recommendations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[var(--color-border)] pb-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text)]">
              {seasonalTitle}
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 mt-1">
              {language === "mm"
                ? "ဤရာသီဥတုနှင့် အကိုက်ညီဆုံး ရိုးရာဟင်းလျာများ"
                : "Traditional dishes best suited for this season"}
            </p>
          </div>

          <Link
            href="/recipes"
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[var(--color-primary)] hover:underline shrink-0"
          >
            <span>{language === "mm" ? "ရာသီစာများ အားလုံးရှာမည်" : "Browse All Seasonal Dishes"}</span>
          </Link>
        </div>

        {loadingSeasonal ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-64 bg-stone-100 rounded-2xl animate-pulse border border-stone-200" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {seasonalRecipes.map((r) => (
              <RecipeCard key={r.id} recipe={r} showImage={true} />
            ))}
          </div>
        )}
      </section>

      {/* 3. Personalized Health & BMI Recommendations (User Health Profile) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        <div className="bg-gradient-to-r from-[var(--color-surface)] via-white to-[var(--color-muted)]/40 rounded-3xl p-5 sm:p-6 border border-[var(--color-border)] shadow-md hover:shadow-xl transition-all duration-300">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--color-border)] pb-4 mb-5">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white shadow-2xs"
                  style={{ backgroundColor: "var(--color-primary)" }}
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>
                    {language === "mm"
                      ? `${userProfile.name} အတွက် ကျန်းမာရေး အကြံပြုချက်`
                      : `Recommended for ${userProfile.name}`}
                  </span>
                </span>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${bmiCategory.color}`}>
                  BMI: {bmi} ({language === "mm" ? bmiCategory.label_mm.split("(")[0] : bmiCategory.label_en.split("(")[0]})
                </span>
                <span className="text-xs text-stone-500 font-semibold">
                  Height: {userProfile.height_cm} cm • Weight: {userProfile.weight_kg} kg
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text)]">
                {language === "mm"
                  ? "သင့်အရပ်နှင့် ကိုယ်အလေးချိန်အလိုက် အထူးသင့်တော်သော ဟင်းလျာများ"
                  : "Personalized Dishes for Your Physical Profile"}
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                {language === "mm" ? bmiCategory.recommendation_mm : bmiCategory.recommendation_en}
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <Link
                href="/profile"
                className="px-5 py-2.5 rounded-xl border border-[var(--color-border)] bg-white hover:bg-stone-50 text-stone-800 font-bold text-xs shadow-xs transition-all flex items-center gap-1.5 hover:scale-105 active:scale-95"
              >
                <span>{language === "mm" ? "ကိုယ်အလေးချိန် / အရပ် ပြင်ဆင်ရန်" : "Update Health Stats"}</span>
              </Link>
            </div>
          </div>

          {/* Health Recommended Recipe Cards */}
          {loadingHealth ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-64 bg-stone-100 rounded-2xl animate-pulse border border-stone-200" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
              {healthRecommendedRecipes.map((r) => (
                <RecipeCard key={r.id} recipe={r} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. How Zay Chin Works */}
      <section className="relative overflow-hidden bg-[var(--color-muted)]/60 border-y border-[var(--color-border)] py-8 sm:py-10 transition-colors duration-500">
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[36rem] h-48 rounded-full opacity-15 blur-3xl"
          style={{ backgroundColor: "var(--color-accent)" }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text)]">
              {language === "mm" ? "ဈေးခြင်း မည်သို့ အလုပ်လုပ်သနည်း" : "How Zay Chin Works"}
            </h2>
          </div>

          <div className="relative">
            {/* Subtle desktop connector line behind step cards */}
            <div
              className="hidden md:block absolute top-11 left-[10%] right-[10%] h-0.5 opacity-30 pointer-events-none"
              style={{
                background: "linear-gradient(90deg, var(--color-primary), var(--color-accent), var(--color-primary))",
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3.5 lg:gap-4 relative">
              {[
                {
                  num: "1",
                  href: "/planner",
                  title_en: "Set Your Budget",
                  title_mm: "ဘတ်ဂျက် သတ်မှတ်ပါ",
                  desc_en: "Specify your weekly household grocery spending target in MMK.",
                  desc_mm: "မိသားစု လူဦးရေနှင့် တစ်ပတ်စာ သုံးစွဲလိုသော ကျပ်ငွေပမာဏကို သတ်မှတ်ပါ။",
                  tag: `${city} Market Rates`,
                  icon: <CoinsIcon className="w-3.5 h-3.5 shrink-0" />,
                },
                {
                  num: "2",
                  href: "/recipes",
                  title_en: "Discover Meals",
                  title_mm: "ဟင်းလျာများ ရွေးပါ",
                  desc_en: "Explore seasonal Myanmar curries, comforting broths, and fresh salads.",
                  desc_mm: "ရာသီဥတုနှင့် လိုက်ဖက်သော မြန်မာ့ရိုးရာ ဟင်းချက်နည်းများကို လေ့လာရှာဖွေပါ။",
                  tag: "171 Recipes",
                  icon: <CookingPotIcon className="w-3.5 h-3.5 shrink-0" />,
                },
                {
                  num: "3",
                  href: "/planner",
                  title_en: "Plan Your Week",
                  title_mm: "တစ်ပတ်စာ စီစဉ်ပါ",
                  desc_en: "Generate optimized weekly meal schedules tailored to your nutrition.",
                  desc_mm: "နေ့စဉ် မနက်စာ၊ နေ့လယ်စာနှင့် ညစာဇယားကို အာဟာရပြည့်ဝစွာ အလိုအလျောက် ရေးဆွဲပါ။",
                  tag: "Auto-balanced",
                  icon: <CalendarIcon className="w-3.5 h-3.5 shrink-0" />,
                },
                {
                  num: "4",
                  href: "/grocery-list",
                  title_en: "Generate Grocery List",
                  title_mm: "ဈေးဝယ်စာရင်း ထုတ်ပါ",
                  desc_en: "Get an aggregated shopping checklist with real store packages and pantry savings.",
                  desc_mm: "အိမ်ရှိပစ္စည်းများ စစ်ထုတ်ကာ အထုပ်လိုက် ကျသင့်ငွေနှင့် မီးဖိုချောင်အရန် ချွေတာမှု ရယူပါ။",
                  tag: "Pantry-adjusted",
                  icon: <ShoppingBagIcon className="w-3.5 h-3.5 shrink-0" />,
                },
              ].map((step, idx) => (
                <Link
                  key={step.num}
                  href={step.href}
                  style={{ animationDelay: `${idx * 90}ms` }}
                  className="group animate-step-in relative bg-[var(--color-surface)] p-5 rounded-3xl border border-[var(--color-border)] shadow-sm hover:shadow-xl hover:-translate-y-2 hover:border-[var(--color-primary)]/40 transition-all duration-300 flex flex-col justify-between space-y-4 overflow-hidden"
                >
                  {/* Top accent shimmer bar on hover */}
                  <div
                    className="absolute top-0 left-0 right-0 h-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                    style={{ backgroundColor: "var(--color-primary)" }}
                  />

                  <div className="space-y-3.5">
                    {/* Uniform Seasonal Primary Number Box */}
                    <div className="flex items-center justify-between">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center font-extrabold text-base shadow-md group-hover:scale-110 group-hover:-rotate-3 group-hover:shadow-lg transition-all duration-300"
                        style={{
                          backgroundColor: "var(--color-primary)",
                          color: "var(--color-primary-foreground)",
                        }}
                      >
                        {step.num}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-[var(--color-text)] mb-1.5 group-hover:text-[var(--color-primary)] transition-colors">
                        {language === "mm" ? step.title_mm : step.title_en}
                      </h3>
                      <p className="text-xs text-stone-600 leading-relaxed">
                        {language === "mm" ? step.desc_mm : step.desc_en}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[var(--color-muted)]/70 text-[var(--color-primary)] border border-[var(--color-border)] group-hover:bg-[var(--color-muted)] transition-colors">
                      {step.icon}
                      <span>{step.tag}</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Featured Authentic Recipes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {loadingFeatured ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-64 bg-stone-100 rounded-2xl animate-pulse border border-stone-200" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {featuredRecipes.map((r) => (
              <RecipeCard key={r.id} recipe={r} showImage={true} />
            ))}
          </div>
        )}
      </section>

      {/* 7. Cultural Heritage Callout */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-[var(--color-muted)] via-white to-[var(--color-muted)] rounded-3xl p-6 sm:p-8 border border-[var(--color-border)] flex flex-col md:flex-row items-center justify-between gap-6 shadow-md">
          <div className="space-y-3 max-w-xl">
            <span
              className="px-3 py-1 rounded-full text-xs font-extrabold text-white inline-block shadow-2xs"
              style={{ backgroundColor: "var(--color-primary)" }}
            >
              {language === "mm" ? "ရာသီစက်ဝန်းနှင့် ရိုးရာဓလေ့" : "Living Seasons Heritage"}
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-text)]">
              {language === "mm"
                ? "မြန်မာ့ပြက္ခဒိန်နှင့် ဟင်းလျာများ၏ သဟဇာတဖြစ်မှု"
                : "Harmonizing Food with the Myanmar Lunar Calendar"}
            </h3>
            <p className="text-sm text-stone-600 leading-relaxed">
              {language === "mm"
                ? "မိုးတွင်းဟင်းရည်များ၊ နွေရာသီ မန်ကျည်းရွက်သုပ်၊ မုန့်လုံးရေပေါ် နှင့် အလှူမင်္ဂလာပွဲ ထောပတ်ထမင်း အပါအဝင် မြန်မာ့ဆယ့်နှစ်လရာသီ၏ အစားအသောက်ယဉ်ကျေးမှုကို ဈေးခြင်း တွင် အပြည့်အဝ ဖော်ပြပေးထားပါသည်။"
                : "Explore how each Myanmar lunar month brings unique seasonal ingredients—from monsoon soups and summer mango salads to Thingyan sweet dumplings and ceremonial feast curries."}
            </p>
          </div>
          <Link
            href="/planner"
            className="px-6 py-3.5 text-white font-bold text-sm rounded-xl shadow-md shrink-0 transition-all active:scale-95 hover:opacity-95 hover:shadow-lg"
            style={{ backgroundColor: "var(--color-primary)" }}
          >
            {language === "mm" ? "ယခုပဲ စတင်စီစဉ်မည်" : "Start Meal Planning"}
          </Link>
        </div>
      </section>
    </div>
  );
}