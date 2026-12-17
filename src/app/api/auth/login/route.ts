import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users, studentProfiles } from "@/db/schema";
import { loginSchema } from "@/lib/academic/schemas";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/http";
import { getClientIp, verifyCsrfOrigin } from "@/lib/security/csrf";
import { verifyPassword } from "@/lib/security/password";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSession } from "@/lib/security/session";

export async function POST(request: NextRequest) {
  try {
    if (!verifyCsrfOrigin(request)) {
      return jsonError("CSRF_INVALID_ORIGIN", "Invalid request origin.", 403);
    }

    const ip = getClientIp(request);
    const body = await request.json();
    const parsed = loginSchema.parse(body);
    const emailLower = parsed.email.toLowerCase();

    const rate = checkRateLimit(
      `login:${ip}:${emailLower}`,
      12,
      15 * 60 * 1000
    );
    if (!rate.allowed) {
      return jsonError(
        "RATE_LIMITED",
        `Too many login attempts. Try again in ${rate.retryAfterSeconds}s.`,
        429
      );
    }

    const db = getDb();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, emailLower))
      .limit(1);

    if (!user || !user.active) {
      return jsonError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
    }

    const valid = await verifyPassword(parsed.password, user.passwordHash);
    if (!valid) {
      return jsonError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
    }

    await createSession({
      userId: user.id,
      ipAddress: ip,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });

    let studentProfileId: string | null = null;
    if (user.role === "student") {
      const [prof] = await db
        .select({ id: studentProfiles.id })
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, user.id))
        .limit(1);
      studentProfileId = prof?.id ?? null;
    }

    return jsonOk({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        locale: user.locale,
        studentProfileId,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
