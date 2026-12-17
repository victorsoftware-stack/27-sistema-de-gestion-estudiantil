import { NextRequest } from "next/server";
import { getDb } from "@/db";
import { closeAcademicPeriod } from "@/lib/academic/service";
import { handleApiError, jsonOk, requireApiAuth } from "@/lib/api/http";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth(request, ["admin", "coordinator"]);
    if ("response" in auth) return auth.response;

    const { id } = await context.params;
    const db = getDb();
    const closed = await closeAcademicPeriod(db, {
      periodId: id,
      actor: auth.user,
    });

    return jsonOk({ period: closed });
  } catch (err) {
    return handleApiError(err);
  }
}
