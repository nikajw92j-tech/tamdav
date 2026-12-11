import { Types } from "mongoose";
import { startOfUtcDay } from "@/lib/date";
import { Game } from "@/models/Game";
import { Location } from "@/models/Location";
import { Round } from "@/models/Round";
import { User } from "@/models/User";
import type { GameMode } from "@/lib/constants";
import type { AdminAnalytics, GlobalStats, ProfileStats } from "@/types/api";

export async function getProfileStats(userId: string): Promise<ProfileStats> {
  const uid = new Types.ObjectId(userId);
  const [gameAgg, bestDaily, roundAgg, continentAgg, history, modeAgg] = await Promise.all([
    Game.aggregate<{ games: number; competitive: number; points: number; avg: number; best: number }>([
      { $match: { userId: uid, status: "completed" } },
      {
        $group: {
          _id: null,
          games: { $sum: 1 },
          competitive: { $sum: { $cond: ["$competitive", 1, 0] } },
          points: { $sum: { $cond: ["$competitive", "$totalScore", 0] } },
          avg: { $avg: { $cond: ["$competitive", "$totalScore", null] } },
          best: { $max: { $cond: ["$competitive", "$totalScore", 0] } },
        },
      },
    ]),
    Game.findOne({ userId: uid, mode: "daily", status: "completed" }).sort({ totalScore: -1 }).select("totalScore").lean(),
    Round.aggregate<{ rounds: number; avg: number; perfect: number }>([
      { $match: { userId: uid, status: "guessed" } },
      {
        $group: {
          _id: null,
          rounds: { $sum: 1 },
          avg: { $avg: "$score" },
          perfect: { $sum: { $cond: [{ $lte: ["$distanceKm", 1] }, 1, 0] } },
        },
      },
    ]),
    Round.aggregate<{ _id: string; rounds: number; avg: number }>([
      { $match: { userId: uid, status: "guessed", continent: { $ne: null } } },
      { $group: { _id: "$continent", rounds: { $sum: 1 }, avg: { $avg: "$score" } } },
      { $sort: { rounds: -1, avg: -1 } },
    ]),
    Game.find({ userId: uid, status: "completed", competitive: true })
      .sort({ completedAt: -1 })
      .limit(20)
      .select("totalScore completedAt mode")
      .lean(),
    Game.aggregate<{ _id: GameMode; games: number }>([
      { $match: { userId: uid, status: "completed" } },
      { $group: { _id: "$mode", games: { $sum: 1 } } },
      { $sort: { games: -1 } },
    ]),
  ]);

  const g = gameAgg[0];
  const r = roundAgg[0];
  return {
    gamesPlayed: g?.games ?? 0,
    competitiveGames: g?.competitive ?? 0,
    roundsCompleted: r?.rounds ?? 0,
    totalPoints: g?.points ?? 0,
    averageScore: Math.round(g?.avg ?? 0),
    averageRoundScore: Math.round(r?.avg ?? 0),
    bestGameScore: g?.best ?? 0,
    bestDailyScore: bestDaily?.totalScore ?? 0,
    favoriteContinent: continentAgg[0]?._id ?? null,
    perfectGuesses: r?.perfect ?? 0,
    scoreHistory: history
      .reverse()
      .map((h) => ({ date: new Date(h.completedAt!).toISOString(), score: h.totalScore, mode: h.mode as GameMode })),
    continentBreakdown: continentAgg.map((c) => ({ continent: c._id, rounds: c.rounds, averageScore: Math.round(c.avg) })),
    modeBreakdown: modeAgg.map((m) => ({ mode: m._id, games: m.games })),
  };
}

export async function getGlobalStats(): Promise<GlobalStats> {
  const [players, gamesPlayed, roundsPlayed, locations, countries, avg] = await Promise.all([
    User.countDocuments({ suspended: { $ne: true } }),
    Game.countDocuments({ status: "completed" }),
    Round.countDocuments({ status: "guessed" }),
    Location.countDocuments({ isActive: true }),
    Location.distinct("countryCode", { isActive: true }),
    Round.aggregate<{ avg: number }>([{ $match: { status: "guessed" } }, { $group: { _id: null, avg: { $avg: "$score" } } }]),
  ]);
  return {
    players,
    gamesPlayed,
    roundsPlayed,
    locations,
    countries: countries.length,
    averageScore: Math.round(avg[0]?.avg ?? 0),
  };
}

