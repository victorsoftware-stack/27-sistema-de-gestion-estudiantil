import {
  pgTable,
  pgEnum,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  numeric,
  date,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "admin",
  "coordinator",
  "teacher",
  "student",
  "guardian",
]);

export const periodStatusEnum = pgEnum("period_status", [
  "planned",
  "active",
  "closed",
]);

export const programLevelEnum = pgEnum("program_level", [
  "school",
  "technical",
  "university",
]);

export const academicStatusEnum = pgEnum("academic_status", [
  "active",
  "withdrawn",
  "suspended",
  "graduated",
]);

export const tuitionStatusEnum = pgEnum("tuition_status", [
  "paid",
  "pending",
  "scholarship",
]);

export const groupStatusEnum = pgEnum("group_status", ["open", "closed"]);

export const enrollmentStatusEnum = pgEnum("enrollment_status", [
  "enrolled",
  "dropped",
  "completed",
]);

export const approvalStatusEnum = pgEnum("approval_status", [
  "in_progress",
  "passed",
  "failed",
]);

export const assessmentCategoryEnum = pgEnum("assessment_category", [
  "exam",
  "workshop",
  "project",
  "quiz",
  "participation",
]);

export const attendanceStatusEnum = pgEnum("attendance_status", [
  "present",
  "absent",
  "late",
  "excused",
]);

export const observationCategoryEnum = pgEnum("observation_category", [
  "academic",
  "behavioral",
  "commendation",
  "support",
]);

export const announcementScopeEnum = pgEnum("announcement_scope", [
  "institutional",
  "group",
]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 180 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    fullName: varchar("full_name", { length: 150 }).notNull(),
    role: userRoleEnum("role").notNull(),
    locale: varchar("locale", { length: 5 }).notNull().default("es"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_uidx").on(t.email),
    index("users_role_idx").on(t.role),
  ]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: varchar("ip_address", { length: 64 }),
    userAgent: varchar("user_agent", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_uidx").on(t.tokenHash),
    index("sessions_user_id_idx").on(t.userId),
    index("sessions_expires_at_idx").on(t.expiresAt),
  ]
);

export const academicPeriods = pgTable(
  "academic_periods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    enrollmentOpen: boolean("enrollment_open").notNull().default(true),
    status: periodStatusEnum("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("academic_periods_code_uidx").on(t.code),
    index("academic_periods_status_idx").on(t.status),
  ]
);

export const programs = pgTable(
  "programs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: varchar("code", { length: 32 }).notNull(),
    name: varchar("name", { length: 140 }).notNull(),
    level: programLevelEnum("level").notNull().default("university"),
    description: text("description").notNull().default(""),
    totalCredits: integer("total_credits").notNull().default(120),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("programs_code_uidx").on(t.code)]
);

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "restrict" }),
    code: varchar("code", { length: 32 }).notNull(),
    name: varchar("name", { length: 140 }).notNull(),
    description: text("description").notNull().default(""),
    credits: integer("credits").notNull().default(3),
    prerequisiteCourseId: uuid("prerequisite_course_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("courses_code_uidx").on(t.code),
    index("courses_program_id_idx").on(t.programId),
    index("courses_prereq_idx").on(t.prerequisiteCourseId),
  ]
);

