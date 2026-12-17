import { config } from "dotenv";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb, closeDb } from "@/db";
import {
  academicPeriods,
  assessmentItems,
  courseGroups,
  courses,
  enrollments,
  gradeAuditLogs,
  programs,
  schedules,
  studentProfiles,
  users,
} from "@/db/schema";
import { seedDatabase } from "@/db/seed";
import {
  closeAcademicPeriod,
  createAssessmentItem,
  DomainError,
  enrollStudentInGroup,
  recordAttendanceBatch,
  upsertGradeWithAudit,
} from "@/lib/academic/service";

config({ path: ".env.local" });
config({ path: ".env" });

const hasDatabase = Boolean(process.env.DATABASE_URL ?? process.env.DIRECT_URL);

describe.skipIf(!hasDatabase)(
  "Academic Domain Integration Tests (PostgreSQL)",
  () => {
    let testPeriodId = "";
    let testGroupId = "";
    let teacherGarciaId = "";
    let teacherMendozaId = "";
    let adminId = "";
    let sofiaProfileId = "";
    let mateoProfileId = "";
    let danielProfileId = "";
    let courseMathId = "";
    let courseWebSecId = "";

    beforeAll(async () => {
      const db = getDb();
      await seedDatabase(db);

      const [admin] = await db
        .select()
        .from(users)
        .where(eq(users.email, "admin@aulanova.edu"));
      const [garcia] = await db
        .select()
        .from(users)
        .where(eq(users.email, "docente.garcia@aulanova.edu"));
      const [mendoza] = await db
        .select()
        .from(users)
        .where(eq(users.email, "docente.mendoza@aulanova.edu"));
      const [sofia] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.studentCode, "EST-2026-001"));
      const [mateo] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.studentCode, "EST-2026-002"));
      const [daniel] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.studentCode, "EST-2026-004"));
      const [mathCourse] = await db
        .select()
        .from(courses)
        .where(eq(courses.code, "MAT-101"));
      const [webSecCourse] = await db
        .select()
        .from(courses)
        .where(eq(courses.code, "SW-305"));

      adminId = admin.id;
      teacherGarciaId = garcia.id;
      teacherMendozaId = mendoza.id;
      sofiaProfileId = sofia.id;
      mateoProfileId = mateo.id;
      danielProfileId = daniel.id;
      courseMathId = mathCourse.id;
      courseWebSecId = webSecCourse.id;

      // Create an isolated test academic period
      const code = `TEST-${Date.now().toString().slice(-6)}`;
      const [period] = await db
        .insert(academicPeriods)
        .values({
          code,
          name: `Periodo Integración ${code}`,
          startDate: "2027-01-10",
          endDate: "2027-05-30",
          enrollmentOpen: true,
          status: "active",
        })
        .returning();
      testPeriodId = period.id;

      // Group with capacity = 1 to verify concurrency locking
      const [group] = await db
        .insert(courseGroups)
        .values({
          periodId: testPeriodId,
          courseId: courseMathId,
          teacherUserId: teacherGarciaId,
          groupCode: "INT-1",
          classroom: "Lab Test-01",
          maxCapacity: 1,
          status: "open",
        })
        .returning();
      testGroupId = group.id;

      await db.insert(schedules).values({
        groupId: testGroupId,
        dayOfWeek: 6,
        startTime: "08:00",
        endTime: "10:00",
        classroom: "Lab Test-01",
      });
    });

    afterAll(async () => {
      if (testPeriodId) {
        const db = getDb();
        // Clean up test groups, enrollments, assessments, and test period
        const groups = await db
          .select({ id: courseGroups.id })
          .from(courseGroups)
          .where(eq(courseGroups.periodId, testPeriodId));
        for (const g of groups) {
          await db.delete(enrollments).where(eq(enrollments.groupId, g.id));
          await db.delete(courseGroups).where(eq(courseGroups.id, g.id));
        }
        await db
          .delete(academicPeriods)
          .where(eq(academicPeriods.id, testPeriodId));
      }
      await closeDb();
    });

    it("prevents over-enrollment under concurrent transactions using row locks", async () => {
      const db = getDb();
      const actor = { id: adminId, role: "admin" as const };

      const results = await Promise.allSettled([
        enrollStudentInGroup(db, {
          studentProfileId: sofiaProfileId,
          groupId: testGroupId,
          actor,
        }),
        enrollStudentInGroup(db, {
          studentProfileId: mateoProfileId,
          groupId: testGroupId,
          actor,
        }),
      ]);

      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");

      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      const err = (rejected[0] as PromiseRejectedResult).reason as DomainError;
      expect(err.code).toBe("GROUP_CAPACITY_FULL");
    });

    it("rejects enrollment when required prerequisite course has not been passed", async () => {
      const db = getDb();
      // Create group for SW-305 (requires DS-102 which Daniel has NOT passed)
      const [secGroup] = await db
        .insert(courseGroups)
        .values({
          periodId: testPeriodId,
          courseId: courseWebSecId,
          teacherUserId: teacherMendozaId,
          groupCode: "INT-SEC",
          classroom: "Lab Test-02",
          maxCapacity: 10,
          status: "open",
        })
        .returning();

      await expect(
        enrollStudentInGroup(db, {
          studentProfileId: danielProfileId,
          groupId: secGroup.id,
          actor: { id: adminId, role: "admin" },
        })
      ).rejects.toMatchObject({ code: "PREREQUISITE_NOT_MET" });
    });

    it("enforces <= 100% assessment weights, calculates server-side averages, audits grade edits, and blocks cross-teacher IDOR", async () => {
      const db = getDb();
      const [enr] = await db
        .select()
        .from(enrollments)
        .where(eq(enrollments.groupId, testGroupId))
        .limit(1);
      expect(enr).toBeTruthy();

      const item1 = await createAssessmentItem(db, {
        groupId: testGroupId,
        title: "Parcial Integración",
        category: "exam",
        weightPercent: 60,
        dueDate: "2027-03-01",
        actor: { id: teacherGarciaId, role: "teacher" },
      });
      expect(item1.totalWeight).toBe("60.00");

      // Exceeding 100% must fail
      await expect(
        createAssessmentItem(db, {
          groupId: testGroupId,
          title: "Actividad Excedida",
          category: "project",
          weightPercent: 50,
          dueDate: "2027-04-01",
          actor: { id: teacherGarciaId, role: "teacher" },
        })
      ).rejects.toMatchObject({ code: "WEIGHT_EXCEEDS_100" });

      const item2 = await createAssessmentItem(db, {
        groupId: testGroupId,
        title: "Proyecto Final",
        category: "project",
        weightPercent: 40,
        dueDate: "2027-04-15",
        actor: { id: teacherGarciaId, role: "teacher" },
      });
      expect(item2.totalWeight).toBe("100.00");

      // Cross-teacher IDOR: Teacher Mendoza cannot grade Teacher Garcia's group
      await expect(
        upsertGradeWithAudit(db, {
          enrollmentId: enr.id,
          assessmentItemId: item1.item.id,
          score: 5.0,
          reason: "Intento no autorizado",
          actor: { id: teacherMendozaId, role: "teacher" },
        })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      // Authorized teacher records grades: 3.50 (60%) and 4.50 (40%) => 3.90
      await upsertGradeWithAudit(db, {
        enrollmentId: enr.id,
        assessmentItemId: item1.item.id,
        score: 3.0,
        reason: "Calificación inicial",
        actor: { id: teacherGarciaId, role: "teacher" },
      });

      await upsertGradeWithAudit(db, {
        enrollmentId: enr.id,
        assessmentItemId: item1.item.id,
        score: 3.5,
        reason: "Revisión de parcial",
        actor: { id: teacherGarciaId, role: "teacher" },
      });

      const finalResult = await upsertGradeWithAudit(db, {
        enrollmentId: enr.id,
        assessmentItemId: item2.item.id,
        score: 4.5,
        reason: "Entrega final",
        actor: { id: teacherGarciaId, role: "teacher" },
      });

      expect(finalResult.calculation.average).toBe("3.90");
      expect(finalResult.enrollment.finalGrade).toBe("3.90");
      expect(finalResult.enrollment.approvalStatus).toBe("passed");

      // Verify immutable audit log entries
      const logs = await db
        .select()
        .from(gradeAuditLogs)
        .where(eq(gradeAuditLogs.enrollmentId, enr.id));
      expect(logs.length).toBeGreaterThanOrEqual(3);
      expect(
        logs.some((l) => l.previousScore === "3.00" && l.newScore === "3.50")
      ).toBe(true);

      // Attendance batch & alert threshold
      await recordAttendanceBatch(db, {
        groupId: testGroupId,
        sessionDate: "2027-02-01",
        entries: [{ enrollmentId: enr.id, status: "absent", notes: "Falta 1" }],
        actor: { id: teacherGarciaId, role: "teacher" },
      });
      const attRes = await recordAttendanceBatch(db, {
        groupId: testGroupId,
        sessionDate: "2027-02-08",
        entries: [{ enrollmentId: enr.id, status: "absent", notes: "Falta 2" }],
        actor: { id: teacherGarciaId, role: "teacher" },
      });
      expect(attRes.summaries[0].hasAlert).toBe(true);

      // Closing period locks grades
      const closed = await closeAcademicPeriod(db, {
        periodId: testPeriodId,
        actor: { id: adminId, role: "admin" },
      });
      expect(closed.status).toBe("closed");

      await expect(
        upsertGradeWithAudit(db, {
          enrollmentId: enr.id,
          assessmentItemId: item1.item.id,
          score: 5.0,
          reason: "Intento tras cierre",
          actor: { id: teacherGarciaId, role: "teacher" },
        })
      ).rejects.toMatchObject({ code: "PERIOD_CLOSED" });

      // Ensure programs table is reachable
      const progCount = await db.select().from(programs);
      expect(progCount.length).toBeGreaterThanOrEqual(2);
    });
  }
);
