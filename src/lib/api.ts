import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError, type ZodType, z } from "zod";
import { ApiError } from "./errors";
import { connectDB } from "./db";

export type ApiSuccess<T> = { success: true; data: T };
export type ApiFailure = { success: false; error: { code: string; message: string; details?: unknown } };
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

const NO_STORE = { "Cache-Control": "no-store" };

export function ok<T>(data: T, status = 200) {
  return NextResponse.json<ApiSuccess<T>>({ success: true, data }, { status, headers: NO_STORE });
}

export function fail(status: number, code: string, message: string, details?: unknown) {
  const headers: Record<string, string> = { ...NO_STORE };
  if (status === 429 && details && typeof details === "object" && "retryAfter" in details) {
    headers["Retry-After"] = String((details as { retryAfter: number }).retryAfter);
  }
  return NextResponse.json<ApiFailure>(
    { success: false, error: { code, message, ...(details !== undefined ? { details } : {}) } },
    { status, headers },
  );
}

/** Converts any thrown error into a safe, consistent JSON error response. */
export function toErrorResponse(err: unknown) {
  if (err instanceof ApiError) return fail(err.status, err.code, err.message, err.details);
  if (err instanceof ZodError) {
    const flat = z.flattenError(err);
    const first = err.issues[0]?.message ?? "Invalid request.";
    return fail(400, "VALIDATION_ERROR", first, flat.fieldErrors);
  }
  if (err && typeof err === "object") {
    const e = err as { code?: number; name?: string; keyValue?: Record<string, unknown> };
    if (e.code === 11000) {
      const field = Object.keys(e.keyValue ?? {})[0] ?? "value";
      return fail(409, "DUPLICATE", `That ${field.replace("Lower", "")} is already taken.`);
    }
    if (e.name === "CastError") return fail(400, "INVALID_ID", "Invalid identifier.");
    if (e.name === "ValidationError") return fail(400, "VALIDATION_ERROR", "Invalid data.");
    if (e.name === "MongooseServerSelectionError" || e.name === "MongoNetworkError") {
      return fail(503, "DATABASE_UNAVAILABLE", "The database is currently unavailable. Please try again shortly.");
    }
  }
  console.error("[api] unexpected error:", err);
  return fail(500, "INTERNAL_ERROR", "Something went wrong on our side. Please try again.");
}

type Ctx<P> = { params: Promise<P> };

/** Wraps a route handler: connects to MongoDB and applies consistent error handling. */
export function route<P = Record<string, string>>(
  fn: (req: Request, ctx: Ctx<P>) => Promise<Response>,
) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      await connectDB();
      return await fn(req, ctx);
    } catch (err) {
      // Let Next.js control-flow signals (e.g. prerender bail-outs) through untouched.
      unstable_rethrow(err);
      return toErrorResponse(err);
    }
  };
}

export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
  return schema.parse(json);
}

export function parseQuery<T>(req: Request, schema: ZodType<T>): T {
  const params = Object.fromEntries(new URL(req.url).searchParams.entries());
  return schema.parse(params);
}
