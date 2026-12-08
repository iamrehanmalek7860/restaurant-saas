import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth/auth-form";
import { getCurrentAuthSession } from "@/lib/server/restaurant-scope";

export default async function RegisterPage() {
  if (await getCurrentAuthSession()) redirect("/");
  return <AuthForm mode="register" />;
}
