import { NextRequest } from "next/server";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/http";
import { verifyCsrfOrigin } from "@/lib/security/csrf";
import { destroySession } from "@/lib/security/session";

export async function POST(request: NextRequest) {
  try {
    if (!verifyCsrfOrigin(request)) {
      return jsonError("CSRF_INVALID_ORIGIN", "Invalid request origin.", 403);
    }
    await destroySession();
    return jsonOk({ loggedOut: true });
  } catch (err) {
    return handleApiError(err);
  }
}
