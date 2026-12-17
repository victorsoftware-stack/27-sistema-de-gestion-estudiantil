import { and, eq, inArray, ne, sql } from "drizzle-orm";
import type { AppDatabase } from "@/db";
import {
  academicPeriods,
  assessmentItems,
  attendanceRecords,
  courseGroups,
  courses,
  enrollments,
  gradeAuditLogs,
  grades,
  schedules,
  studentProfiles,
  type AssessmentCategory,
  type AttendanceStatus,
  type UserRole,
} from "@/db/schema";
import {
  calculateWeightedAverage,
  formatHundredths,
  hasTimeOverlap,
  summarizeAttendance,
  toHundredths,
  validateTotalWeight,
  type TimeSlot,
} from "./calculations";
import { sanitizeOptionalText, sanitizeText } from "@/lib/security/sanitize";

export class DomainError extends Error {
  statusCode: number;
  code: string;

  constructor(code: string, message: string, statusCode = 400) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface ActorContext {
  id: string;
  role: UserRole;
  studentProfileId?: string | null;
}

export async function checkGroupScheduleConflicts(
  db: AppDatabase,
  params: {
    periodId: string;
    teacherUserId: string;
    proposedSlots: Array<TimeSlot & { classroom: string }>;
    excludeGroupId?: string;
  }
): Promise<void> {
  // Validate internal overlaps among proposed slots
  for (let i = 0; i < params.proposedSlots.length; i++) {
    for (let j = i + 1; j < params.proposedSlots.length; j++) {
      if (hasTimeOverlap(params.proposedSlots[i], params.proposedSlots[j])) {
        throw new DomainError(
          "SCHEDULE_INTERNAL_OVERLAP",
          "The proposed schedule slots overlap with each other.",
          409
        );
      }
    }
  }

  const existing = await db
    .select({
      groupId: courseGroups.id,
      groupCode: courseGroups.groupCode,
      teacherUserId: courseGroups.teacherUserId,
      dayOfWeek: schedules.dayOfWeek,
      startTime: schedules.startTime,
      endTime: schedules.endTime,
      classroom: schedules.classroom,
    })
    .from(schedules)
    .innerJoin(courseGroups, eq(schedules.groupId, courseGroups.id))
    .where(
      params.excludeGroupId
        ? and(
            eq(courseGroups.periodId, params.periodId),
            ne(courseGroups.id, params.excludeGroupId)
          )
        : eq(courseGroups.periodId, params.periodId)
    );

  for (const proposed of params.proposedSlots) {
    for (const ex of existing) {
      if (!hasTimeOverlap(proposed, ex)) continue;

      if (ex.teacherUserId === params.teacherUserId) {
        throw new DomainError(
          "TEACHER_SCHEDULE_CONFLICT",
          `Teacher already has a class scheduled on day ${ex.dayOfWeek} (${ex.startTime}-${ex.endTime}).`,
          409
        );
      }

      if (
        ex.classroom.trim().toLowerCase() ===
        proposed.classroom.trim().toLowerCase()
      ) {
        throw new DomainError(
          "CLASSROOM_SCHEDULE_CONFLICT",
          `Classroom ${ex.classroom} is already occupied on day ${ex.dayOfWeek} (${ex.startTime}-${ex.endTime}).`,
          409
        );
      }
    }
  }
}

export async function enrollStudentInGroup(
  db: AppDatabase,
  params: {
    studentProfileId: string;
    groupId: string;
    actor: ActorContext;
  }
) {
  if (
    params.actor.role === "student" &&
    params.actor.studentProfileId !== params.studentProfileId
  ) {
    throw new DomainError(
      "FORBIDDEN",
      "Students can only enroll themselves.",
      403
    );
  }
  if (
    params.actor.role !== "admin" &&
    params.actor.role !== "coordinator" &&
    params.actor.role !== "student"
  ) {
    throw new DomainError(
      "FORBIDDEN",
      "You do not have permission to create enrollments.",
      403
    );
  }

  return db.transaction(async (tx) => {
    // Lock group row to prevent race-condition over-enrollment
    const lockedGroupRows = await tx.execute<{
      id: string;
      period_id: string;
      course_id: string;
      max_capacity: number;
      status: string;
    }>(
      sql`SELECT id, period_id, course_id, max_capacity, status FROM course_groups WHERE id = ${params.groupId} FOR UPDATE`
    );

    const groupRow = lockedGroupRows.rows[0];
    if (!groupRow) {
      throw new DomainError("GROUP_NOT_FOUND", "Course group not found.", 404);
    }

    if (groupRow.status !== "open") {
      throw new DomainError("GROUP_CLOSED", "Course group is closed.", 409);
    }

    const [period] = await tx
      .select()
      .from(academicPeriods)
      .where(eq(academicPeriods.id, groupRow.period_id))
      .limit(1);

    if (!period || period.status !== "active") {
      throw new DomainError(
        "PERIOD_CLOSED",
        "Enrollments are only allowed in active academic periods.",
        409
      );
    }

    if (params.actor.role === "student" && !period.enrollmentOpen) {
      throw new DomainError(
        "SELF_ENROLLMENT_CLOSED",
        "Self-enrollment is currently closed for this period.",
        403
      );
    }

    const [student] = await tx
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.id, params.studentProfileId))
      .limit(1);

    if (!student) {
      throw new DomainError("STUDENT_NOT_FOUND", "Student profile not found.", 404);
    }

    if (student.academicStatus !== "active") {
      throw new DomainError(
        "STUDENT_INACTIVE",
        "Only active students can be enrolled in courses.",
        409
      );
    }

    // Check duplicate enrollment in same group
    const dup = await tx
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.studentProfileId, params.studentProfileId),
          eq(enrollments.groupId, params.groupId)
        )
      )
      .limit(1);

    if (dup.length > 0) {
      throw new DomainError(
        "ALREADY_ENROLLED",
        "Student is already enrolled in this group.",
        409
      );
    }

    // Check prerequisite course completion
    const [course] = await tx
      .select()
      .from(courses)
      .where(eq(courses.id, groupRow.course_id))
      .limit(1);

    if (course?.prerequisiteCourseId) {
      const passedPrereq = await tx
        .select({ id: enrollments.id })
        .from(enrollments)
        .innerJoin(courseGroups, eq(enrollments.groupId, courseGroups.id))
        .where(
          and(
            eq(enrollments.studentProfileId, params.studentProfileId),
            eq(courseGroups.courseId, course.prerequisiteCourseId),
            eq(enrollments.approvalStatus, "passed")
          )
        )
        .limit(1);

      if (passedPrereq.length === 0) {
        throw new DomainError(
          "PREREQUISITE_NOT_MET",
          "Student has not passed the required prerequisite course.",
          409
        );
      }
    }

    // Check capacity under lock
    const activeEnrolledRows = await tx
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.groupId, params.groupId),
          ne(enrollments.status, "dropped")
        )
      );

    if (activeEnrolledRows.length >= groupRow.max_capacity) {
      throw new DomainError(
        "GROUP_CAPACITY_FULL",
        "Course group has reached its maximum capacity.",
        409
      );
    }

    // Check student schedule conflict within the same period
    const targetSlots = await tx
      .select({
        dayOfWeek: schedules.dayOfWeek,
        startTime: schedules.startTime,
        endTime: schedules.endTime,
      })
      .from(schedules)
      .where(eq(schedules.groupId, params.groupId));

    if (targetSlots.length > 0) {
      const studentPeriodSlots = await tx
        .select({
          dayOfWeek: schedules.dayOfWeek,
          startTime: schedules.startTime,
          endTime: schedules.endTime,
        })
        .from(enrollments)
        .innerJoin(courseGroups, eq(enrollments.groupId, courseGroups.id))
        .innerJoin(schedules, eq(schedules.groupId, courseGroups.id))
        .where(
          and(
            eq(enrollments.studentProfileId, params.studentProfileId),
            eq(courseGroups.periodId, groupRow.period_id),
            eq(enrollments.status, "enrolled")
          )
        );

      for (const targetSlot of targetSlots) {
        for (const currentSlot of studentPeriodSlots) {
          if (hasTimeOverlap(targetSlot, currentSlot)) {
            throw new DomainError(
              "STUDENT_SCHEDULE_CONFLICT",
              "This group overlaps with another course in the student's schedule.",
              409
            );
          }
        }
      }
    }

    const [created] = await tx
      .insert(enrollments)
      .values({
        studentProfileId: params.studentProfileId,
        groupId: params.groupId,
        status: "enrolled",
        approvalStatus: "in_progress",
      })
      .returning();

    return created;
  });
}

