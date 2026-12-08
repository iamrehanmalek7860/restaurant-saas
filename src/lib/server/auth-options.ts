import type { BetterAuthOptions } from "better-auth";
import { trustedRequestOrigins } from "../security/trusted-origins.ts";

/** Shared between the production auth instance and isolated authentication-flow tests. */
export function buildAuthOptions(secret: string, baseURL: string) {
  const origin = new URL(baseURL).origin;
  const secureCookies = new URL(baseURL).protocol === "https:";

  return {
    secret,
    baseURL,
    trustedOrigins: (request) => trustedRequestOrigins(request?.url, origin, process.env.NODE_ENV !== "production"),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    user: {
      fields: { name: "displayName" },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 120,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60 * 60, max: 5 },
      },
    },
    advanced: {
      database: { generateId: "uuid" },
      useSecureCookies: secureCookies,
      defaultCookieAttributes: {
        httpOnly: true,
        secure: secureCookies,
        sameSite: "lax",
        path: "/",
      },
      disableCSRFCheck: false,
      disableOriginCheck: false,
      ipAddress: {
        ipAddressHeaders: ["x-forwarded-for"],
      },
    },
  } satisfies BetterAuthOptions;
}
