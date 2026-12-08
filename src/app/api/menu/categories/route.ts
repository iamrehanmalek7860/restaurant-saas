import { createMenuCategory, listMenuCategories } from "@/lib/server/menu-repository";
import { isTrustedMutationOrigin, menuErrorResponse, menuJson, originRejected, requestJson } from "@/lib/server/menu-api";
import { requireCurrentRestaurantScope } from "@/lib/server/restaurant-scope";
import { parseCategoryInput } from "@/lib/server/menu-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return menuJson(await listMenuCategories(await requireCurrentRestaurantScope(request.headers)));
  } catch (error) {
    return menuErrorResponse(error);
  }
}

export async function POST(request: Request) {
  if (!isTrustedMutationOrigin(request)) return originRejected();
  try {
    const scope = await requireCurrentRestaurantScope(request.headers);
    return menuJson(await createMenuCategory(scope, parseCategoryInput(await requestJson(request))), 201);
  } catch (error) {
    return menuErrorResponse(error);
  }
}
