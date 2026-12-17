"use client";

import React from "react";

/**
 * Subtle educational-themed SVG watermark overlay (graduation cap, open book,
 * academic compass geometry) rendered at very low opacity so contrast and
 * legibility of grades, tables, and reports remain pristine in both Light & Dark modes.
 */
export function AcademicBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 overflow-hidden z-0 select-none"
    >
      {/* Soft top-right ambient radial glow */}
      <div className="absolute -top-24 -right-24 h-96 w-96 rounded-full bg-blue-500/8 dark:bg-blue-400/8 blur-3xl" />
      <div className="absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-emerald-500/8 dark:bg-emerald-400/6 blur-3xl" />

      {/* Minimalist Graduation Cap silhouette (top right) */}
      <svg
        className="absolute top-14 right-10 w-56 h-56 text-blue-900/[0.045] dark:text-blue-200/[0.045]"
        viewBox="0 0 200 200"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
      >
        <polygon points="100,36 180,74 100,112 20,74" />
        <path d="M52,90 v40 c0,14 22,26 48,26 s48,-12 48,-26 v-40" />
        <path d="M168,80 v46" />
        <circle cx="168" cy="132" r="5" />
      </svg>

      {/* Minimalist Open Book silhouette (bottom left) */}
      <svg
        className="absolute bottom-10 left-8 w-64 h-64 text-indigo-900/[0.04] dark:text-indigo-200/[0.045]"
        viewBox="0 0 220 220"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      >
        <path d="M110,60 C85,48 52,48 28,60 v104 c24,-12 57,-12 82,0 z" />
        <path d="M110,60 C135,48 168,48 192,60 v104 c-24,-12 -57,-12 -82,0 z" />
        <line x1="44" y1="86" x2="92" y2="86" />
        <line x1="44" y1="104" x2="92" y2="104" />
        <line x1="44" y1="122" x2="86" y2="122" />
        <line x1="128" y1="86" x2="176" y2="86" />
        <line x1="128" y1="104" x2="176" y2="104" />
        <line x1="128" y1="122" x2="170" y2="122" />
      </svg>
    </div>
  );
}
