import { NextRequest } from "next/server";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb } from "@/db";
import {
  academicPeriods,
  courseGroups,
  courses,
  enrollments,
  schedules,
  users,
} from "@/db/schema";
import { createGroupSchema } from "@/lib/academic/schemas";
import { checkGroupScheduleConflicts } from "@/lib/academic/service";
import { handleApiError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { sanitizeText } from "@/lib/security/sanitize";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request);
    if ("response" in auth) return auth.response;
    const { user } = auth;
    const db = getDb();

    const periodFilter = request.nextUrl.searchParams.get("periodId");
    const mineOnly = request.nextUrl.searchParams.get("mine") === "true";

    const rows = await db
      .select({
        id: courseGroups.id,
        groupCode: courseGroups.groupCode,
        classroom: courseGroups.classroom,
        maxCapacity: courseGroups.maxCapacity,
        status: courseGroups.status,
        periodId: academicPeriods.id,
        periodCode: academicPeriods.code,
        periodName: academicPeriods.name,
        periodStatus: academicPeriods.status,
        enrollmentOpen: academicPeriods.enrollmentOpen,
        courseId: courses.id,
        courseCode: courses.code,
        courseName: courses.name,
        credits: courses.credits,
        prerequisiteCourseId: courses.prerequisiteCourseId,
        teacherUserId: users.id,
        teacherName: users.fullName,
      })
      .from(courseGroups)
      .innerJoin(academicPeriods, eq(courseGroups.periodId, academicPeriods.id))
      .innerJoin(courses, eq(courseGroups.courseId, courses.id))
      .innerJoin(users, eq(courseGroups.teacherUserId, users.id))
      .orderBy(desc(academicPeriods.startDate), courses.code, courseGroups.groupCode);

    const filtered = rows.filter((g) => {
      if (periodFilter && g.periodId !== periodFilter) return false;
      if (user.role === "teacher" && mineOnly) {
        return g.teacherUserId === user.id;
      }
      return true;
    });

    const groupIds = filtered.map((g) => g.id);
    const [slotRows, enrRows] =
      groupIds.length > 0
        ? await Promise.all([
            db
              .select()
              .from(schedules)
              .where(inArray(schedules.groupId, groupIds)),
            db
              .select({
                groupId: enrollments.groupId,
                studentProfileId: enrollments.studentProfileId,
                status: enrollments.status,
              })
              .from(enrollments)
              .where(
                and(
                  inArray(enrollments.groupId, groupIds),
                  ne(enrollments.status, "dropped")
                )
              ),
          ])
        : [[], []];

    const slotsByGroup = new Map<string, typeof slotRows>();
    for (const s of slotRows) {
      const arr = slotsByGroup.get(s.groupId) ?? [];
      arr.push(s);
      slotsByGroup.set(s.groupId, arr);
    }

    const countByGroup = new Map<string, number>();
    const studentEnrolledSet = new Set<string>();
    for (const e of enrRows) {
      countByGroup.set(e.groupId, (countByGroup.get(e.groupId) ?? 0) + 1);
      if (
        user.studentProfileId &&
        e.studentProfileId === user.studentProfileId
      ) {
        studentEnrolledSet.add(e.groupId);
      }
    }

    const groups = filtered.map((g) => {
      const enrolledCount = countByGroup.get(g.id) ?? 0;
      return {
        ...g,
        enrolledCount,
        availableSeats: Math.max(0, g.maxCapacity - enrolledCount),
        schedules: slotsByGroup.get(g.id) ?? [],
        isAssignedTeacher:
          user.role === "teacher" && g.teacherUserId === user.id,
        isStudentEnrolled: studentEnrolledSet.has(g.id),
      };
    });

    return jsonOk({ groups });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request, ["admin", "coordinator"]);
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const parsed = createGroupSchema.parse(body);
    const db = getDb();

    await checkGroupScheduleConflicts(db, {
      periodId: parsed.periodId,
      teacherUserId: parsed.teacherUserId,
      proposedSlots: parsed.schedules,
    });

    const created = await db.transaction(async (tx) => {
      const [group] = await tx
        .insert(courseGroups)
        .values({
          periodId: parsed.periodId,
          courseId: parsed.courseId,
          teacherUserId: parsed.teacherUserId,
          groupCode: sanitizeText(parsed.groupCode, 24).toUpperCase(),
          classroom: sanitizeText(parsed.classroom, 64),
          maxCapacity: parsed.maxCapacity,
          status: "open",
        })
        .returning();

      const insertedSchedules = await tx
        .insert(schedules)
        .values(
          parsed.schedules.map((s) => ({
            groupId: group.id,
            dayOfWeek: s.dayOfWeek,
            startTime: s.startTime,
            endTime: s.endTime,
            classroom: sanitizeText(s.classroom, 64),
          }))
        )
        .returning();

      return { ...group, schedules: insertedSchedules };
    });

    return jsonOk({ group: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
