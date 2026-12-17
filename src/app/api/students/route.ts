import { NextRequest } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  courseGroups,
  enrollments,
  guardianStudents,
  programs,
  studentProfiles,
  users,
} from "@/db/schema";
import { createStudentSchema } from "@/lib/academic/schemas";
import { handleApiError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { formatHundredths, toHundredths } from "@/lib/academic/calculations";
import { hashPassword } from "@/lib/security/password";
import { sanitizeOptionalText, sanitizeText } from "@/lib/security/sanitize";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request);
    if ("response" in auth) return auth.response;
    const { user } = auth;
    const db = getDb();

    const search = (request.nextUrl.searchParams.get("q") ?? "")
      .trim()
      .toLowerCase();
    const statusFilter = request.nextUrl.searchParams.get("status") ?? "";

    let allowedIds: string[] | null = null;
    if (user.role === "student") {
      allowedIds = user.studentProfileId ? [user.studentProfileId] : [];
    } else if (user.role === "guardian") {
      const links = await db
        .select({ studentProfileId: guardianStudents.studentProfileId })
        .from(guardianStudents)
        .where(eq(guardianStudents.guardianUserId, user.id));
      allowedIds = links.map((l) => l.studentProfileId);
    } else if (user.role === "teacher") {
      const teacherEnrollments = await db
        .select({ studentProfileId: enrollments.studentProfileId })
        .from(enrollments)
        .innerJoin(courseGroups, eq(enrollments.groupId, courseGroups.id))
        .where(eq(courseGroups.teacherUserId, user.id));
      allowedIds = Array.from(
        new Set(teacherEnrollments.map((e) => e.studentProfileId))
      );
    }

    if (allowedIds !== null && allowedIds.length === 0) {
      return jsonOk({ students: [] });
    }

    const baseQuery = db
      .select({
        id: studentProfiles.id,
        userId: users.id,
        fullName: users.fullName,
        email: users.email,
        studentCode: studentProfiles.studentCode,
        documentType: studentProfiles.documentType,
        documentNumber: studentProfiles.documentNumber,
        birthDate: studentProfiles.birthDate,
        phone: studentProfiles.phone,
        address: studentProfiles.address,
        emergencyContactName: studentProfiles.emergencyContactName,
        emergencyContactPhone: studentProfiles.emergencyContactPhone,
        programId: studentProfiles.programId,
        programCode: programs.code,
        programName: programs.name,
        academicStatus: studentProfiles.academicStatus,
        tuitionStatus: studentProfiles.tuitionStatus,
        scholarshipPercent: studentProfiles.scholarshipPercent,
        createdAt: studentProfiles.createdAt,
      })
      .from(studentProfiles)
      .innerJoin(users, eq(studentProfiles.userId, users.id))
      .innerJoin(programs, eq(studentProfiles.programId, programs.id));

    const rows =
      allowedIds !== null
        ? await baseQuery
            .where(inArray(studentProfiles.id, allowedIds))
            .orderBy(desc(studentProfiles.createdAt))
        : await baseQuery.orderBy(desc(studentProfiles.createdAt));

    // Minimize PII exposure for teachers (only academic fields)
    const filtered = rows
      .filter((s) => {
        if (statusFilter && s.academicStatus !== statusFilter) return false;
        if (!search) return true;
        return (
          s.fullName.toLowerCase().includes(search) ||
          s.studentCode.toLowerCase().includes(search) ||
          s.documentNumber.toLowerCase().includes(search) ||
          s.email.toLowerCase().includes(search)
        );
      })
      .map((s) => {
        if (user.role === "teacher") {
          return {
            ...s,
            address: undefined,
            tuitionStatus: undefined,
            scholarshipPercent: undefined,
            documentNumber: `***${s.documentNumber.slice(-4)}`,
          };
        }
        return s;
      });

    return jsonOk({ students: filtered });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request, ["admin", "coordinator"]);
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const parsed = createStudentSchema.parse(body);
    const db = getDb();

    const passwordHash = await hashPassword(parsed.password);

    const created = await db.transaction(async (tx) => {
      const [newUser] = await tx
        .insert(users)
        .values({
          email: parsed.email.toLowerCase(),
          passwordHash,
          fullName: sanitizeText(parsed.fullName, 150),
          role: "student",
          locale: "es",
        })
        .returning({
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          role: users.role,
        });

      const [newProfile] = await tx
        .insert(studentProfiles)
        .values({
          userId: newUser.id,
          studentCode: sanitizeText(parsed.studentCode, 32).toUpperCase(),
          documentType: parsed.documentType,
          documentNumber: sanitizeText(parsed.documentNumber, 40),
          birthDate: parsed.birthDate,
          phone: sanitizeOptionalText(parsed.phone, 32),
          address: sanitizeOptionalText(parsed.address, 200),
          emergencyContactName: sanitizeOptionalText(
            parsed.emergencyContactName,
            120
          ),
          emergencyContactPhone: sanitizeOptionalText(
            parsed.emergencyContactPhone,
            32
          ),
          programId: parsed.programId,
          academicStatus: parsed.academicStatus,
          tuitionStatus: parsed.tuitionStatus,
          scholarshipPercent: formatHundredths(
            toHundredths(parsed.scholarshipPercent)
          ),
        })
        .returning();

      return { user: newUser, profile: newProfile };
    });

    return jsonOk({ student: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
