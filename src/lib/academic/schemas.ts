import { z } from "zod";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const loginSchema = z.object({
  email: z.string().trim().email().max(180),
  password: z.string().min(6).max(128),
});

export const createStudentSchema = z.object({
  fullName: z.string().trim().min(3).max(150),
  email: z.string().trim().email().max(180),
  password: z.string().min(8).max(128),
  studentCode: z.string().trim().min(3).max(32),
  documentType: z.enum(["CC", "TI", "CE", "PAS"]),
  documentNumber: z.string().trim().min(4).max(40),
  birthDate: z.string().regex(dateRegex),
  phone: z.string().trim().max(32).optional().default(""),
  address: z.string().trim().max(200).optional().default(""),
  emergencyContactName: z.string().trim().max(120).optional().default(""),
  emergencyContactPhone: z.string().trim().max(32).optional().default(""),
  programId: z.string().uuid(),
  academicStatus: z
    .enum(["active", "withdrawn", "suspended", "graduated"])
    .optional()
    .default("active"),
  tuitionStatus: z
    .enum(["paid", "pending", "scholarship"])
    .optional()
    .default("paid"),
  scholarshipPercent: z.coerce.number().min(0).max(100).optional().default(0),
});

export const updateStudentSchema = z.object({
  academicStatus: z
    .enum(["active", "withdrawn", "suspended", "graduated"])
    .optional(),
  tuitionStatus: z.enum(["paid", "pending", "scholarship"]).optional(),
  scholarshipPercent: z.coerce.number().min(0).max(100).optional(),
  phone: z.string().trim().max(32).optional(),
  address: z.string().trim().max(200).optional(),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactPhone: z.string().trim().max(32).optional(),
});

export const createPeriodSchema = z
  .object({
    code: z.string().trim().min(3).max(32),
    name: z.string().trim().min(3).max(120),
    startDate: z.string().regex(dateRegex),
    endDate: z.string().regex(dateRegex),
    enrollmentOpen: z.boolean().optional().default(true),
    status: z.enum(["planned", "active", "closed"]).optional().default("active"),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date",
  });

export const createCourseSchema = z.object({
  programId: z.string().uuid(),
  code: z.string().trim().min(2).max(32),
  name: z.string().trim().min(3).max(140),
  description: z.string().trim().max(600).optional().default(""),
  credits: z.coerce.number().int().min(1).max(12),
  prerequisiteCourseId: z.string().uuid().nullable().optional(),
});

export const scheduleSlotSchema = z
  .object({
    dayOfWeek: z.coerce.number().int().min(1).max(6),
    startTime: z.string().regex(timeRegex),
    endTime: z.string().regex(timeRegex),
    classroom: z.string().trim().min(2).max(64),
  })
  .refine((d) => d.endTime > d.startTime, {
    message: "End time must be after start time",
  });

export const createGroupSchema = z.object({
  periodId: z.string().uuid(),
  courseId: z.string().uuid(),
  teacherUserId: z.string().uuid(),
  groupCode: z.string().trim().min(1).max(24),
  classroom: z.string().trim().min(2).max(64),
  maxCapacity: z.coerce.number().int().min(1).max(200),
  schedules: z.array(scheduleSlotSchema).min(1).max(6),
});

export const createEnrollmentSchema = z.object({
  studentProfileId: z.string().uuid().optional(),
  groupId: z.string().uuid(),
});

export const createAssessmentSchema = z.object({
  groupId: z.string().uuid(),
  title: z.string().trim().min(2).max(140),
  category: z.enum(["exam", "workshop", "project", "quiz", "participation"]),
  weightPercent: z.coerce.number().min(1).max(100),
  dueDate: z.string().regex(dateRegex),
});

export const upsertGradeSchema = z.object({
  enrollmentId: z.string().uuid(),
  assessmentItemId: z.string().uuid(),
  score: z.coerce.number().min(0).max(5),
  feedback: z.string().trim().max(500).optional().default(""),
  reason: z.string().trim().min(2).max(240).optional().default("Registro académico"),
});

export const recordAttendanceSchema = z.object({
  groupId: z.string().uuid(),
  sessionDate: z.string().regex(dateRegex),
  entries: z
    .array(
      z.object({
        enrollmentId: z.string().uuid(),
        status: z.enum(["present", "absent", "late", "excused"]),
        notes: z.string().trim().max(240).optional().default(""),
      })
    )
    .min(1)
    .max(200),
});

export const createObservationSchema = z.object({
  studentProfileId: z.string().uuid(),
  groupId: z.string().uuid().nullable().optional(),
  category: z.enum(["academic", "behavioral", "commendation", "support"]),
  content: z.string().trim().min(5).max(1500),
  visibleToGuardian: z.boolean().optional().default(true),
});

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3).max(160),
  content: z.string().trim().min(5).max(2500),
  scope: z.enum(["institutional", "group"]),
  groupId: z.string().uuid().nullable().optional(),
  pinned: z.boolean().optional().default(false),
});
