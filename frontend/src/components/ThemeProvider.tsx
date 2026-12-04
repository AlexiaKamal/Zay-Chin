"use client";

import React, { createContext, useContext, useState, useEffect, useMemo, useSyncExternalStore } from "react";
import { SeasonalTheme, MyanmarCalendarInfo } from "@/types/theme";
import { resolveActiveTheme, getAllThemes } from "@/themes/theme-resolver";
import { applyThemeVariables } from "@/lib/color-utils";

const emptySubscribe = () => () => {};
const SSR_THEME_RESULT = resolveActiveTheme({});

interface ThemeContextType {
  theme: SeasonalTheme;
  calendar: MyanmarCalendarInfo;
  isOverridden: boolean;
  reason: string;
  previewThemeId: string | null;
  setPreviewThemeId: (id: string | null) => void;
  previewDate: string | null;
  setPreviewDate: (date: string | null) => void;
  resetToLiveCalendar: () => void;
  allThemes: SeasonalTheme[];
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [previewThemeId, setPreviewThemeIdState] = useState<string | null>(null);
  const [previewDate, setPreviewDateState] = useState<string | null>(null);
  const [liveDate, setLiveDate] = useState<Date | null>(null);
  const [mounted, setMounted] = useState(false);

  // Initialize live client date & session storage preview persistence after hydration
  useEffect(() => {
    setLiveDate(new Date());
    try {
      const savedTheme = sessionStorage.getItem("zaychin_preview_theme");
      const savedDate = sessionStorage.getItem("zaychin_preview_date");
      if (savedTheme) setPreviewThemeIdState(savedTheme);
      if (savedDate) setPreviewDateState(savedDate);
    } catch {
      // ignore in environments without sessionStorage
    }
    setMounted(true);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        setLiveDate(new Date());
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const setPreviewThemeId = (id: string | null) => {
    setPreviewThemeIdState(id);
    try {
      if (id) sessionStorage.setItem("zaychin_preview_theme", id);
      else sessionStorage.removeItem("zaychin_preview_theme");
    } catch {}
  };

  const setPreviewDate = (date: string | null) => {
    setPreviewDateState(date);
    try {
      if (date) sessionStorage.setItem("zaychin_preview_date", date);
      else sessionStorage.removeItem("zaychin_preview_date");
    } catch {}
  };

  const resetToLiveCalendar = () => {
    setPreviewThemeId(null);
    setPreviewDate(null);
  };

  // Resolve active theme with memoization
  const resolved = useMemo(() => {
    return resolveActiveTheme({
      date: previewDate || liveDate || undefined,
      overrideThemeId: previewThemeId,
    });
  }, [previewDate, liveDate, previewThemeId]);

  // Apply CSS variables smoothly whenever resolved theme changes
  useEffect(() => {
    if (!mounted) return;
    applyThemeVariables(resolved.theme.extractedPalette);
  }, [resolved.theme, mounted]);

  const allThemes = useMemo(() => getAllThemes(), []);

  return (
    <ThemeContext.Provider
      value={{
        theme: resolved.theme,
        calendar: resolved.calendar,
        isOverridden: resolved.isOverridden,
        reason: resolved.reason,
        previewThemeId,
        setPreviewThemeId,
        previewDate,
        setPreviewDate,
        resetToLiveCalendar,
        allThemes,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  // Ensure hydration inside Suspense boundaries always matches SSR theme/calendar
  if (!isClient) {
    return {
      ...context,
      theme: SSR_THEME_RESULT.theme,
      calendar: SSR_THEME_RESULT.calendar,
      isOverridden: SSR_THEME_RESULT.isOverridden,
      reason: SSR_THEME_RESULT.reason,
      previewThemeId: null,
      previewDate: null,
    };
  }

  return context;
}
