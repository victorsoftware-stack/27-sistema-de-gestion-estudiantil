import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

export type AppDatabase = NodePgDatabase<typeof schema>;

let _pool: Pool | null = null;
let _db: AppDatabase | null = null;

function resolveConnectionString(): string {
  const url = process.env.DATABASE_URL ?? process.env.DIRECT_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Please check your environment variables."
    );
  }
  return url;
}

function shouldUseSsl(connectionString: string): boolean {
  if (
    connectionString.includes("sslmode=require") ||
    connectionString.includes("neon.tech")
  ) {
    return true;
  }
  return false;
}

export function getPool(): Pool {
  if (!_pool) {
    const connectionString = resolveConnectionString();
    _pool = new Pool({
      connectionString,
      max: process.env.NODE_ENV === "production" ? 5 : 10,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
      ssl: shouldUseSsl(connectionString)
        ? { rejectUnauthorized: false }
        : undefined,
    });
  }
  return _pool;
}

export function getDb(): AppDatabase {
  if (!_db) {
    _db = drizzle(getPool(), { schema });
  }
  return _db;
}

export async function closeDb(): Promise<void> {
  if (_pool) {
    await _pool.end();
    _pool = null;
    _db = null;
  }
}