export async function createAssessmentItem(
  db: AppDatabase,
  params: {
    groupId: string;
    title: string;
    category: AssessmentCategory;
    weightPercent: number;
    dueDate: string;
    actor: ActorContext;
  }
) {
  return db.transaction(async (tx) => {
    const lockedRows = await tx.execute<{
      id: string;
      teacher_user_id: string;
      period_id: string;
      status: string;
    }>(
      sql`SELECT id, teacher_user_id, period_id, status FROM course_groups WHERE id = ${params.groupId} FOR UPDATE`
    );
    const group = lockedRows.rows[0];
    if (!group) {
      throw new DomainError("GROUP_NOT_FOUND", "Course group not found.", 404);
    }

    if (
      params.actor.role !== "admin" &&
      params.actor.role !== "coordinator" &&
      !(params.actor.role === "teacher" && group.teacher_user_id === params.actor.id)
    ) {
      throw new DomainError(
        "FORBIDDEN",
        "You can only configure assessments for your assigned groups.",
        403
      );
    }

    const [period] = await tx
      .select()
      .from(academicPeriods)
      .where(eq(academicPeriods.id, group.period_id))
      .limit(1);

    if (!period || period.status === "closed") {
      throw new DomainError(
        "PERIOD_CLOSED",
        "Cannot modify assessments in a closed academic period.",
        409
      );
    }

    const existingItems = await tx
      .select({ weightPercent: assessmentItems.weightPercent })
      .from(assessmentItems)
      .where(eq(assessmentItems.groupId, params.groupId));

    const weightCheck = validateTotalWeight(
      existingItems.map((i) => i.weightPercent),
      params.weightPercent
    );

    if (!weightCheck.valid) {
      throw new DomainError(
        "WEIGHT_EXCEEDS_100",
        `Total assessment weights cannot exceed 100%. Proposed total: ${weightCheck.totalWeight}%.`,
        400
      );
    }

    const [created] = await tx
      .insert(assessmentItems)
      .values({
        groupId: params.groupId,
        title: sanitizeText(params.title, 140),
        category: params.category,
        weightPercent: formatHundredths(toHundredths(params.weightPercent)),
        maxScore: "5.00",
        dueDate: params.dueDate,
      })
      .returning();

    return { item: created, totalWeight: weightCheck.totalWeight };
  });
}

