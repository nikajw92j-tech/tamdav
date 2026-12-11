import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/jwt";

/**
 * Fast, optimistic gate for signed-in pages: checks the session signature only.
 * This is not the security boundary — every API route re-validates the session
 * against the database, and /api/admin/* verifies the admin role there.
 */
export async function proxy(request: NextRequest) {
  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const url = new URL("/login", request.url);
  url.searchParams.set("next", pathname + search);
  const res = NextResponse.redirect(url);
  if (request.cookies.has(SESSION_COOKIE)) res.cookies.delete(SESSION_COOKIE);
  return res;
}

export const config = {
  matcher: ["/dashboard/:path*", "/play/:path*", "/profile/:path*", "/admin/:path*"],
};
