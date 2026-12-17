import { NextRequest } from "next/server";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { courses, programs, users } from "@/db/schema";
import { createCourseSchema } from "@/lib/academic/schemas";
import { handleApiError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { sanitizeOptionalText, sanitizeText } from "@/lib/security/sanitize";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request);
    if ("response" in auth) return auth.response;

    const db = getDb();
    const [programList, courseList, teacherList] = await Promise.all([
      db.select().from(programs).orderBy(asc(programs.code)),
      db
        .select({
          id: courses.id,
          code: courses.code,
          name: courses.name,
          description: courses.description,
          credits: courses.credits,
          programId: courses.programId,
          programName: programs.name,
          programCode: programs.code,
          prerequisiteCourseId: courses.prerequisiteCourseId,
        })
        .from(courses)
        .innerJoin(programs, eq(courses.programId, programs.id))
        .orderBy(asc(courses.code)),
      db
        .select({
          id: users.id,
          fullName: users.fullName,
          email: users.email,
        })
        .from(users)
        .where(eq(users.role, "teacher"))
        .orderBy(asc(users.fullName)),
    ]);

    const courseById = new Map(courseList.map((c) => [c.id, c]));
    const enrichedCourses = courseList.map((c) => ({
      ...c,
      prerequisiteCode: c.prerequisiteCourseId
        ? (courseById.get(c.prerequisiteCourseId)?.code ?? null)
        : null,
      prerequisiteName: c.prerequisiteCourseId
        ? (courseById.get(c.prerequisiteCourseId)?.name ?? null)
        : null,
    }));

    return jsonOk({
      programs: programList,
      courses: enrichedCourses,
      teachers: teacherList,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request, ["admin", "coordinator"]);
    if ("response" in auth) return auth.response;

    const body = await request.json();
    const parsed = createCourseSchema.parse(body);

    const db = getDb();
    const [created] = await db
      .insert(courses)
      .values({
        programId: parsed.programId,
        code: sanitizeText(parsed.code, 32).toUpperCase(),
        name: sanitizeText(parsed.name, 140),
        description: sanitizeOptionalText(parsed.description, 600),
        credits: parsed.credits,
        prerequisiteCourseId: parsed.prerequisiteCourseId ?? null,
      })
      .returning();

    return jsonOk({ course: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
