import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import {
  sessions,
  users,
  studentProfiles,
  guardianStudents,
  courseGroups,
  type UserRole,
} from "@/db/schema";

export const SESSION_COOKIE_NAME = "aulanova_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  locale: string;
  studentProfileId?: string | null;
}

export function hashSessionToken(token: string): string {
  const pepper = process.env.SESSION_SECRET ?? "aulanova-dev-session-pepper";
  return createHash("sha256").update(`${token}:${pepper}`).digest("hex");
}

export async function createSession(params: {
  userId: string;
  ipAddress?: string;
  userAgent?: string;
}): Promise<{ token: string; expiresAt: Date }> {
  const db = getDb();
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    userId: params.userId,
    tokenHash,
    expiresAt,
    ipAddress: params.ipAddress?.slice(0, 64) ?? null,
    userAgent: params.userAgent?.slice(0, 255) ?? null,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return { token, expiresAt };
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const db = getDb();
    await db
      .delete(sessions)
      .where(eq(sessions.tokenHash, hashSessionToken(token)));
  }

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const db = getDb();
  const now = new Date();
  const tokenHash = hashSessionToken(token);

  const rows = await db
    .select({
      userId: users.id,
      email: users.email,
      fullName: users.fullName,
      role: users.role,
      locale: users.locale,
      active: users.active,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  const row = rows[0];
  if (!row || !row.active) return null;

  let studentProfileId: string | null = null;
  if (row.role === "student") {
    const prof = await db
      .select({ id: studentProfiles.id })
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, row.userId))
      .limit(1);
    studentProfileId = prof[0]?.id ?? null;
  }

  return {
    id: row.userId,
    email: row.email,
    fullName: row.fullName,
    role: row.role,
    locale: row.locale,
    studentProfileId,
  };
}

export async function canAccessStudentProfile(
  actor: AuthUser,
  studentProfileId: string
): Promise<boolean> {
  if (actor.role === "admin" || actor.role === "coordinator") {
    return true;
  }

  if (actor.role === "student") {
    return actor.studentProfileId === studentProfileId;
  }

  const db = getDb();

  if (actor.role === "guardian") {
    const link = await db
      .select({ id: guardianStudents.id })
      .from(guardianStudents)
      .where(
        and(
          eq(guardianStudents.guardianUserId, actor.id),
          eq(guardianStudents.studentProfileId, studentProfileId)
        )
      )
      .limit(1);
    return link.length > 0;
  }

  if (actor.role === "teacher") {
    // Teachers can only access students enrolled in their own assigned groups
    const { enrollments } = await import("@/db/schema");
    const match = await db
      .select({ id: enrollments.id })
      .from(enrollments)
      .innerJoin(courseGroups, eq(enrollments.groupId, courseGroups.id))
      .where(
        and(
          eq(enrollments.studentProfileId, studentProfileId),
          eq(courseGroups.teacherUserId, actor.id)
        )
      )
      .limit(1);
    return match.length > 0;
  }

  return false;
}

export async function canManageGroup(
  actor: AuthUser,
  groupId: string
): Promise<boolean> {
  if (actor.role === "admin" || actor.role === "coordinator") {
    return true;
  }
  if (actor.role === "teacher") {
    const db = getDb();
    const row = await db
      .select({ id: courseGroups.id })
      .from(courseGroups)
      .where(
        and(
          eq(courseGroups.id, groupId),
          eq(courseGroups.teacherUserId, actor.id)
        )
      )
      .limit(1);
    return row.length > 0;
  }
  return false;
}
