import "server-only";
import { withVerifiedPostgresTls } from "@/lib/postgres-connection";

/** PostgreSQL-ready connection configuration. No credentials are bundled here.
 * DATABASE_URL must only be accessed by server-side code.
 */
export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not configured. Copy .env.example to .env and provide your database URL.");
  return withVerifiedPostgresTls(url);
}
