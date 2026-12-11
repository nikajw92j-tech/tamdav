import { Types } from "mongoose";
import { ROUNDS_PER_GAME } from "@/lib/constants";
import { utcDateKey } from "@/lib/date";
import { ApiError } from "@/lib/errors";
import { hashString, seededRandom, seededShuffle } from "@/lib/random";
import { DailyChallenge } from "@/models/DailyChallenge";
import { Location } from "@/models/Location";

/**
 * Deterministically chooses the day's locations from the active pool, preferring
 * distinct continents and countries so the set feels varied.
 */
export function pickDailyLocations(
  pool: Array<{ _id: Types.ObjectId | string; continent: string; countryCode: string }>,
  dateKey: string,
  count = ROUNDS_PER_GAME,
) {
  const sorted = pool.slice().sort((a, b) => a._id.toString().localeCompare(b._id.toString()));
  const shuffled = seededShuffle(sorted, seededRandom(hashString(`where-am-i:${dateKey}`)));
  const chosen: typeof pool = [];
  const continents = new Set<string>();
  const countries = new Set<string>();
  // Pass 1: new continent and new country. Pass 2: new country. Pass 3: anything left.
  const passes: Array<(l: (typeof pool)[number]) => boolean> = [
    (l) => !continents.has(l.continent) && !countries.has(l.countryCode),
    (l) => !countries.has(l.countryCode),
    () => true,
  ];
  for (const ok of passes) {
    for (const l of shuffled) {
      if (chosen.length >= count) break;
      if (chosen.includes(l) || !ok(l)) continue;
      chosen.push(l);
      continents.add(l.continent);
      countries.add(l.countryCode);
    }
  }
  return chosen;
}

/** Returns today's challenge, creating it on first request (race-safe). */
export async function getOrCreateDailyChallenge(dateKey: string = utcDateKey()) {
  const existing = await DailyChallenge.findOne({ date: dateKey }).lean();
  if (existing) return existing;

  const pool = await Location.find({ isActive: true, imageUrl: { $ne: "" } })
    .select("_id continent countryCode")
    .lean();
  if (pool.length < ROUNDS_PER_GAME) {
    throw new ApiError(503, "NOT_ENOUGH_LOCATIONS", "The daily challenge is not available yet. Not enough locations.");
  }
  const picked = pickDailyLocations(pool, dateKey);
  try {
    await DailyChallenge.updateOne(
      { date: dateKey },
      { $setOnInsert: { date: dateKey, locationIds: picked.map((p) => p._id) } },
      { upsert: true },
    );
  } catch (e) {
    if ((e as { code?: number }).code !== 11000) throw e;
  }
  return (await DailyChallenge.findOne({ date: dateKey }).lean())!;
}
