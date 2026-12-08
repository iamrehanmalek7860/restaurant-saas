import { archiveMenuCategory, updateMenuCategory } from "@/lib/server/menu-repository";
import { isTrustedMutationOrigin, menuErrorResponse, menuJson, originRejected, requestJson } from "@/lib/server/menu-api";
import { requireCurrentRestaurantScope } from "@/lib/server/restaurant-scope";
import { parseCategoryInput, parseMenuUuid } from "@/lib/server/menu-validation";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ categoryId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  if (!isTrustedMutationOrigin(request)) return originRejected();
  try {
    const scope = await requireCurrentRestaurantScope(request.headers);
    const { categoryId: rawId } = await context.params;
    const categoryId = parseMenuUuid(rawId, "Category ID");
    const body = await requestJson(request);
    if (typeof body === "object" && body !== null && "action" in body && body.action === "archive") {
      return menuJson(await archiveMenuCategory(scope, categoryId));
    }
    return menuJson(await updateMenuCategory(scope, categoryId, parseCategoryInput(body)));
  } catch (error) {
    return menuErrorResponse(error);
  }
}
