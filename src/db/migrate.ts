import { config } from "dotenv";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import path from "node:path";

config({ path: ".env.local" });
config({ path: ".env" });

async function runMigrations() {
  const connectionString =
    process.env.DIRECT_URL ??
    process.env.DATABASE_URL_UNPOOLED ??
    process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DIRECT_URL or DATABASE_URL must be set to run migrations");
  }

  const useSsl =
    connectionString.includes("sslmode=require") ||
    connectionString.includes("neon.tech");

  const pool = new Pool({
    connectionString,
    max: 2,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });

  try {
    const db = drizzle(pool);
    await migrate(db, {
      migrationsFolder: path.resolve(process.cwd(), "drizzle"),
    });
    console.log("Database migrations applied successfully.");
  } finally {
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
