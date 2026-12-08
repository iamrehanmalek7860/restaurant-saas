import "server-only";

import { getPrismaClient } from "@/lib/server/prisma";

/** Returns only availability; connection strings and driver errors stay server-side. */
export async function isDatabaseHealthy(): Promise<boolean> {
  try {
    await getPrismaClient().$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
