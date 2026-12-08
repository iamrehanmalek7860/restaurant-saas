import { Dashboard } from "@/components/dashboard";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireDashboardAccess } from "@/lib/server/restaurant-scope";

export default async function Home() {
  const { session, membership } = await requireDashboardAccess();
  const userName = session.user.name || session.user.email;

  return (
    <DashboardShell
      userName={userName}
      restaurantName={membership.restaurant.name}
      role={membership.role}
    >
      <Dashboard ownerName={userName} />
    </DashboardShell>
  );
}
