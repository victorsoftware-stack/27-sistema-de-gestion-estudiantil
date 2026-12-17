import { NextRequest } from "next/server";
import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { getDb } from "@/db";
import {
  academicPeriods,
  assessmentItems,
  attendanceRecords,
  courseGroups,
  courses,
  enrollments,
  grades,
  schedules,
  studentProfiles,
  users,
} from "@/db/schema";
import { summarizeAttendance } from "@/lib/academic/calculations";
import { handleApiError, jsonError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { canManageGroup } from "@/lib/security/session";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth(request, [
      "admin",
      "coordinator",
      "teacher",
    ]);
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const allowed = await canManageGroup(auth.user, id);
    if (!allowed) {
      return jsonError(
        "FORBIDDEN",
        "You can only access rosters and gradebooks for your assigned groups.",
        403
      );
    }

    const db = getDb();
    const [group] = await db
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
        courseId: courses.id,
        courseCode: courses.code,
        courseName: courses.name,
        credits: courses.credits,
        teacherUserId: users.id,
        teacherName: users.fullName,
      })
      .from(courseGroups)
      .innerJoin(academicPeriods, eq(courseGroups.periodId, academicPeriods.id))
      .innerJoin(courses, eq(courseGroups.courseId, courses.id))
      .innerJoin(users, eq(courseGroups.teacherUserId, users.id))
      .where(eq(courseGroups.id, id))
      .limit(1);

    if (!group) {
      return jsonError("NOT_FOUND", "Course group not found.", 404);
    }

    const [slotList, itemList, roster] = await Promise.all([
      db.select().from(schedules).where(eq(schedules.groupId, id)),
      db
        .select()
        .from(assessmentItems)
        .where(eq(assessmentItems.groupId, id))
        .orderBy(asc(assessmentItems.dueDate)),
      db
        .select({
          enrollmentId: enrollments.id,
          studentProfileId: studentProfiles.id,
          studentCode: studentProfiles.studentCode,
          studentName: users.fullName,
          email: users.email,
          status: enrollments.status,
          finalGrade: enrollments.finalGrade,
          approvalStatus: enrollments.approvalStatus,
        })
        .from(enrollments)
        .innerJoin(
          studentProfiles,
          eq(enrollments.studentProfileId, studentProfiles.id)
        )
        .innerJoin(users, eq(studentProfiles.userId, users.id))
        .where(
          and(eq(enrollments.groupId, id), ne(enrollments.status, "dropped"))
        )
        .orderBy(asc(users.fullName)),
    ]);

    const enrollmentIds = roster.map((r) => r.enrollmentId);
    const [gradeList, attList] =
      enrollmentIds.length > 0
        ? await Promise.all([
            db
              .select()
              .from(grades)
              .where(inArray(grades.enrollmentId, enrollmentIds)),
            db
              .select()
              .from(attendanceRecords)
              .where(inArray(attendanceRecords.enrollmentId, enrollmentIds)),
          ])
        : [[], []];

    const gradesByEnrollment = new Map<
      string,
      Record<string, { score: string; feedback: string }>
    >();
    for (const g of gradeList) {
      const map = gradesByEnrollment.get(g.enrollmentId) ?? {};
      map[g.assessmentItemId] = { score: g.score, feedback: g.feedback };
      gradesByEnrollment.set(g.enrollmentId, map);
    }

    const attByEnrollment = new Map<
      string,
      Array<"present" | "absent" | "late" | "excused">
    >();
    for (const a of attList) {
      const arr = attByEnrollment.get(a.enrollmentId) ?? [];
      arr.push(a.status);
      attByEnrollment.set(a.enrollmentId, arr);
    }

    const totalWeight = itemList
      .reduce((acc, i) => acc + Number(i.weightPercent), 0)
      .toFixed(2);

    return jsonOk({
      group: {
        ...group,
        schedules: slotList,
        totalWeight,
      },
      assessments: itemList,
      roster: roster.map((r) => ({
        ...r,
        grades: gradesByEnrollment.get(r.enrollmentId) ?? {},
        attendanceSummary: summarizeAttendance(
          attByEnrollment.get(r.enrollmentId) ?? []
        ),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
