import "server-only";

import { randomUUID } from "node:crypto";
import type { RestaurantScope } from "@/lib/server/restaurant-scope";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const supportedTypes = new Map([
  ["image/jpeg", { extension: "jpg" }],
  ["image/png", { extension: "png" }],
  ["image/webp", { extension: "webp" }],
]);

export class MenuStorageNotConfiguredError extends Error {
  constructor() {
    super("Menu image storage is not configured.");
    this.name = "MenuStorageNotConfiguredError";
  }
}

export class MenuImageUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MenuImageUploadError";
  }
}

function storageConfig() {
  const endpoint = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET;
  if (!endpoint || !serviceKey || !bucket) throw new MenuStorageNotConfiguredError();
  const url = new URL(endpoint);
  if (url.protocol !== "https:") throw new MenuStorageNotConfiguredError();
  return { endpoint: url.origin, serviceKey, bucket };
}

function matchesSignature(type: string, bytes: Uint8Array): boolean {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte);
  if (type === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}

function objectPath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function storageRequest(path: string, init: RequestInit): Promise<Response> {
  const config = storageConfig();
  return fetch(`${config.endpoint}/storage/v1/${path}`, {
    ...init,
    headers: {
      apikey: config.serviceKey,
      Authorization: `Bearer ${config.serviceKey}`,
      ...init.headers,
    },
    cache: "no-store",
  });
}

export async function uploadMenuImage(scope: RestaurantScope, file: File): Promise<string> {
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_IMAGE_BYTES) {
    throw new MenuImageUploadError("Choose an image smaller than 5 MB.");
  }
  const type = supportedTypes.get(file.type);
  if (!type) throw new MenuImageUploadError("Use a JPEG, PNG, or WebP image.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesSignature(file.type, bytes)) throw new MenuImageUploadError("The file contents do not match the selected image type.");

  const config = storageConfig();
  const path = `${scope.restaurantId}/${randomUUID()}.${type.extension}`;
  const response = await fetch(`${config.endpoint}/storage/v1/object/${encodeURIComponent(config.bucket)}/${objectPath(path)}`, {
    method: "POST",
    headers: {
      apikey: config.serviceKey,
      Authorization: `Bearer ${config.serviceKey}`,
      "Content-Type": file.type,
      "Cache-Control": "31536000",
      "x-upsert": "false",
    },
    body: bytes,
    cache: "no-store",
  });
  if (!response.ok) throw new MenuImageUploadError("The image could not be uploaded. Check the configured private storage bucket and try again.");
  return path;
}

export async function getMenuImageUrl(scope: RestaurantScope, imagePath: string | null): Promise<string | null> {
  if (!imagePath) return null;
  if (!imagePath.startsWith(`${scope.restaurantId}/`) || imagePath.includes("..") || imagePath.includes("\\")) return null;
  const config = storageConfig();
  const response = await storageRequest(`object/sign/${encodeURIComponent(config.bucket)}/${objectPath(imagePath)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: 3600 }),
  });
  if (!response.ok) return null;
  const result = (await response.json().catch(() => null)) as { signedURL?: string } | null;
  if (!result?.signedURL) return null;
  if (/^https:\/\//i.test(result.signedURL)) return result.signedURL;
  return `${config.endpoint}/storage/v1/${result.signedURL.replace(/^\/+/, "")}`;
}
