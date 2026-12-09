"use client";

import React from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { CookingPotIcon } from "@/components/ui/Icons";

export function Footer() {
  const { language, t } = useApp();

  const footerLinks = [
    { href: "/recipes", label: t.nav_recipes },
    { href: "/planner", label: t.nav_planner },
    { href: "/grocery-list", label: t.nav_grocery },
    { href: "/about", label: t.nav_about },
  ];

  return (
    <footer className="bg-stone-900 text-stone-300 mt-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: "var(--color-primary)" }}
            >
              <CookingPotIcon className="w-4 h-4 text-amber-200" />
            </div>
            <span
              className="font-bold text-base text-white"
              style={language === "mm" ? { fontFamily: '"OneTypeChiangMai", sans-serif' } : undefined}
            >
              {language === "mm" ? "ဈေးခြင်း" : "Zay Chin"}
            </span>
          </div>

          {/* Horizontal Links */}
          <nav className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm">
            {footerLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-stone-300 hover:text-amber-300 transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-4 pt-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-400">
          <p className="text-stone-400 max-w-2xl line-clamp-1">{t.footer_desc}</p>
          <p className="shrink-0">© 2026 Zay Chin (ဈေးခြင်း). {t.footer_rights}</p>
        </div>
      </div>
    </footer>
  );
}
