"use client";

import React, { useEffect, useState } from "react";
import { Clock, MapPin, User } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

interface GroupScheduleItem {
  id: string;
  courseCode: string;
  courseName: string;
  groupCode: string;
  teacherName: string;
  periodStatus: string;
  isStudentEnrolled: boolean;
  isAssignedTeacher: boolean;
  schedules: Array<{
    id: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    classroom: string;
  }>;
}

export function ScheduleView() {
  const { user, t } = useApp();
  const [groups, setGroups] = useState<GroupScheduleItem[]>([]);

  useEffect(() => {
    const query = user?.role === "teacher" ? "?mine=true" : "";
    fetch(`/api/groups${query}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        const list = ((json.groups ?? []) as GroupScheduleItem[]).filter(
          (g) => g.periodStatus === "active"
        );
        if (user?.role === "student") {
          setGroups(list.filter((g) => g.isStudentEnrolled));
        } else {
          setGroups(list);
        }
      });
  }, [user?.role]);

  const days = [1, 2, 3, 4, 5, 6];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
          {t.schedule.title}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t.schedule.subtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {days.map((day) => {
          const dayBlocks = groups
            .flatMap((g) =>
              g.schedules
                .filter((s) => s.dayOfWeek === day)
                .map((s) => ({
                  ...s,
                  courseCode: g.courseCode,
                  courseName: g.courseName,
                  groupCode: g.groupCode,
                  teacherName: g.teacherName,
                }))
            )
            .sort((a, b) => a.startTime.localeCompare(b.startTime));

          return (
            <div
              key={day}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 p-4 shadow-xs space-y-3"
            >
              <h3 className="text-sm font-extrabold text-blue-800 dark:text-blue-300 border-b border-slate-100 dark:border-slate-800 pb-2">
                {t.schedule.days[day]}
              </h3>

              {dayBlocks.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  {t.schedule.noClasses}
                </p>
              ) : (
                <div className="space-y-2.5">
                  {dayBlocks.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-xl border-l-4 border-l-blue-600 border border-slate-200 dark:border-slate-700 bg-blue-50/40 dark:bg-blue-950/25 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono font-bold text-blue-700 dark:text-blue-300">
                        <span>
                          {b.courseCode} ({b.groupCode})
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {b.startTime}–{b.endTime}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {b.courseName}
                      </p>
                      <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3" />
                          {b.classroom}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <User className="h-3 w-3" />
                          {b.teacherName}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
