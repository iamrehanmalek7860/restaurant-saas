import { getMenuImageUrl, uploadMenuImage } from "@/lib/server/menu-storage";
import { isTrustedMutationOrigin, menuErrorResponse, menuJson, originRejected } from "@/lib/server/menu-api";
import { requireCurrentRestaurantScope } from "@/lib/server/restaurant-scope";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isTrustedMutationOrigin(request)) return originRejected();
  try {
    const scope = await requireCurrentRestaurantScope(request.headers);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return menuJson({ error: "Choose an image file." }, 400);
    const imagePath = await uploadMenuImage(scope, file);
    const imageUrl = await getMenuImageUrl(scope, imagePath);
    return menuJson({ imagePath, imageUrl }, 201);
  } catch (error) {
    return menuErrorResponse(error);
  }
}
