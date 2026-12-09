"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useApp } from "@/context/AppContext";
import {
  CookingPotIcon,
  GlobeIcon,
  MapPinIcon,
  CalendarIcon,
  ShoppingBagIcon,
  StoreIcon,
  XIcon,
  SparklesIcon,
  UserIcon,
} from "@/components/ui/Icons";

export function Navbar() {
  const { language, setLanguage, city, setCity, t, userProfile } = useApp();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Close sidebar on Escape key
  useEffect(() => {
    if (!sidebarOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sidebarOpen]);

  const sidebarLinks = [
    { href: "/recipes", label: t.nav_recipes, icon: CookingPotIcon },
    { href: "/planner", label: t.nav_planner, icon: CalendarIcon },
    { href: "/grocery-list", label: t.nav_grocery, icon: ShoppingBagIcon },
    { href: "/about", label: t.nav_about, icon: SparklesIcon },
  ];

  const isHomeActive = pathname === "/";

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[var(--color-border)] transition-all">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-2 sm:gap-3">
            {/* Left: Brand + Home Link */}
            <div className="flex items-center gap-2 sm:gap-5 min-w-0">
              <Link href="/" className="flex items-center gap-2 group shrink-0">
                <div
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center text-white shadow-md group-hover:scale-105 transition-transform"
                  style={{ backgroundColor: "var(--color-primary)" }}
                >
                  <CookingPotIcon className="w-5 h-5 sm:w-6 sm:h-6 text-amber-200" />
                </div>
                <span
                  className="font-extrabold text-base sm:text-xl tracking-tight text-stone-900 group-hover:text-[var(--color-primary)] transition-colors hidden xs:inline sm:inline"
                  style={language === "mm" ? { fontFamily: '"OneTypeChiangMai", sans-serif' } : undefined}
                >
                  {language === "mm" ? "ဈေးခြင်း" : "Zay Chin"}
                </span>
              </Link>

              <Link
                href="/"
                className={`relative px-2 sm:px-3 py-1.5 text-xs sm:text-sm font-bold transition-colors shrink-0 ${isHomeActive
                  ? "text-[var(--color-primary)]"
                  : "text-stone-600 hover:text-[var(--color-primary)]"
                  }`}
              >
                <span>{t.nav_home}</span>
                {isHomeActive && (
                  <span
                    className="absolute left-1.5 right-1.5 -bottom-0.5 h-0.5 rounded-full"
                    style={{ backgroundColor: "var(--color-primary)" }}
                  />
                )}
              </Link>
            </div>

            {/* Right: Language Toggle, Profile, and '=' Sidebar Trigger */}
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              {/* Language Toggle */}
              <button
                type="button"
                onClick={() => setLanguage(language === "en" ? "mm" : "en")}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[var(--color-border)] text-xs font-bold bg-white text-stone-700 hover:bg-stone-50 transition-colors shadow-2xs"
                title="Switch language / ဘာသာစကားပြောင်းရန်"
              >
                <GlobeIcon className="w-3.5 h-3.5 text-[var(--color-primary)]" />
                <span>{language === "en" ? "မြန်မာ" : "English"}</span>
              </button>

              {/* Profile / Login */}
              <Link
                href={userProfile.isLoggedIn ? "/profile" : "/login"}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-muted)] text-[var(--color-primary)] hover:opacity-90 transition-all shadow-2xs text-xs font-bold"
                title={userProfile.isLoggedIn ? userProfile.name : "Sign In / Login"}
              >
                <UserIcon className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
                <span className="max-w-[56px] sm:max-w-[80px] truncate">
                  {userProfile.isLoggedIn ? userProfile.name : "Login"}
                </span>
              </Link>

              {/* Sidebar Menu Button ('=') */}
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="p-2 sm:p-2.5 rounded-xl border border-[var(--color-border)] bg-white text-[var(--color-text)] hover:bg-[var(--color-muted)]/60 transition-all shadow-2xs"
                aria-label="Open navigation sidebar"
                aria-expanded={sidebarOpen}
              >
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                >
                  <line x1="4" x2="20" y1="9" y2="9" />
                  <line x1="4" x2="20" y1="15" y2="15" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Slide-out Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-stone-900/35 backdrop-blur-2xs transition-opacity"
            onClick={() => setSidebarOpen(false)}
          />

          {/* Sidebar Panel */}
          <aside
            aria-label="Navigation Sidebar"
            className="relative z-10 w-80 max-w-[88vw] h-full bg-white shadow-2xl border-l border-[var(--color-border)] flex flex-col justify-between p-5 overflow-y-auto animate-in slide-in-from-right duration-200"
          >
            <div className="space-y-6">
              {/* Sidebar Header */}
              <div className="flex items-center justify-between pb-4 border-b border-[var(--color-border)]">
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm"
                    style={{ backgroundColor: "var(--color-primary)" }}
                  >
                    <CookingPotIcon className="w-5 h-5 text-amber-200" />
                  </div>
                  <span className="font-extrabold text-lg text-stone-900">
                    {language === "mm" ? "ဈေးခြင်း" : "Zay Chin"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="p-2 rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors"
                  aria-label="Close sidebar"
                >
                  <XIcon className="w-5 h-5" />
                </button>
              </div>

              {/* Navigation Functions */}
              <nav className="space-y-1.5">
                <div className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  {language === "mm" ? "လုပ်ဆောင်ချက်များ" : "Menu"}
                </div>

                {sidebarLinks.map((link) => {
                  const Icon = link.icon;
                  const isActive =
                    pathname === link.href ||
                    (link.href !== "/" && pathname.startsWith(link.href));
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-bold transition-all ${isActive
                        ? "bg-[var(--color-muted)] text-[var(--color-primary)] shadow-2xs"
                        : "text-stone-700 hover:bg-[var(--color-muted)]/40 hover:text-[var(--color-primary)]"
                        }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{link.label}</span>
                    </Link>
                  );
                })}
              </nav>

              {/* Market City Selector */}
              <div className="pt-4 border-t border-[var(--color-border)] space-y-2.5">
                <div className="px-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  <MapPinIcon className="w-3.5 h-3.5" />
                  <span>{t.city_select}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCity("Yangon")}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${city === "Yangon"
                      ? "text-white border-transparent shadow-sm"
                      : "bg-stone-50 border-[var(--color-border)] text-stone-700 hover:bg-stone-100"
                      }`}
                    style={city === "Yangon" ? { backgroundColor: "var(--color-primary)" } : {}}
                  >
                    {t.city_yangon}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCity("Mandalay")}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-all ${city === "Mandalay"
                      ? "text-white border-transparent shadow-sm"
                      : "bg-stone-50 border-[var(--color-border)] text-stone-700 hover:bg-stone-100"
                      }`}
                    style={city === "Mandalay" ? { backgroundColor: "var(--color-primary)" } : {}}
                  >
                    {t.city_mandalay}
                  </button>
                </div>
              </div>
            </div>

            {/* Sidebar Bottom: Quick Profile Status */}
            <div className="pt-4 border-t border-[var(--color-border)]">
              <Link
                href={userProfile.isLoggedIn ? "/profile" : "/login"}
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-3 p-3 rounded-2xl bg-[var(--color-muted)]/60 border border-[var(--color-border)] text-[var(--color-primary)] hover:bg-[var(--color-muted)] transition-all"
              >
                <UserIcon className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">
                    {userProfile.isLoggedIn
                      ? userProfile.name
                      : language === "mm"
                        ? "အကောင့်ဝင်မည်"
                        : "Log In / Sign Up"}
                  </div>
                  <div className="text-[11px] text-stone-500 truncate">
                    {userProfile.isLoggedIn
                      ? language === "mm"
                        ? "ကိုယ်ရေးမှတ်တမ်း"
                        : "Profile Settings"
                      : language === "mm"
                        ? "အကောင့်သစ်ဖွင့်ရန်"
                        : "Create account"}
                  </div>
                </div>
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Grandparent-Friendly Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[var(--color-border)] shadow-lg"
      >
        <div className="grid grid-cols-4 h-16">
          <Link
            href="/"
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold transition-colors ${pathname === "/" ? "text-[var(--color-primary)]" : "text-stone-500"
              }`}
          >
            {pathname === "/" && (
              <span
                className="absolute top-0 left-3 right-3 h-0.5 rounded-b-full"
                style={{ backgroundColor: "var(--color-primary)" }}
              />
            )}
            <SparklesIcon className="w-5 h-5" />
            <span>{t.nav_home}</span>
          </Link>

          <Link
            href="/recipes"
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold transition-colors ${pathname.startsWith("/recipes") ? "text-[var(--color-primary)]" : "text-stone-500"
              }`}
          >
            {pathname.startsWith("/recipes") && (
              <span
                className="absolute top-0 left-3 right-3 h-0.5 rounded-b-full"
                style={{ backgroundColor: "var(--color-primary)" }}
              />
            )}
            <CookingPotIcon className="w-5 h-5" />
            <span>{language === "mm" ? "ဟင်းလျာ" : "Recipes"}</span>
          </Link>

          <Link
            href="/planner"
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold transition-colors ${pathname.startsWith("/planner") ? "text-[var(--color-primary)]" : "text-stone-500"
              }`}
          >
            {pathname.startsWith("/planner") && (
              <span
                className="absolute top-0 left-3 right-3 h-0.5 rounded-b-full"
                style={{ backgroundColor: "var(--color-primary)" }}
              />
            )}
            <CalendarIcon className="w-5 h-5" />
            <span>{language === "mm" ? "အစီအစဉ်" : "Plan"}</span>
          </Link>

          <Link
            href="/grocery-list"
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold transition-colors ${pathname.startsWith("/grocery-list") ? "text-[var(--color-primary)]" : "text-stone-500"
              }`}
          >
            {pathname.startsWith("/grocery-list") && (
              <span
                className="absolute top-0 left-3 right-3 h-0.5 rounded-b-full"
                style={{ backgroundColor: "var(--color-primary)" }}
              />
            )}
            <ShoppingBagIcon className="w-5 h-5" />
            <span>{language === "mm" ? "ဈေးစာရင်း" : "Grocery"}</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
