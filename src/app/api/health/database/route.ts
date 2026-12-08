import { NextResponse } from "next/server";
import { isDatabaseHealthy } from "@/lib/server/database-health";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const healthy = await isDatabaseHealthy();
  return NextResponse.json(
    { database: healthy ? "available" : "unavailable" },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
