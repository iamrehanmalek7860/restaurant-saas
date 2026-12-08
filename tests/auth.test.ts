import assert from "node:assert/strict";
import { test } from "node:test";
import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { buildAuthOptions } from "../src/lib/server/auth-options.ts";

const TEST_ORIGIN = "http://localhost:3000";
const TEST_SECRET = "test-only-secret-".padEnd(64, "x");
const TEST_PASSWORD = "CorrectHorseBattery12!";

function createTestAuth(expiresIn = 60 * 60) {
  const options = buildAuthOptions(TEST_SECRET, TEST_ORIGIN);
  options.session = { ...options.session, expiresIn, updateAge: 0, disableSessionRefresh: true };
  const db = { user: [], session: [], account: [], verification: [], rateLimit: [] };
  const auth = betterAuth({ ...options, database: memoryAdapter(db) });
  return { auth, db };
}

function request(path: string, method: "GET" | "POST", body?: object, cookie?: string) {
  return new Request(`${TEST_ORIGIN}/api/auth${path}`, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
      "x-forwarded-for": "192.0.2.21",
      origin: TEST_ORIGIN,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

function sessionCookie(response: Response): string {
  const cookie = response.headers.getSetCookie().find((value) => value.startsWith("better-auth.session_token="));
  assert.ok(cookie, "successful authentication should set an HttpOnly session cookie");
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);
  return cookie.split(";", 1)[0];
}

async function register(auth: ReturnType<typeof createTestAuth>["auth"], email: string) {
  return auth.handler(request("/sign-up/email", "POST", {
    name: "Test Owner",
    email,
    password: TEST_PASSWORD,
  }));
}

test("owner registration stores a password hash and creates a server session", async () => {
  const { auth, db } = createTestAuth();
  const response = await register(auth, "new-owner@example.test");
  assert.equal(response.status, 200);
  const cookie = sessionCookie(response);
  assert.equal(db.user.length, 1);
  assert.equal(db.account.length, 1);
  assert.notEqual(db.account[0]?.password, TEST_PASSWORD);
  assert.equal(typeof db.account[0]?.password, "string");
  const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
  assert.equal(session?.user.email, "new-owner@example.test");
});

test("login rejects invalid credentials and accepts valid credentials", async () => {
  const { auth } = createTestAuth();
  await register(auth, "login-owner@example.test");
  const invalid = await auth.handler(request("/sign-in/email", "POST", {
    email: "login-owner@example.test",
    password: "WrongPassword123!",
  }));
  assert.equal(invalid.status, 401);
  const valid = await auth.handler(request("/sign-in/email", "POST", {
    email: "login-owner@example.test",
    password: TEST_PASSWORD,
  }));
  assert.equal(valid.status, 200);
  sessionCookie(valid);
});

test("logout revokes the server session", async () => {
  const { auth } = createTestAuth();
  const response = await register(auth, "logout-owner@example.test");
  const cookie = sessionCookie(response);
  assert.ok(await auth.api.getSession({ headers: new Headers({ cookie }) }));
  const logout = await auth.handler(request("/sign-out", "POST", {}, cookie));
  assert.equal(logout.status, 200);
  assert.equal(await auth.api.getSession({ headers: new Headers({ cookie }) }), null);
});

test("expired sessions are rejected", async () => {
  const { auth } = createTestAuth(1);
  const response = await register(auth, "expired-owner@example.test");
  const cookie = sessionCookie(response);
  await new Promise((resolve) => setTimeout(resolve, 1200));
  assert.equal(await auth.api.getSession({ headers: new Headers({ cookie }) }), null);
});

test("OWNER and MANAGER roles are the only dashboard roles", async () => {
  const { isOwnerManagerRole, membershipAuthorizes } = await import("../src/lib/server/role-policy.ts");
  assert.equal(isOwnerManagerRole("OWNER"), true);
  assert.equal(isOwnerManagerRole("MANAGER"), true);
  assert.equal(isOwnerManagerRole("ADMIN"), false);
  assert.equal(isOwnerManagerRole("STAFF"), false);
  const authorized = { restaurantId: "tenant-a", userId: "user-a", role: "OWNER" as const };
  assert.equal(membershipAuthorizes(authorized, "tenant-a", "user-a"), true);
  assert.equal(membershipAuthorizes(authorized, "tenant-b", "user-a"), false);
  assert.equal(membershipAuthorizes(authorized, "tenant-a", "user-b"), false);
});

test("production cookie configuration requires Secure on HTTPS origins", () => {
  const options = buildAuthOptions(TEST_SECRET, "https://owners.example.test");
  assert.equal(options.advanced.useSecureCookies, true);
  assert.equal(options.advanced.defaultCookieAttributes.secure, true);
  assert.equal(options.advanced.defaultCookieAttributes.httpOnly, true);
  assert.equal(options.advanced.defaultCookieAttributes.sameSite, "lax");
});
