"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarClock,
  History,
  Megaphone,
  Pin,
  Users,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

interface DashboardResponse {
  currentPeriod: {
    id: string;
    code: string;
    name: string;
    status: string;
  } | null;
  metrics: {
    totalStudents: number;
    activeEnrollments: number;
    totalGroups: number;
    overallAverage: string | null;
    attendanceAlertsCount: number;
    passedCount: number;
    failedCount: number;
  };
  attendanceAlerts: Array<{
    enrollmentId: string;
    studentName: string;
    studentCode: string;
    courseCode: string;
    courseName: string;
    attendance: {
      absent: number;
      totalSessions: number;
      absenceRate: number;
    };
  }>;
  upcomingAssessments: Array<{
    id: string;
    title: string;
    category: "exam" | "workshop" | "project" | "quiz" | "participation";
    weightPercent: string;
    dueDate: string;
    courseCode: string;
    courseName: string;
    groupCode: string;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    content: string;
    scope: string;
    pinned: boolean;
    authorName: string;
    createdAt: string;
  }>;
  recentAudits: Array<{
    id: string;
    previousScore: string | null;
    newScore: string;
    reason: string;
    changedAt: string;
    changedByName: string;
  }>;
}

export function DashboardView() {
  const { user, t } = useApp();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/dashboard", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (active) setData(json);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading || !data) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/70"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Greeting Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-blue-800 via-blue-700 to-indigo-700 dark:from-blue-900 dark:via-indigo-900 dark:to-slate-900 p-6 text-white shadow-lg shadow-blue-900/15">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-200">
              {user ? t.roles[user.role] : ""}
            </p>
            <h2 className="text-2xl font-extrabold tracking-tight mt-1">
              {t.dashboard.welcome}, {user?.fullName}
            </h2>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur-xs px-4 py-2.5 text-sm">
            <CalendarClock className="h-4 w-4 text-amber-300" />
            <span className="text-blue-100">{t.dashboard.activePeriod}:</span>
            <strong className="font-bold">
              {data.currentPeriod
                ? `${data.currentPeriod.name} (${data.currentPeriod.code})`
                : t.dashboard.noPeriod}
            </strong>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.dashboard.kpiStudents}
            </p>
            <div className="h-9 w-9 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white">
            {data.metrics.totalStudents}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {t.dashboard.kpiGroups}: {data.metrics.totalGroups}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.dashboard.kpiEnrollments}
            </p>
            <div className="h-9 w-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 flex items-center justify-center">
              <BookOpen className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900 dark:text-white">
            {data.metrics.activeEnrollments}
          </p>
          <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
            {data.metrics.passedCount} {t.gradebook.passingLabel} ·{" "}
            <span className="text-red-600 dark:text-red-400">
              {data.metrics.failedCount} {t.gradebook.failingLabel}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.dashboard.kpiAverage}
            </p>
            <div className="h-9 w-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
              <Award className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold font-mono text-slate-900 dark:text-white">
            {data.metrics.overallAverage ?? "—"}
            <span className="text-sm font-normal text-slate-400"> / 5.0</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t.dashboard.kpiAlerts}
            </p>
            <div
              className={`h-9 w-9 rounded-xl flex items-center justify-center ${
                data.metrics.attendanceAlertsCount > 0
                  ? "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-500"
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p
            className={`mt-3 text-3xl font-extrabold ${
              data.metrics.attendanceAlertsCount > 0
                ? "text-red-600 dark:text-red-400"
                : "text-slate-900 dark:text-white"
            }`}
          >
            {data.metrics.attendanceAlertsCount}
          </p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendance Alerts */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.dashboard.alertsTitle}
            </h3>
          </div>
          {data.attendanceAlerts.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              {t.dashboard.alertsEmpty}
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.attendanceAlerts.map((alert) => (
                <div
                  key={alert.enrollmentId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-red-200/80 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {alert.studentName}{" "}
                      <span className="font-mono text-slate-500">
                        ({alert.studentCode})
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {alert.courseCode} · {alert.courseName}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block rounded-lg bg-red-600 text-white px-2.5 py-1 text-xs font-bold">
                      {alert.attendance.absenceRate}%
                    </span>
                    <p className="text-[11px] text-red-700 dark:text-red-300 mt-0.5">
                      {alert.attendance.absent}/{alert.attendance.totalSessions}{" "}
                      {t.dashboard.absencesLabel}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Upcoming Assessments */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.dashboard.upcomingTitle}
            </h3>
          </div>
          {data.upcomingAssessments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
              {t.dashboard.upcomingEmpty}
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.upcomingAssessments.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {item.courseCode} ({item.groupCode}) ·{" "}
                      {t.gradebook.categories[item.category]}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-block rounded-md bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 px-2 py-0.5 text-[11px] font-bold">
                      {item.weightPercent}%
                    </span>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {item.dueDate}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Announcements */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.dashboard.announcementsTitle}
            </h3>
          </div>
          <div className="space-y-3">
            {data.announcements.map((a) => (
              <article
                key={a.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/50 dark:bg-slate-800/30"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    {a.pinned && (
                      <Pin className="h-3 w-3 text-amber-500 shrink-0" />
                    )}
                    {a.title}
                  </h4>
                  <span className="text-[10px] font-semibold uppercase rounded-md px-1.5 py-0.5 bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 shrink-0">
                    {a.scope}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {a.content}
                </p>
                <p className="mt-2 text-[11px] text-slate-400">
                  {a.authorName}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Recent Grade Audit Trail (visible to admin/coordinator/teacher) */}
        {user &&
          (user.role === "admin" ||
            user.role === "coordinator" ||
            user.role === "teacher") && (
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t.dashboard.auditTitle}
                </h3>
              </div>
              {data.recentAudits.length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  {t.dashboard.auditEmpty}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.recentAudits.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {log.reason}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {log.changedByName}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold shrink-0 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1">
                        {log.previousScore ?? "—"} →{" "}
                        <span className="text-blue-700 dark:text-blue-400">
                          {log.newScore}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
      </div>
    </div>
  );
}