export async function upsertGradeWithAudit(
  db: AppDatabase,
  params: {
    enrollmentId: string;
    assessmentItemId: string;
    score: number;
    feedback?: string;
    reason?: string;
    actor: ActorContext;
  }
) {
  if (params.score < 0 || params.score > 5) {
    throw new DomainError(
      "INVALID_SCORE_RANGE",
      "Grade score must be between 0.00 and 5.00.",
      400
    );
  }

  return db.transaction(async (tx) => {
    const [enrollment] = await tx
      .select({
        id: enrollments.id,
        groupId: enrollments.groupId,
        teacherUserId: courseGroups.teacherUserId,
        periodId: courseGroups.periodId,
        periodStatus: academicPeriods.status,
      })
      .from(enrollments)
      .innerJoin(courseGroups, eq(enrollments.groupId, courseGroups.id))
      .innerJoin(academicPeriods, eq(courseGroups.periodId, academicPeriods.id))
      .where(eq(enrollments.id, params.enrollmentId))
      .limit(1);

    if (!enrollment) {
      throw new DomainError("ENROLLMENT_NOT_FOUND", "Enrollment not found.", 404);
    }

    if (enrollment.periodStatus === "closed") {
      throw new DomainError(
        "PERIOD_CLOSED",
        "Cannot record or modify grades in a closed academic period.",
        409
      );
    }

    if (
      params.actor.role !== "admin" &&
      params.actor.role !== "coordinator" &&
      !(
        params.actor.role === "teacher" &&
        enrollment.teacherUserId === params.actor.id
      )
    ) {
      throw new DomainError(
        "FORBIDDEN",
        "Teachers can only grade enrollments in their own groups.",
        403
      );
    }

    const [item] = await tx
      .select()
      .from(assessmentItems)
      .where(
        and(
          eq(assessmentItems.id, params.assessmentItemId),
          eq(assessmentItems.groupId, enrollment.groupId)
        )
      )
      .limit(1);

    if (!item) {
      throw new DomainError(
        "ASSESSMENT_NOT_IN_GROUP",
        "Assessment item does not belong to this course group.",
        400
      );
    }

    const formattedScore = formatHundredths(toHundredths(params.score));
    const cleanFeedback = sanitizeOptionalText(params.feedback, 500);
    const cleanReason = sanitizeText(
      params.reason || "Actualización de calificación",
      240
    );

    const existing = await tx
      .select()
      .from(grades)
      .where(
        and(
          eq(grades.enrollmentId, params.enrollmentId),
          eq(grades.assessmentItemId, params.assessmentItemId)
        )
      )
      .limit(1);

    let savedGrade;
    let previousScore: string | null = null;

    if (existing.length > 0) {
      previousScore = existing[0].score;
      const [updated] = await tx
        .update(grades)
        .set({
          score: formattedScore,
          feedback: cleanFeedback,
          gradedByUserId: params.actor.id,
          updatedAt: new Date(),
        })
        .where(eq(grades.id, existing[0].id))
        .returning();
      savedGrade = updated;
    } else {
      const [inserted] = await tx
        .insert(grades)
        .values({
          enrollmentId: params.enrollmentId,
          assessmentItemId: params.assessmentItemId,
          score: formattedScore,
          feedback: cleanFeedback,
          gradedByUserId: params.actor.id,
        })
        .returning();
      savedGrade = inserted;
    }

    // Write immutable audit trail entry
    await tx.insert(gradeAuditLogs).values({
      gradeId: savedGrade.id,
      enrollmentId: params.enrollmentId,
      assessmentItemId: params.assessmentItemId,
      previousScore,
      newScore: formattedScore,
      reason: cleanReason,
      changedByUserId: params.actor.id,
    });

    // Server-side authoritative weighted average calculation
    const allGrades = await tx
      .select({
        score: grades.score,
        weightPercent: assessmentItems.weightPercent,
      })
      .from(grades)
      .innerJoin(
        assessmentItems,
        eq(grades.assessmentItemId, assessmentItems.id)
      )
      .where(eq(grades.enrollmentId, params.enrollmentId));

    const calc = calculateWeightedAverage(allGrades);

    const [updatedEnrollment] = await tx
      .update(enrollments)
      .set({
        finalGrade: calc.average,
        approvalStatus: calc.approvalStatus,
      })
      .where(eq(enrollments.id, params.enrollmentId))
      .returning();

    return {
      grade: savedGrade,
      enrollment: updatedEnrollment,
      calculation: calc,
    };
  });
}

