import { createMenuItem, listMenuItems } from "@/lib/server/menu-repository";
import type { MenuItemFilters } from "@/lib/menu-query";
import { getMenuImageUrl } from "@/lib/server/menu-storage";
import { isTrustedMutationOrigin, menuErrorResponse, menuJson, originRejected, requestJson } from "@/lib/server/menu-api";
import { requireCurrentRestaurantScope } from "@/lib/server/restaurant-scope";
import { MenuInputError, parseMenuItemInput, parseMenuUuid, validateTenantImagePath } from "@/lib/server/menu-validation";

export const runtime = "nodejs";

function readFilters(url: URL): MenuItemFilters {
  const search = (url.searchParams.get("q") ?? "").trim();
  if (search.length > 120) throw new MenuInputError("Search text must be 120 characters or fewer.");
  const category = url.searchParams.get("categoryId");
  const categoryId = category ? parseMenuUuid(category, "Category ID") : null;
  const availability = url.searchParams.get("availability") ?? "ALL";
  if (!["ALL", "AVAILABLE", "SOLD_OUT", "ARCHIVED"].includes(availability)) throw new MenuInputError("Availability filter is invalid.");
  const page = Number(url.searchParams.get("page") ?? "1");
  const pageSize = Number(url.searchParams.get("pageSize") ?? "12");
  if (!Number.isSafeInteger(page) || page < 1 || page > 10_000) throw new MenuInputError("Page is invalid.");
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 50) throw new MenuInputError("Page size must be from 1 to 50.");
  return { search, categoryId, availability: availability as MenuItemFilters["availability"], page, pageSize };
}

export async function GET(request: Request) {
  try {
    const scope = await requireCurrentRestaurantScope(request.headers);
    const result = await listMenuItems(scope, readFilters(new URL(request.url)));
    const items = await Promise.all(result.items.map(async (item) => {
      let imageUrl: string | null = null;
      try { imageUrl = await getMenuImageUrl(scope, item.imagePath); } catch { /* Storage is optional until configured. */ }
      return { ...item, imageUrl };
    }));
    return menuJson({ ...result, items });
  } catch (error) {
    return menuErrorResponse(error);
  }
}

export async function POST(request: Request) {
  if (!isTrustedMutationOrigin(request)) return originRejected();
  try {
    const scope = await requireCurrentRestaurantScope(request.headers);
    const input = parseMenuItemInput(await requestJson(request));
    validateTenantImagePath(input.imagePath, scope.restaurantId);
    return menuJson(await createMenuItem(scope, input), 201);
  } catch (error) {
    return menuErrorResponse(error);
  }
}
