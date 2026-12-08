import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { getDatabaseUrl } from "@/lib/db";

const globalForPrisma = globalThis as typeof globalThis & {
  restaurantPrisma?: PrismaClient;
};

/** Lazily create one Prisma client per server process (and reuse it across Next.js dev reloads). */
export function getPrismaClient(): PrismaClient {
  if (globalForPrisma.restaurantPrisma) return globalForPrisma.restaurantPrisma;

  const client = new PrismaClient({
    adapter: new PrismaPg({ connectionString: getDatabaseUrl() }),
  });

  globalForPrisma.restaurantPrisma = client;
  return client;
}
