/** An error that maps to a specific HTTP response. Its message is safe to show to users. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class DatabaseError extends ApiError {
  constructor(message = "The database is currently unavailable. Please try again shortly.") {
    super(503, "DATABASE_UNAVAILABLE", message);
    this.name = "DatabaseError";
  }
}

export const unauthorized = (msg = "You need to sign in to do that.") =>
  new ApiError(401, "UNAUTHORIZED", msg);
export const forbidden = (msg = "You don't have permission to do that.") =>
  new ApiError(403, "FORBIDDEN", msg);
export const notFound = (what = "Resource") => new ApiError(404, "NOT_FOUND", `${what} not found.`);
export const conflict = (code: string, msg: string) => new ApiError(409, code, msg);
export const badRequest = (code: string, msg: string, details?: unknown) =>
  new ApiError(400, code, msg, details);