export const studentProfiles = pgTable(
  "student_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentCode: varchar("student_code", { length: 32 }).notNull(),
    documentType: varchar("document_type", { length: 16 })
      .notNull()
      .default("CC"),
    documentNumber: varchar("document_number", { length: 40 }).notNull(),
    birthDate: date("birth_date").notNull(),
    phone: varchar("phone", { length: 32 }).notNull().default(""),
    address: varchar("address", { length: 200 }).notNull().default(""),
    emergencyContactName: varchar("emergency_contact_name", { length: 120 })
      .notNull()
      .default(""),
    emergencyContactPhone: varchar("emergency_contact_phone", { length: 32 })
      .notNull()
      .default(""),
    programId: uuid("program_id")
      .notNull()
      .references(() => programs.id, { onDelete: "restrict" }),
    academicStatus: academicStatusEnum("academic_status")
      .notNull()
      .default("active"),
    tuitionStatus: tuitionStatusEnum("tuition_status")
      .notNull()
      .default("paid"),
    scholarshipPercent: numeric("scholarship_percent", {
      precision: 5,
      scale: 2,
    })
      .notNull()
      .default("0.00"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("student_profiles_user_id_uidx").on(t.userId),
    uniqueIndex("student_profiles_code_uidx").on(t.studentCode),
    uniqueIndex("student_profiles_document_uidx").on(t.documentNumber),
    index("student_profiles_program_idx").on(t.programId),
    index("student_profiles_status_idx").on(t.academicStatus),
  ]
);

export const guardianStudents = pgTable(
  "guardian_students",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    guardianUserId: uuid("guardian_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentProfileId: uuid("student_profile_id")
      .notNull()
      .references(() => studentProfiles.id, { onDelete: "cascade" }),
    relationship: varchar("relationship", { length: 50 })
      .notNull()
      .default("Acudiente"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("guardian_students_pair_uidx").on(
      t.guardianUserId,
      t.studentProfileId
    ),
    index("guardian_students_guardian_idx").on(t.guardianUserId),
    index("guardian_students_student_idx").on(t.studentProfileId),
  ]
);

export const courseGroups = pgTable(
  "course_groups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => academicPeriods.id, { onDelete: "restrict" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    teacherUserId: uuid("teacher_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    groupCode: varchar("group_code", { length: 24 }).notNull(),
    classroom: varchar("classroom", { length: 64 }).notNull(),
    maxCapacity: integer("max_capacity").notNull().default(30),
    status: groupStatusEnum("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("course_groups_period_course_code_uidx").on(
      t.periodId,
      t.courseId,
      t.groupCode
    ),
    index("course_groups_period_idx").on(t.periodId),
    index("course_groups_course_idx").on(t.courseId),
    index("course_groups_teacher_idx").on(t.teacherUserId),
  ]
);

export const schedules = pgTable(
  "schedules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => courseGroups.id, { onDelete: "cascade" }),
    dayOfWeek: integer("day_of_week").notNull(), // 1=Mon .. 6=Sat
    startTime: varchar("start_time", { length: 5 }).notNull(), // HH:MM
    endTime: varchar("end_time", { length: 5 }).notNull(), // HH:MM
    classroom: varchar("classroom", { length: 64 }).notNull(),
  },
  (t) => [
    index("schedules_group_idx").on(t.groupId),
    index("schedules_day_classroom_idx").on(t.dayOfWeek, t.classroom),
  ]
);

export const enrollments = pgTable(
  "enrollments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentProfileId: uuid("student_profile_id")
      .notNull()
      .references(() => studentProfiles.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => courseGroups.id, { onDelete: "restrict" }),
    status: enrollmentStatusEnum("status").notNull().default("enrolled"),
    finalGrade: numeric("final_grade", { precision: 4, scale: 2 }),
    approvalStatus: approvalStatusEnum("approval_status")
      .notNull()
      .default("in_progress"),
    enrolledAt: timestamp("enrolled_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("enrollments_student_group_uidx").on(
      t.studentProfileId,
      t.groupId
    ),
    index("enrollments_student_idx").on(t.studentProfileId),
    index("enrollments_group_idx").on(t.groupId),
  ]
);

export const assessmentItems = pgTable(
  "assessment_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => courseGroups.id, { onDelete: "cascade" }),
    title: varchar("title", { length: 140 }).notNull(),
    category: assessmentCategoryEnum("category").notNull().default("exam"),
    weightPercent: numeric("weight_percent", {
      precision: 5,
      scale: 2,
    }).notNull(),
    maxScore: numeric("max_score", { precision: 4, scale: 2 })
      .notNull()
      .default("5.00"),
    dueDate: date("due_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("assessment_items_group_idx").on(t.groupId),
    index("assessment_items_due_idx").on(t.dueDate),
  ]
);

