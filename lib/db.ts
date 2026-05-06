import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getDatabaseUrl } from "@/lib/database-url";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  pg?: ReturnType<typeof postgres>;
  db?: ReturnType<typeof drizzle>;
};

/**
 * Any standard Postgres URL works (Railway, Neon, Supabase, local, etc.).
 * `max: 1` is recommended for serverless (Vercel) to avoid connection storms.
 */
export function getDb() {
  const url = getDatabaseUrl();
  if (!url) return null;

  if (!globalForDb.pg) {
    globalForDb.pg = postgres(url, {
      max: 1,
      idle_timeout: 20,
      connect_timeout: 15,
    });
  }
  if (!globalForDb.db) {
    globalForDb.db = drizzle(globalForDb.pg, { schema });
  }
  return globalForDb.db;
}
