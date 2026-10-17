import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, ERROR_STATUS, type ErrorCode, type FieldErrors } from "@/lib/errors";

export interface PageMeta {
  nextCursor: string | null;
  hasMore: boolean;
  /** Matching rows, only on first pages of public catalog lists. */
  total?: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PageMeta;
}

export interface ApiFailure {
  success: false;
  error: { code: ErrorCode; message: string; fields?: FieldErrors; requestId?: string };
}

export function ok<T>(data: T, meta?: PageMeta, init?: ResponseInit): NextResponse<ApiSuccess<T>> {
  const body: ApiSuccess<T> = meta ? { success: true, data, meta } : { success: true, data };
  return NextResponse.json(body, init);
}

export function fail(
  code: ErrorCode,
  message: string,
  status: number = ERROR_STATUS[code],
  fields?: FieldErrors,
  headers?: Record<string, string>,
): NextResponse<ApiFailure> {
  const error: ApiFailure["error"] = fields ? { code, message, fields } : { code, message };
  return NextResponse.json({ success: false, error }, { status, headers });
}

export function zodFieldErrors(error: ZodError): FieldErrors {
  const fields: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    if (!(key in fields)) fields[key] = issue.message;
  }
  return fields;
}

type RouteHandler<TArgs extends unknown[]> = (
  request: Request,
  ...args: TArgs
) => Promise<Response> | Response;

/** Wraps a route handler: AppError and ZodError become standard errors, anything else is a 500. */
export function handleRoute<TArgs extends unknown[]>(
  handler: RouteHandler<TArgs>,
): (request: Request, ...args: TArgs) => Promise<Response> {
  return async (request, ...args) => {
    try {
      return await handler(request, ...args);
    } catch (error) {
      if (error instanceof AppError) {
        return fail(error.code, error.message, error.status, error.fields, error.headers);
      }
      if (error instanceof ZodError) {
        return fail(
          "VALIDATION_ERROR",
          "Please check the highlighted fields.",
          400,
          zodFieldErrors(error),
        );
      }
      const requestId = crypto.randomUUID();
      console.error(`[${requestId}] Unhandled route error`, error);
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INTERNAL_ERROR",
            message: "Something went wrong. Please try again.",
            requestId,
          },
        } satisfies ApiFailure,
        { status: 500 },
      );
    }
  };
}
