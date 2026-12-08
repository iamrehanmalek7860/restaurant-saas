import { existsSync } from "node:fs";
import { resolve } from "node:path";

const SUPABASE_CA_RELATIVE_PATH = ["certs", "supabase-prod-ca.crt"] as const;

/** Adds strict PostgreSQL TLS verification without changing the credential-bearing .env value. */
export function withVerifiedPostgresTls(
  connectionString: string,
  projectRoot = process.cwd(),
): string {
  const url = new URL(connectionString);
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("DATABASE_URL must use the PostgreSQL protocol.");
  }

  const caPath = resolve(projectRoot, ...SUPABASE_CA_RELATIVE_PATH);
  if (!existsSync(caPath)) {
    throw new Error("The Supabase PostgreSQL CA certificate is missing from the project certs directory.");
  }

  // pg 8 reads sslrootcert and verifies the certificate chain and hostname in verify-full mode.
  url.searchParams.set("sslmode", "verify-full");
  url.searchParams.set("sslrootcert", caPath);
  return url.toString();
}
