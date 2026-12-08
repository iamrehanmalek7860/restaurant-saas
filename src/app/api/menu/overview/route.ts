import { getMenuOverview } from "@/lib/server/menu-repository";
import { menuErrorResponse, menuJson } from "@/lib/server/menu-api";
import { requireCurrentRestaurantScope } from "@/lib/server/restaurant-scope";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const scope = await requireCurrentRestaurantScope(request.headers);
    return menuJson(await getMenuOverview(scope));
  } catch (error) {
    return menuErrorResponse(error);
  }
}
