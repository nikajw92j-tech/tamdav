import { Types } from "mongoose";
import { Achievement } from "@/models/Achievement";
import { UserAchievement } from "@/models/UserAchievement";
import { Game } from "@/models/Game";
import { Round } from "@/models/Round";
import { User } from "@/models/User";
import type { AchievementInfo } from "@/types/api";

import { ACHIEVEMENT_DEFINITIONS, type Metric } from "./achievementDefinitions";

export { ACHIEVEMENT_DEFINITIONS, type Metric };

let definitionsReady: Promise<void> | null = null;

/** Upserts achievement definitions into the database (idempotent, once per process). */
export function ensureAchievementDefinitions(): Promise<void> {
  definitionsReady ??= (async () => {
    await Achievement.bulkWrite(
      ACHIEVEMENT_DEFINITIONS.map((d, i) => ({
        updateOne: { filter: { key: d.key }, update: { $set: { ...d, order: i } }, upsert: true },
      })),
    );
  })().catch((e) => {
    definitionsReady = null;
    throw e;
  });
  return definitionsReady;
}

export async function computeMetrics(userId: string): Promise<Record<Metric, number>> {
  const uid = new Types.ObjectId(userId);
  const [gamesCompleted, dailyCompleted, bestGame, roundAgg, continents] = await Promise.all([
    Game.countDocuments({ userId: uid, status: "completed" }),
    Game.countDocuments({ userId: uid, status: "completed", mode: "daily" }),
    Game.findOne({ userId: uid, status: "completed", competitive: true })
      .sort({ totalScore: -1 })
      .select("totalScore")
      .lean(),
    Round.aggregate<{ rounds: number; best: number; perfect: number }>([
      { $match: { userId: uid, status: "guessed" } },
      {
        $group: {
          _id: null,
          rounds: { $sum: 1 },
          best: { $max: "$score" },
          perfect: { $sum: { $cond: [{ $lte: ["$distanceKm", 1] }, 1, 0] } },
        },
      },
    ]),
    Round.distinct("continent", { userId: uid, status: "guessed" }),
  ]);
  const r = roundAgg[0];
  return {
    gamesCompleted,
    dailyCompleted,
    bestGameScore: bestGame?.totalScore ?? 0,
    roundsCompleted: r?.rounds ?? 0,
    bestRoundScore: r?.best ?? 0,
    perfectGuesses: r?.perfect ?? 0,
    continentsPlayed: continents.filter(Boolean).length,
  };
}

/**
 * Recomputes achievement progress from database records and atomically unlocks
 * anything newly earned. Returns only the achievements unlocked by this call.
 */
export async function evaluateAchievements(userId: string): Promise<AchievementInfo[]> {
  await ensureAchievementDefinitions();
  const [metrics, defs] = await Promise.all([computeMetrics(userId), Achievement.find().lean()]);
  const uid = new Types.ObjectId(userId);
  const unlocked: AchievementInfo[] = [];

  for (const def of defs) {
    const value = metrics[def.metric as Metric] ?? 0;
    const progress = Math.min(value, def.target);
    await UserAchievement.updateOne(
      { userId: uid, key: def.key },
      { $max: { progress }, $setOnInsert: { achievementId: def._id, unlockedAt: null } },
      { upsert: true },
    );
    if (value >= def.target) {
      // Only one concurrent request can flip unlockedAt from null.
      const res = await UserAchievement.updateOne(
        { userId: uid, key: def.key, unlockedAt: null },
        { $set: { unlockedAt: new Date() } },
      );
      if (res.modifiedCount === 1) {
        if (def.xpReward > 0) await User.updateOne({ _id: uid }, { $inc: { xp: def.xpReward } });
        unlocked.push({
          key: def.key,
          name: def.name,
          description: def.description,
          icon: def.icon,
          target: def.target,
          xpReward: def.xpReward,
          progress,
          unlockedAt: new Date().toISOString(),
        });
      }
    }
  }
  return unlocked;
}

export async function listAchievements(userId: string): Promise<AchievementInfo[]> {
  await ensureAchievementDefinitions();
  const [defs, mine] = await Promise.all([
    Achievement.find().sort({ order: 1 }).lean(),
    UserAchievement.find({ userId: new Types.ObjectId(userId) }).lean(),
  ]);
  const byKey = new Map(mine.map((m) => [m.key, m]));
  return defs.map((d) => {
    const m = byKey.get(d.key);
    return {
      key: d.key,
      name: d.name,
      description: d.description,
      icon: d.icon,
      target: d.target,
      xpReward: d.xpReward ?? 0,
      progress: m?.progress ?? 0,
      unlockedAt: m?.unlockedAt ? new Date(m.unlockedAt).toISOString() : null,
    };
  });
}
