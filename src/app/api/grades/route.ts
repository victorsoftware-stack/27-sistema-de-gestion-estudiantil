import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { upsertGradeSchema } from "@/lib/academic/schemas";
import { upsertGradeWithAudit } from "@/lib/academic/service";
import { handleApiError, jsonOk, requireApiAuth } from "@/lib/api/http";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request, [
      "admin",
      "coordinator",
      "teacher",
    ]);
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const parsed = upsertGradeSchema.parse(body);
    const db = getDb();

    const result = await upsertGradeWithAudit(db, {
      enrollmentId: parsed.enrollmentId,
      assessmentItemId: parsed.assessmentItemId,
      score: parsed.score,
      feedback: parsed.feedback,
      reason: parsed.reason,
      actor: auth.user,
    });

    return jsonOk(result, 200);
  } catch (err) {
    return handleApiError(err);
  }
}
