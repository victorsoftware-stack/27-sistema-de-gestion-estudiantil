"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Save } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

type AttendanceStatus = "present" | "absent" | "late" | "excused";

interface GroupItem {
  id: string;
  courseCode: string;
  courseName: string;
  groupCode: string;
  periodCode: string;
  periodStatus: string;
}

interface RosterStudent {
  enrollmentId: string;
  studentCode: string;
  studentName: string;
  attendanceSummary: {
    totalSessions: number;
    absent: number;
    attendanceRate: number;
    hasAlert: boolean;
  };
}

export function AttendanceView() {
  const { user, t } = useApp();
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [sessionDate, setSessionDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [roster, setRoster] = useState<RosterStudent[]>([]);
  const [entries, setEntries] = useState<
    Record<string, { status: AttendanceStatus; notes: string }>
  >({});
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const query = user?.role === "teacher" ? "?mine=true" : "";
    fetch(`/api/groups${query}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        const list = ((json.groups ?? []) as GroupItem[]).filter(
          (g) => g.periodStatus === "active"
        );
        setGroups(list);
        if (list.length > 0) setSelectedGroupId(list[0].id);
      });
  }, [user?.role]);

  const loadSession = useCallback(async () => {
    if (!selectedGroupId) return;
    const [groupRes, attRes] = await Promise.all([
      fetch(`/api/groups/${selectedGroupId}`, { cache: "no-store" }),
      fetch(
        `/api/attendance?groupId=${selectedGroupId}&sessionDate=${sessionDate}`,
        { cache: "no-store" }
      ),
    ]);
    if (!groupRes.ok) return;
    const groupJson = await groupRes.json();
    const attJson = attRes.ok ? await attRes.json() : { records: [] };

    const students = (groupJson.roster ?? []) as RosterStudent[];
    setRoster(students);

    const existingMap = new Map<
      string,
      { status: AttendanceStatus; notes: string }
    >();
    for (const r of attJson.records ?? []) {
      existingMap.set(r.enrollmentId, { status: r.status, notes: r.notes ?? "" });
    }

    const nextEntries: Record<
      string,
      { status: AttendanceStatus; notes: string }
    > = {};
    for (const st of students) {
      nextEntries[st.enrollmentId] = existingMap.get(st.enrollmentId) ?? {
        status: "present",
        notes: "",
      };
    }
    setEntries(nextEntries);
  }, [selectedGroupId, sessionDate]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadSession();
    }, 0);
    return () => clearTimeout(id);
  }, [loadSession]);

  async function handleSave() {
    setFeedback(null);
    setSaving(true);
    try {
      const payload = {
        groupId: selectedGroupId,
        sessionDate,
        entries: roster.map((r) => ({
          enrollmentId: r.enrollmentId,
          status: entries[r.enrollmentId]?.status ?? "present",
          notes: entries[r.enrollmentId]?.notes ?? "",
        })),
      };
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: json?.error?.message ?? "Error" });
        return;
      }
      setFeedback({ type: "ok", text: t.attendance.savedSuccess });
      await loadSession();
    } finally {
      setSaving(false);
    }
  }

  const statuses: AttendanceStatus[] = ["present", "absent", "late", "excused"];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
          {t.attendance.title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.attendance.subtitle}
        </p>
      </div>

      {/* Toolbar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex flex-col sm:flex-row gap-3 flex-1">
          <select
            data-testid="attendance-group-select"
            value={selectedGroupId}
            onChange={(e) => setSelectedGroupId(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
          >
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.courseCode} ({g.groupCode}) — {g.courseName}
              </option>
            ))}
          </select>

          <input
            type="date"
            data-testid="attendance-date-input"
            value={sessionDate}
            onChange={(e) => setSessionDate(e.target.value)}
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-mono"
          />
        </div>

        <button
          type="button"
          data-testid="save-attendance-btn"
          disabled={saving || roster.length === 0}
          onClick={handleSave}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? t.controls.loading : t.attendance.saveBatch}
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl px-4 py-2.5 text-xs font-medium border flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300"
              : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {feedback.text}
        </div>
      )}

      {/* Tablet-friendly Student Attendance Cards */}
      <div className="space-y-3">
        {roster.map((st) => {
          const current = entries[st.enrollmentId] ?? {
            status: "present" as AttendanceStatus,
            notes: "",
          };

          return (
            <div
              key={st.enrollmentId}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {st.studentName}
                  </p>
                  <span className="font-mono text-[11px] text-slate-500">
                    {st.studentCode}
                  </span>
                  {st.attendanceSummary.hasAlert && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300 px-2 py-0.5 text-[11px] font-bold">
                      <AlertTriangle className="h-3 w-3" />
                      {t.attendance.alertBadge} ({st.attendanceSummary.absent}{" "}
                      {t.dashboard.absencesLabel})
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.attendance.rate}:{" "}
                  <strong>{st.attendanceSummary.attendanceRate}%</strong> (
                  {st.attendanceSummary.totalSessions} sesiones)
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="grid grid-cols-4 gap-1.5">
                  {statuses.map((statusKey) => {
                    const selected = current.status === statusKey;
                    const activeColor =
                      statusKey === "present"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : statusKey === "absent"
                          ? "bg-red-600 text-white border-red-600"
                          : statusKey === "late"
                            ? "bg-amber-500 text-white border-amber-500"
                            : "bg-blue-600 text-white border-blue-600";

                    return (
                      <button
                        key={statusKey}
                        type="button"
                        data-testid={`att-${st.studentCode}-${statusKey}`}
                        onClick={() =>
                          setEntries((prev) => ({
                            ...prev,
                            [st.enrollmentId]: { ...current, status: statusKey },
                          }))
                        }
                        className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                          selected
                            ? activeColor
                            : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        {t.attendance.statuses[statusKey]}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  placeholder={t.attendance.notesPlaceholder}
                  value={current.notes}
                  onChange={(e) =>
                    setEntries((prev) => ({
                      ...prev,
                      [st.enrollmentId]: { ...current, notes: e.target.value },
                    }))
                  }
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs sm:w-44"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
