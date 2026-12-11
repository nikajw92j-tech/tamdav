import { cookies } from "next/headers";
import { connectDB, isValidObjectId } from "@/lib/db";
import { forbidden, unauthorized } from "@/lib/errors";
import { User } from "@/models/User";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, signSession, verifySession } from "./jwt";

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: "user" | "admin";
  avatar: string;
  xp: number;
}

/** Issues a session cookie for the user. */
export async function startSession(user: { _id: { toString(): string }; tokenVersion?: number | null }) {
  const token = await signSession({ sub: user._id.toString(), ver: user.tokenVersion ?? 0 });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function endSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/**
 * Resolves the signed-in user from the session cookie. Role and suspension
 * status are always read from the database — never trusted from the token.
 */
export async function getSessionUser(): Promise<AuthUser | null> {
  const store = await cookies();
  const session = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (!session || !isValidObjectId(session.sub)) return null;

  await connectDB();
  const user = await User.findById(session.sub)
    .select("username email role avatar xp suspended tokenVersion")
    .lean();
  if (!user || user.suspended || (user.tokenVersion ?? 0) !== session.ver) return null;

  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    role: user.role === "admin" ? "admin" : "user",
    avatar: user.avatar ?? "preset:aurora",
    xp: user.xp ?? 0,
  };
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getSessionUser();
  if (!user) throw unauthorized();
  return user;
}

export async function requireAdmin(): Promise<AuthUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw forbidden("Administrator access is required.");
  return user;
}
