// Tiny typed fetch wrapper for client components. Understands the API envelope from
// docs/specs/12-backend-conventions.md.

export interface ApiErrorInfo {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiErrorInfo };

export async function apiRequest<T>(
  url: string,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE",
  body?: unknown,
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
    const json = (await response.json()) as
      { success: true; data: T } | { success: false; error: ApiErrorInfo };
    if (json.success) return { ok: true, data: json.data };
    return { ok: false, error: json.error };
  } catch {
    return {
      ok: false,
      error: { code: "NETWORK_ERROR", message: "Could not reach the server. Please try again." },
    };
  }
}
