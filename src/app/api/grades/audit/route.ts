import { NextRequest } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  assessmentItems,
  courseGroups,
  courses,
  enrollments,
  gradeAuditLogs,
  studentProfiles,
  users,
} from "@/db/schema";
import { handleApiError, jsonOk, requireApiAuth } from "@/lib/api/http";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request, [
      "admin",
      "coordinator",
      "teacher",
    ]);
    if ("response" in auth) return auth.response;

    const db = getDb();

    const rows = await db
      .select({
        id: gradeAuditLogs.id,
        previousScore: gradeAuditLogs.previousScore,
        newScore: gradeAuditLogs.newScore,
        reason: gradeAuditLogs.reason,
        changedAt: gradeAuditLogs.changedAt,
        changedByName: users.fullName,
        assessmentTitle: assessmentItems.title,
        courseCode: courses.code,
        courseName: courses.name,
        groupCode: courseGroups.groupCode,
        teacherUserId: courseGroups.teacherUserId,
        studentCode: studentProfiles.studentCode,
      })
      .from(gradeAuditLogs)
      .innerJoin(users, eq(gradeAuditLogs.changedByUserId, users.id))
      .innerJoin(
        assessmentItems,
        eq(gradeAuditLogs.assessmentItemId, assessmentItems.id)
      )
      .innerJoin(enrollments, eq(gradeAuditLogs.enrollmentId, enrollments.id))
      .innerJoin(
        studentProfiles,
        eq(enrollments.studentProfileId, studentProfiles.id)
      )
      .innerJoin(courseGroups, eq(enrollments.groupId, courseGroups.id))
      .innerJoin(courses, eq(courseGroups.courseId, courses.id))
      .orderBy(desc(gradeAuditLogs.changedAt))
      .limit(50);

    const visible =
      auth.user.role === "teacher"
        ? rows.filter((r) => r.teacherUserId === auth.user.id)
        : rows;

    return jsonOk({ logs: visible });
  } catch (err) {
    return handleApiError(err);
  }
}
