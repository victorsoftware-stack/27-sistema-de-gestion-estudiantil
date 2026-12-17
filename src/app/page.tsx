"use client";

import React from "react";
import { GraduationCap } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { AcademicBackdrop } from "@/components/layout/AcademicBackdrop";
import { LoginView } from "@/components/auth/LoginView";
import { PortalShell } from "@/components/portal/PortalShell";

export default function HomePage() {
  const { user, authLoading, t } = useApp();

  return (
    <>
      <AcademicBackdrop />
      {authLoading ? (
        <div className="relative z-10 min-h-screen flex flex-col items-center justify-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-blue-700 text-white flex items-center justify-center animate-pulse shadow-lg">
            <GraduationCap className="h-7 w-7" />
          </div>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            {t.controls.loading}
          </p>
        </div>
      ) : user ? (
        <PortalShell />
      ) : (
        <LoginView />
      )}
    </>
  );
}
