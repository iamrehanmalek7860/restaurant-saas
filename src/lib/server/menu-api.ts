import { NextResponse } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { AuthenticationRequiredError, RestaurantAccessDeniedError } from "@/lib/server/restaurant-scope";
import { MenuConflictError, MenuPublishBlockedError, MenuResourceNotFoundError } from "@/lib/server/menu-repository";
import { MenuImageUploadError, MenuStorageNotConfiguredError } from "@/lib/server/menu-storage";
import { MenuInputError } from "@/lib/server/menu-validation";
import { trustedRequestOrigins } from "@/lib/security/trusted-origins";

export function isTrustedMutationOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const appUrl = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  if (!origin) return false;
  try {
    return trustedRequestOrigins(request.url, appUrl, process.env.NODE_ENV !== "production").includes(new URL(origin).origin);
  } catch {
    return false;
  }
}

export function originRejected() {
  return NextResponse.json({ error: "Request origin could not be verified." }, { status: 403, headers: { "Cache-Control": "no-store" } });
}

export function menuErrorResponse(error: unknown) {
  let status = 500;
  let message = "Menu request could not be completed. Please try again.";
  if (error instanceof AuthenticationRequiredError) {
    status = 401;
    message = "Sign in to manage this restaurant menu.";
  } else if (error instanceof RestaurantAccessDeniedError) {
    status = 403;
    message = "Owner or Manager membership is required.";
  } else if (error instanceof MenuInputError) {
    status = 400;
    message = error.message;
  } else if (error instanceof MenuResourceNotFoundError) {
    status = 404;
    message = error.message;
  } else if (error instanceof MenuConflictError) {
    status = 409;
    message = error.message;
  } else if (error instanceof MenuPublishBlockedError) {
    status = 422;
    message = error.message;
  } else if (error instanceof MenuStorageNotConfiguredError) {
    status = 503;
    message = "Image storage is not configured yet. Ask an administrator to finish storage setup.";
  } else if (error instanceof MenuImageUploadError) {
    status = 400;
    message = error.message;
  } else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    status = 409;
    message = "A category, variant, or modifier with that name already exists.";
  }
  if (status >= 500) console.error("Menu API operation failed.");
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}

export function menuJson<T>(data: T, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function requestJson(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    throw new MenuInputError("Send menu details as JSON.");
  }
  try {
    return await request.json();
  } catch {
    throw new MenuInputError("Request body must be valid JSON.");
  }
}