export async function recordAttendanceBatch(
  db: AppDatabase,
  params: {
    groupId: string;
    sessionDate: string;
    entries: Array<{
      enrollmentId: string;
      status: AttendanceStatus;
      notes?: string;
    }>;
    actor: ActorContext;
  }
) {
  return db.transaction(async (tx) => {
    const [group] = await tx
      .select({
        id: courseGroups.id,
        teacherUserId: courseGroups.teacherUserId,
        periodStatus: academicPeriods.status,
      })
      .from(courseGroups)
      .innerJoin(academicPeriods, eq(courseGroups.periodId, academicPeriods.id))
      .where(eq(courseGroups.id, params.groupId))
      .limit(1);

    if (!group) {
      throw new DomainError("GROUP_NOT_FOUND", "Course group not found.", 404);
    }

    if (group.periodStatus === "closed") {
      throw new DomainError(
        "PERIOD_CLOSED",
        "Cannot record attendance in a closed academic period.",
        409
      );
    }

    if (
      params.actor.role !== "admin" &&
      params.actor.role !== "coordinator" &&
      !(
        params.actor.role === "teacher" &&
        group.teacherUserId === params.actor.id
      )
    ) {
      throw new DomainError(
        "FORBIDDEN",
        "Teachers can only record attendance for their own groups.",
        403
      );
    }

    const enrollmentIds = params.entries.map((e) => e.enrollmentId);
    const validEnrollments = await tx
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.groupId, params.groupId),
          inArray(enrollments.id, enrollmentIds)
        )
      );

    const validSet = new Set(validEnrollments.map((e) => e.id));
    for (const entry of params.entries) {
      if (!validSet.has(entry.enrollmentId)) {
        throw new DomainError(
          "INVALID_ENROLLMENT",
          `Enrollment ${entry.enrollmentId} does not belong to this group.`,
          400
        );
      }

      const cleanNotes = sanitizeOptionalText(entry.notes, 240);

      await tx
        .insert(attendanceRecords)
        .values({
          enrollmentId: entry.enrollmentId,
          groupId: params.groupId,
          sessionDate: params.sessionDate,
          status: entry.status,
          notes: cleanNotes,
          recordedByUserId: params.actor.id,
        })
        .onConflictDoUpdate({
          target: [
            attendanceRecords.enrollmentId,
            attendanceRecords.sessionDate,
          ],
          set: {
            status: entry.status,
            notes: cleanNotes,
            recordedByUserId: params.actor.id,
            updatedAt: new Date(),
          },
        });
    }

    // Compute updated attendance summaries and alerts for the affected enrollments
    const allRecords = await tx
      .select({
        enrollmentId: attendanceRecords.enrollmentId,
        status: attendanceRecords.status,
      })
      .from(attendanceRecords)
      .where(inArray(attendanceRecords.enrollmentId, enrollmentIds));

    const byEnrollment = new Map<string, AttendanceStatus[]>();
    for (const r of allRecords) {
      const list = byEnrollment.get(r.enrollmentId) ?? [];
      list.push(r.status);
      byEnrollment.set(r.enrollmentId, list);
    }

    const summaries = enrollmentIds.map((id) => ({
      enrollmentId: id,
      ...summarizeAttendance(byEnrollment.get(id) ?? []),
    }));

    return { savedCount: params.entries.length, summaries };
  });
}

