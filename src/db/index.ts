
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool, types } from "pg";

// Keep PostgreSQL DATE values as YYYY-MM-DD strings.
// This prevents timezone-related date shifts.
types.setTypeParser(1082, (value) => value);

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not defined.");
}

const globalForDb = globalThis as typeof globalThis & {
  __hirayaPostgresPool?: Pool;
};

export const pool =
  globalForDb.__hirayaPostgresPool ??
  new Pool({
    connectionString: databaseUrl,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    ssl: databaseUrl.includes("localhost")
      ? undefined
      : { rejectUnauthorized: false },
  });

globalForDb.__hirayaPostgresPool = pool;

pool.on("error", (error) =>
  console.error("[PostgreSQL Pool Error]", error)
);

export const db = drizzle({ client: pool });
