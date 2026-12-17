"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, History, Plus } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

interface GroupSummary {
  id: string;
  groupCode: string;
  courseCode: string;
  courseName: string;
  periodCode: string;
  periodStatus: string;
  isAssignedTeacher: boolean;
}

interface GroupDetail {
  group: {
    id: string;
    courseCode: string;
    courseName: string;
    groupCode: string;
    periodStatus: string;
    totalWeight: string;
  };
  assessments: Array<{
    id: string;
    title: string;
    category: "exam" | "workshop" | "project" | "quiz" | "participation";
    weightPercent: string;
    dueDate: string;
  }>;
  roster: Array<{
    enrollmentId: string;
    studentCode: string;
    studentName: string;
    finalGrade: string | null;
    approvalStatus: "in_progress" | "passed" | "failed";
    grades: Record<string, { score: string; feedback: string }>;
  }>;
}

interface AuditLogRow {
  id: string;
  previousScore: string | null;
  newScore: string;
  reason: string;
  changedAt: string;
  changedByName: string;
  assessmentTitle: string;
  courseCode: string;
  groupCode: string;
  studentCode: string;
}

export function GradebookView() {
  const { user, t } = useApp();
  const [tab, setTab] = useState<"sheet" | "audit">("sheet");
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [detail, setDetail] = useState<GroupDetail | null>(null);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [message, setMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [newItem, setNewItem] = useState({
    title: "",
    category: "workshop" as
      | "exam"
      | "workshop"
      | "project"
      | "quiz"
      | "participation",
    weightPercent: "15",
    dueDate: "2026-12-10",
  });

  useEffect(() => {
    const query = user?.role === "teacher" ? "?mine=true" : "";
    fetch(`/api/groups${query}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        const list = (json.groups ?? []) as GroupSummary[];
        const activeFirst = [
          ...list.filter((g) => g.periodStatus === "active"),
          ...list.filter((g) => g.periodStatus !== "active"),
        ];
        setGroups(activeFirst);
        if (activeFirst.length > 0) {
          setSelectedGroupId(activeFirst[0].id);
        }
      });
  }, [user?.role]);

  const loadGroupDetail = useCallback(async (groupId: string) => {
    if (!groupId) return;
    const res = await fetch(`/api/groups/${groupId}`, { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as GroupDetail;
    setDetail(json);
    const drafts: Record<string, string> = {};
    for (const row of json.roster) {
      for (const item of json.assessments) {
        drafts[`${row.enrollmentId}:${item.id}`] =
          row.grades[item.id]?.score ?? "";
      }
    }
    setDraftScores(drafts);
  }, []);

  const loadAudits = useCallback(async () => {
    const res = await fetch("/api/grades/audit", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setAuditLogs(json.logs ?? []);
    }
  }, []);

  useEffect(() => {
    if (!selectedGroupId) return;
    const id = setTimeout(() => {
      void loadGroupDetail(selectedGroupId);
    }, 0);
    return () => clearTimeout(id);
  }, [selectedGroupId, loadGroupDetail]);

  useEffect(() => {
    if (tab !== "audit") return;
    const id = setTimeout(() => {
      void loadAudits();
    }, 0);
    return () => clearTimeout(id);
  }, [tab, loadAudits]);

  async function handleSaveGrade(enrollmentId: string, assessmentItemId: string) {
    setMessage(null);
    const key = `${enrollmentId}:${assessmentItemId}`;
    const raw = draftScores[key];
    if (raw === undefined || raw === "") return;

    const res = await fetch("/api/grades", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enrollmentId,
        assessmentItemId,
        score: Number(raw),
        reason: t.gradebook.defaultReason,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMessage({ type: "err", text: json?.error?.message ?? "Error" });
      return;
    }
    setMessage({ type: "ok", text: t.gradebook.gradeSaved });
    await loadGroupDetail(selectedGroupId);
  }

  async function handleCreateAssessment(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    const res = await fetch("/api/assessments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        groupId: selectedGroupId,
        title: newItem.title,
        category: newItem.category,
        weightPercent: Number(newItem.weightPercent),
        dueDate: newItem.dueDate,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMessage({ type: "err", text: json?.error?.message ?? "Error" });
      return;
    }
    setNewItem((prev) => ({ ...prev, title: "" }));
    await loadGroupDetail(selectedGroupId);
  }

  const remainingWeight = detail
    ? Math.max(0, 100 - Number(detail.group.totalWeight)).toFixed(2)
    : "0.00";

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {t.gradebook.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.gradebook.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("sheet")}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              tab === "sheet"
                ? "bg-blue-700 text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            {t.gradebook.assessmentsTab}
          </button>
          <button
            type="button"
            onClick={() => setTab("audit")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              tab === "audit"
                ? "bg-blue-700 text-white"
                : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            {t.gradebook.auditTab}
          </button>
        </div>
      </div>

      {message && (
        <div
          role="status"
          className={`rounded-xl px-4 py-2.5 text-xs font-medium border ${
            message.type === "ok"
              ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300"
              : "bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300"
          }`}
        >
          {message.text}
        </div>
      )}

      {tab === "sheet" && (
        <div className="space-y-5">
          {/* Group selector + weight meter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-4">
            <div className="flex items-center gap-3 flex-1">
              <label
                htmlFor="gradebook-group"
                className="text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0"
              >
                {t.gradebook.selectGroup}:
              </label>
              <select
                id="gradebook-group"
                data-testid="gradebook-group-select"
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="w-full max-w-md rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.periodCode} · {g.courseCode} ({g.groupCode}) —{" "}
                    {g.courseName}
                  </option>
                ))}
              </select>
            </div>
            {detail && (
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t.gradebook.weightSummary}:{" "}
                <span className="font-mono text-blue-700 dark:text-blue-400">
                  {detail.group.totalWeight}% / 100.00%
                </span>
              </div>
            )}
          </div>

          {/* Gradebook Matrix */}
          {detail && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-4 py-3">{t.gradebook.student}</th>
                      {detail.assessments.map((item) => (
                        <th key={item.id} className="px-3 py-3 text-center">
                          <p className="font-bold text-slate-900 dark:text-white">
                            {item.title}
                          </p>
                          <p className="text-[10px] font-mono text-blue-700 dark:text-blue-400">
                            {item.weightPercent}% · {item.dueDate}
                          </p>
                        </th>
                      ))}
                      <th className="px-4 py-3 text-center">
                        {t.gradebook.average}
                      </th>
                      <th className="px-4 py-3 text-center">
                        {t.gradebook.status}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {detail.roster.map((row) => (
                      <tr key={row.enrollmentId}>
                        <td className="px-4 py-3">
                          <p className="font-bold text-slate-900 dark:text-white">
                            {row.studentName}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {row.studentCode}
                          </p>
                        </td>
                        {detail.assessments.map((item) => {
                          const key = `${row.enrollmentId}:${item.id}`;
                          return (
                            <td key={item.id} className="px-3 py-3 text-center">
                              <div className="inline-flex items-center gap-1">
                                <input
                                  type="number"
                                  min={0}
                                  max={5}
                                  step="0.05"
                                  data-testid={`grade-input-${row.studentCode}-${item.id}`}
                                  disabled={detail.group.periodStatus === "closed"}
                                  value={draftScores[key] ?? ""}
                                  onChange={(e) =>
                                    setDraftScores((prev) => ({
                                      ...prev,
                                      [key]: e.target.value,
                                    }))
                                  }
                                  className="w-16 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-center font-mono text-xs"
                                />
                                {detail.group.periodStatus !== "closed" && (
                                  <button
                                    type="button"
                                    title={t.gradebook.saveGrade}
                                    data-testid={`grade-save-${row.studentCode}-${item.id}`}
                                    onClick={() =>
                                      handleSaveGrade(row.enrollmentId, item.id)
                                    }
                                    className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white p-1.5 cursor-pointer"
                                  >
                                    <Check className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </td>
                          );
                        })}
                        <td className="px-4 py-3 text-center font-mono text-sm font-extrabold text-slate-900 dark:text-white">
                          {row.finalGrade ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              row.approvalStatus === "passed"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                                : row.approvalStatus === "failed"
                                  ? "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
                                  : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {row.approvalStatus === "passed"
                              ? t.gradebook.passingLabel
                              : row.approvalStatus === "failed"
                                ? t.gradebook.failingLabel
                                : t.gradebook.inProgressLabel}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Add New Assessment Form */}
          {detail &&
            detail.group.periodStatus !== "closed" &&
            Number(remainingWeight) > 0 && (
              <form
                onSubmit={handleCreateAssessment}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 space-y-3 text-xs"
              >
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Plus className="h-4 w-4 text-blue-600" />
                  {t.gradebook.addAssessment} ({remainingWeight}%{" "}
                  {t.academic.available})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    required
                    placeholder={t.gradebook.activityTitle}
                    value={newItem.title}
                    onChange={(e) =>
                      setNewItem({ ...newItem, title: e.target.value })
                    }
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                  <select
                    value={newItem.category}
                    onChange={(e) =>
                      setNewItem({
                        ...newItem,
                        category: e.target.value as typeof newItem.category,
                      })
                    }
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  >
                    <option value="exam">{t.gradebook.categories.exam}</option>
                    <option value="workshop">
                      {t.gradebook.categories.workshop}
                    </option>
                    <option value="project">
                      {t.gradebook.categories.project}
                    </option>
                    <option value="quiz">{t.gradebook.categories.quiz}</option>
                    <option value="participation">
                      {t.gradebook.categories.participation}
                    </option>
                  </select>
                  <input
                    type="number"
                    required
                    min={1}
                    max={Number(remainingWeight)}
                    step="0.5"
                    value={newItem.weightPercent}
                    onChange={(e) =>
                      setNewItem({ ...newItem, weightPercent: e.target.value })
                    }
                    placeholder={t.gradebook.weightPercent}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono"
                  />
                  <input
                    type="date"
                    required
                    value={newItem.dueDate}
                    onChange={(e) =>
                      setNewItem({ ...newItem, dueDate: e.target.value })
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

      {tab === "audit" && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">{t.students.code}</th>
                  <th className="px-4 py-3">Curso / Actividad</th>
                  <th className="px-4 py-3 text-center">
                    {t.gradebook.auditPrev} → {t.gradebook.auditNew}
                  </th>
                  <th className="px-4 py-3">{t.gradebook.auditReason}</th>
                  <th className="px-4 py-3">{t.gradebook.auditBy}</th>
                  <th className="px-4 py-3">{t.gradebook.auditDate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-blue-700 dark:text-blue-400">
                      {log.studentCode}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold">
                        {log.courseCode} ({log.groupCode})
                      </span>{" "}
                      · {log.assessmentTitle}
                    </td>
                    <td className="px-4 py-3 text-center font-mono font-bold">
                      {log.previousScore ?? "—"} →{" "}
                      <span className="text-blue-700 dark:text-blue-400">
                        {log.newScore}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {log.reason}
                    </td>
                    <td className="px-4 py-3">{log.changedByName}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {new Date(log.changedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
