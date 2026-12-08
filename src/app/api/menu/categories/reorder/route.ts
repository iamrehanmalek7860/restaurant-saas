import { reorderMenuCategories } from "@/lib/server/menu-repository";
import { isTrustedMutationOrigin, menuErrorResponse, menuJson, originRejected, requestJson } from "@/lib/server/menu-api";
import { requireCurrentRestaurantScope } from "@/lib/server/restaurant-scope";
import { parseCategoryOrder } from "@/lib/server/menu-validation";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  if (!isTrustedMutationOrigin(request)) return originRejected();
  try {
    const scope = await requireCurrentRestaurantScope(request.headers);
    return menuJson(await reorderMenuCategories(scope, parseCategoryOrder(await requestJson(request))));
  } catch (error) {
    return menuErrorResponse(error);
  }
}
