import { NextRequest } from "next/server";
import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { academicPeriods } from "@/db/schema";
import { createPeriodSchema } from "@/lib/academic/schemas";
import { handleApiError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { sanitizeText } from "@/lib/security/sanitize";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request);
    if ("response" in auth) return auth.response;

    const db = getDb();
    const periods = await db
      .select()
      .from(academicPeriods)
      .orderBy(desc(academicPeriods.startDate));

    return jsonOk({ periods });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request, ["admin", "coordinator"]);
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const parsed = createPeriodSchema.parse(body);

    const db = getDb();
    const [created] = await db
      .insert(academicPeriods)
      .values({
        code: sanitizeText(parsed.code, 32).toUpperCase(),
        name: sanitizeText(parsed.name, 120),
        startDate: parsed.startDate,
        endDate: parsed.endDate,
        enrollmentOpen: parsed.enrollmentOpen,
        status: parsed.status,
      })
      .returning();

    return jsonOk({ period: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
