import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { programs, studentProfiles, users } from "@/db/schema";
import { updateStudentSchema } from "@/lib/academic/schemas";
import { formatHundredths, toHundredths } from "@/lib/academic/calculations";
import { handleApiError, jsonError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { sanitizeOptionalText } from "@/lib/security/sanitize";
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
        "You do not have permission to view this student record.",
        403
      );
    }

    const db = getDb();
    const [student] = await db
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
      })
      .from(studentProfiles)
      .innerJoin(users, eq(studentProfiles.userId, users.id))
      .innerJoin(programs, eq(studentProfiles.programId, programs.id))
      .where(eq(studentProfiles.id, id))
      .limit(1);

    if (!student) {
      return jsonError("NOT_FOUND", "Student profile not found.", 404);
    }

    return jsonOk({ student });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth(request, ["admin", "coordinator"]);
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateStudentSchema.parse(body);

    const db = getDb();
    const updates: Partial<typeof studentProfiles.$inferInsert> = {};

    if (parsed.academicStatus !== undefined) {
      updates.academicStatus = parsed.academicStatus;
    }
    if (parsed.tuitionStatus !== undefined) {
      updates.tuitionStatus = parsed.tuitionStatus;
    }
    if (parsed.scholarshipPercent !== undefined) {
      updates.scholarshipPercent = formatHundredths(
        toHundredths(parsed.scholarshipPercent)
      );
    }
    if (parsed.phone !== undefined) {
      updates.phone = sanitizeOptionalText(parsed.phone, 32);
    }
    if (parsed.address !== undefined) {
      updates.address = sanitizeOptionalText(parsed.address, 200);
    }
    if (parsed.emergencyContactName !== undefined) {
      updates.emergencyContactName = sanitizeOptionalText(
        parsed.emergencyContactName,
        120
      );
    }
    if (parsed.emergencyContactPhone !== undefined) {
      updates.emergencyContactPhone = sanitizeOptionalText(
        parsed.emergencyContactPhone,
        32
      );
    }

    const [updated] = await db
      .update(studentProfiles)
      .set(updates)
      .where(eq(studentProfiles.id, id))
      .returning();

    if (!updated) {
      return jsonError("NOT_FOUND", "Student profile not found.", 404);
    }

    return jsonOk({ student: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
