import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { createEnrollmentSchema } from "@/lib/academic/schemas";
import { enrollStudentInGroup } from "@/lib/academic/service";
import { handleApiError, jsonError, jsonOk, requireApiAuth } from "@/lib/api/http";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request, [
      "admin",
      "coordinator",
      "student",
    ]);
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const parsed = createEnrollmentSchema.parse(body);

    const targetStudentId =
      auth.user.role === "student"
        ? auth.user.studentProfileId
        : parsed.studentProfileId;

    if (!targetStudentId) {
      return jsonError(
        "STUDENT_PROFILE_REQUIRED",
        "A valid studentProfileId is required.",
        400
      );
    }

    const db = getDb();
    const enrollment = await enrollStudentInGroup(db, {
      studentProfileId: targetStudentId,
      groupId: parsed.groupId,
      actor: auth.user,
    });

    return jsonOk({ enrollment }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
