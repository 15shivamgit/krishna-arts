import { createHash } from "node:crypto";
import { getEnv } from "@/lib/env";
import { AppError } from "@/lib/errors";

// Cloudinary without the SDK (from Kratavo): signed browser uploads and server-side deletes use
// the documented signature scheme (SHA-1 of the sorted "k=v&k=v" parameters followed by the API
// secret). The API secret never leaves the server; the browser only receives a signature.

export const UPLOAD_FOLDER = "krishna-arts/media";
/** Customers' reference photos for custom paintings (05-integrations.md). */
export const CUSTOM_UPLOAD_FOLDER = "krishna-arts/custom-requests";
/** Customers' profile photos (header avatar). */
export const AVATAR_UPLOAD_FOLDER = "krishna-arts/avatars";
/** Buyers' photos of a painting they received, sent with a review. */
export const REVIEW_UPLOAD_FOLDER = "krishna-arts/reviews";
export const ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp", "avif"] as const;
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/** Null when any of the three server variables is missing (uploads are then disabled). */
export function getCloudinaryConfig(env = getEnv()): CloudinaryConfig | null {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    return null;
  }
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    apiSecret: env.CLOUDINARY_API_SECRET,
  };
}

export function isCloudinaryConfigured(): boolean {
  return getCloudinaryConfig() !== null;
}

/** SHA-1 over the alphabetically sorted params, then the secret (Cloudinary signing rules). */
export function signParams(params: Record<string, string | number>, apiSecret: string): string {
  const payload = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(`${payload}${apiSecret}`).digest("hex");
}

export interface UploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  signature: string;
  uploadUrl: string;
  maxBytes: number;
}

export function createUploadSignature(
  now: number = Date.now(),
  folder: string = UPLOAD_FOLDER,
): UploadSignature {
  const config = getCloudinaryConfig();
  if (!config) {
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Image uploads are not set up yet. Paste an image link instead, or add the Cloudinary keys to .env.",
    );
  }
  const timestamp = Math.floor(now / 1000);
  const allowedFormats = ALLOWED_FORMATS.join(",");
  // Everything the browser sends (except file and api_key) is signed, so it cannot upload to
  // another folder or with other formats.
  const signature = signParams(
    { allowed_formats: allowedFormats, folder, timestamp },
    config.apiSecret,
  );
  return {
    cloudName: config.cloudName,
    apiKey: config.apiKey,
    timestamp,
    folder,
    allowedFormats,
    signature,
    uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
    maxBytes: MAX_UPLOAD_BYTES,
  };
}

/** Only public ids inside our folder may be deleted through the admin API. */
export function isManagedPublicId(publicId: string): boolean {
  return publicId.startsWith(`${UPLOAD_FOLDER}/`) && !publicId.includes("..");
}

/**
 * Public id of an image we uploaded, from its delivery URL, e.g.
 * https://res.cloudinary.com/demo/image/upload/v1712/krishna-arts/media/abc.jpg -> krishna-arts/media/abc.
 * Null for any other URL (pasted links, site paths), which are never deleted.
 */
export function publicIdFromUrl(url: string): string | null {
  const match =
    /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:[^/]+\/)*?(?:v\d+\/)?(krishna-arts\/media\/[^?#]+?)(?:\.[a-z0-9]+)?(?:[?#].*)?$/i.exec(
      url,
    );
  const publicId = match?.[1];
  return publicId && isManagedPublicId(publicId) ? publicId : null;
}

/**
 * True only for a reference photo uploaded to our cloud's custom-request folder, so a customer
 * cannot attach arbitrary links to a request.
 */
export function isCustomRequestImageUrl(url: string, env = getEnv()): boolean {
  const cloud = env.CLOUDINARY_CLOUD_NAME;
  if (!cloud) return false;
  const prefix = `https://res.cloudinary.com/${cloud}/image/upload/`;
  if (!url.startsWith(prefix) || url.includes("..")) return false;
  return /^(?:v\d+\/)?krishna-arts\/custom-requests\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp|avif)$/.test(
    url.slice(prefix.length),
  );
}

/** A profile photo uploaded to our cloud's avatars folder (the only kind a customer may set). */
export function isAvatarUrl(url: string, env = getEnv()): boolean {
  const cloud = env.CLOUDINARY_CLOUD_NAME;
  if (!cloud) return false;
  const prefix = `https://res.cloudinary.com/${cloud}/image/upload/`;
  if (!url.startsWith(prefix) || url.includes("..")) return false;
  return /^(?:v\d+\/)?krishna-arts\/avatars\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp|avif)$/.test(
    url.slice(prefix.length),
  );
}

/** A review photo uploaded to our cloud's reviews folder (the only kind a buyer may attach). */
export function isReviewImageUrl(url: string, env = getEnv()): boolean {
  const cloud = env.CLOUDINARY_CLOUD_NAME;
  if (!cloud) return false;
  const prefix = `https://res.cloudinary.com/${cloud}/image/upload/`;
  if (!url.startsWith(prefix) || url.includes("..")) return false;
  return /^(?:v\d+\/)?krishna-arts\/reviews\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp|avif)$/.test(
    url.slice(prefix.length),
  );
}

/** Public id of a profile photo from its URL (for deleting the old one), else null. */
export function avatarPublicId(url: string): string | null {
  if (!isAvatarUrl(url)) return null;
  const match = /krishna-arts\/avatars\/[A-Za-z0-9_-]+/.exec(url);
  return match ? match[0] : null;
}

/** Deletes an uploaded image. Returns false (never throws) so callers can treat it as best effort. */
export async function destroyImage(publicId: string): Promise<boolean> {
  const config = getCloudinaryConfig();
  const allowed =
    isManagedPublicId(publicId) ||
    (publicId.startsWith(`${AVATAR_UPLOAD_FOLDER}/`) && !publicId.includes(".."));
  if (!config || !allowed) return false;
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = signParams({ public_id: publicId, timestamp }, config.apiSecret);
  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${config.cloudName}/image/destroy`,
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          public_id: publicId,
          timestamp: String(timestamp),
          api_key: config.apiKey,
          signature,
        }),
        signal: AbortSignal.timeout(10_000),
      },
    );
    return response.ok;
  } catch (error) {
    console.error(
      "[cloudinary] destroy failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return false;
  }
}
