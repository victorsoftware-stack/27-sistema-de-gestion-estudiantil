import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { jsonError, jsonOk } from "@/lib/api/http";

export async function GET() {
  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return jsonOk({
      status: "ok",
      service: "aulanova-student-management",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Health check failed:", err);
    return jsonError("DB_UNAVAILABLE", "Database connection failed.", 503);
  }
}
