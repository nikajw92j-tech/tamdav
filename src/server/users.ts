import { Types } from "mongoose";
import type { z } from "zod";
import { ApiError, conflict, notFound } from "@/lib/errors";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/lib/auth/password";
import type { loginSchema, profileUpdateSchema, registerSchema } from "@/lib/validation";
import { User } from "@/models/User";
import { Game } from "@/models/Game";
import type { AdminUser, ProfileResponse } from "@/types/api";
import { levelFromXp } from "@/lib/xp";
import { listAchievements } from "./achievements";
import { getAllTimeRank } from "./leaderboard";
import { getProfileStats } from "./stats";
import { listUserGames } from "./games";
import { serializeUser } from "./serialize";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function registerUser(input: z.infer<typeof registerSchema>) {
  const usernameLower = input.username.toLowerCase();
  const clash = await User.findOne({ $or: [{ email: input.email }, { usernameLower }] })
    .select("email usernameLower")
    .lean();
  if (clash) {
    throw clash.email === input.email
      ? conflict("EMAIL_TAKEN", "An account with this email already exists.")
      : conflict("USERNAME_TAKEN", "That username is already taken.");
  }
  try {
    return await User.create({
      username: input.username,
      usernameLower,
      email: input.email,
      passwordHash: await hashPassword(input.password),
    });
  } catch (e) {
    // Lost a race against a concurrent registration: the unique indexes decide.
    if ((e as { code?: number }).code === 11000) {
      const key = Object.keys((e as { keyValue?: object }).keyValue ?? {})[0];
      throw key === "email"
        ? conflict("EMAIL_TAKEN", "An account with this email already exists.")
        : conflict("USERNAME_TAKEN", "That username is already taken.");
    }
    throw e;
  }
}

export async function authenticate(input: z.infer<typeof loginSchema>) {
  const id = input.identifier.trim().toLowerCase();
  const user = await User.findOne(id.includes("@") ? { email: id } : { usernameLower: id }).select("+passwordHash");
  if (!user) {
    await burnPasswordCheck(input.password);
    throw new ApiError(401, "INVALID_CREDENTIALS", "Incorrect email/username or password.");
  }
  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) throw new ApiError(401, "INVALID_CREDENTIALS", "Incorrect email/username or password.");
  if (user.suspended) throw new ApiError(403, "ACCOUNT_SUSPENDED", "This account has been suspended.");
  user.lastActiveAt = new Date();
  await user.save();
  return user;
}

export async function updateProfile(userId: string, input: z.infer<typeof profileUpdateSchema>) {
  const update: Record<string, unknown> = {};
  if (input.username !== undefined) {
    const usernameLower = input.username.toLowerCase();
    const taken = await User.exists({ usernameLower, _id: { $ne: new Types.ObjectId(userId) } });
    if (taken) throw conflict("USERNAME_TAKEN", "That username is already taken.");
    update.username = input.username;
    update.usernameLower = usernameLower;
  }
  if (input.avatar !== undefined) update.avatar = input.avatar;
  if (input.bio !== undefined) update.bio = input.bio;
  if (input.homeCountry !== undefined) update.homeCountry = input.homeCountry;
  // Only the whitelisted fields above can change; xp, role and scores cannot.
  const user = await User.findByIdAndUpdate(userId, { $set: update }, { returnDocument: "after", runValidators: true }).lean();
  if (!user) throw notFound("User");
  return { ...serializeUser(user), email: user.email };
}

export async function getProfile(
  target: { id?: string; username?: string },
  opts: { includeEmail?: boolean } = {},
): Promise<ProfileResponse> {
  const user = target.id
    ? await User.findById(target.id).lean()
    : await User.findOne({ usernameLower: (target.username ?? "").toLowerCase() }).lean();
  if (!user || (user.suspended && !opts.includeEmail)) throw notFound("Player");
  const id = user._id.toString();
  const [stats, recent, achievements, rank] = await Promise.all([
    getProfileStats(id),
    listUserGames(id, 1, 10),
    listAchievements(id),
    getAllTimeRank(id),
  ]);
  return {
    user: { ...serializeUser(user), ...(opts.includeEmail ? { email: user.email } : {}) },
    stats,
    recentGames: recent.items.filter((g) => g.status === "completed"),
    achievements,
    rank,
  };
}

export async function listUsersForAdmin(opts: { q?: string; page: number; pageSize: number }) {
  const filter = opts.q
    ? {
        $or: [
          { usernameLower: { $regex: escapeRegex(opts.q.toLowerCase()) } },
          { email: { $regex: escapeRegex(opts.q.toLowerCase()) } },
        ],
      }
    : {};
  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((opts.page - 1) * opts.pageSize)
      .limit(opts.pageSize)
      .lean(),
    User.countDocuments(filter),
  ]);
  const stats = await Game.aggregate<{ _id: Types.ObjectId; games: number; points: number }>([
    { $match: { userId: { $in: users.map((u) => u._id) }, status: "completed" } },
    {
      $group: {
        _id: "$userId",
        games: { $sum: 1 },
        points: { $sum: { $cond: ["$competitive", "$totalScore", 0] } },
      },
    },
  ]);
  const byId = new Map(stats.map((s) => [s._id.toString(), s]));
  const items: AdminUser[] = users.map((u) => {
    const s = byId.get(u._id.toString());
    return {
      id: u._id.toString(),
      username: u.username,
      email: u.email,
      role: u.role === "admin" ? "admin" : "user",
      suspended: !!u.suspended,
      avatar: u.avatar ?? "preset:aurora",
      xp: u.xp ?? 0,
      level: levelFromXp(u.xp ?? 0),
      createdAt: new Date(u.createdAt).toISOString(),
      lastActiveAt: u.lastActiveAt ? new Date(u.lastActiveAt).toISOString() : null,
      gamesPlayed: s?.games ?? 0,
      totalPoints: s?.points ?? 0,
    };
  });
  return { items, total, page: opts.page, pageSize: opts.pageSize };
}

export async function adminUpdateUser(
  actorId: string,
  targetId: string,
  input: { role?: "user" | "admin"; suspended?: boolean },
) {
  if (!Types.ObjectId.isValid(targetId)) throw notFound("User");
  if (actorId === targetId) {
    throw new ApiError(400, "CANNOT_MODIFY_SELF", "You can't change your own role or suspend yourself.");
  }
  const update: Record<string, unknown> = {};
  const inc: Record<string, number> = {};
  if (input.role !== undefined) update.role = input.role;
  if (input.suspended !== undefined) {
    update.suspended = input.suspended;
    if (input.suspended) inc.tokenVersion = 1; // sign the user out everywhere
  }
  const user = await User.findByIdAndUpdate(
    targetId,
    { $set: update, ...(Object.keys(inc).length ? { $inc: inc } : {}) },
    { returnDocument: "after" },
  ).lean();
  if (!user) throw notFound("User");
  return { id: user._id.toString(), role: user.role, suspended: user.suspended };
}
