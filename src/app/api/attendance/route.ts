import { NextRequest } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { attendanceRecords } from "@/db/schema";
import { recordAttendanceSchema } from "@/lib/academic/schemas";
import { recordAttendanceBatch } from "@/lib/academic/service";
import { handleApiError, jsonError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { canManageGroup } from "@/lib/security/session";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request, [
      "admin",
      "coordinator",
      "teacher",
    ]);
    if ("response" in auth) return auth.response;

    const groupId = request.nextUrl.searchParams.get("groupId");
    const sessionDate = request.nextUrl.searchParams.get("sessionDate");
    if (!groupId) {
      return jsonError("GROUP_ID_REQUIRED", "groupId query param is required.", 400);
    }

    const allowed = await canManageGroup(auth.user, groupId);
    if (!allowed) {
      return jsonError(
        "FORBIDDEN",
        "You can only inspect attendance for your assigned groups.",
        403
      );
    }

    const db = getDb();
    const records = await db
      .select()
      .from(attendanceRecords)
      .where(
        sessionDate
          ? and(
              eq(attendanceRecords.groupId, groupId),
              eq(attendanceRecords.sessionDate, sessionDate)
            )
          : eq(attendanceRecords.groupId, groupId)
      )
      .orderBy(desc(attendanceRecords.sessionDate));

    return jsonOk({ records });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request, [
      "admin",
      "coordinator",
      "teacher",
    ]);
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const parsed = recordAttendanceSchema.parse(body);
    const db = getDb();

    const result = await recordAttendanceBatch(db, {
      groupId: parsed.groupId,
      sessionDate: parsed.sessionDate,
      entries: parsed.entries,
      actor: auth.user,
    });

    return jsonOk(result, 200);
  } catch (err) {
    return handleApiError(err);
  }
}
