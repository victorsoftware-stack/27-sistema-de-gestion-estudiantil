import { NextRequest } from "next/server";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb } from "@/db";
import {
  academicPeriods,
  announcements,
  assessmentItems,
  attendanceRecords,
  courseGroups,
  courses,
  enrollments,
  gradeAuditLogs,
  guardianStudents,
  studentProfiles,
  users,
} from "@/db/schema";
import { handleApiError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { summarizeAttendance } from "@/lib/academic/calculations";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request);
    if ("response" in auth) return auth.response;
    const { user } = auth;
    const db = getDb();

    const activePeriods = await db
      .select()
      .from(academicPeriods)
      .where(eq(academicPeriods.status, "active"))
      .orderBy(desc(academicPeriods.startDate));
    const currentPeriod = activePeriods[0] ?? null;

    // Determine visible scope by role
    let visibleStudentIds: string[] | null = null; // null = all (admin/coord)
    let visibleGroupIds: string[] | null = null;

    if (user.role === "student") {
      visibleStudentIds = user.studentProfileId ? [user.studentProfileId] : [];
    } else if (user.role === "guardian") {
      const links = await db
        .select({ studentProfileId: guardianStudents.studentProfileId })
        .from(guardianStudents)
        .where(eq(guardianStudents.guardianUserId, user.id));
      visibleStudentIds = links.map((l) => l.studentProfileId);
    } else if (user.role === "teacher") {
      const teacherGroups = await db
        .select({ id: courseGroups.id })
        .from(courseGroups)
        .where(eq(courseGroups.teacherUserId, user.id));
      visibleGroupIds = teacherGroups.map((g) => g.id);
    }

    // Fetch enrollments in scope
    const enrollmentQuery = db
      .select({
        enrollmentId: enrollments.id,
        studentProfileId: enrollments.studentProfileId,
        studentCode: studentProfiles.studentCode,
        studentName: users.fullName,
        groupId: courseGroups.id,
        groupCode: courseGroups.groupCode,
        courseCode: courses.code,
        courseName: courses.name,
        periodId: courseGroups.periodId,
        finalGrade: enrollments.finalGrade,
        approvalStatus: enrollments.approvalStatus,
        status: enrollments.status,
      })
      .from(enrollments)
      .innerJoin(
        studentProfiles,
        eq(enrollments.studentProfileId, studentProfiles.id)
      )
      .innerJoin(users, eq(studentProfiles.userId, users.id))
      .innerJoin(courseGroups, eq(enrollments.groupId, courseGroups.id))
      .innerJoin(courses, eq(courseGroups.courseId, courses.id));

    let scopedEnrollments = [];
    if (visibleStudentIds !== null) {
      scopedEnrollments =
        visibleStudentIds.length > 0
          ? await enrollmentQuery.where(
              and(
                inArray(enrollments.studentProfileId, visibleStudentIds),
                ne(enrollments.status, "dropped")
              )
            )
          : [];
    } else if (visibleGroupIds !== null) {
      scopedEnrollments =
        visibleGroupIds.length > 0
          ? await enrollmentQuery.where(
              and(
                inArray(enrollments.groupId, visibleGroupIds),
                ne(enrollments.status, "dropped")
              )
            )
          : [];
    } else {
      scopedEnrollments = await enrollmentQuery.where(
        ne(enrollments.status, "dropped")
      );
    }

    const activeEnrollments = currentPeriod
      ? scopedEnrollments.filter((e) => e.periodId === currentPeriod.id)
      : scopedEnrollments;

    // Attendance alerts
    const enrollmentIds = activeEnrollments.map((e) => e.enrollmentId);
    const attRows =
      enrollmentIds.length > 0
        ? await db
            .select({
              enrollmentId: attendanceRecords.enrollmentId,
              status: attendanceRecords.status,
            })
            .from(attendanceRecords)
            .where(inArray(attendanceRecords.enrollmentId, enrollmentIds))
        : [];

    const attByEnrollment = new Map<
      string,
      Array<"present" | "absent" | "late" | "excused">
    >();
    for (const row of attRows) {
      const list = attByEnrollment.get(row.enrollmentId) ?? [];
      list.push(row.status);
      attByEnrollment.set(row.enrollmentId, list);
    }

    const attendanceAlerts = activeEnrollments
      .map((e) => {
        const summary = summarizeAttendance(
          attByEnrollment.get(e.enrollmentId) ?? []
        );
        return { ...e, attendance: summary };
      })
      .filter((e) => e.attendance.hasAlert);

    // Average grade across active enrollments
    const graded = activeEnrollments
      .map((e) => (e.finalGrade ? Number(e.finalGrade) : null))
      .filter((n): n is number => n !== null && Number.isFinite(n));
    const overallAverage =
      graded.length > 0
        ? (graded.reduce((a, b) => a + b, 0) / graded.length).toFixed(2)
        : null;

    // Upcoming assessments in scoped groups
    const activeGroupIds = Array.from(
      new Set(
        visibleGroupIds ?? activeEnrollments.map((e) => e.groupId)
      )
    );
    const upcomingAssessments =
      activeGroupIds.length > 0
        ? await db
            .select({
              id: assessmentItems.id,
              title: assessmentItems.title,
              category: assessmentItems.category,
              weightPercent: assessmentItems.weightPercent,
              dueDate: assessmentItems.dueDate,
              groupId: assessmentItems.groupId,
              courseCode: courses.code,
              courseName: courses.name,
              groupCode: courseGroups.groupCode,
            })
            .from(assessmentItems)
            .innerJoin(courseGroups, eq(assessmentItems.groupId, courseGroups.id))
            .innerJoin(courses, eq(courseGroups.courseId, courses.id))
            .where(inArray(assessmentItems.groupId, activeGroupIds))
            .orderBy(assessmentItems.dueDate)
            .limit(8)
        : [];

    // Announcements (institutional + scoped groups)
    const allAnnouncements = await db
      .select({
        id: announcements.id,
        title: announcements.title,
        content: announcements.content,
        scope: announcements.scope,
        groupId: announcements.groupId,
        pinned: announcements.pinned,
        createdAt: announcements.createdAt,
        authorName: users.fullName,
      })
      .from(announcements)
      .innerJoin(users, eq(announcements.authorUserId, users.id))
      .orderBy(desc(announcements.pinned), desc(announcements.createdAt))
      .limit(20);

    const groupIdSet = new Set(activeGroupIds);
    const visibleAnnouncements = allAnnouncements
      .filter(
        (a) =>
          a.scope === "institutional" ||
          user.role === "admin" ||
          user.role === "coordinator" ||
          (a.groupId && groupIdSet.has(a.groupId))
      )
      .slice(0, 6);

    // Recent audit logs (only admin/coordinator/teacher)
    let recentAudits: Array<{
      id: string;
      previousScore: string | null;
      newScore: string;
      reason: string;
      changedAt: Date;
      changedByName: string;
    }> = [];

    if (
      user.role === "admin" ||
      user.role === "coordinator" ||
      user.role === "teacher"
    ) {
      const auditBase = db
        .select({
          id: gradeAuditLogs.id,
          previousScore: gradeAuditLogs.previousScore,
          newScore: gradeAuditLogs.newScore,
          reason: gradeAuditLogs.reason,
          changedAt: gradeAuditLogs.changedAt,
          changedByName: users.fullName,
        })
        .from(gradeAuditLogs)
        .innerJoin(users, eq(gradeAuditLogs.changedByUserId, users.id));

      recentAudits =
        user.role === "teacher"
          ? await auditBase
              .where(eq(gradeAuditLogs.changedByUserId, user.id))
              .orderBy(desc(gradeAuditLogs.changedAt))
              .limit(6)
          : await auditBase
              .orderBy(desc(gradeAuditLogs.changedAt))
              .limit(6);
    }

    const totalStudents =
      visibleStudentIds !== null
        ? visibleStudentIds.length
        : new Set(scopedEnrollments.map((e) => e.studentProfileId)).size ||
          (await db.select({ id: studentProfiles.id }).from(studentProfiles)).length;

    const totalGroups =
      visibleGroupIds !== null
        ? visibleGroupIds.length
        : currentPeriod
          ? (
              await db
                .select({ id: courseGroups.id })
                .from(courseGroups)
                .where(eq(courseGroups.periodId, currentPeriod.id))
            ).length
          : 0;

    return jsonOk({
      currentPeriod,
      metrics: {
        totalStudents,
        activeEnrollments: activeEnrollments.length,
        totalGroups,
        overallAverage,
        attendanceAlertsCount: attendanceAlerts.length,
        passedCount: activeEnrollments.filter((e) => e.approvalStatus === "passed")
          .length,
        failedCount: activeEnrollments.filter((e) => e.approvalStatus === "failed")
          .length,
      },
      attendanceAlerts,
      upcomingAssessments,
      announcements: visibleAnnouncements,
      recentAudits,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
