import { Types } from "mongoose";
import {
  GAME_TTL_HOURS,
  MAX_ROUND_SCORE,
  MIN_ROUNDS_PER_GAME,
  ROUNDS_PER_GAME,
  type Continent,
  type GameMode,
} from "@/lib/constants";
import { utcDateKey } from "@/lib/date";
import { ApiError, conflict, notFound } from "@/lib/errors";
import { haversineKm, scoreForDistance } from "@/lib/geo";
import { GAME_COMPLETION_XP, levelFromXp, xpForRound } from "@/lib/xp";
import { isValidObjectId } from "@/lib/db";
import { Game, type GameDoc } from "@/models/Game";
import { Location } from "@/models/Location";
import { Round } from "@/models/Round";
import { User } from "@/models/User";
import type { GameDetail, GameSummary, GuessResponse, RoundState } from "@/types/api";
import { evaluateAchievements } from "./achievements";
import { getOrCreateDailyChallenge } from "./daily";
import { serializeGame, serializeRound, type LeanLocation } from "./serialize";

export type CreateGameInput =
  | { mode: "classic" }
  | { mode: "daily" }
  | { mode: "practice"; continent?: Continent }
  | { mode: "country"; countryCode: string }
  | { mode: "continent"; continent: Continent };

type LeanGame = GameDoc;

const playableFilter = () => ({ isActive: true, imageUrl: { $nin: ["", null] } });

function locationMatch(game: Pick<LeanGame, "filter">) {
  const match: Record<string, unknown> = playableFilter();
  if (game.filter?.countryCode) match.countryCode = game.filter.countryCode;
  if (game.filter?.continent) match.continent = game.filter.continent;
  return match;
}

async function sampleLocationIds(match: Record<string, unknown>, size: number, exclude: Types.ObjectId[] = []) {
  const docs = await Location.aggregate<{ _id: Types.ObjectId }>([
    { $match: exclude.length ? { ...match, _id: { $nin: exclude } } : match },
    { $sample: { size } },
    { $project: { _id: 1 } },
  ]);
  return docs.map((d) => d._id);
}

// ---------------------------------------------------------------------------
// Creating games
// ---------------------------------------------------------------------------

export async function createGame(userId: string, input: CreateGameInput): Promise<GameSummary> {
  const uid = new Types.ObjectId(userId);

  if (input.mode === "daily") return startDailyGame(uid);

  const filter: { countryCode?: string; continent?: Continent } = {};
  if (input.mode === "country") filter.countryCode = input.countryCode;
  if (input.mode === "continent" || (input.mode === "practice" && input.continent)) {
    filter.continent = input.continent;
  }
  const match = locationMatch({ filter } as Pick<LeanGame, "filter">);
  const available = await Location.countDocuments(match);

  if (input.mode === "practice") {
    if (available < 1) throw new ApiError(422, "NOT_ENOUGH_LOCATIONS", "No locations are available for practice yet.");
    const game = await Game.create({
      userId: uid,
      mode: "practice",
      filter,
      totalRounds: null,
      locationIds: [],
      competitive: false,
    });
    return serializeGame(game.toObject());
  }

  const min = input.mode === "classic" ? ROUNDS_PER_GAME : MIN_ROUNDS_PER_GAME;
  if (available < min) {
    throw new ApiError(
      422,
      "NOT_ENOUGH_LOCATIONS",
      input.mode === "country"
        ? "That country doesn't have enough locations yet. Pick another one."
        : "There aren't enough locations available for this mode yet.",
    );
  }
  const rounds = Math.min(ROUNDS_PER_GAME, available);
  const locationIds = await sampleLocationIds(match, rounds);
  const game = await Game.create({
    userId: uid,
    mode: input.mode,
    filter,
    totalRounds: locationIds.length,
    locationIds,
    competitive: true,
  });
  return serializeGame(game.toObject());
}

