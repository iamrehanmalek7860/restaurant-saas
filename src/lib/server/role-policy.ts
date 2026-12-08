import type { MembershipRole } from "@/generated/prisma/client";

export type OwnerManagerRole = Extract<MembershipRole, "OWNER" | "MANAGER">;

export function isOwnerManagerRole(role: MembershipRole): role is OwnerManagerRole {
  return role === "OWNER" || role === "MANAGER";
}

/** Re-checks all tenant and actor identifiers before a verified membership can authorize a request. */
export function membershipAuthorizes(
  membership: { restaurantId: string; userId: string; role: MembershipRole } | null,
  restaurantId: string,
  actorUserId: string,
  allowedRoles: readonly OwnerManagerRole[] = ["OWNER", "MANAGER"],
): membership is { restaurantId: string; userId: string; role: OwnerManagerRole } {
  return Boolean(
    membership &&
    membership.restaurantId === restaurantId &&
    membership.userId === actorUserId &&
    isOwnerManagerRole(membership.role) &&
    allowedRoles.includes(membership.role),
  );
}
