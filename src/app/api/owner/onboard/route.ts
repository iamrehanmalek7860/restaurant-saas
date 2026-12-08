import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/server/auth";
import { getPrismaClient } from "@/lib/server/prisma";

export const runtime = "nodejs";

function isTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const baseURL = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(baseURL).origin;
  } catch {
    return false;
  }
}

function createRestaurantSlug(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "restaurant";
  return `${base}-${randomUUID().slice(0, 8)}`;
}

export async function POST(request: Request) {
  if (!isTrustedOrigin(request)) {
    return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403 });
  }
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return NextResponse.json({ error: "Send restaurant details as JSON." }, { status: 415 });
  }

  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Sign in to finish setup." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Check the restaurant details and try again." }, { status: 400 });
  }

  const restaurantName =
    typeof body === "object" && body !== null && "restaurantName" in body && typeof body.restaurantName === "string"
      ? body.restaurantName.trim()
      : "";
  if (restaurantName.length < 2 || restaurantName.length > 160) {
    return NextResponse.json({ error: "Restaurant name must contain 2 to 160 characters." }, { status: 400 });
  }

  try {
    const created = await getPrismaClient().$transaction(
      async (tx) => {
        const existingMembership = await tx.restaurantMembership.findFirst({
          where: { userId: session.user.id },
          select: { id: true },
        });
        if (existingMembership) return false;

        const restaurant = await tx.restaurant.create({
          data: { name: restaurantName, slug: createRestaurantSlug(restaurantName) },
          select: { id: true },
        });
        await tx.restaurantMembership.create({
          data: { restaurantId: restaurant.id, userId: session.user.id, role: "OWNER" },
        });
        return true;
      },
      { isolationLevel: "Serializable" },
    );

    if (!created) {
      return NextResponse.json({ error: "This account already has a restaurant workspace." }, { status: 409 });
    }
    return NextResponse.json({ status: "created" }, { status: 201 });
  } catch {
    // Do not expose database errors, constraint details, or connection configuration.
    return NextResponse.json({ error: "Restaurant setup could not be completed. Please try again." }, { status: 500 });
  }
}
