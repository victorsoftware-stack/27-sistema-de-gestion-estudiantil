"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Lock,
  Plus,
  UserPlus,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

interface PeriodRow {
  id: string;
  code: string;
  name: string;
  startDate: string;
  endDate: string;
  enrollmentOpen: boolean;
  status: "planned" | "active" | "closed";
}

interface CourseRow {
  id: string;
  code: string;
  name: string;
  credits: number;
  programId: string;
  programName: string;
  prerequisiteCode: string | null;
}

interface GroupRow {
  id: string;
  groupCode: string;
  classroom: string;
  maxCapacity: number;
  enrolledCount: number;
  availableSeats: number;
  status: "open" | "closed";
  periodCode: string;
  periodName: string;
  periodStatus: "planned" | "active" | "closed";
  enrollmentOpen: boolean;
  courseCode: string;
  courseName: string;
  credits: number;
  teacherName: string;
  isStudentEnrolled: boolean;
  schedules: Array<{
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    classroom: string;
  }>;
}

interface StudentOption {
  id: string;
  studentCode: string;
  fullName: string;
}

export function AcademicOfferView() {
  const { user, t } = useApp();
  const [tab, setTab] = useState<"groups" | "courses" | "periods">("groups");
  const [periods, setPeriods] = useState<PeriodRow[]>([]);
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [programs, setPrograms] = useState<Array<{ id: string; name: string }>>(
    []
  );
  const [teachers, setTeachers] = useState<
    Array<{ id: string; fullName: string }>
  >([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const canManage = user?.role === "admin" || user?.role === "coordinator";

  const [newGroup, setNewGroup] = useState({
    periodId: "",
    courseId: "",
    teacherUserId: "",
    groupCode: "G3",
    classroom: "Aula D-105",
    maxCapacity: "25",
    dayOfWeek: "2",
    startTime: "14:00",
    endTime: "16:00",
  });

  const loadAll = useCallback(async () => {
    const [pRes, cRes, gRes, sRes] = await Promise.all([
      fetch("/api/periods", { cache: "no-store" }),
      fetch("/api/courses", { cache: "no-store" }),
      fetch("/api/groups", { cache: "no-store" }),
      canManage
        ? fetch("/api/students", { cache: "no-store" })
        : Promise.resolve(null),
    ]);

    const pJson = await pRes.json();
    const cJson = await cRes.json();
    const gJson = await gRes.json();

    const pList = (pJson.periods ?? []) as PeriodRow[];
    const cList = (cJson.courses ?? []) as CourseRow[];
    const tList = (cJson.teachers ?? []) as Array<{
      id: string;
      fullName: string;
    }>;

    setPeriods(pList);
    setCourses(cList);
    setPrograms(cJson.programs ?? []);
    setTeachers(tList);
    setGroups(gJson.groups ?? []);

    if (sRes) {
      const sJson = await sRes.json();
      const sList = (sJson.students ?? []) as StudentOption[];
      setStudents(sList);
      if (sList.length > 0 && !selectedStudentId) {
        setSelectedStudentId(sList[0].id);
      }
    }

    const activePeriod = pList.find((p) => p.status === "active") ?? pList[0];
    setNewGroup((prev) => ({
      ...prev,
      periodId: prev.periodId || activePeriod?.id || "",
      courseId: prev.courseId || cList[0]?.id || "",
      teacherUserId: prev.teacherUserId || tList[0]?.id || "",
    }));
  }, [canManage, selectedStudentId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadAll();
    }, 0);
    return () => clearTimeout(id);
  }, [loadAll]);

  async function handleEnroll(groupId: string) {
    setFeedback(null);
    const payload =
      user?.role === "student"
        ? { groupId }
        : { groupId, studentProfileId: selectedStudentId };

    const res = await fetch("/api/enrollments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback({
        type: "err",
        text: json?.error?.message ?? "Enrollment error",
      });
      return;
    }
    setFeedback({ type: "ok", text: t.academic.enrollmentSuccess });
    await loadAll();
  }

  async function handleCreateGroup(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        periodId: newGroup.periodId,
        courseId: newGroup.courseId,
        teacherUserId: newGroup.teacherUserId,
        groupCode: newGroup.groupCode,
        classroom: newGroup.classroom,
        maxCapacity: Number(newGroup.maxCapacity),
        schedules: [
          {
            dayOfWeek: Number(newGroup.dayOfWeek),
            startTime: newGroup.startTime,
            endTime: newGroup.endTime,
            classroom: newGroup.classroom,
          },
        ],
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: json?.error?.message ?? "Error" });
      return;
    }
    setFeedback({ type: "ok", text: "OK" });
    await loadAll();
  }

  async function handleClosePeriod(periodId: string) {
    if (!window.confirm(t.academic.confirmClosePeriod)) return;
    setFeedback(null);
    const res = await fetch(`/api/periods/${periodId}/close`, {
      method: "POST",
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback({ type: "err", text: json?.error?.message ?? "Error" });
      return;
    }
    await loadAll();
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
          {t.academic.title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.academic.subtitle}
        </p>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {(["groups", "courses", "periods"] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === key
                ? "bg-blue-700 text-white shadow-xs"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
            }`}
          >
            {key === "groups"
              ? t.academic.groupsTab
              : key === "courses"
                ? t.academic.coursesTab
                : t.academic.periodsTab}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
            feedback.type === "ok"
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300"
              : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {tab === "groups" && (
        <div className="space-y-5">
          {/* Admin/Coordinator Student Selector for Direct Enrollment */}
          {canManage && students.length > 0 && (
            <div className="rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-blue-900 dark:text-blue-200">
                <UserPlus className="h-4 w-4" />
                <span>{t.academic.selectStudent}:</span>
              </div>
              <select
                data-testid="enroll-student-select"
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="flex-1 max-w-md rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.studentCode} — {s.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Group Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {groups.map((g) => {
              const occupancyPct = Math.min(
                100,
                Math.round((g.enrolledCount / Math.max(1, g.maxCapacity)) * 100)
              );
              const isOpen = g.status === "open" && g.periodStatus === "active";

              return (
                <div
                  key={g.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                        {g.periodCode} · {g.courseCode} ({g.groupCode})
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isOpen
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                            : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        {t.academic.periodStatus[g.periodStatus]}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {g.courseName}
                    </h3>

                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {t.academic.teacher}: <strong>{g.teacherName}</strong> ·{" "}
                      {t.academic.classroom}: <strong>{g.classroom}</strong> ·{" "}
                      {g.credits} {t.academic.credits}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {g.schedules.map((s) => (
                        <span
                          key={s.id}
                          className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                        >
                          {t.schedule.days[s.dayOfWeek]} {s.startTime}–{s.endTime}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                        <span>
                          {g.enrolledCount} / {g.maxCapacity} {t.academic.seats}
                        </span>
                        <span className="font-semibold">
                          {g.availableSeats > 0
                            ? `${g.availableSeats} ${t.academic.available}`
                            : t.academic.full}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            occupancyPct >= 90
                              ? "bg-red-500"
                              : occupancyPct >= 70
                                ? "bg-amber-500"
                                : "bg-blue-600"
                          }`}
                          style={{ width: `${occupancyPct}%` }}
                        />
                      </div>
                    </div>

                    {isOpen && (canManage || user?.role === "student") && (
                      <div className="flex justify-end">
                        {user?.role === "student" && g.isStudentEnrolled ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" />
                            {t.academic.enrolledBadge}
                          </span>
                        ) : (
                          <button
                            type="button"
                            data-testid={`enroll-group-${g.courseCode}-${g.groupCode}`}
                            disabled={g.availableSeats === 0}
                            onClick={() => handleEnroll(g.id)}
                            className="rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
                          >
                            {user?.role === "student"
                              ? t.academic.selfEnroll
                              : t.academic.enrollStudent}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Create New Group Form (Admin / Coordinator) */}
          {canManage && (
            <form
              onSubmit={handleCreateGroup}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 space-y-4 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-blue-600" />
                {t.academic.newGroup}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={newGroup.periodId}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, periodId: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  {periods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newGroup.courseId}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, courseId: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newGroup.teacherUserId}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, teacherUserId: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  {teachers.map((te) => (
                    <option key={te.id} value={te.id}>
                      {te.fullName}
                    </option>
                  ))}
                </select>
                <input
                  value={newGroup.groupCode}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, groupCode: e.target.value })
                  }
                  placeholder={t.academic.groupCode}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
                <input
                  value={newGroup.classroom}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, classroom: e.target.value })
                  }
                  placeholder={t.academic.classroom}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={newGroup.maxCapacity}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, maxCapacity: e.target.value })
                  }
                  placeholder={t.academic.capacity}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
                <select
                  value={newGroup.dayOfWeek}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, dayOfWeek: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  {[1, 2, 3, 4, 5, 6].map((d) => (
                    <option key={d} value={d}>
                      {t.schedule.days[d]}
                    </option>
                  ))}
                </select>
                <input
                  type="time"
                  value={newGroup.startTime}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, startTime: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
                <input
                  type="time"
                  value={newGroup.endTime}
                  onChange={(e) =>
                    setNewGroup({ ...newGroup, endTime: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 font-semibold cursor-pointer"
              >
                {t.controls.create}
              </button>
            </form>
          )}
        </div>
      )}

      {tab === "courses" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {courses.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 shadow-xs space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                  {c.code}
                </span>
                <span className="text-[11px] rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-semibold">
                  {c.credits} {t.academic.credits}
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-indigo-500 shrink-0" />
                {c.name}
              </h3>
              <p className="text-xs text-slate-500">{c.programName}</p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 pt-1">
                {t.academic.prerequisite}:{" "}
                <strong>{c.prerequisiteCode ?? t.academic.none}</strong>
              </p>
            </div>
          ))}
          {programs.length === 0 && (
            <p className="text-xs text-slate-500">{t.controls.noData}</p>
          )}
        </div>
      )}

      {tab === "periods" && (
        <div className="space-y-3">
          {periods.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center">
                  <CalendarRange className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {p.name}{" "}
                    <span className="font-mono text-xs text-slate-500">
                      ({p.code})
                    </span>
                  </p>
                  <p className="text-xs text-slate-500 font-mono">
                    {p.startDate} → {p.endDate}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    p.status === "active"
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                      : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {t.academic.periodStatus[p.status]}
                </span>
                {canManage && p.status === "active" && (
                  <button
                    type="button"
                    onClick={() => handleClosePeriod(p.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {t.academic.closePeriod}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
