import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { createAssessmentSchema } from "@/lib/academic/schemas";
import { createAssessmentItem } from "@/lib/academic/service";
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
    const parsed = createAssessmentSchema.parse(body);
    const db = getDb();

    const result = await createAssessmentItem(db, {
      groupId: parsed.groupId,
      title: parsed.title,
      category: parsed.category,
      weightPercent: parsed.weightPercent,
      dueDate: parsed.dueDate,
      actor: auth.user,
    });

    return jsonOk(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
