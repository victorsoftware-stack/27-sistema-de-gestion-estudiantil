"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Megaphone, MessageSquarePlus, Pin } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  scope: "institutional" | "group";
  groupLabel: string | null;
  pinned: boolean;
  authorName: string;
  createdAt: string;
}

interface ObservationItem {
  id: string;
  studentName: string;
  studentCode: string;
  category: "academic" | "behavioral" | "commendation" | "support";
  content: string;
  visibleToGuardian: boolean;
  authorName: string;
  courseLabel: string | null;
  createdAt: string;
}

export function CommunityView() {
  const { user, t } = useApp();
  const [tab, setTab] = useState<"announcements" | "observations">(
    "announcements"
  );
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [observations, setObservations] = useState<ObservationItem[]>([]);
  const [groups, setGroups] = useState<
    Array<{ id: string; courseCode: string; groupCode: string }>
  >([]);
  const [students, setStudents] = useState<
    Array<{ id: string; studentCode: string; fullName: string }>
  >([]);

  const canPost =
    user?.role === "admin" ||
    user?.role === "coordinator" ||
    user?.role === "teacher";

  const [annForm, setAnnForm] = useState({
    title: "",
    content: "",
    scope: (user?.role === "teacher" ? "group" : "institutional") as
      | "institutional"
      | "group",
    groupId: "",
    pinned: false,
  });

  const [obsForm, setObsForm] = useState({
    studentProfileId: "",
    groupId: "",
    category: "academic" as
      | "academic"
      | "behavioral"
      | "commendation"
      | "support",
    content: "",
    visibleToGuardian: true,
  });

  const loadData = useCallback(async () => {
    const [aRes, oRes, gRes, sRes] = await Promise.all([
      fetch("/api/announcements", { cache: "no-store" }),
      fetch("/api/observations", { cache: "no-store" }),
      canPost
        ? fetch(
            `/api/groups${user?.role === "teacher" ? "?mine=true" : ""}`,
            { cache: "no-store" }
          )
        : Promise.resolve(null),
      canPost
        ? fetch("/api/students", { cache: "no-store" })
        : Promise.resolve(null),
    ]);

    const aJson = await aRes.json();
    const oJson = await oRes.json();
    setAnnouncements(aJson.announcements ?? []);
    setObservations(oJson.observations ?? []);

    if (gRes) {
      const gJson = await gRes.json();
      const gList = gJson.groups ?? [];
      setGroups(gList);
      if (gList.length > 0 && !annForm.groupId) {
        setAnnForm((p) => ({ ...p, groupId: gList[0].id }));
      }
    }

    if (sRes) {
      const sJson = await sRes.json();
      const sList = sJson.students ?? [];
      setStudents(sList);
      if (sList.length > 0 && !obsForm.studentProfileId) {
        setObsForm((p) => ({ ...p, studentProfileId: sList[0].id }));
      }
    }
  }, [canPost, user?.role, annForm.groupId, obsForm.studentProfileId]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(id);
  }, [loadData]);

  async function submitAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: annForm.title,
        content: annForm.content,
        scope: annForm.scope,
        groupId: annForm.scope === "group" ? annForm.groupId : null,
        pinned: annForm.pinned,
      }),
    });
    if (res.ok) {
      setAnnForm((p) => ({ ...p, title: "", content: "", pinned: false }));
      await loadData();
    }
  }

  async function submitObservation(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/observations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentProfileId: obsForm.studentProfileId,
        groupId: obsForm.groupId || null,
        category: obsForm.category,
        content: obsForm.content,
        visibleToGuardian: obsForm.visibleToGuardian,
      }),
    });
    if (res.ok) {
      setObsForm((p) => ({ ...p, content: "" }));
      await loadData();
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
          {t.community.title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.community.subtitle}
        </p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("announcements")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
            tab === "announcements"
              ? "bg-blue-700 text-white"
              : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          }`}
        >
          <Megaphone className="h-3.5 w-3.5" />
          {t.community.announcementsTab}
        </button>
        <button
          type="button"
          onClick={() => setTab("observations")}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
            tab === "observations"
              ? "bg-blue-700 text-white"
              : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          }`}
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          {t.community.observationsTab}
        </button>
      </div>

      {tab === "announcements" && (
        <div className="space-y-5">
          {canPost && (
            <form
              onSubmit={submitAnnouncement}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {t.community.newAnnouncement}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder={t.community.announcementTitle}
                  value={annForm.title}
                  onChange={(e) =>
                    setAnnForm({ ...annForm, title: e.target.value })
                  }
                  className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                />
                <select
                  value={annForm.scope}
                  disabled={user?.role === "teacher"}
                  onChange={(e) =>
                    setAnnForm({
                      ...annForm,
                      scope: e.target.value as "institutional" | "group",
                    })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  <option value="institutional">
                    {t.community.institutional}
                  </option>
                  <option value="group">{t.community.groupScope}</option>
                </select>
              </div>
              {annForm.scope === "group" && (
                <select
                  value={annForm.groupId}
                  onChange={(e) =>
                    setAnnForm({ ...annForm, groupId: e.target.value })
                  }
                  className="w-full sm:w-72 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.courseCode} ({g.groupCode})
                    </option>
                  ))}
                </select>
              )}
              <textarea
                required
                rows={3}
                placeholder={t.community.content}
                value={annForm.content}
                onChange={(e) =>
                  setAnnForm({ ...annForm, content: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
              />
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={annForm.pinned}
                    onChange={(e) =>
                      setAnnForm({ ...annForm, pinned: e.target.checked })
                    }
                  />
                  {t.community.pinned}
                </label>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  {t.community.newAnnouncement}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {announcements.map((a) => (
              <article
                key={a.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 shadow-xs space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    {a.pinned && <Pin className="h-3.5 w-3.5 text-amber-500" />}
                    {a.title}
                  </h3>
                  <span className="rounded-full bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 px-2.5 py-0.5 text-[11px] font-semibold">
                    {a.groupLabel ?? t.community.institutional}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {a.content}
                </p>
                <p className="text-[11px] text-slate-400">
                  {a.authorName} · {new Date(a.createdAt).toLocaleDateString()}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}

      {tab === "observations" && (
        <div className="space-y-5">
          {canPost && students.length > 0 && (
            <form
              onSubmit={submitObservation}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-5 space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {t.community.newObservation}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={obsForm.studentProfileId}
                  onChange={(e) =>
                    setObsForm({ ...obsForm, studentProfileId: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.studentCode} — {s.fullName}
                    </option>
                  ))}
                </select>
                <select
                  value={obsForm.category}
                  onChange={(e) =>
                    setObsForm({
                      ...obsForm,
                      category: e.target.value as typeof obsForm.category,
                    })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  <option value="academic">
                    {t.community.obsCategories.academic}
                  </option>
                  <option value="behavioral">
                    {t.community.obsCategories.behavioral}
                  </option>
                  <option value="commendation">
                    {t.community.obsCategories.commendation}
                  </option>
                  <option value="support">
                    {t.community.obsCategories.support}
                  </option>
                </select>
                <select
                  value={obsForm.groupId}
                  onChange={(e) =>
                    setObsForm({ ...obsForm, groupId: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
                >
                  <option value="">General</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.courseCode} ({g.groupCode})
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                required
                rows={3}
                placeholder={t.community.content}
                value={obsForm.content}
                onChange={(e) =>
                  setObsForm({ ...obsForm, content: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2"
              />
              <div className="flex items-center justify-between">
                <label className="inline-flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={obsForm.visibleToGuardian}
                    onChange={(e) =>
                      setObsForm({
                        ...obsForm,
                        visibleToGuardian: e.target.checked,
                      })
                    }
                  />
                  {t.community.visibleGuardian}
                </label>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-700 hover:bg-blue-800 text-white px-4 py-2 font-semibold cursor-pointer"
                >
                  {t.controls.save}
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {observations.map((o) => (
              <div
                key={o.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      {o.studentName}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {o.studentCode}
                    </span>
                    {o.courseLabel && (
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px]">
                        {o.courseLabel}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-300 px-2.5 py-0.5 text-[11px] font-semibold">
                      {t.community.obsCategories[o.category]}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      {o.visibleToGuardian ? (
                        <Eye className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-amber-600" />
                      )}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {o.content}
                </p>
                <p className="text-[11px] text-slate-400">
                  {o.authorName} · {new Date(o.createdAt).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
