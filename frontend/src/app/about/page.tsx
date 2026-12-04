"use client";

import React from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import {
  CookingPotIcon,
  CheckIcon,
  CalendarIcon,
} from "@/components/ui/Icons";

const DATA_SOURCES = [
  {
    name: "Myanmar Central Statistical Organization (CSO)",
    desc_en: "Official Myanmar retail commodity price bulletins and monthly household food cost benchmarks.",
    desc_mm: "မြန်မာနိုင်ငံ ဗဟိုစာရင်းအင်းအဖွဲ့မှ ထုတ်ပြန်သော တရားဝင် ကုန်ဈေးနှုန်း စစ်တမ်းများ။",
  },
  {
    name: "Yangon Commodity Exchange (Bayintnaung)",
    desc_en: "Wholesale agricultural, rice, edible oil, pulse, and dried goods price quotations.",
    desc_mm: "ရန်ကုန် ဘုရင့်နောင် ကုန်စည်ဒိုင်မှ ဆန်၊ ဆီ၊ ပဲနှင့် အခြေခံစားသောက်ကုန် လက်ကားဈေးနှုန်းများ။",
  },
  {
    name: "Citymall Myanmar (City Mart Retail)",
    desc_en: "Packaged supermarket SKU sizes and current urban retail shelf pricing in MMK.",
    desc_mm: "City Mart စတိုးဆိုင်များရှိ ထုပ်ပိုးမှုပမာဏနှင့် လက်ရှိ လက်လီဈေးနှုန်း အချက်အလက်များ။",
  },
  {
    name: "World Bank Microdata (Real Time Food Prices)",
    desc_en: "Verified regional Myanmar food price tracking datasets across townships and markets.",
    desc_mm: "ကမ္ဘာ့ဘဏ် Microdata မှ မြန်မာနိုင်ငံ ဒေသအသီးသီးရှိ အစားအစာ ဈေးနှုန်းမှတ်တမ်းများ။",
  },
  {
    name: "USDA FoodData Central & Thai FCD (INMU)",
    desc_en: "Laboratory-verified nutritional profiles per 100g edible portion for Myanmar & Southeast Asian ingredients.",
    desc_mm: "USDA နှင့် ထိုင်းနိုင်ငံ INMU တို့မှ ၁၀၀ ဂရမ်အခြေခံ အာဟာရတန်ဖိုး သုတေသန အချက်အလက်များ။",
  },
];

export default function AboutPage() {
  const { language, t } = useApp();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-[var(--color-surface)] rounded-3xl p-5 sm:p-7 border border-[var(--color-border)] shadow-md space-y-3">
        <div className="flex items-center gap-3">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-md shrink-0"
            style={{ backgroundColor: "var(--color-primary)" }}
          >
            <CookingPotIcon className="w-6 h-6 text-amber-200" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--color-primary)]">
              {language === "mm" ? "ဈေးခြင်း ပလက်ဖောင်း" : "About Zay Chin"}
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold text-[var(--color-text)]">
              {t.nav_about}
            </h1>
          </div>
        </div>

        <p className="text-sm sm:text-base text-stone-600 leading-relaxed max-w-3xl">
          {t.footer_desc}
        </p>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            href="/recipes"
            className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white shadow-sm inline-flex items-center gap-1.5"
            style={{ backgroundColor: "var(--color-primary)" }}
          >
            <span>{t.btn_explore_recipes}</span>
          </Link>
          <Link
            href="/planner"
            className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold border border-[var(--color-border)] bg-[var(--color-muted)]/50 text-[var(--color-primary)] inline-flex items-center gap-1.5"
          >
            <CalendarIcon className="w-4 h-4" />
            <span>{t.btn_start_planning}</span>
          </Link>
        </div>
      </div>

      {/* Original Cookbook Reference */}
      <section className="bg-[var(--color-surface)] rounded-3xl p-6 sm:p-8 border border-[var(--color-border)] shadow-md space-y-3">
        <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-[var(--color-muted)] text-[var(--color-primary)] border border-[var(--color-border)]">
          {language === "mm" ? "မူရင်းစာအုပ် ကိုးကားချက်" : "Original Cookbook Reference"}
        </span>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)]">
          {language === "mm"
            ? "ဟင်းချက်နည်း မူရင်းစာအုပ် ကိုးကားချက်"
            : "Original Cookbook Reference"}
        </h2>
        <p className="text-sm sm:text-base text-stone-700 leading-relaxed">
          {t.source_citation_text}
        </p>
      </section>

      {/* Data Sources */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--color-text)]">
            {language === "mm" ? "အချက်အလက် ရင်းမြစ်များ" : "Data Sources"}
          </h2>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            {language === "mm"
              ? "ဈေးနှုန်းနှင့် အာဟာရ တွက်ချက်မှုများအတွက် အခြေခံထားသော တရားဝင် ရင်းမြစ်များ"
              : "Official statistical, market, and nutritional sources powering price and diet calculations."}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DATA_SOURCES.map((source) => (
            <div
              key={source.name}
              className="bg-[var(--color-surface)] rounded-2xl p-5 border border-[var(--color-border)] shadow-sm space-y-2"
            >
              <div className="flex items-start gap-2.5">
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0 mt-0.5"
                  style={{ backgroundColor: "var(--color-primary)" }}
                >
                  <CheckIcon className="w-3.5 h-3.5" />
                </span>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--color-text)]">
                    {source.name}
                  </h3>
                  <p className="text-xs text-stone-600 leading-relaxed mt-1">
                    {language === "mm" ? source.desc_mm : source.desc_en}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
