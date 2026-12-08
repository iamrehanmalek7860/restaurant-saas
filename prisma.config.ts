import "dotenv/config";
import { defineConfig } from "prisma/config";
import { withVerifiedPostgresTls } from "./src/lib/postgres-connection";

const configuredDatabaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  // Keep schema validation and client generation usable before a database is configured.
  // Migrate and runtime connection checks require DATABASE_URL to be explicitly supplied.
  datasource: configuredDatabaseUrl
    ? { url: withVerifiedPostgresTls(configuredDatabaseUrl) }
    : undefined,
});
