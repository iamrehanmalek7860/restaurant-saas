"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Utensils } from "lucide-react";
import { authClient } from "@/lib/auth-client";

type AuthMode = "login" | "register" | "onboarding";

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");

    try {
      if (mode === "login") {
        const result = await authClient.signIn.email({ email, password });
        if (result.error) {
          setError("Email or password is incorrect. Check your details and try again.");
          return;
        }
        router.replace("/");
        router.refresh();
        return;
      }

      if (mode === "register") {
        const displayName = String(formData.get("displayName") ?? "").trim();
        const restaurantName = String(formData.get("restaurantName") ?? "").trim();
        const passwordConfirm = String(formData.get("passwordConfirm") ?? "");
        if (password !== passwordConfirm) {
          setError("The passwords do not match.");
          return;
        }

        const result = await authClient.signUp.email({ email, password, name: displayName });
        if (result.error) {
          setError("We couldn’t create the account with those details. Check them and try again.");
          return;
        }

        const setup = await fetch("/api/owner/onboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ restaurantName }),
        });
        if (!setup.ok) {
          router.replace("/onboarding?setup=retry");
          router.refresh();
          return;
        }
        router.replace("/");
        router.refresh();
        return;
      }

      const restaurantName = String(formData.get("restaurantName") ?? "").trim();
      const setup = await fetch("/api/owner/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantName }),
      });
      if (!setup.ok) {
        const payload = (await setup.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "Restaurant setup could not be completed. Please try again.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("We couldn’t complete that request. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  const title = mode === "login" ? "Welcome back" : mode === "register" ? "Create your owner account" : "Finish setting up your restaurant";
  const description = mode === "login"
    ? "Sign in to manage your restaurant."
    : mode === "register"
      ? "Start your restaurant workspace with a secure account."
      : "Choose the restaurant name for your owner workspace.";

  return <main className="auth-page"><section className="auth-card">
    <Link href="/login" className="auth-brand" aria-label="mise home"><span><Utensils size={18}/></span> mise<span className="auth-brand-dot">.</span></Link>
    <div className="auth-heading"><p className="auth-kicker">RESTAURANT OPERATIONS</p><h1>{title}</h1><p>{description}</p></div>
    <form className="auth-form" onSubmit={submit}>
      {mode === "register" && <>
        <label htmlFor="displayName">Your name</label>
        <input id="displayName" name="displayName" type="text" autoComplete="name" minLength={1} maxLength={160} required />
        <label htmlFor="restaurantName">Restaurant name</label>
        <input id="restaurantName" name="restaurantName" type="text" autoComplete="organization" minLength={2} maxLength={160} required />
      </>}
      {mode === "onboarding" && <>
        <label htmlFor="restaurantName">Restaurant name</label>
        <input id="restaurantName" name="restaurantName" type="text" autoComplete="organization" minLength={2} maxLength={160} required />
      </>}
      {mode !== "onboarding" && <>
        <label htmlFor="email">Email address</label>
        <input id="email" name="email" type="email" autoComplete="email" maxLength={320} required />
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "register" ? 12 : 1} maxLength={128} required />
        {mode === "register" && <>
          <label htmlFor="passwordConfirm">Confirm password</label>
          <input id="passwordConfirm" name="passwordConfirm" type="password" autoComplete="new-password" minLength={12} maxLength={128} required />
        </>}
      </>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="auth-submit" type="submit" disabled={pending}>
        {pending ? "Please wait…" : mode === "login" ? "Sign in" : mode === "register" ? "Create account" : "Create restaurant workspace"}
        {!pending && <ArrowRight size={16}/>}
      </button>
    </form>
    {mode === "login" && <p className="auth-switch">New to mise? <Link href="/register">Create an owner account</Link></p>}
    {mode === "register" && <p className="auth-switch">Already have an account? <Link href="/login">Sign in</Link></p>}
  </section><p className="auth-footnote">Secure owner access · Your workspace is private to your restaurant membership.</p></main>;
}
