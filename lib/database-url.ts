/**
 * Railway exposes `DATABASE_PUBLIC_URL` for connections from outside their network
 * (e.g. Vercel, your laptop). `DATABASE_URL` may point at a `.railway.internal` host.
 * Other hosts (Neon, etc.) usually only set `DATABASE_URL`.
 */
export function getDatabaseUrl(): string | undefined {
  return process.env.DATABASE_PUBLIC_URL ?? process.env.DATABASE_URL;
}
