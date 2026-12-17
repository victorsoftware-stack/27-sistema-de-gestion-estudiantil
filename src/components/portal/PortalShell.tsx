"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  Calendar,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { TopControls } from "@/components/layout/TopControls";
import { DashboardView } from "./views/DashboardView";
import { StudentsView } from "./views/StudentsView";
import { AcademicOfferView } from "./views/AcademicOfferView";
import { GradebookView } from "./views/GradebookView";
import { AttendanceView } from "./views/AttendanceView";
import { ScheduleView } from "./views/ScheduleView";
import { CommunityView } from "./views/CommunityView";
import { ReportCardModal } from "./views/ReportCardModal";

type NavKey =
  | "dashboard"
  | "students"
  | "academic"
  | "gradebook"
  | "attendance"
  | "schedule"
  | "community"
  | "myReportCard";

export function PortalShell() {
  const { user, t, logout } = useApp();
  const [activeNav, setActiveNav] = useState<NavKey>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = useMemo(() => {
    const role = user?.role;
    const all: Array<{
      key: NavKey;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      roles: string[];
    }> = [
      {
        key: "dashboard",
        label: t.nav.dashboard,
        icon: LayoutDashboard,
        roles: ["admin", "coordinator", "teacher", "student", "guardian"],
      },
      {
        key: "students",
        label: t.nav.students,
        icon: Users,
        roles: ["admin", "coordinator", "teacher", "guardian"],
      },
      {
        key: "myReportCard",
        label: t.nav.myReportCard,
        icon: FileText,
        roles: ["student"],
      },
      {
        key: "academic",
        label: t.nav.academic,
        icon: BookOpen,
        roles: ["admin", "coordinator", "student"],
      },
      {
        key: "gradebook",
        label: t.nav.gradebook,
        icon: FileSpreadsheet,
        roles: ["admin", "coordinator", "teacher"],
      },
      {
        key: "attendance",
        label: t.nav.attendance,
        icon: ClipboardCheck,
        roles: ["admin", "coordinator", "teacher"],
      },
      {
        key: "schedule",
        label: t.nav.schedule,
        icon: Calendar,
        roles: ["admin", "coordinator", "teacher", "student"],
      },
      {
        key: "community",
        label: t.nav.community,
        icon: Megaphone,
        roles: ["admin", "coordinator", "teacher", "student", "guardian"],
      },
    ];

    return all.filter((item) => role && item.roles.includes(role));
  }, [user?.role, t.nav]);

  function renderView() {
    switch (activeNav) {
      case "dashboard":
        return <DashboardView />;
      case "students":
        return <StudentsView />;
      case "academic":
        return <AcademicOfferView />;
      case "gradebook":
        return <GradebookView />;
      case "attendance":
        return <AttendanceView />;
      case "schedule":
        return <ScheduleView />;
      case "community":
        return <CommunityView />;
      case "myReportCard":
        return user?.studentProfileId ? (
          <ReportCardModal studentId={user.studentProfileId} inline />
        ) : null;
      default:
        return <DashboardView />;
    }
  }

  return (
    <div className="relative z-10 min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-68 shrink-0 border-r border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="px-5 py-5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-700 to-indigo-700 text-white flex items-center justify-center shadow-md shadow-blue-700/20">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
              {t.brand.name}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {t.brand.tagline}
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.key;
            return (
              <button
                key={item.key}
                type="button"
                data-testid={`nav-${item.key}`}
                onClick={() => setActiveNav(item.key)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? "bg-blue-700 text-white shadow-sm shadow-blue-700/20"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {user?.fullName}
            </p>
            <p className="text-[11px] text-blue-700 dark:text-blue-400 font-semibold">
              {user ? t.roles[user.role] : ""}
            </p>
            <p className="text-[10px] font-mono text-slate-500 truncate mt-0.5">
              {user?.email}
            </p>
          </div>
          <button
            type="button"
            data-testid="logout-btn"
            onClick={logout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200 dark:hover:bg-red-950/40 dark:hover:text-red-300 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t.controls.logout}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full flex flex-col shadow-2xl">
            <div className="px-4 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-blue-700 text-white flex items-center justify-center">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                  {t.brand.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    data-testid={`mobile-nav-${item.key}`}
                    onClick={() => {
                      setActiveNav(item.key);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
                      active
                        ? "bg-blue-700 text-white"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={logout}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
              >
                <LogOut className="h-3.5 w-3.5" />
                {t.controls.logout}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 border-b border-slate-200/90 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              data-testid="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menu"
              className="lg:hidden rounded-xl border border-slate-200 dark:border-slate-700 p-2 text-slate-700 dark:text-slate-200"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
              {navItems.find((n) => n.key === activeNav)?.label ??
                t.brand.name}
            </h1>
          </div>

          <TopControls />
        </header>

        {/* Active Module Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">
          {renderView()}
        </main>
      </div>
    </div>
  );
}