export async function getAdminAnalytics(now = new Date()): Promise<AdminAnalytics> {
  const since24h = new Date(now.getTime() - 86_400_000);
  const since14d = new Date(startOfUtcDay(now).getTime() - 13 * 86_400_000);

  const [users, locations, activeLocations, games, completedGames, rounds, dau, avgGame, modes, gamesByDay, roundsByDay, hardest, countries] =
    await Promise.all([
      User.countDocuments(),
      Location.countDocuments(),
      Location.countDocuments({ isActive: true }),
      Game.countDocuments(),
      Game.countDocuments({ status: "completed" }),
      Round.countDocuments({ status: "guessed" }),
      Round.distinct("userId", { status: "guessed", guessedAt: { $gte: since24h } }),
      Game.aggregate<{ avg: number }>([
        { $match: { status: "completed", competitive: true } },
        { $group: { _id: null, avg: { $avg: "$totalScore" } } },
      ]),
      Game.aggregate<{ _id: GameMode; games: number }>([
        { $group: { _id: "$mode", games: { $sum: 1 } } },
        { $sort: { games: -1 } },
      ]),
      Game.aggregate<{ _id: string; games: number }>([
        { $match: { createdAt: { $gte: since14d } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, games: { $sum: 1 } } },
      ]),
      Round.aggregate<{ _id: string; rounds: number; players: string[] }>([
        { $match: { status: "guessed", guessedAt: { $gte: since14d } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$guessedAt" } },
            rounds: { $sum: 1 },
            players: { $addToSet: "$userId" },
          },
        },
      ]),
      Round.aggregate<{ _id: Types.ObjectId; plays: number; avg: number; dist: number; loc: { name: string; country: string } }>([
        { $match: { status: "guessed" } },
        { $group: { _id: "$locationId", plays: { $sum: 1 }, avg: { $avg: "$score" }, dist: { $avg: "$distanceKm" } } },
        { $sort: { avg: 1, plays: -1 } },
        { $limit: 8 },
        { $lookup: { from: "locations", localField: "_id", foreignField: "_id", as: "loc" } },
        { $unwind: "$loc" },
      ]),
      Round.aggregate<{ _id: string; rounds: number }>([
        { $match: { status: "guessed", countryCode: { $ne: null } } },
        { $group: { _id: "$countryCode", rounds: { $sum: 1 } } },
        { $sort: { rounds: -1 } },
        { $limit: 10 },
      ]),
    ]);

  const countryNames = new Map(
    (
      await Location.aggregate<{ _id: string; country: string }>([
        { $match: { countryCode: { $in: countries.map((c) => c._id) } } },
        { $group: { _id: "$countryCode", country: { $first: "$country" } } },
      ])
    ).map((c) => [c._id, c.country]),
  );

  const gamesMap = new Map(gamesByDay.map((d) => [d._id, d.games]));
  const roundsMap = new Map(roundsByDay.map((d) => [d._id, d]));
  const dailyActivity = Array.from({ length: 14 }, (_, i) => {
    const date = new Date(since14d.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    const r = roundsMap.get(date);
    return { date, games: gamesMap.get(date) ?? 0, rounds: r?.rounds ?? 0, players: r?.players.length ?? 0 };
  });

  return {
    totals: {
      users,
      locations,
      activeLocations,
      games,
      completedGames,
      rounds,
      dailyActivePlayers: dau.length,
      averageGameScore: Math.round(avgGame[0]?.avg ?? 0),
    },
    modes: modes.map((m) => ({ mode: m._id, games: m.games })),
    dailyActivity,
    hardestLocations: hardest.map((h) => ({
      id: h._id.toString(),
      name: h.loc.name,
      country: h.loc.country,
      plays: h.plays,
      averageScore: Math.round(h.avg),
      averageDistanceKm: Math.round(h.dist),
    })),
    popularCountries: countries.map((c) => ({
      countryCode: c._id,
      country: countryNames.get(c._id) ?? c._id,
      rounds: c.rounds,
    })),
  };
}
