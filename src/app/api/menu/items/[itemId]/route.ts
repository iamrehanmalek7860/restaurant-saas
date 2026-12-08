import { archiveMenuItem, updateMenuItem } from "@/lib/server/menu-repository";
import { isTrustedMutationOrigin, menuErrorResponse, menuJson, originRejected, requestJson } from "@/lib/server/menu-api";
import { requireCurrentRestaurantScope } from "@/lib/server/restaurant-scope";
import { parseMenuItemInput, parseMenuUuid, validateTenantImagePath } from "@/lib/server/menu-validation";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ itemId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  if (!isTrustedMutationOrigin(request)) return originRejected();
  try {
    const scope = await requireCurrentRestaurantScope(request.headers);
    const { itemId: rawId } = await context.params;
    const itemId = parseMenuUuid(rawId, "Item ID");
    const body = await requestJson(request);
    if (typeof body === "object" && body !== null && "action" in body && body.action === "archive") {
      return menuJson(await archiveMenuItem(scope, itemId));
    }
    const input = parseMenuItemInput(body);
    validateTenantImagePath(input.imagePath, scope.restaurantId);
    return menuJson(await updateMenuItem(scope, itemId, input));
  } catch (error) {
    return menuErrorResponse(error);
  }
}
