import { AppError } from "@/lib/errors";

/** Parses a JSON body, turning malformed or oversized input into a 400 instead of a 500. */
export async function readJson(request: Request, maxBytes = 10_000): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) throw new AppError("BAD_REQUEST", "Request body is too large.");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AppError("BAD_REQUEST", "Request body must be valid JSON.");
  }
}
