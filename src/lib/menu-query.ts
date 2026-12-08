import type { Prisma } from "@/generated/prisma/client";

export type MenuItemFilters = {
  search: string;
  categoryId: string | null;
  availability: "ALL" | "AVAILABLE" | "SOLD_OUT" | "ARCHIVED";
  page: number;
  pageSize: number;
};

/** Every item list predicate starts with a verified tenant identifier. */
export function buildMenuItemsWhere(restaurantId: string, filters: MenuItemFilters): Prisma.MenuItemWhereInput {
  return {
    restaurantId,
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    ...(filters.availability === "ARCHIVED"
      ? { isActive: false }
      : { isActive: true, ...(filters.availability === "ALL" ? {} : { availability: filters.availability }) }),
    ...(filters.search
      ? { OR: [{ name: { contains: filters.search, mode: "insensitive" } }, { description: { contains: filters.search, mode: "insensitive" } }] }
      : {}),
  };
}
