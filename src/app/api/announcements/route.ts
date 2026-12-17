import { NextRequest } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  announcements,
  courseGroups,
  courses,
  enrollments,
  guardianStudents,
  users,
} from "@/db/schema";
import { createAnnouncementSchema } from "@/lib/academic/schemas";
import { handleApiError, jsonError, jsonOk, requireApiAuth } from "@/lib/api/http";
import { sanitizeText } from "@/lib/security/sanitize";
import { canManageGroup } from "@/lib/security/session";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireApiAuth(request);
    if ("response" in auth) return auth.response;
    const { user } = auth;
    const db = getDb();

    let visibleGroupIds: Set<string> | null = null;
    if (user.role === "teacher") {
      const gs = await db
        .select({ id: courseGroups.id })
        .from(courseGroups)
        .where(eq(courseGroups.teacherUserId, user.id));
      visibleGroupIds = new Set(gs.map((g) => g.id));
    } else if (user.role === "student" && user.studentProfileId) {
      const es = await db
        .select({ groupId: enrollments.groupId })
        .from(enrollments)
        .where(eq(enrollments.studentProfileId, user.studentProfileId));
      visibleGroupIds = new Set(es.map((e) => e.groupId));
    } else if (user.role === "guardian") {
      const links = await db
        .select({ studentProfileId: guardianStudents.studentProfileId })
        .from(guardianStudents)
        .where(eq(guardianStudents.guardianUserId, user.id));
      const ids = links.map((l) => l.studentProfileId);
      const es =
        ids.length > 0
          ? await db
              .select({ groupId: enrollments.groupId })
              .from(enrollments)
              .where(inArray(enrollments.studentProfileId, ids))
          : [];
      visibleGroupIds = new Set(es.map((e) => e.groupId));
    }

    const rows = await db
      .select({
        id: announcements.id,
        title: announcements.title,
        content: announcements.content,
        scope: announcements.scope,
        groupId: announcements.groupId,
        pinned: announcements.pinned,
        createdAt: announcements.createdAt,
        authorName: users.fullName,
        authorRole: users.role,
      })
      .from(announcements)
      .innerJoin(users, eq(announcements.authorUserId, users.id))
      .orderBy(desc(announcements.pinned), desc(announcements.createdAt))
      .limit(50);

    const gIds = Array.from(
      new Set(rows.map((r) => r.groupId).filter((id): id is string => Boolean(id)))
    );
    const groupList =
      gIds.length > 0
        ? await db
            .select({
              id: courseGroups.id,
              groupCode: courseGroups.groupCode,
              courseCode: courses.code,
              courseName: courses.name,
            })
            .from(courseGroups)
            .innerJoin(courses, eq(courseGroups.courseId, courses.id))
            .where(inArray(courseGroups.id, gIds))
        : [];
    const groupMap = new Map(groupList.map((g) => [g.id, g]));

    const visible = rows
      .filter((r) => {
        if (r.scope === "institutional") return true;
        if (visibleGroupIds === null) return true;
        return Boolean(r.groupId && visibleGroupIds.has(r.groupId));
      })
      .map((r) => {
        const g = r.groupId ? groupMap.get(r.groupId) : undefined;
        return {
          ...r,
          groupLabel: g ? `${g.courseCode} - ${g.groupCode}` : null,
        };
      });

    return jsonOk({ announcements: visible });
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
    const parsed = createAnnouncementSchema.parse(body);

    if (parsed.scope === "institutional" && auth.user.role === "teacher") {
      return jsonError(
        "FORBIDDEN",
        "Teachers can only publish group-scoped announcements.",
        403
      );
    }

    if (parsed.scope === "group") {
      if (!parsed.groupId) {
        return jsonError(
          "GROUP_REQUIRED",
          "groupId is required for group announcements.",
          400
        );
      }
      const allowed = await canManageGroup(auth.user, parsed.groupId);
      if (!allowed) {
        return jsonError(
          "FORBIDDEN",
          "You can only publish announcements to your assigned groups.",
          403
        );
      }
    }

    const db = getDb();
    const [created] = await db
      .insert(announcements)
      .values({
        title: sanitizeText(parsed.title, 160),
        content: sanitizeText(parsed.content, 2500),
        scope: parsed.scope,
        groupId: parsed.scope === "group" ? (parsed.groupId ?? null) : null,
        authorUserId: auth.user.id,
        pinned: parsed.pinned,
      })
      .returning();

    return jsonOk({ announcement: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
