import { apiRequest } from "@/lib/client-api";

// Browser side of signed Cloudinary uploads (from Kratavo). The server (POST /api/admin/upload/sign)
// decides the folder and allowed formats and signs them; the API secret never reaches the browser.
// Phone photos are shrunk to at most 2400 px on the longer side before upload, which keeps them
// well under the 5 MB limit and makes uploads fast on mobile data (14-performance-and-motion.md).

export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/avif";
export const MAX_IMAGE_SIDE = 2400;
/** Larger files are refused before any work: they are not photos a phone or camera makes. */
export const MAX_RAW_BYTES = 25 * 1024 * 1024;

interface UploadSignature {
  apiKey: string;
  timestamp: number;
  folder: string;
  allowedFormats: string;
  signature: string;
  uploadUrl: string;
  maxBytes: number;
}

export type UploadResult =
  { ok: true; url: string; publicId: string } | { ok: false; message: string };

const MB = 1024 * 1024;

/** New width/height so the longer side is at most `max`; null when no resize is needed. */
export function fitWithin(
  width: number,
  height: number,
  max = MAX_IMAGE_SIDE,
): { width: number; height: number } | null {
  const longer = Math.max(width, height);
  if (longer <= max) return null;
  const scale = max / longer;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** Shrinks big photos in the browser. Returns the original file when it is small enough or on error. */
export async function resizeForUpload(file: File): Promise<Blob> {
  if (typeof createImageBitmap !== "function") return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  const target = fitWithin(bitmap.width, bitmap.height);
  if (!target) {
    bitmap.close();
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = target.width;
  canvas.height = target.height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    return file;
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, target.width, target.height);
  bitmap.close();
  // PNG keeps transparency (logos, signatures); photos become a high-quality JPEG.
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
  return blob && blob.size < file.size ? blob : file;
}

/** `signUrl`: the admin signer by default; customers use /api/uploads/custom-request/sign. */
export async function uploadImage(
  file: File,
  signUrl = "/api/admin/upload/sign",
): Promise<UploadResult & { code?: string }> {
  if (!IMAGE_ACCEPT.split(",").includes(file.type)) {
    return { ok: false, message: `${file.name}: use a JPG, PNG, WebP or AVIF photo.` };
  }
  if (file.size > MAX_RAW_BYTES) {
    return {
      ok: false,
      message: `${file.name} is ${(file.size / MB).toFixed(1)} MB. Use a photo under ${MAX_RAW_BYTES / MB} MB.`,
    };
  }

  const signed = await apiRequest<UploadSignature>(signUrl, "POST", {});
  if (!signed.ok) return { ok: false, message: signed.error.message, code: signed.error.code };

  const { maxBytes, uploadUrl, apiKey, timestamp, folder, allowedFormats, signature } = signed.data;
  const body = await resizeForUpload(file);
  if (body.size > maxBytes) {
    return {
      ok: false,
      message: `${file.name} is still ${(body.size / MB).toFixed(1)} MB after shrinking. The limit is ${Math.round(maxBytes / MB)} MB: save it as JPG and try again.`,
    };
  }

  const form = new FormData();
  form.append("file", body, file.name);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("allowed_formats", allowedFormats);
  form.append("signature", signature);

  try {
    const response = await fetch(uploadUrl, { method: "POST", body: form });
    const result = (await response.json()) as {
      secure_url?: string;
      public_id?: string;
      error?: { message: string };
    };
    if (!response.ok || !result.secure_url || !result.public_id) {
      return { ok: false, message: result.error?.message ?? `Upload failed for ${file.name}.` };
    }
    return { ok: true, url: result.secure_url, publicId: result.public_id };
  } catch {
    return {
      ok: false,
      message: `Could not upload ${file.name}. Check your internet and try again.`,
    };
  }
}

/** Removes an image uploaded in this session but never saved (refused if something uses it). */
export function discardUpload(publicId: string | null, url?: string): void {
  if (publicId) void apiRequest("/api/admin/upload", "DELETE", { publicId, url });
}
