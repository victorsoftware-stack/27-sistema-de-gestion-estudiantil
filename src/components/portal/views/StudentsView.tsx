"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileText, Plus, Search, UserPlus, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { ReportCardModal } from "./ReportCardModal";

interface StudentRow {
  id: string;
  fullName: string;
  email: string;
  studentCode: string;
  documentType: string;
  documentNumber: string;
  programId: string;
  programCode: string;
  programName: string;
  academicStatus: "active" | "withdrawn" | "suspended" | "graduated";
  tuitionStatus?: "paid" | "pending" | "scholarship";
  scholarshipPercent?: string;
}

interface ProgramOption {
  id: string;
  code: string;
  name: string;
}

export function StudentsView() {
  const { user, t } = useApp();
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [reportStudentId, setReportStudentId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "Estud2026!",
    studentCode: "",
    documentType: "CC" as "CC" | "TI" | "CE" | "PAS",
    documentNumber: "",
    birthDate: "2005-06-15",
    phone: "",
    address: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    programId: "",
    tuitionStatus: "paid" as "paid" | "pending" | "scholarship",
    scholarshipPercent: "0",
  });

  const canManage = user?.role === "admin" || user?.role === "coordinator";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      if (statusFilter) params.set("status", statusFilter);

      const [studRes, courseRes] = await Promise.all([
        fetch(`/api/students?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/courses", { cache: "no-store" }),
      ]);
      const studJson = await studRes.json();
      const courseJson = await courseRes.json();
      setStudents(studJson.students ?? []);
      const progList = (courseJson.programs ?? []) as ProgramOption[];
      setPrograms(progList);
      if (progList.length > 0 && !form.programId) {
        setForm((prev) => ({ ...prev, programId: progList[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter, form.programId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          scholarshipPercent: Number(form.scholarshipPercent || 0),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json?.error?.message ?? "Error creating student");
        return;
      }
      setShowCreate(false);
      setForm((prev) => ({
        ...prev,
        fullName: "",
        email: "",
        studentCode: "",
        documentNumber: "",
      }));
      await loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleQuickStatusChange(
    studentId: string,
    academicStatus: StudentRow["academicStatus"]
  ) {
    await fetch(`/api/students/${studentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ academicStatus }),
    });
    await loadData();
  }

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            {t.students.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.students.subtitle}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            data-testid="open-create-student"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 text-xs font-semibold shadow-sm cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            {t.students.newStudent}
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.students.searchPlaceholder}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-10 pr-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-700 dark:text-slate-200"
        >
          <option value="">{t.students.allStatuses}</option>
          <option value="active">{t.students.statuses.active}</option>
          <option value="withdrawn">{t.students.statuses.withdrawn}</option>
          <option value="suspended">{t.students.statuses.suspended}</option>
          <option value="graduated">{t.students.statuses.graduated}</option>
        </select>
      </div>

      {/* Responsive Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase">
              <tr>
                <th className="px-4 py-3">{t.students.code}</th>
                <th className="px-4 py-3">{t.students.student}</th>
                <th className="px-4 py-3">{t.students.document}</th>
                <th className="px-4 py-3">{t.students.program}</th>
                <th className="px-4 py-3">{t.students.academicStatus}</th>
                {user?.role !== "teacher" && (
                  <th className="px-4 py-3">{t.students.tuitionStatus}</th>
                )}
                <th className="px-4 py-3 text-right">{t.students.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    {t.controls.loading}
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    {t.controls.noData}
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-blue-700 dark:text-blue-400">
                      {s.studentCode}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {s.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500">{s.email}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                      {s.documentType} {s.documentNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                      {s.programName}
                    </td>
                    <td className="px-4 py-3">
                      {canManage ? (
                        <select
                          aria-label={t.students.academicStatus}
                          value={s.academicStatus}
                          onChange={(e) =>
                            handleQuickStatusChange(
                              s.id,
                              e.target.value as StudentRow["academicStatus"]
                            )
                          }
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold"
                        >
                          <option value="active">{t.students.statuses.active}</option>
                          <option value="withdrawn">
                            {t.students.statuses.withdrawn}
                          </option>
                          <option value="suspended">
                            {t.students.statuses.suspended}
                          </option>
                          <option value="graduated">
                            {t.students.statuses.graduated}
                          </option>
                        </select>
                      ) : (
                        <span className="inline-flex rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 px-2.5 py-0.5 text-[11px] font-semibold">
                          {t.students.statuses[s.academicStatus]}
                        </span>
                      )}
                    </td>
                    {user?.role !== "teacher" && (
                      <td className="px-4 py-3">
                        {s.tuitionStatus && (
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              s.tuitionStatus === "paid"
                                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                                : s.tuitionStatus === "scholarship"
                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
                                  : "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
                            }`}
                          >
                            {t.students.tuition[s.tuitionStatus]}
                            {Number(s.scholarshipPercent ?? 0) > 0
                              ? ` (${s.scholarshipPercent}%)`
                              : ""}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        data-testid={`report-btn-${s.studentCode}`}
                        onClick={() => setReportStudentId(s.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {t.students.viewReport}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Student Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="h-4 w-4 text-blue-600" />
                {t.students.createTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">
                    {t.students.fullName}
                  </label>
                  <input
                    required
                    data-testid="student-fullname"
                    value={form.fullName}
                    onChange={(e) =>
                      setForm({ ...form, fullName: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {t.students.email}
                  </label>
                  <input
                    type="email"
                    required
                    data-testid="student-email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {t.students.code}
                  </label>
                  <input
                    required
                    data-testid="student-code"
                    placeholder="EST-2026-099"
                    value={form.studentCode}
                    onChange={(e) =>
                      setForm({ ...form, studentCode: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {t.students.password}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={form.password}
                    onChange={(e) =>
                      setForm({ ...form, password: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {t.students.docType}
                  </label>
                  <select
                    value={form.documentType}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        documentType: e.target.value as "CC" | "TI" | "CE" | "PAS",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  >
                    <option value="CC">CC</option>
                    <option value="TI">TI</option>
                    <option value="CE">CE</option>
                    <option value="PAS">PAS</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {t.students.docNumber}
                  </label>
                  <input
                    required
                    data-testid="student-doc"
                    value={form.documentNumber}
                    onChange={(e) =>
                      setForm({ ...form, documentNumber: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {t.students.birthDate}
                  </label>
                  <input
                    type="date"
                    required
                    value={form.birthDate}
                    onChange={(e) =>
                      setForm({ ...form, birthDate: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {t.students.program}
                  </label>
                  <select
                    required
                    value={form.programId}
                    onChange={(e) =>
                      setForm({ ...form, programId: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  >
                    {programs.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {t.students.tuitionStatus}
                  </label>
                  <select
                    value={form.tuitionStatus}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tuitionStatus: e.target.value as
                          | "paid"
                          | "pending"
                          | "scholarship",
                      })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  >
                    <option value="paid">{t.students.tuition.paid}</option>
                    <option value="pending">{t.students.tuition.pending}</option>
                    <option value="scholarship">
                      {t.students.tuition.scholarship}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">
                    {t.students.scholarship}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={form.scholarshipPercent}
                    onChange={(e) =>
                      setForm({ ...form, scholarshipPercent: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                  />
                </div>
              </div>

              {formError && (
                <p className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-red-700 dark:text-red-300">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 font-semibold cursor-pointer"
                >
                  {t.controls.cancel}
                </button>
                <button
                  type="submit"
                  data-testid="submit-create-student"
                  disabled={saving}
                  className="rounded-lg bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  {saving ? t.controls.loading : t.controls.create}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Card & Certificate Modal */}
      {reportStudentId && (
        <ReportCardModal
          studentId={reportStudentId}
          onClose={() => setReportStudentId(null)}
        />
      )}
    </div>
  );
}
