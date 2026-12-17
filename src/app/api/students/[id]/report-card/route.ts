import { NextRequest } from "next/server";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  academicPeriods,
  assessmentItems,
  attendanceRecords,
  courseGroups,
  courses,
  enrollments,
  grades,
  observations,
  programs,
  studentProfiles,
  users,
} from "@/db/schema";
import {
  calculateWeightedAverage,
  summarizeAttendance,
} from "@/lib/academic/calculations";
import { handleApiError, jsonError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { canAccessStudentProfile } from "@/lib/security/session";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth(request);
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const allowed = await canAccessStudentProfile(auth.user, id);
    if (!allowed) {
      return jsonError(
        "FORBIDDEN",
        "You do not have permission to view this report card.",
        403
      );
    }

    const db = getDb();
    const [student] = await db
      .select({
        id: studentProfiles.id,
        fullName: users.fullName,
        email: users.email,
        studentCode: studentProfiles.studentCode,
        documentType: studentProfiles.documentType,
        documentNumber: studentProfiles.documentNumber,
        programCode: programs.code,
        programName: programs.name,
        programLevel: programs.level,
        academicStatus: studentProfiles.academicStatus,
        tuitionStatus: studentProfiles.tuitionStatus,
        scholarshipPercent: studentProfiles.scholarshipPercent,
      })
      .from(studentProfiles)
      .innerJoin(users, eq(studentProfiles.userId, users.id))
      .innerJoin(programs, eq(studentProfiles.programId, programs.id))
      .where(eq(studentProfiles.id, id))
      .limit(1);

    if (!student) {
      return jsonError("NOT_FOUND", "Student profile not found.", 404);
    }

    const studentEnrollments = await db
      .select({
        enrollmentId: enrollments.id,
        status: enrollments.status,
        finalGrade: enrollments.finalGrade,
        approvalStatus: enrollments.approvalStatus,
        groupId: courseGroups.id,
        groupCode: courseGroups.groupCode,
        classroom: courseGroups.classroom,
        courseCode: courses.code,
        courseName: courses.name,
        credits: courses.credits,
        periodCode: academicPeriods.code,
        periodName: academicPeriods.name,
        periodStatus: academicPeriods.status,
        teacherName: users.fullName,
      })
      .from(enrollments)
      .innerJoin(courseGroups, eq(enrollments.groupId, courseGroups.id))
      .innerJoin(courses, eq(courseGroups.courseId, courses.id))
      .innerJoin(academicPeriods, eq(courseGroups.periodId, academicPeriods.id))
      .innerJoin(users, eq(courseGroups.teacherUserId, users.id))
      .where(eq(enrollments.studentProfileId, id))
      .orderBy(desc(academicPeriods.startDate), courses.code);

    const enrollmentIds = studentEnrollments.map((e) => e.enrollmentId);

    const gradeRows =
      enrollmentIds.length > 0
        ? await db
            .select({
              enrollmentId: grades.enrollmentId,
              score: grades.score,
              feedback: grades.feedback,
              itemTitle: assessmentItems.title,
              category: assessmentItems.category,
              weightPercent: assessmentItems.weightPercent,
              dueDate: assessmentItems.dueDate,
            })
            .from(grades)
            .innerJoin(
              assessmentItems,
              eq(grades.assessmentItemId, assessmentItems.id)
            )
            .where(inArray(grades.enrollmentId, enrollmentIds))
            .orderBy(assessmentItems.dueDate)
        : [];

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

    const courseDetails = studentEnrollments.map((enr) => {
      const enrGrades = gradeRows.filter(
        (g) => g.enrollmentId === enr.enrollmentId
      );
      const calc = calculateWeightedAverage(
        enrGrades.map((g) => ({
          score: g.score,
          weightPercent: g.weightPercent,
        }))
      );
      const enrAtt = attRows
        .filter((a) => a.enrollmentId === enr.enrollmentId)
        .map((a) => a.status);

      return {
        ...enr,
        computedAverage: calc.average ?? enr.finalGrade,
        totalWeightEvaluated: calc.totalWeightEvaluated,
        computedApproval:
          calc.average !== null ? calc.approvalStatus : enr.approvalStatus,
        items: enrGrades,
        attendance: summarizeAttendance(enrAtt),
      };
    });

    // Cumulative credit-weighted GPA
    let totalWeightedPoints = 0;
    let totalCredits = 0;
    for (const c of courseDetails) {
      if (c.computedAverage !== null) {
        totalWeightedPoints += Number(c.computedAverage) * c.credits;
        totalCredits += c.credits;
      }
    }
    const cumulativeGpa =
      totalCredits > 0 ? (totalWeightedPoints / totalCredits).toFixed(2) : null;

    // Observations (guardians only see visibleToGuardian = true)
    const obsRows = await db
      .select({
        id: observations.id,
        category: observations.category,
        content: observations.content,
        visibleToGuardian: observations.visibleToGuardian,
        createdAt: observations.createdAt,
        authorName: users.fullName,
      })
      .from(observations)
      .innerJoin(users, eq(observations.authorUserId, users.id))
      .where(
        auth.user.role === "guardian"
          ? and(
              eq(observations.studentProfileId, id),
              eq(observations.visibleToGuardian, true)
            )
          : eq(observations.studentProfileId, id)
      )
      .orderBy(desc(observations.createdAt))
      .limit(10);

    return jsonOk({
      issuedAt: new Date().toISOString(),
      institution: "AulaNova Instituto Académico",
      student,
      cumulativeGpa,
      totalCreditsEvaluated: totalCredits,
      courses: courseDetails,
      observations: obsRows,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
