import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { DomainError } from "@/lib/academic/service";
import { verifyCsrfOrigin } from "@/lib/security/csrf";
import { getSessionUser, type AuthUser } from "@/lib/security/session";
import type { UserRole } from "@/db/schema";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export function jsonError(
  code: string,
  message: string,
  status = 400,
  details?: unknown
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    {
      status,
      headers: { "Cache-Control": "no-store" },
    }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof DomainError) {
    return jsonError(err.code, err.message, err.statusCode);
  }
  if (err instanceof ZodError) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid input data.",
      400,
      err.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
    );
  }

  // PostgreSQL unique violation / FK violation
  const pgCode =
    typeof err === "object" && err !== null && "code" in err
      ? String((err as { code?: unknown }).code)
      : undefined;

  if (pgCode === "23505") {
    return jsonError(
      "DUPLICATE_RECORD",
      "A record with these unique details already exists.",
      409
    );
  }
  if (pgCode === "23503") {
    return jsonError(
      "FOREIGN_KEY_VIOLATION",
      "Referenced resource does not exist.",
      400
    );
  }

  console.error("Unhandled API error:", err);
  return jsonError("INTERNAL_ERROR", "An unexpected server error occurred.", 500);
}

export async function requireApiAuth(
  request: NextRequest,
  allowedRoles?: UserRole[]
): Promise<{ user: AuthUser } | { response: NextResponse }> {
  if (!verifyCsrfOrigin(request)) {
    return {
      response: jsonError("CSRF_INVALID_ORIGIN", "Invalid request origin.", 403),
    };
  }

  const user = await getSessionUser();
  if (!user) {
    return {
      response: jsonError("UNAUTHORIZED", "Authentication required.", 401),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      response: jsonError(
        "FORBIDDEN",
        "You do not have permission to perform this action.",
        403
      ),
    };
  }

  return { user };
}