export const grades = pgTable(
  "grades",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    assessmentItemId: uuid("assessment_item_id")
      .notNull()
      .references(() => assessmentItems.id, { onDelete: "cascade" }),
    score: numeric("score", { precision: 4, scale: 2 }).notNull(),
    feedback: text("feedback").notNull().default(""),
    gradedByUserId: uuid("graded_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("grades_enrollment_item_uidx").on(
      t.enrollmentId,
      t.assessmentItemId
    ),
    index("grades_enrollment_idx").on(t.enrollmentId),
    index("grades_item_idx").on(t.assessmentItemId),
  ]
);

export const gradeAuditLogs = pgTable(
  "grade_audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    gradeId: uuid("grade_id").references(() => grades.id, {
      onDelete: "set null",
    }),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    assessmentItemId: uuid("assessment_item_id")
      .notNull()
      .references(() => assessmentItems.id, { onDelete: "cascade" }),
    previousScore: numeric("previous_score", { precision: 4, scale: 2 }),
    newScore: numeric("new_score", { precision: 4, scale: 2 }).notNull(),
    reason: varchar("reason", { length: 240 }).notNull().default("Actualización"),
    changedByUserId: uuid("changed_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    changedAt: timestamp("changed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("grade_audit_enrollment_idx").on(t.enrollmentId),
    index("grade_audit_changed_at_idx").on(t.changedAt),
  ]
);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    enrollmentId: uuid("enrollment_id")
      .notNull()
      .references(() => enrollments.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => courseGroups.id, { onDelete: "cascade" }),
    sessionDate: date("session_date").notNull(),
    status: attendanceStatusEnum("status").notNull().default("present"),
    notes: varchar("notes", { length: 240 }).notNull().default(""),
    recordedByUserId: uuid("recorded_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("attendance_enrollment_date_uidx").on(
      t.enrollmentId,
      t.sessionDate
    ),
    index("attendance_group_date_idx").on(t.groupId, t.sessionDate),
    index("attendance_enrollment_idx").on(t.enrollmentId),
  ]
);

export const observations = pgTable(
  "observations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentProfileId: uuid("student_profile_id")
      .notNull()
      .references(() => studentProfiles.id, { onDelete: "cascade" }),
    authorUserId: uuid("author_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    groupId: uuid("group_id").references(() => courseGroups.id, {
      onDelete: "set null",
    }),
    category: observationCategoryEnum("category").notNull().default("academic"),
    content: text("content").notNull(),
    visibleToGuardian: boolean("visible_to_guardian").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("observations_student_idx").on(t.studentProfileId),
    index("observations_group_idx").on(t.groupId),
  ]
);

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: varchar("title", { length: 160 }).notNull(),
    content: text("content").notNull(),
    scope: announcementScopeEnum("scope").notNull().default("institutional"),
    groupId: uuid("group_id").references(() => courseGroups.id, {
      onDelete: "cascade",
    }),
    authorUserId: uuid("author_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    pinned: boolean("pinned").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("announcements_scope_idx").on(t.scope),
    index("announcements_group_idx").on(t.groupId),
    index("announcements_created_idx").on(t.createdAt),
  ]
);

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type PeriodStatus = (typeof periodStatusEnum.enumValues)[number];
export type AcademicStatus = (typeof academicStatusEnum.enumValues)[number];
export type TuitionStatus = (typeof tuitionStatusEnum.enumValues)[number];
export type AttendanceStatus = (typeof attendanceStatusEnum.enumValues)[number];
export type AssessmentCategory =
  (typeof assessmentCategoryEnum.enumValues)[number];
export type ObservationCategory =
  (typeof observationCategoryEnum.enumValues)[number];
