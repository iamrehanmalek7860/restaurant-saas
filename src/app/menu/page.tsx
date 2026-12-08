import { DashboardShell } from "@/components/dashboard-shell";
import { MenuManager } from "@/components/menu/menu-manager";
import { getMenuOverview, listMenuCategories } from "@/lib/server/menu-repository";
import { requireCurrentRestaurantScope, requireDashboardAccess } from "@/lib/server/restaurant-scope";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const { session, membership } = await requireDashboardAccess();
  const scope = await requireCurrentRestaurantScope();
  const [initialOverview, initialCategories] = await Promise.all([getMenuOverview(scope), listMenuCategories(scope)]);
  const userName = session.user.name || session.user.email;
  return <DashboardShell userName={userName} restaurantName={membership.restaurant.name} role={membership.role}>
    <MenuManager initialOverview={initialOverview} initialCategories={initialCategories} />
  </DashboardShell>;
}