export async function closeAcademicPeriod(
  db: AppDatabase,
  params: { periodId: string; actor: ActorContext }
) {
  if (params.actor.role !== "admin" && params.actor.role !== "coordinator") {
    throw new DomainError(
      "FORBIDDEN",
      "Only administrators or coordinators can close academic periods.",
      403
    );
  }

  return db.transaction(async (tx) => {
    const [period] = await tx
      .select()
      .from(academicPeriods)
      .where(eq(academicPeriods.id, params.periodId))
      .limit(1);

    if (!period) {
      throw new DomainError("PERIOD_NOT_FOUND", "Academic period not found.", 404);
    }

    if (period.status === "closed") {
      throw new DomainError(
        "PERIOD_ALREADY_CLOSED",
        "Academic period is already closed.",
        409
      );
    }

    const periodGroups = await tx
      .select({ id: courseGroups.id })
      .from(courseGroups)
      .where(eq(courseGroups.periodId, params.periodId));

    const groupIds = periodGroups.map((g) => g.id);

    if (groupIds.length > 0) {
      const periodEnrollments = await tx
        .select({ id: enrollments.id })
        .from(enrollments)
        .where(
          and(
            inArray(enrollments.groupId, groupIds),
            eq(enrollments.status, "enrolled")
          )
        );

      for (const enr of periodEnrollments) {
        const enrGrades = await tx
          .select({
            score: grades.score,
            weightPercent: assessmentItems.weightPercent,
          })
          .from(grades)
          .innerJoin(
            assessmentItems,
            eq(grades.assessmentItemId, assessmentItems.id)
          )
          .where(eq(grades.enrollmentId, enr.id));

        const calc = calculateWeightedAverage(enrGrades);
        await tx
          .update(enrollments)
          .set({
            status: "completed",
            finalGrade: calc.average ?? "0.00",
            approvalStatus: calc.average ? calc.approvalStatus : "failed",
          })
          .where(eq(enrollments.id, enr.id));
      }

      await tx
        .update(courseGroups)
        .set({ status: "closed" })
        .where(inArray(courseGroups.id, groupIds));
    }

    const [closedPeriod] = await tx
      .update(academicPeriods)
      .set({ status: "closed", enrollmentOpen: false })
      .where(eq(academicPeriods.id, params.periodId))
      .returning();

    return closedPeriod;
  });
}
