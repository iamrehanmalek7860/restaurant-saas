import { setMenuPublication } from "@/lib/server/menu-repository";
import { isTrustedMutationOrigin, menuErrorResponse, menuJson, originRejected, requestJson } from "@/lib/server/menu-api";
import { requireCurrentRestaurantScope } from "@/lib/server/restaurant-scope";
import { MenuInputError } from "@/lib/server/menu-validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isTrustedMutationOrigin(request)) return originRejected();
  try {
    const scope = await requireCurrentRestaurantScope(request.headers);
    const body: unknown = await requestJson(request);
    if (typeof body !== "object" || body === null || !("action" in body) || (body.action !== "publish" && body.action !== "draft")) {
      throw new MenuInputError("Choose publish or save as draft.");
    }
    return menuJson(await setMenuPublication(scope, body.action === "publish" ? "PUBLISHED" : "DRAFT"));
  } catch (error) {
    return menuErrorResponse(error);
  }
}
