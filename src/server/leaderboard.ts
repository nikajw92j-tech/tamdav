import { Types, type PipelineStage } from "mongoose";
import { startOfUtcDay, startOfUtcMonth, startOfUtcWeek, utcDateKey } from "@/lib/date";
import { levelFromXp } from "@/lib/xp";
import { Game } from "@/models/Game";
import type { DailyInfo, LeaderboardEntry, LeaderboardResponse } from "@/types/api";

export type Period = LeaderboardResponse["period"];

export function periodStart(period: Period, now = new Date()): Date | null {
  switch (period) {
    case "daily":
      return startOfUtcDay(now);
    case "weekly":
      return startOfUtcWeek(now);
    case "monthly":
      return startOfUtcMonth(now);
    default:
      return null;
  }
}

/** Aggregation stages that build per-player totals from completed competitive games. */
function basePipeline(period: Period, now: Date): PipelineStage[] {
  const start = periodStart(period, now);
  return [
    {
      $match: {
        status: "completed",
        competitive: true, // practice games never count
        ...(start ? { completedAt: { $gte: start } } : {}),
      },
    },
    {
      $group: {
        _id: "$userId",
        totalPoints: { $sum: "$totalScore" },
        gamesPlayed: { $sum: 1 },
        averageScore: { $avg: "$totalScore" },
        bestScore: { $max: "$totalScore" },
        firstReached: { $max: "$completedAt" },
      },
    },
    { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
    { $unwind: "$user" },
    { $match: { "user.suspended": { $ne: true } } },
  ];
}

type Row = {
  _id: Types.ObjectId;
  totalPoints: number;
  gamesPlayed: number;
  averageScore: number;
  bestScore: number;
  user: { username: string; avatar?: string; xp?: number };
};

const toEntry = (r: Row, rank: number): LeaderboardEntry => ({
  rank,
  userId: r._id.toString(),
  username: r.user.username,
  avatar: r.user.avatar ?? "preset:aurora",
  level: levelFromXp(r.user.xp ?? 0),
  totalPoints: r.totalPoints,
  gamesPlayed: r.gamesPlayed,
  averageScore: Math.round(r.averageScore),
  bestScore: r.bestScore,
});

// Ties are broken by best single game, then by who got there first.
const SORT = { totalPoints: -1, bestScore: -1, firstReached: 1, _id: 1 } as const;

export async function getLeaderboard(opts: {
  period: Period;
  page: number;
  pageSize: number;
  userId?: string | null;
  now?: Date;
}): Promise<LeaderboardResponse> {
  const now = opts.now ?? new Date();
  const skip = (opts.page - 1) * opts.pageSize;
  const [res] = await Game.aggregate<{ items: Row[]; total: Array<{ n: number }> }>([
    ...basePipeline(opts.period, now),
    { $sort: SORT },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: opts.pageSize }],
        total: [{ $count: "n" }],
      },
    },
  ]);
  const entries = (res?.items ?? []).map((r, i) => toEntry(r, skip + i + 1));

  let me: LeaderboardEntry | null = null;
  if (opts.userId && Types.ObjectId.isValid(opts.userId)) {
    me = entries.find((e) => e.userId === opts.userId) ?? null;
    if (!me) {
      const [mine] = await Game.aggregate<Row & { firstReached: Date }>([
        ...basePipeline(opts.period, now),
        { $match: { _id: new Types.ObjectId(opts.userId) } },
      ]);
      if (mine) {
        const [ahead] = await Game.aggregate<{ n: number }>([
          ...basePipeline(opts.period, now),
          {
            $match: {
              $or: [
                { totalPoints: { $gt: mine.totalPoints } },
                { totalPoints: mine.totalPoints, bestScore: { $gt: mine.bestScore } },
                {
                  totalPoints: mine.totalPoints,
                  bestScore: mine.bestScore,
                  firstReached: { $lt: mine.firstReached },
                },
              ],
            },
          },
          { $count: "n" },
        ]);
        me = toEntry(mine, (ahead?.n ?? 0) + 1);
      }
    }
  }

  return {
    period: opts.period,
    page: opts.page,
    pageSize: opts.pageSize,
    total: res?.total[0]?.n ?? 0,
    entries,
    me,
  };
}

/** Rank of a user on the all-time leaderboard, or null if unranked. */
export async function getAllTimeRank(userId: string): Promise<number | null> {
  const lb = await getLeaderboard({ period: "all", page: 1, pageSize: 1, userId });
  return lb.me?.rank ?? null;
}

export async function getDailyLeaderboard(dateKey = utcDateKey(), limit = 20): Promise<{
  entries: DailyInfo["leaderboard"];
  players: number;
}> {
  const match = { mode: "daily" as const, dailyDate: dateKey, status: "completed" as const };
  const [rows, players] = await Promise.all([
    Game.aggregate<{
      userId: Types.ObjectId;
      totalScore: number;
      completedAt: Date;
      user: { username: string; avatar?: string; suspended?: boolean };
    }>([
      { $match: match },
      { $sort: { totalScore: -1, completedAt: 1 } },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
      { $unwind: "$user" },
      { $match: { "user.suspended": { $ne: true } } },
      { $limit: limit },
    ]),
    Game.countDocuments(match),
  ]);
  return {
    players,
    entries: rows.map((r, i) => ({
      rank: i + 1,
      userId: r.userId.toString(),
      username: r.user.username,
      avatar: r.user.avatar ?? "preset:aurora",
      totalScore: r.totalScore,
      completedAt: new Date(r.completedAt).toISOString(),
    })),
  };
}
