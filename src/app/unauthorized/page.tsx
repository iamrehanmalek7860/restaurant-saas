import Link from "next/link";
import { getCurrentAuthSession } from "@/lib/server/restaurant-scope";
import { redirect } from "next/navigation";

export default async function UnauthorizedPage() {
  if (!(await getCurrentAuthSession())) redirect("/login");
  return <main className="auth-page"><section className="auth-card"><p className="auth-kicker">ACCESS RESTRICTED</p><h1>Owner or manager access required</h1><p>Your account does not have an Owner or Manager membership for a restaurant workspace.</p><Link href="/login" className="auth-submit auth-submit-link">Return to sign in</Link></section></main>;
}
