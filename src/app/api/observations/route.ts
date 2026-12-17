import { NextRequest } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  courseGroups,
  courses,
  guardianStudents,
  observations,
  studentProfiles,
  users,
} from "@/db/schema";
import { createObservationSchema } from "@/lib/academic/schemas";
import { handleApiError, jsonError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { sanitizeText } from "@/lib/security/sanitize";
import { canAccessStudentProfile, canManageGroup } from "@/lib/security/session";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request);
    if ("response" in auth) return auth.response;
    const { user } = auth;
    const db = getDb();

    const studentIdFilter = request.nextUrl.searchParams.get("studentProfileId");

    if (studentIdFilter) {
      const allowed = await canAccessStudentProfile(user, studentIdFilter);
      if (!allowed) {
        return jsonError("FORBIDDEN", "Not allowed to view these observations.", 403);
      }
    }

    let allowedStudentIds: string[] | null = null;
    if (user.role === "student") {
      allowedStudentIds = user.studentProfileId ? [user.studentProfileId] : [];
    } else if (user.role === "guardian") {
      const links = await db
        .select({ studentProfileId: guardianStudents.studentProfileId })
        .from(guardianStudents)
        .where(eq(guardianStudents.guardianUserId, user.id));
      allowedStudentIds = links.map((l) => l.studentProfileId);
    }

    if (allowedStudentIds !== null && allowedStudentIds.length === 0) {
      return jsonOk({ observations: [] });
    }

    const rows = await db
      .select({
        id: observations.id,
        studentProfileId: observations.studentProfileId,
        studentCode: studentProfiles.studentCode,
        category: observations.category,
        content: observations.content,
        visibleToGuardian: observations.visibleToGuardian,
        createdAt: observations.createdAt,
        authorName: users.fullName,
        authorId: observations.authorUserId,
        groupId: observations.groupId,
      })
      .from(observations)
      .innerJoin(
        studentProfiles,
        eq(observations.studentProfileId, studentProfiles.id)
      )
      .innerJoin(users, eq(observations.authorUserId, users.id))
      .orderBy(desc(observations.createdAt))
      .limit(100);

    // Fetch student names and group course names cleanly
    const spIds = Array.from(new Set(rows.map((r) => r.studentProfileId)));
    const studentUsers =
      spIds.length > 0
        ? await db
            .select({
              id: studentProfiles.id,
              fullName: users.fullName,
            })
            .from(studentProfiles)
            .innerJoin(users, eq(studentProfiles.userId, users.id))
            .where(inArray(studentProfiles.id, spIds))
        : [];
    const studentNameMap = new Map(studentUsers.map((s) => [s.id, s.fullName]));

    const gIds = Array.from(
      new Set(rows.map((r) => r.groupId).filter((g): g is string => Boolean(g)))
    );
    const groupMeta =
      gIds.length > 0
        ? await db
            .select({
              id: courseGroups.id,
              courseCode: courses.code,
              groupCode: courseGroups.groupCode,
              teacherUserId: courseGroups.teacherUserId,
            })
            .from(courseGroups)
            .innerJoin(courses, eq(courseGroups.courseId, courses.id))
            .where(inArray(courseGroups.id, gIds))
        : [];
    const groupMap = new Map(groupMeta.map((g) => [g.id, g]));

    const filtered = rows
      .filter((r) => {
        if (studentIdFilter && r.studentProfileId !== studentIdFilter) {
          return false;
        }
        if (allowedStudentIds !== null) {
          if (!allowedStudentIds.includes(r.studentProfileId)) return false;
        }
        if (user.role === "guardian" && !r.visibleToGuardian) {
          return false;
        }
        if (user.role === "teacher") {
          const g = r.groupId ? groupMap.get(r.groupId) : undefined;
          return r.authorId === user.id || g?.teacherUserId === user.id;
        }
        return true;
      })
      .map((r) => {
        const g = r.groupId ? groupMap.get(r.groupId) : undefined;
        return {
          ...r,
          studentName: studentNameMap.get(r.studentProfileId) ?? "",
          courseLabel: g ? `${g.courseCode} (${g.groupCode})` : null,
        };
      });

    return jsonOk({ observations: filtered });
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
    const parsed = createObservationSchema.parse(body);

    const canSeeStudent = await canAccessStudentProfile(
      auth.user,
      parsed.studentProfileId
    );
    if (!canSeeStudent) {
      return jsonError(
        "FORBIDDEN",
        "You can only add observations for students in your scope.",
        403
      );
    }

    if (parsed.groupId && auth.user.role === "teacher") {
      const ownsGroup = await canManageGroup(auth.user, parsed.groupId);
      if (!ownsGroup) {
        return jsonError(
          "FORBIDDEN",
          "You can only link observations to your own assigned groups.",
          403
        );
      }
    }

    const db = getDb();
    const [created] = await db
      .insert(observations)
      .values({
        studentProfileId: parsed.studentProfileId,
        authorUserId: auth.user.id,
        groupId: parsed.groupId ?? null,
        category: parsed.category,
        content: sanitizeText(parsed.content, 1500),
        visibleToGuardian: parsed.visibleToGuardian,
      })
      .returning();

    return jsonOk({ observation: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
