"use client";

import React, { useEffect, useState } from "react";
import { Award, FileText, GraduationCap, Printer, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

interface ReportCardData {
  issuedAt: string;
  institution: string;
  cumulativeGpa: string | null;
  totalCreditsEvaluated: number;
  student: {
    id: string;
    fullName: string;
    email: string;
    studentCode: string;
    documentType: string;
    documentNumber: string;
    programCode: string;
    programName: string;
    academicStatus: "active" | "withdrawn" | "suspended" | "graduated";
    tuitionStatus: "paid" | "pending" | "scholarship";
    scholarshipPercent: string;
  };
  courses: Array<{
    enrollmentId: string;
    courseCode: string;
    courseName: string;
    credits: number;
    groupCode: string;
    periodCode: string;
    periodName: string;
    teacherName: string;
    computedAverage: string | null;
    totalWeightEvaluated: string;
    computedApproval: "in_progress" | "passed" | "failed";
    items: Array<{
      itemTitle: string;
      weightPercent: string;
      score: string;
      feedback: string;
    }>;
    attendance: {
      totalSessions: number;
      absent: number;
      attendanceRate: number;
      hasAlert: boolean;
    };
  }>;
  observations: Array<{
    id: string;
    category: "academic" | "behavioral" | "commendation" | "support";
    content: string;
    authorName: string;
    createdAt: string;
  }>;
}

export function ReportCardModal({
  studentId,
  onClose,
  inline = false,
}: {
  studentId: string;
  onClose?: () => void;
  inline?: boolean;
}) {
  const { t, locale } = useApp();
  const [data, setData] = useState<ReportCardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"report" | "certificate">("report");

  useEffect(() => {
    let active = true;
    fetch(`/api/students/${studentId}/report-card`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json?.error?.message ?? "Error");
        return json as ReportCardData;
      })
      .then((json) => {
        if (active) {
          setError(null);
          setData(json);
        }
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  const content = (
    <div
      data-testid="report-card-document"
      className="print-only-container w-full max-w-4xl mx-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
    >
      {/* Modal Action Bar (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/70">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("report")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "report"
                ? "bg-blue-700 text-white"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            {t.reportCard.reportTab}
          </button>
          <button
            type="button"
            onClick={() => setTab("certificate")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              tab === "certificate"
                ? "bg-blue-700 text-white"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700"
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            {t.reportCard.certificateTab}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            {t.controls.print}
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.controls.close}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Document Body */}
      <div className="p-6 sm:p-8 space-y-6">
        {loading && (
          <p className="text-sm text-slate-500 text-center py-8">
            {t.controls.loading}
          </p>
        )}
        {error && (
          <p className="text-sm text-red-600 text-center py-8">{error}</p>
        )}
        {data && (
          <>
            {/* Official Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b-2 border-blue-800 dark:border-blue-500">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 rounded-xl bg-blue-800 text-white flex items-center justify-center">
                  <GraduationCap className="h-7 w-7" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {data.institution}
                  </h2>
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                    {t.reportCard.officialDoc}
                  </p>
                </div>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 sm:text-right">
                <p>
                  {t.reportCard.issuedOn}:{" "}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {new Date(data.issuedAt).toLocaleDateString(
                      locale === "en" ? "en-US" : "es-CO"
                    )}
                  </span>
                </p>
                <p className="font-mono mt-0.5">{data.student.studentCode}</p>
              </div>
            </div>

            {tab === "report" ? (
              <>
                {/* Student Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 border border-slate-200 dark:border-slate-700">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-slate-500">
                      {t.students.student}
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {data.student.fullName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {data.student.documentType} {data.student.documentNumber}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-slate-500">
                      {t.students.program}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {data.student.programName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t.students.statuses[data.student.academicStatus]}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[11px] uppercase tracking-wider text-slate-500">
                      {t.reportCard.cumulativeGpa}
                    </p>
                    <p className="text-2xl font-extrabold text-blue-700 dark:text-blue-400">
                      {data.cumulativeGpa ?? "—"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t.reportCard.creditsEvaluated}: {data.totalCreditsEvaluated}
                    </p>
                  </div>
                </div>

                {/* Courses & Grades Table */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase">
                      <tr>
                        <th className="px-4 py-3">Periodo / Curso</th>
                        <th className="px-4 py-3">{t.academic.teacher}</th>
                        <th className="px-4 py-3 text-center">Cr.</th>
                        <th className="px-4 py-3 text-center">
                          {t.attendance.rate}
                        </th>
                        <th className="px-4 py-3 text-center">
                          {t.gradebook.average}
                        </th>
                        <th className="px-4 py-3 text-center">
                          {t.gradebook.status}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {data.courses.map((c) => (
                        <React.Fragment key={c.enrollmentId}>
                          <tr className="bg-white dark:bg-slate-900">
                            <td className="px-4 py-3">
                              <span className="font-mono text-[11px] text-blue-700 dark:text-blue-400 font-semibold">
                                {c.periodCode} · {c.courseCode} ({c.groupCode})
                              </span>
                              <p className="font-semibold text-slate-900 dark:text-white">
                                {c.courseName}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                              {c.teacherName}
                            </td>
                            <td className="px-4 py-3 text-center">{c.credits}</td>
                            <td className="px-4 py-3 text-center">
                              <span
                                className={
                                  c.attendance.hasAlert
                                    ? "font-bold text-red-600 dark:text-red-400"
                                    : "text-slate-700 dark:text-slate-300"
                                }
                              >
                                {c.attendance.attendanceRate}%
                              </span>
                            </td>
                            <td className="px-4 py-3 text-center font-mono text-sm font-bold text-slate-900 dark:text-white">
                              {c.computedAverage ?? "—"}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <span
                                className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  c.computedApproval === "passed"
                                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
                                    : c.computedApproval === "failed"
                                      ? "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300"
                                      : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                }`}
                              >
                                {c.computedApproval === "passed"
                                  ? t.gradebook.passingLabel
                                  : c.computedApproval === "failed"
                                    ? t.gradebook.failingLabel
                                    : t.gradebook.inProgressLabel}
                              </span>
                            </td>
                          </tr>
                          {c.items.length > 0 && (
                            <tr className="bg-slate-50/70 dark:bg-slate-800/30">
                              <td colSpan={6} className="px-4 py-2">
                                <div className="flex flex-wrap gap-2">
                                  {c.items.map((item, idx) => (
                                    <span
                                      key={idx}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px]"
                                    >
                                      <span className="text-slate-600 dark:text-slate-300">
                                        {item.itemTitle} ({item.weightPercent}%):
                                      </span>
                                      <strong className="font-mono text-blue-700 dark:text-blue-400">
                                        {item.score}
                                      </strong>
                                    </span>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>

                {data.observations.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {t.reportCard.observationsTitle}
                    </h3>
                    <div className="space-y-2">
                      {data.observations.map((o) => (
                        <div
                          key={o.id}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between text-slate-500 mb-1">
                            <span className="font-semibold text-blue-700 dark:text-blue-400">
                              {t.community.obsCategories[o.category]}
                            </span>
                            <span>{o.authorName}</span>
                          </div>
                          <p className="text-slate-800 dark:text-slate-200">
                            {o.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-slate-500 text-center pt-2">
                  {t.reportCard.scaleNote}
                </p>
              </>
            ) : (
              /* Certificate View */
              <div className="py-6 px-2 sm:px-8 space-y-8 text-center">
                <h3 className="text-lg sm:text-xl font-extrabold tracking-wide text-slate-900 dark:text-white">
                  {t.reportCard.certificateHeading}
                </h3>

                <p className="text-sm sm:text-base leading-8 text-slate-700 dark:text-slate-200 max-w-2xl mx-auto">
                  {t.reportCard.certificateBody1}{" "}
                  <strong className="text-slate-900 dark:text-white">
                    {data.student.fullName}
                  </strong>
                  , {t.reportCard.certificateBody2}{" "}
                  <strong className="font-mono">
                    {data.student.documentType} {data.student.documentNumber}
                  </strong>{" "}
                  {t.reportCard.certificateBody3}{" "}
                  <strong className="font-mono">
                    {data.student.studentCode}
                  </strong>
                  , {t.reportCard.certificateBody4}{" "}
                  <strong>{data.student.programName}</strong>{" "}
                  {t.reportCard.certificateBody5}{" "}
                  <strong>
                    {t.students.statuses[data.student.academicStatus]}
                  </strong>{" "}
                  {t.reportCard.certificateBody6}{" "}
                  <strong className="font-mono">
                    {data.cumulativeGpa ?? "N/A"} / 5.00
                  </strong>
                  .
                </p>

                <div className="pt-10 flex flex-col items-center">
                  <div className="w-56 border-b border-slate-400 dark:border-slate-600 mb-2" />
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {t.reportCard.signatureTitle}
                  </p>
                  <p className="text-[11px] text-slate-500">{data.institution}</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  if (inline) return content;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl my-auto">{content}</div>
    </div>
  );
}
