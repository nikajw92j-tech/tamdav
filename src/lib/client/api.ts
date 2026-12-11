"use client";

import type { ApiResponse } from "@/lib/api";

export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

/** Fetches a JSON API route and unwraps the `{ success, data }` envelope. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(path, {
      ...rest,
      method: rest.method ?? (json !== undefined ? "POST" : "GET"),
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError(0, "NETWORK_ERROR", "Can't reach the server. Check your connection and try again.");
  }
  let body: ApiResponse<T> | null = null;
  try {
    body = (await res.json()) as ApiResponse<T>;
  } catch {
    /* non-JSON response */
  }
  if (!body) throw new ApiClientError(res.status, "BAD_RESPONSE", "Unexpected response from the server.");
  if (!body.success) throw new ApiClientError(res.status, body.error.code, body.error.message, body.error.details);
  return body.data;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}

/** Field errors from a VALIDATION_ERROR response, keyed by field name. */
export function fieldErrors(err: unknown): Record<string, string> {
  if (!(err instanceof ApiClientError) || err.code !== "VALIDATION_ERROR" || !err.details) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(err.details as Record<string, string[]>)) {
    if (Array.isArray(v) && v[0]) out[k] = v[0];
  }
  return out;
}