async function startDailyGame(uid: Types.ObjectId): Promise<GameSummary> {
  const dateKey = utcDateKey();
  const existing = await Game.findOne({ userId: uid, mode: "daily", dailyDate: dateKey }).lean();
  if (existing) {
    if (existing.status === "active") return serializeGame(existing);
    throw conflict("DAILY_ALREADY_PLAYED", "You've already played today's daily challenge. Come back tomorrow!");
  }
  const challenge = await getOrCreateDailyChallenge(dateKey);
  try {
    const game = await Game.create({
      userId: uid,
      mode: "daily",
      filter: {},
      totalRounds: challenge.locationIds.length,
      locationIds: challenge.locationIds,
      competitive: true,
      dailyDate: dateKey,
    });
    return serializeGame(game.toObject());
  } catch (e) {
    // Two simultaneous starts: the unique (userId, dailyDate) index lets only one through.
    if ((e as { code?: number }).code === 11000) {
      const g = await Game.findOne({ userId: uid, mode: "daily", dailyDate: dateKey }).lean();
      if (g?.status === "active") return serializeGame(g);
      throw conflict("DAILY_ALREADY_PLAYED", "You've already played today's daily challenge.");
    }
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Loading & validating games
// ---------------------------------------------------------------------------

/** Loads a game owned by the user. Other users' games are reported as not found. */
export async function loadOwnedGame(userId: string, gameId: string): Promise<LeanGame> {
  if (!isValidObjectId(gameId)) throw notFound("Game");
  const game = await Game.findById(gameId).lean<LeanGame>();
  if (!game || game.userId.toString() !== userId) throw notFound("Game");
  return game;
}

export function isExpired(game: Pick<LeanGame, "status" | "createdAt" | "mode" | "dailyDate">, now = new Date()) {
  if (game.status !== "active") return false;
  if (game.mode === "daily" && game.dailyDate && game.dailyDate !== utcDateKey(now)) return true;
  return now.getTime() - new Date(game.createdAt).getTime() > GAME_TTL_HOURS * 3_600_000;
}

async function assertPlayable(game: LeanGame) {
  if (isExpired(game)) {
    await Game.updateOne({ _id: game._id, status: "active" }, { $set: { status: "abandoned" } });
    throw new ApiError(410, "GAME_EXPIRED", "This game has expired. Start a new one!");
  }
  if (game.status !== "active") throw conflict("GAME_NOT_ACTIVE", "This game is already finished.");
}

// ---------------------------------------------------------------------------
// Rounds
// ---------------------------------------------------------------------------

async function resolveLocationForRound(game: LeanGame, n: number): Promise<Types.ObjectId> {
  const used = (game.locationIds ?? []) as Types.ObjectId[];
  const match = locationMatch(game);

  if (game.mode === "practice") {
    let [id] = await sampleLocationIds(match, 1, used);
    if (!id) [id] = await sampleLocationIds(match, 1, used.slice(-1)); // pool exhausted: allow repeats
    if (!id) [id] = await sampleLocationIds(match, 1);
    if (!id) throw new ApiError(422, "NOT_ENOUGH_LOCATIONS", "No locations are available.");
    await Game.updateOne({ _id: game._id }, { $push: { locationIds: id } });
    return id;
  }

  const planned = used[n - 1];
  if (!planned) throw new ApiError(500, "GAME_CORRUPT", "This game is missing round data.");
  const stillPlayable = await Location.exists({ _id: planned, ...playableFilter() });
  if (stillPlayable) return planned;

  // The planned location was deactivated or deleted after the game began: substitute it.
  const [replacement] = await sampleLocationIds(match, 1, used);
  if (!replacement) throw new ApiError(422, "NOT_ENOUGH_LOCATIONS", "No replacement location is available.");
  await Game.updateOne({ _id: game._id }, { $set: { [`locationIds.${n - 1}`]: replacement } });
  return replacement;
}

/** Returns the current round (creating it if needed). Never exposes the answer. */
export async function getCurrentRound(userId: string, gameId: string): Promise<RoundState> {
  const game = await loadOwnedGame(userId, gameId);
  await assertPlayable(game);
  const n = game.roundsCompleted + 1;
  if (game.totalRounds && n > game.totalRounds) throw conflict("GAME_COMPLETE", "All rounds have been played.");

  let round = await Round.findOne({ gameId: game._id, roundNumber: n }).lean();
  if (!round) {
    const locationId = await resolveLocationForRound(game, n);
    const loc = await Location.findById(locationId).select("continent countryCode").lean();
    try {
      round = (
        await Round.create({
          gameId: game._id,
          userId: game.userId,
          roundNumber: n,
          locationId,
          continent: loc?.continent,
          countryCode: loc?.countryCode,
          competitive: game.competitive,
        })
      ).toObject();
    } catch (e) {
      if ((e as { code?: number }).code !== 11000) throw e;
      round = await Round.findOne({ gameId: game._id, roundNumber: n }).lean();
    }
  }

  const photos = await Location.findById(round!.locationId).select("gallery.imageUrl").lean();
  const photoCount = 1 + (photos?.gallery?.length ?? 0);
  const imageUrls = Array.from({ length: photoCount }, (_, i) => `/api/games/${game._id}/image?round=${n}${i ? `&photo=${i + 1}` : ""}`);

  return {
    gameId: game._id.toString(),
    roundNumber: n,
    totalRounds: game.totalRounds ?? null,
    imageUrl: imageUrls[0],
    imageUrls,
    startedAt: new Date(round!.startedAt ?? Date.now()).toISOString(),
    totalScore: game.totalScore,
    mode: game.mode as GameMode,
  };
}

/**
 * Resolves the source URL of one of an issued round's photos (1 = main photo,
 * 2… = gallery), for the authenticated image proxy.
 */
export async function getRoundImageUrl(userId: string, gameId: string, roundNumber: number, photo = 1) {
  const game = await loadOwnedGame(userId, gameId);
  const round = await Round.findOne({ gameId: game._id, roundNumber }).select("locationId").lean();
  if (!round) throw notFound("Round");
  const loc = await Location.findById(round.locationId).select("imageUrl gallery.imageUrl").lean();
  const url = photo === 1 ? loc?.imageUrl : loc?.gallery?.[photo - 2]?.imageUrl;
  if (!url) throw notFound("Image");
  return url;
}

export interface GuessInput {
  roundNumber: number;
  lat: number;
  lng: number;
}

/**
 * Scores a guess entirely on the server. Duplicate or out-of-order submissions
 * are rejected by atomic conditional updates, so a round can only be scored once.
 */
export async function submitGuess(userId: string, gameId: string, input: GuessInput): Promise<GuessResponse> {
  const game = await loadOwnedGame(userId, gameId);
  await assertPlayable(game);

  const expected = game.roundsCompleted + 1;
  if (input.roundNumber !== expected) {
    throw conflict(
      input.roundNumber < expected ? "ALREADY_GUESSED" : "ROUND_MISMATCH",
      input.roundNumber < expected ? "You've already made a guess for this round." : "That round hasn't started yet.",
    );
  }

  const round = await Round.findOne({ gameId: game._id, roundNumber: expected }).lean();
  if (!round) throw conflict("ROUND_NOT_STARTED", "Load the round before guessing.");
  if (round.status !== "pending") throw conflict("ALREADY_GUESSED", "You've already made a guess for this round.");

  const location = await Location.findById(round.locationId).lean<LeanLocation>();
  if (!location) throw new ApiError(410, "LOCATION_REMOVED", "This location is no longer available.");

  const now = new Date();
  const distanceKm = haversineKm({ lat: input.lat, lng: input.lng }, { lat: location.latitude, lng: location.longitude });
  const score = scoreForDistance(distanceKm);
  const timeTakenMs = Math.max(0, now.getTime() - new Date(round.startedAt ?? now).getTime());

  const scored = await Round.findOneAndUpdate(
    { _id: round._id, status: "pending" },
    {
      $set: {
        status: "guessed",
        guess: { lat: input.lat, lng: input.lng },
        distanceKm,
        score,
        guessedAt: now,
        timeTakenMs,
      },
    },
    { returnDocument: "after" },
  ).lean();
  if (!scored) throw conflict("ALREADY_GUESSED", "You've already made a guess for this round.");

  const isLast = !!game.totalRounds && expected >= game.totalRounds;
  const xpGained = xpForRound(score) + (isLast ? GAME_COMPLETION_XP : 0);

  const updatedGame = await Game.findOneAndUpdate(
    { _id: game._id, status: "active", roundsCompleted: expected - 1 },
    {
      $inc: { roundsCompleted: 1, totalScore: score, maxScore: MAX_ROUND_SCORE, xpEarned: xpGained },
      ...(isLast ? { $set: { status: "completed", completedAt: now } } : {}),
    },
    { returnDocument: "after" },
  ).lean<LeanGame>();
  if (!updatedGame) {
    // Should be unreachable thanks to the round lock; roll the round back to stay consistent.
    await Round.updateOne({ _id: round._id }, { $set: { status: "pending" }, $unset: { guess: 1, distanceKm: 1, score: 1, guessedAt: 1 } });
    throw conflict("ALREADY_GUESSED", "This round was already submitted.");
  }

  const before = await User.findByIdAndUpdate(
    userId,
    { $inc: { xp: xpGained }, $set: { lastActiveAt: now } },
    { returnDocument: "before" },
  )
    .select("xp")
    .lean();
  const newAchievements = await evaluateAchievements(userId);
  const after = await User.findById(userId).select("xp").lean();
  const xpBefore = before?.xp ?? 0;
  const xpAfter = after?.xp ?? xpBefore + xpGained;

  return {
    result: serializeRound(scored, location),
    game: serializeGame(updatedGame),
    isGameOver: isLast,
    xpGained,
    level: { before: levelFromXp(xpBefore), after: levelFromXp(xpAfter), xp: xpAfter },
    newAchievements,
  };
}

/** Ends a game early. Practice games with rounds count as completed; others are abandoned. */
export async function finishGame(userId: string, gameId: string): Promise<GameSummary & { newAchievements: GuessResponse["newAchievements"] }> {
  const game = await loadOwnedGame(userId, gameId);
  if (game.status !== "active") return { ...serializeGame(game), newAchievements: [] };
  const status = game.mode === "practice" && game.roundsCompleted > 0 ? "completed" : "abandoned";
  const updated = await Game.findOneAndUpdate(
    { _id: game._id, status: "active" },
    { $set: { status, ...(status === "completed" ? { completedAt: new Date() } : {}) } },
    { returnDocument: "after" },
  ).lean<LeanGame>();
  const newAchievements = status === "completed" ? await evaluateAchievements(userId) : [];
  return { ...serializeGame(updated ?? game), newAchievements };
}

async function countryName(code?: string | null) {
  if (!code) return undefined;
  const l = await Location.findOne({ countryCode: code }).select("country").lean();
  return l?.country;
}

/** Game state with every guessed round revealed. Pending rounds stay hidden. */
export async function getGameDetail(userId: string, gameId: string): Promise<GameDetail> {
  let game = await loadOwnedGame(userId, gameId);
  if (isExpired(game)) {
    await Game.updateOne({ _id: game._id, status: "active" }, { $set: { status: "abandoned" } });
    game = { ...game, status: "abandoned" };
  }
  const rounds = await Round.find({ gameId: game._id, status: "guessed" }).sort({ roundNumber: 1 }).lean();
  const locations = await Location.find({ _id: { $in: rounds.map((r) => r.locationId) } }).lean<LeanLocation[]>();
  const byId = new Map(locations.map((l) => [l._id.toString(), l]));
  // The player chose the country, so its name is not a spoiler; individual places stay hidden until guessed.
  const name = game.mode === "country" ? await countryName(game.filter?.countryCode) : undefined;
  return {
    ...serializeGame(game, name),
    rounds: rounds.flatMap((r) => {
      const loc = byId.get(r.locationId.toString());
      return loc ? [serializeRound(r, loc)] : [];
    }),
  };
}

export async function listUserGames(userId: string, page = 1, pageSize = 10) {
  const uid = new Types.ObjectId(userId);
  const query = { userId: uid, status: { $in: ["completed", "active"] as ("completed" | "active")[] } };
  const [items, total] = await Promise.all([
    Game.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .lean<LeanGame[]>(),
    Game.countDocuments(query),
  ]);
  return { items: items.map((g) => serializeGame(g)), page, pageSize, total };
}
