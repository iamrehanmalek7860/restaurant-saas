import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { getPrismaClient } from "@/lib/server/prisma";
import { isOwnerManagerRole, membershipAuthorizes, type OwnerManagerRole } from "@/lib/server/role-policy";

const restaurantScopeBrand: unique symbol = Symbol("RestaurantScope");
export type RestaurantScope = Readonly<{
  restaurantId: string;
  actorUserId: string;
  role: OwnerManagerRole;
  [restaurantScopeBrand]: true;
}>;

export class RestaurantAccessDeniedError extends Error {
  constructor() {
    super("Restaurant access denied.");
    this.name = "RestaurantAccessDeniedError";
  }
}

export class AuthenticationRequiredError extends Error {
  constructor() {
    super("Authentication required.");
    this.name = "AuthenticationRequiredError";
  }
}

export async function getCurrentAuthSession(requestHeaders?: Headers) {
  const requestHeadersOrCurrent = requestHeaders ?? (await headers());
  return auth.api.getSession({ headers: requestHeadersOrCurrent });
}

/** Uses the verified server session and selects an authorized restaurant from database membership. */
export async function requireDashboardAccess() {
  const session = await getCurrentAuthSession();
  if (!session) redirect("/login");

  const memberships = await getPrismaClient().restaurantMembership.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
    select: {
      restaurantId: true,
      role: true,
      restaurant: { select: { name: true } },
    },
  });

  const membership = memberships.find(
    (candidate): candidate is typeof candidate & { role: OwnerManagerRole } => isOwnerManagerRole(candidate.role),
  );
  if (!membership) {
    if (memberships.length === 0) redirect("/onboarding");
    redirect("/unauthorized");
  }

  return { session, membership };
}

/** A client-selected restaurant ID is accepted only after membership is checked against the session user. */
export async function requireRestaurantScope(
  restaurantId: string,
  allowedRoles: readonly OwnerManagerRole[] = ["OWNER", "MANAGER"],
  requestHeaders?: Headers,
): Promise<RestaurantScope> {
  const session = await getCurrentAuthSession(requestHeaders);
  if (!session) throw new AuthenticationRequiredError();
  if (!restaurantId) throw new RestaurantAccessDeniedError();

  const membership = await getPrismaClient().restaurantMembership.findUnique({
    where: { restaurantId_userId: { restaurantId, userId: session.user.id } },
    select: { restaurantId: true, userId: true, role: true },
  });

  if (!membershipAuthorizes(membership, restaurantId, session.user.id, allowedRoles)) {
    throw new RestaurantAccessDeniedError();
  }

  return Object.freeze({
    restaurantId: membership.restaurantId,
    actorUserId: membership.userId,
    role: membership.role,
    [restaurantScopeBrand]: true as const,
  });
}

/** Selects the user's MVP restaurant on the server; no tenant ID is accepted from the browser. */
export async function requireCurrentRestaurantScope(requestHeaders?: Headers): Promise<RestaurantScope> {
  const session = await getCurrentAuthSession(requestHeaders);
  if (!session) throw new AuthenticationRequiredError();

  const memberships = await getPrismaClient().restaurantMembership.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "asc" },
    select: { restaurantId: true, userId: true, role: true },
  });
  const membership = memberships.find((candidate) => isOwnerManagerRole(candidate.role));
  if (!membership || !membershipAuthorizes(membership, membership.restaurantId, session.user.id)) {
    throw new RestaurantAccessDeniedError();
  }

  return Object.freeze({
    restaurantId: membership.restaurantId,
    actorUserId: membership.userId,
    role: membership.role,
    [restaurantScopeBrand]: true as const,
  });
}
