import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getCurrentAuthSession } from "@/lib/server/restaurant-scope";

export default async function OnboardingPage() {
  if (!(await getCurrentAuthSession())) redirect("/login");
  return <AuthForm mode="onboarding" />;
}
