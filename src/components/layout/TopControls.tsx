"use client";

import React from "react";
import { Languages, Moon, Sun } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export function TopControls() {
  const { theme, toggleTheme, locale, setLocale, t } = useApp();

  return (
    <div className="flex items-center gap-2">
      {/* Language Switcher ES / EN */}
      <div
        role="group"
        aria-label={t.controls.language}
        className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 p-0.5 shadow-xs"
      >
        <span className="px-1.5 text-slate-400 dark:text-slate-500 hidden sm:inline-flex">
          <Languages className="h-3.5 w-3.5" />
        </span>
        <button
          type="button"
          data-testid="lang-es"
          onClick={() => setLocale("es")}
          className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            locale === "es"
              ? "bg-blue-700 text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          }`}
        >
          ES
        </button>
        <button
          type="button"
          data-testid="lang-en"
          onClick={() => setLocale("en")}
          className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
            locale === "en"
              ? "bg-blue-700 text-white shadow-xs"
              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
          }`}
        >
          EN
        </button>
      </div>

      {/* Light / Dark Mode Toggle */}
      <button
        type="button"
        data-testid="theme-toggle"
        onClick={toggleTheme}
        title={t.controls.toggleTheme}
        aria-label={t.controls.toggleTheme}
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/90 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
      >
        {theme === "dark" ? (
          <>
            <Sun className="h-4 w-4 text-amber-400" />
            <span className="hidden sm:inline">{t.controls.lightMode}</span>
          </>
        ) : (
          <>
            <Moon className="h-4 w-4 text-blue-700" />
            <span className="hidden sm:inline">{t.controls.darkMode}</span>
          </>
        )}
      </button>
    </div>
  );
}
