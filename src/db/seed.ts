import { config } from "dotenv";
import { eq, and } from "drizzle-orm";
import { getDb, closeDb, type AppDatabase } from "./index";
import {
  users,
  academicPeriods,
  programs,
  courses,
  studentProfiles,
  guardianStudents,
  courseGroups,
  schedules,
  enrollments,
  assessmentItems,
  grades,
  gradeAuditLogs,
  attendanceRecords,
  observations,
  announcements,
} from "./schema";
import { hashPassword } from "../lib/security/password";

config({ path: ".env.local" });
config({ path: ".env" });

export async function seedDatabase(db: AppDatabase) {
  const existingAdmin = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, "admin@aulanova.edu"))
    .limit(1);

  if (existingAdmin.length > 0) {
    console.log("Seed already applied. Skipping duplicate seed.");
    return { seeded: false };
  }

  const [
    adminHash,
    coordHash,
    teacherHash,
    studentHash,
    guardianHash,
  ] = await Promise.all([
    hashPassword("Admin2026!"),
    hashPassword("Coord2026!"),
    hashPassword("Docente2026!"),
    hashPassword("Estud2026!"),
    hashPassword("Acudiente2026!"),
  ]);

  const [
    adminUser,
    coordUser,
    teacherGarcia,
    teacherMendoza,
    studentSofia,
    studentMateo,
    studentValentina,
    studentDaniel,
    guardianRamirez,
  ] = await db
    .insert(users)
    .values([
      {
        email: "admin@aulanova.edu",
        passwordHash: adminHash,
        fullName: "Dra. Elena Morales",
        role: "admin",
        locale: "es",
      },
      {
        email: "coordinador@aulanova.edu",
        passwordHash: coordHash,
        fullName: "Mg. Carlos Herrera",
        role: "coordinator",
        locale: "es",
      },
      {
        email: "docente.garcia@aulanova.edu",
        passwordHash: teacherHash,
        fullName: "Prof. Andrés García",
        role: "teacher",
        locale: "es",
      },
      {
        email: "docente.mendoza@aulanova.edu",
        passwordHash: teacherHash,
        fullName: "Prof. Laura Mendoza",
        role: "teacher",
        locale: "en",
      },
      {
        email: "sofia.ramirez@aulanova.edu",
        passwordHash: studentHash,
        fullName: "Sofía Ramírez López",
        role: "student",
        locale: "es",
      },
      {
        email: "mateo.vargas@aulanova.edu",
        passwordHash: studentHash,
        fullName: "Mateo Vargas Ríos",
        role: "student",
        locale: "es",
      },
      {
        email: "valentina.cruz@aulanova.edu",
        passwordHash: studentHash,
        fullName: "Valentina Cruz Peña",
        role: "student",
        locale: "en",
      },
      {
        email: "daniel.torres@aulanova.edu",
        passwordHash: studentHash,
        fullName: "Daniel Torres Castillo",
        role: "student",
        locale: "es",
      },
      {
        email: "acudiente.ramirez@aulanova.edu",
        passwordHash: guardianHash,
        fullName: "Patricia López de Ramírez",
        role: "guardian",
        locale: "es",
      },
    ])
    .returning();

  const [periodClosed, periodActive] = await db
    .insert(academicPeriods)
    .values([
      {
        code: "2026-1",
        name: "Semestre 2026-I",
        startDate: "2026-02-01",
        endDate: "2026-06-30",
        enrollmentOpen: false,
        status: "closed",
      },
      {
        code: "2026-2",
        name: "Semestre 2026-II",
        startDate: "2026-08-01",
        endDate: "2026-12-18",
        enrollmentOpen: true,
        status: "active",
      },
    ])
    .returning();

  const [progSoft, progData] = await db
    .insert(programs)
    .values([
      {
        code: "ING-SW",
        name: "Ingeniería de Software",
        level: "university",
        description:
          "Programa profesional en arquitectura, desarrollo web seguro y gestión de sistemas.",
        totalCredits: 140,
      },
      {
        code: "TEC-DS",
        name: "Tecnología en Ciencia de Datos",
        level: "technical",
        description:
          "Formación aplicada en estadística, bases de datos PostgreSQL y analítica.",
        totalCredits: 96,
      },
    ])
    .returning();

  const [courseProg1, courseMath1, courseDb1] = await db
    .insert(courses)
    .values([
      {
        programId: progSoft.id,
        code: "SW-101",
        name: "Fundamentos de Programación",
        description: "Lógica algorítmica, estructuras de control y diseño modular.",
        credits: 4,
      },
      {
        programId: progSoft.id,
        code: "MAT-101",
        name: "Cálculo Diferencial",
        description: "Límites, derivadas y modelado matemático aplicado.",
        credits: 4,
      },
      {
        programId: progData.id,
        code: "DS-102",
        name: "Bases de Datos Relacionales",
        description: "Modelado relacional, normalización, SQL y transacciones ACID.",
        credits: 3,
      },
    ])
    .returning();

  const [courseProg2, courseWebSec] = await db
    .insert(courses)
    .values([
      {
        programId: progSoft.id,
        code: "SW-201",
        name: "Estructuras de Datos Avanzadas",
        description: "Árboles, grafos, tablas hash y análisis de complejidad.",
        credits: 4,
        prerequisiteCourseId: courseProg1.id,
      },
      {
        programId: progSoft.id,
        code: "SW-305",
        name: "Seguridad en Aplicaciones Web",
        description: "OWASP Top 10, control de acceso RBAC, criptografía y auditoría.",
        credits: 3,
        prerequisiteCourseId: courseDb1.id,
      },
    ])
    .returning();

  const [profSofia, profMateo, profValentina, profDaniel] = await db
    .insert(studentProfiles)
    .values([
      {
        userId: studentSofia.id,
        studentCode: "EST-2026-001",
        documentType: "CC",
        documentNumber: "1020456781",
        birthDate: "2004-05-14",
        phone: "+57 310 555 0101",
        address: "Calle 72 #14-25, Bogotá",
        emergencyContactName: "Patricia López de Ramírez",
        emergencyContactPhone: "+57 310 555 0199",
        programId: progSoft.id,
        academicStatus: "active",
        tuitionStatus: "scholarship",
        scholarshipPercent: "50.00",
      },
      {
        userId: studentMateo.id,
        studentCode: "EST-2026-002",
        documentType: "TI",
        documentNumber: "1020456782",
        birthDate: "2005-09-22",
        phone: "+57 311 555 0102",
        address: "Carrera 15 #88-10, Bogotá",
        emergencyContactName: "Patricia López de Ramírez",
        emergencyContactPhone: "+57 310 555 0199",
        programId: progSoft.id,
        academicStatus: "active",
        tuitionStatus: "paid",
        scholarshipPercent: "0.00",
      },
      {
        userId: studentValentina.id,
        studentCode: "EST-2026-003",
        documentType: "CC",
        documentNumber: "1020456783",
        birthDate: "2003-11-08",
        phone: "+57 312 555 0103",
        address: "Av. El Dorado #45-12, Bogotá",
        emergencyContactName: "Ricardo Cruz",
        emergencyContactPhone: "+57 312 555 0188",
        programId: progData.id,
        academicStatus: "active",
        tuitionStatus: "paid",
        scholarshipPercent: "25.00",
      },
      {
        userId: studentDaniel.id,
        studentCode: "EST-2026-004",
        documentType: "CC",
        documentNumber: "1020456784",
        birthDate: "2004-02-19",
        phone: "+57 315 555 0104",
        address: "Calle 100 #20-30, Bogotá",
        emergencyContactName: "Marta Castillo",
        emergencyContactPhone: "+57 315 555 0177",
        programId: progSoft.id,
        academicStatus: "active",
        tuitionStatus: "pending",
        scholarshipPercent: "0.00",
      },
    ])
    .returning();

  await db.insert(guardianStudents).values([
    {
      guardianUserId: guardianRamirez.id,
      studentProfileId: profSofia.id,
      relationship: "Madre",
    },
    {
      guardianUserId: guardianRamirez.id,
      studentProfileId: profMateo.id,
      relationship: "Tía / Acudiente",
    },
  ]);

  // Closed period group (for prerequisite satisfaction)
  const [groupPrevProg1, groupPrevDb1] = await db
    .insert(courseGroups)
    .values([
      {
        periodId: periodClosed.id,
        courseId: courseProg1.id,
        teacherUserId: teacherGarcia.id,
        groupCode: "G1",
        classroom: "Lab A-201",
        maxCapacity: 25,
        status: "closed",
      },
      {
        periodId: periodClosed.id,
        courseId: courseDb1.id,
        teacherUserId: teacherMendoza.id,
        groupCode: "G1",
        classroom: "Sala B-104",
        maxCapacity: 25,
        status: "closed",
      },
    ])
    .returning();

  // Active period groups
  const [groupProg2, groupMath1, groupDb1Active, groupWebSec] = await db
    .insert(courseGroups)
    .values([
      {
        periodId: periodActive.id,
        courseId: courseProg2.id,
        teacherUserId: teacherGarcia.id,
        groupCode: "G1",
        classroom: "Lab A-201",
        maxCapacity: 25,
        status: "open",
      },
      {
        periodId: periodActive.id,
        courseId: courseMath1.id,
        teacherUserId: teacherGarcia.id,
        groupCode: "G2",
        classroom: "Aula C-302",
        maxCapacity: 30,
        status: "open",
      },
      {
        periodId: periodActive.id,
        courseId: courseDb1.id,
        teacherUserId: teacherMendoza.id,
        groupCode: "G1",
        classroom: "Sala B-104",
        maxCapacity: 24,
        status: "open",
      },
      {
        periodId: periodActive.id,
        courseId: courseWebSec.id,
        teacherUserId: teacherMendoza.id,
        groupCode: "G1",
        classroom: "Lab Cyber-101",
        maxCapacity: 20,
        status: "open",
      },
    ])
    .returning();

  await db.insert(schedules).values([
    {
      groupId: groupProg2.id,
      dayOfWeek: 1,
      startTime: "08:00",
      endTime: "10:00",
      classroom: "Lab A-201",
    },
    {
      groupId: groupProg2.id,
      dayOfWeek: 3,
      startTime: "08:00",
      endTime: "10:00",
      classroom: "Lab A-201",
    },
    {
      groupId: groupMath1.id,
      dayOfWeek: 2,
      startTime: "10:00",
      endTime: "12:00",
      classroom: "Aula C-302",
    },
    {
      groupId: groupMath1.id,
      dayOfWeek: 4,
      startTime: "10:00",
      endTime: "12:00",
      classroom: "Aula C-302",
    },
    {
      groupId: groupDb1Active.id,
      dayOfWeek: 1,
      startTime: "14:00",
      endTime: "16:00",
      classroom: "Sala B-104",
    },
    {
      groupId: groupDb1Active.id,
      dayOfWeek: 3,
      startTime: "14:00",
      endTime: "16:00",
      classroom: "Sala B-104",
    },
    {
      groupId: groupWebSec.id,
      dayOfWeek: 5,
      startTime: "09:00",
      endTime: "12:00",
      classroom: "Lab Cyber-101",
    },
  ]);

  // Historical completed enrollments (closed period)
  await db.insert(enrollments).values([
    {
      studentProfileId: profSofia.id,
      groupId: groupPrevProg1.id,
      status: "completed",
      finalGrade: "4.65",
      approvalStatus: "passed",
    },
    {
      studentProfileId: profSofia.id,
      groupId: groupPrevDb1.id,
      status: "completed",
      finalGrade: "4.40",
      approvalStatus: "passed",
    },
    {
      studentProfileId: profMateo.id,
      groupId: groupPrevProg1.id,
      status: "completed",
      finalGrade: "3.50",
      approvalStatus: "passed",
    },
  ]);

  // Active enrollments
  const [
    enrSofiaProg2,
    enrSofiaMath1,
    enrSofiaWebSec,
    enrMateoProg2,
    enrMateoDb1,
    enrValDb1,
    enrDanielMath1,
  ] = await db
    .insert(enrollments)
    .values([
      {
        studentProfileId: profSofia.id,
        groupId: groupProg2.id,
        status: "enrolled",
        finalGrade: "4.62",
        approvalStatus: "passed",
      },
      {
        studentProfileId: profSofia.id,
        groupId: groupMath1.id,
        status: "enrolled",
        finalGrade: "4.30",
        approvalStatus: "passed",
      },
      {
        studentProfileId: profSofia.id,
        groupId: groupWebSec.id,
        status: "enrolled",
        finalGrade: "4.80",
        approvalStatus: "passed",
      },
      {
        studentProfileId: profMateo.id,
        groupId: groupProg2.id,
        status: "enrolled",
        finalGrade: "2.85",
        approvalStatus: "failed",
      },
      {
        studentProfileId: profMateo.id,
        groupId: groupDb1Active.id,
        status: "enrolled",
        finalGrade: "3.45",
        approvalStatus: "passed",
      },
      {
        studentProfileId: profValentina.id,
        groupId: groupDb1Active.id,
        status: "enrolled",
        finalGrade: "4.55",
        approvalStatus: "passed",
      },
      {
        studentProfileId: profDaniel.id,
        groupId: groupMath1.id,
        status: "enrolled",
        finalGrade: "3.70",
        approvalStatus: "passed",
      },
    ])
    .returning();

  // Assessment items (exact weights summing 100.00% for Prog2, 70% for Math1, 60% for Db1, 100% for WebSec)
  const [
    itemProg2Exam1,
    itemProg2Workshop,
    itemProg2Project,
    itemMath1Exam1,
    itemMath1Quiz,
    itemDb1Workshop,
    itemDb1Exam,
    itemWebSecAudit,
    itemWebSecExam,
  ] = await db
    .insert(assessmentItems)
    .values([
      {
        groupId: groupProg2.id,
        title: "Parcial 1: Complejidad y Árboles",
        category: "exam",
        weightPercent: "30.00",
        maxScore: "5.00",
        dueDate: "2026-09-18",
      },
      {
        groupId: groupProg2.id,
        title: "Taller Práctico de Grafos",
        category: "workshop",
        weightPercent: "30.00",
        maxScore: "5.00",
        dueDate: "2026-10-20",
      },
      {
        groupId: groupProg2.id,
        title: "Proyecto Final de Estructuras",
        category: "project",
        weightPercent: "40.00",
        maxScore: "5.00",
        dueDate: "2026-11-28",
      },
      {
        groupId: groupMath1.id,
        title: "Examen Parcial de Límites",
        category: "exam",
        weightPercent: "40.00",
        maxScore: "5.00",
        dueDate: "2026-09-25",
      },
      {
        groupId: groupMath1.id,
        title: "Quiz de Derivadas",
        category: "quiz",
        weightPercent: "30.00",
        maxScore: "5.00",
        dueDate: "2026-10-28",
      },
      {
        groupId: groupDb1Active.id,
        title: "Modelado ER y Normalización",
        category: "workshop",
        weightPercent: "30.00",
        maxScore: "5.00",
        dueDate: "2026-09-30",
      },
      {
        groupId: groupDb1Active.id,
        title: "Examen SQL y Transacciones",
        category: "exam",
        weightPercent: "30.00",
        maxScore: "5.00",
        dueDate: "2026-11-05",
      },
      {
        groupId: groupWebSec.id,
        title: "Auditoría OWASP Top 10",
        category: "project",
        weightPercent: "60.00",
        maxScore: "5.00",
        dueDate: "2026-11-12",
      },
      {
        groupId: groupWebSec.id,
        title: "Evaluación Final RBAC & Criptografía",
        category: "exam",
        weightPercent: "40.00",
        maxScore: "5.00",
        dueDate: "2026-12-04",
      },
    ])
    .returning();

  const insertedGrades = await db
    .insert(grades)
    .values([
      // Sofia Prog2: (4.6*30 + 4.4*30 + 4.8*40)/100 = 4.62
      {
        enrollmentId: enrSofiaProg2.id,
        assessmentItemId: itemProg2Exam1.id,
        score: "4.60",
        feedback: "Excelente dominio de árboles AVL.",
        gradedByUserId: teacherGarcia.id,
      },
      {
        enrollmentId: enrSofiaProg2.id,
        assessmentItemId: itemProg2Workshop.id,
        score: "4.40",
        feedback: "Implementación limpia de Dijkstra.",
        gradedByUserId: teacherGarcia.id,
      },
      {
        enrollmentId: enrSofiaProg2.id,
        assessmentItemId: itemProg2Project.id,
        score: "4.80",
        feedback: "Proyecto sobresaliente con pruebas unitarias.",
        gradedByUserId: teacherGarcia.id,
      },
      // Sofia Math1: (4.4*40 + 4.17*30)/70 = 4.30
      {
        enrollmentId: enrSofiaMath1.id,
        assessmentItemId: itemMath1Exam1.id,
        score: "4.40",
        feedback: "Buen procedimiento algebraico.",
        gradedByUserId: teacherGarcia.id,
      },
      {
        enrollmentId: enrSofiaMath1.id,
        assessmentItemId: itemMath1Quiz.id,
        score: "4.17",
        feedback: "Correcto análisis de derivadas implícitas.",
        gradedByUserId: teacherGarcia.id,
      },
      // Sofia WebSec: (4.8*60 + 4.8*40)/100 = 4.80
      {
        enrollmentId: enrSofiaWebSec.id,
        assessmentItemId: itemWebSecAudit.id,
        score: "4.80",
        feedback: "Hallazgos detallados y remediación precisa.",
        gradedByUserId: teacherMendoza.id,
      },
      {
        enrollmentId: enrSofiaWebSec.id,
        assessmentItemId: itemWebSecExam.id,
        score: "4.80",
        feedback: "Excelente diseño de control de acceso.",
        gradedByUserId: teacherMendoza.id,
      },
      // Mateo Prog2: (2.5*30 + 3.0*30 + 3.0*40)/100 = 2.85
      {
        enrollmentId: enrMateoProg2.id,
        assessmentItemId: itemProg2Exam1.id,
        score: "2.50",
        feedback: "Requiere reforzar recursividad y árboles.",
        gradedByUserId: teacherGarcia.id,
      },
      {
        enrollmentId: enrMateoProg2.id,
        assessmentItemId: itemProg2Workshop.id,
        score: "3.00",
        feedback: "Entrega básica funcional.",
        gradedByUserId: teacherGarcia.id,
      },
      {
        enrollmentId: enrMateoProg2.id,
        assessmentItemId: itemProg2Project.id,
        score: "3.00",
        feedback: "Mejoró respecto al primer corte.",
        gradedByUserId: teacherGarcia.id,
      },
      // Mateo Db1
      {
        enrollmentId: enrMateoDb1.id,
        assessmentItemId: itemDb1Workshop.id,
        score: "3.60",
        feedback: "Buen diagrama relacional.",
        gradedByUserId: teacherMendoza.id,
      },
      {
        enrollmentId: enrMateoDb1.id,
        assessmentItemId: itemDb1Exam.id,
        score: "3.30",
        feedback: "Revisar niveles de aislamiento SQL.",
        gradedByUserId: teacherMendoza.id,
      },
      // Valentina Db1
      {
        enrollmentId: enrValDb1.id,
        assessmentItemId: itemDb1Workshop.id,
        score: "4.70",
        feedback: "Normalización impecable hasta 3FN.",
        gradedByUserId: teacherMendoza.id,
      },
      {
        enrollmentId: enrValDb1.id,
        assessmentItemId: itemDb1Exam.id,
        score: "4.40",
        feedback: "Excelente desempeño en consultas complejas.",
        gradedByUserId: teacherMendoza.id,
      },
      // Daniel Math1
      {
        enrollmentId: enrDanielMath1.id,
        assessmentItemId: itemMath1Exam1.id,
        score: "3.70",
        feedback: "Buen avance en teoremas de límites.",
        gradedByUserId: teacherGarcia.id,
      },
    ])
    .returning();

  // Audit log entries
  const firstGrade = insertedGrades[0];
  const mateoGrade = insertedGrades.find(
    (g) =>
      g.enrollmentId === enrMateoProg2.id &&
      g.assessmentItemId === itemProg2Exam1.id
  );

  await db.insert(gradeAuditLogs).values([
    {
      gradeId: firstGrade.id,
      enrollmentId: firstGrade.enrollmentId,
      assessmentItemId: firstGrade.assessmentItemId,
      previousScore: null,
      newScore: "4.60",
      reason: "Registro inicial de calificación",
      changedByUserId: teacherGarcia.id,
    },
    ...(mateoGrade
      ? [
          {
            gradeId: mateoGrade.id,
            enrollmentId: mateoGrade.enrollmentId,
            assessmentItemId: mateoGrade.assessmentItemId,
            previousScore: "2.30",
            newScore: "2.50",
            reason: "Revisión de segundo punto del parcial",
            changedByUserId: teacherGarcia.id,
          },
        ]
      : []),
  ]);

  // Attendance records (Mateo has 3 absences out of 5 = 60% -> triggers automatic alert!)
  const dates = [
    "2026-10-05",
    "2026-10-07",
    "2026-10-12",
    "2026-10-14",
    "2026-10-19",
  ];
  await db.insert(attendanceRecords).values([
    // Sofia Prog2 (100% attendance)
    ...dates.map((d, i) => ({
      enrollmentId: enrSofiaProg2.id,
      groupId: groupProg2.id,
      sessionDate: d,
      status: (i === 3 ? "late" : "present") as "present" | "late",
      notes: i === 3 ? "Llegó 5 minutos tarde" : "",
      recordedByUserId: teacherGarcia.id,
    })),
    // Mateo Prog2 (3 absences -> alert!)
    {
      enrollmentId: enrMateoProg2.id,
      groupId: groupProg2.id,
      sessionDate: dates[0],
      status: "present",
      notes: "",
      recordedByUserId: teacherGarcia.id,
    },
    {
      enrollmentId: enrMateoProg2.id,
      groupId: groupProg2.id,
      sessionDate: dates[1],
      status: "absent",
      notes: "Sin justificación",
      recordedByUserId: teacherGarcia.id,
    },
    {
      enrollmentId: enrMateoProg2.id,
      groupId: groupProg2.id,
      sessionDate: dates[2],
      status: "absent",
      notes: "Inasistencia sin soporte",
      recordedByUserId: teacherGarcia.id,
    },
    {
      enrollmentId: enrMateoProg2.id,
      groupId: groupProg2.id,
      sessionDate: dates[3],
      status: "present",
      notes: "",
      recordedByUserId: teacherGarcia.id,
    },
    {
      enrollmentId: enrMateoProg2.id,
      groupId: groupProg2.id,
      sessionDate: dates[4],
      status: "absent",
      notes: "Se recomienda citación con acudiente",
      recordedByUserId: teacherGarcia.id,
    },
    // Valentina Db1
    {
      enrollmentId: enrValDb1.id,
      groupId: groupDb1Active.id,
      sessionDate: "2026-10-05",
      status: "present",
      notes: "",
      recordedByUserId: teacherMendoza.id,
    },
    {
      enrollmentId: enrValDb1.id,
      groupId: groupDb1Active.id,
      sessionDate: "2026-10-07",
      status: "excused",
      notes: "Incapacidad médica verificada",
      recordedByUserId: teacherMendoza.id,
    },
  ]);

  // Pedagogical observations
  await db.insert(observations).values([
    {
      studentProfileId: profSofia.id,
      authorUserId: teacherGarcia.id,
      groupId: groupProg2.id,
      category: "commendation",
      content:
        "Destacada participación en clase y apoyo constante en tutorías entre pares.",
      visibleToGuardian: true,
    },
    {
      studentProfileId: profMateo.id,
      authorUserId: teacherGarcia.id,
      groupId: groupProg2.id,
      category: "support",
      content:
        "Presenta inasistencias reiteradas y promedio bajo en el segundo corte. Se sugiere plan de tutoría semanal.",
      visibleToGuardian: true,
    },
    {
      studentProfileId: profMateo.id,
      authorUserId: coordUser.id,
      groupId: null,
      category: "academic",
      content:
        "Seguimiento interno de coordinación: verificar entrega de compromiso académico.",
      visibleToGuardian: false,
    },
  ]);

  // Announcements
  await db.insert(announcements).values([
    {
      title: "Apertura de matrículas y calendario de exámenes finales 2026-II",
      content:
        "Recordamos a estudiantes y docentes que el periodo de registro de calificaciones finales cierra el 18 de diciembre. Los boletines oficiales podrán descargarse desde el portal.",
      scope: "institutional",
      groupId: null,
      authorUserId: adminUser.id,
      pinned: true,
    },
    {
      title: "Jornada de tutorías académicas gratuitas",
      content:
        "Todos los miércoles de 16:00 a 18:00 en la Biblioteca Central habrá sesiones de refuerzo en Cálculo y Estructuras de Datos.",
      scope: "institutional",
      groupId: null,
      authorUserId: coordUser.id,
      pinned: false,
    },
    {
      title: "Sustentación del Proyecto Final de Estructuras",
      content:
        "Cada equipo dispondrá de 15 minutos en el Lab A-201 para presentar su solución y pruebas unitarias.",
      scope: "group",
      groupId: groupProg2.id,
      authorUserId: teacherGarcia.id,
      pinned: true,
    },
  ]);

  // Ensure query sanity check
  const check = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, "student"), eq(users.active, true)));

  console.log(`Seed completed successfully (${check.length} active students).`);
  return { seeded: true, students: check.length };
}

const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith("seed.ts") || process.argv[1].endsWith("seed.js"));

if (isDirectRun) {
  const db = getDb();
  seedDatabase(db)
    .then(() => closeDb())
    .catch(async (err) => {
      console.error("Seed error:", err);
      await closeDb();
      process.exit(1);
    });
}
