"use client";

import React, { useState } from "react";
import {
  Award,
  BookOpen,
  CalendarCheck,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { TopControls } from "@/components/layout/TopControls";

const DEMO_ACCOUNTS = [
  {
    roleKey: "admin" as const,
    email: "admin@aulanova.edu",
    pass: "Admin2026!",
    badgeColor:
      "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-200",
  },
  {
    roleKey: "coordinator" as const,
    email: "coordinador@aulanova.edu",
    pass: "Coord2026!",
    badgeColor:
      "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200",
  },
  {
    roleKey: "teacher" as const,
    email: "docente.garcia@aulanova.edu",
    pass: "Docente2026!",
    badgeColor:
      "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200",
  },
  {
    roleKey: "student" as const,
    email: "sofia.ramirez@aulanova.edu",
    pass: "Estud2026!",
    badgeColor:
      "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
  },
  {
    roleKey: "guardian" as const,
    email: "acudiente.ramirez@aulanova.edu",
    pass: "Acudiente2026!",
    badgeColor:
      "bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200",
  },
];

export function LoginView() {
  const { t, setUser } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function submitCredentials(eMail: string, pwd: string) {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: eMail, password: pwd }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? t.login.errorInvalid);
        return;
      }
      setUser(data.user);
    } catch {
      setError(t.login.errorInvalid);
    } finally {
      setSubmitting(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitCredentials(email, password);
  }

  return (
    <div className="relative z-10 min-h-screen flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-700 to-indigo-700 text-white flex items-center justify-center shadow-md shadow-blue-700/20">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              {t.brand.name}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t.brand.tagline}
            </p>
          </div>
        </div>
        <TopControls />
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Academic Hero Panel */}
        <section className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 dark:border-blue-800/70 bg-blue-50/90 dark:bg-blue-950/60 px-3.5 py-1.5 text-xs font-semibold text-blue-800 dark:text-blue-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>PostgreSQL Serverless (Neon) · OWASP RBAC · ES/EN</span>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              {t.brand.name}{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-700 via-indigo-600 to-emerald-600 dark:from-blue-400 dark:via-indigo-300 dark:to-emerald-400">
                {t.brand.tagline}
              </span>
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
              {t.brand.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/85 dark:bg-slate-900/80 backdrop-blur-xs p-4 shadow-xs">
              <div className="h-9 w-9 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center mb-3">
                <Award className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t.login.feature1Title}
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {t.login.feature1Desc}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/85 dark:bg-slate-900/80 backdrop-blur-xs p-4 shadow-xs">
              <div className="h-9 w-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mb-3">
                <CalendarCheck className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t.login.feature2Title}
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {t.login.feature2Desc}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/85 dark:bg-slate-900/80 backdrop-blur-xs p-4 shadow-xs">
              <div className="h-9 w-9 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 flex items-center justify-center mb-3">
                <BookOpen className="h-5 w-5" />
              </div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t.login.feature3Title}
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {t.login.feature3Desc}
              </p>
            </div>
          </div>
        </section>

        {/* Sign-in Card */}
        <section className="lg:col-span-5">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-6 sm:p-8 shadow-xl shadow-slate-900/5 dark:shadow-black/30">
            <div className="flex items-center gap-3 mb-5">
              <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                  {t.login.title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.login.description}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {t.login.emailLabel}
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@aulanova.edu"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  {t.login.passwordLabel}
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    name="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                data-testid="login-submit"
                disabled={submitting}
                className="w-full rounded-xl bg-gradient-to-r from-blue-700 to-indigo-700 hover:from-blue-800 hover:to-indigo-800 disabled:opacity-60 text-white font-semibold py-2.5 px-4 text-sm shadow-md shadow-blue-700/20 transition-all cursor-pointer"
              >
                {submitting ? t.login.signingIn : t.login.submit}
              </button>
            </form>

            {/* Quick Demo Role Buttons */}
            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                {t.login.demoTitle}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 mb-3">
                {t.login.demoSubtitle}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.roleKey}
                    type="button"
                    data-testid={`demo-login-${acc.roleKey}`}
                    disabled={submitting}
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                      submitCredentials(acc.email, acc.pass);
                    }}
                    className="flex flex-col items-start rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 hover:border-blue-400 dark:hover:border-blue-500 px-3 py-2 text-left transition-colors cursor-pointer"
                  >
                    <span
                      className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold ${acc.badgeColor}`}
                    >
                      {t.roles[acc.roleKey]}
                    </span>
                    <span className="mt-1 text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate w-full">
                      {acc.email}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
