/**
 * Database seed script.
 *
 *   npm run seed                 # locations + achievements (+ admin if ADMIN_* set)
 *   npm run seed -- --update     # also refresh existing seeded locations from the dataset
 *   npm run seed -- --sample     # development only: demo players with real played games
 *   npm run seed -- --clear-sample
 *
 * Safe to run repeatedly: nothing is duplicated.
 */
import mongoose from "mongoose";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { connectDB, disconnectDB } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth/password";
import { locationInputSchema, passwordSchema } from "../src/lib/validation";
import { Location, User, Game, Round, UserAchievement } from "../src/models";
import { ensureAchievementDefinitions } from "../src/server/achievements";

const args = new Set(process.argv.slice(2));
const SAMPLE_DOMAIN = "sample.whereami.invalid";

function log(msg: string) {
  console.log(`[seed] ${msg}`);
}

async function seedLocations() {
  const raw = JSON.parse(readFileSync(join(__dirname, "data", "locations.json"), "utf8")) as unknown[];
  let inserted = 0;
  let updated = 0;
  let galleries = 0;
  // Validate the whole dataset first so a bad record never leaves a partial import.
  const records = raw.map((item, i) => {
    const parsed = locationInputSchema.safeParse(item);
    if (!parsed.success) throw new Error(`record ${i}: ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}`);
    return parsed.data;
  });
  for (const loc of records) {
    const update = args.has("--update");
    const res = await Location.updateOne(
      { name: loc.name, countryCode: loc.countryCode },
      update ? { $set: loc } : { $setOnInsert: loc },
      { upsert: true, timestamps: update },
    );
    if (res.upsertedCount) inserted++;
    else if (res.modifiedCount) updated++;
    // Without --update, still add extra photos to existing locations that have none yet.
    else if (!update && loc.gallery.length) {
      const g = await Location.updateOne(
        { name: loc.name, countryCode: loc.countryCode, $or: [{ gallery: { $exists: false } }, { gallery: { $size: 0 } }] },
        { $set: { gallery: loc.gallery } },
      );
      if (g.modifiedCount) galleries++;
    }
  }
  log(
    `locations: ${raw.length} in dataset, ${inserted} inserted, ${updated} updated, ${raw.length - inserted - updated} unchanged` +
      (galleries ? ` (${galleries} got extra photos)` : ""),
  );
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email) {
    log("admin: ADMIN_EMAIL not set — skipping admin account");
    return;
  }
  const existing = await User.findOne({ email });
  if (existing) {
    if (existing.role !== "admin") {
      existing.role = "admin";
      await existing.save();
      log(`admin: promoted existing account ${email} to admin`);
    } else {
      log(`admin: ${email} is already an admin (password left unchanged)`);
    }
    return;
  }
  if (!password) {
    log("admin: ADMIN_PASSWORD not set and no account exists — register normally, then re-run the seed to promote it");
    return;
  }
  const strong = passwordSchema.safeParse(password);
  if (!strong.success) throw new Error(`ADMIN_PASSWORD is too weak: ${strong.error.issues[0]?.message}`);
  const username = (process.env.ADMIN_USERNAME || "admin").trim();
  await User.create({
    username,
    usernameLower: username.toLowerCase(),
    email,
    passwordHash: await hashPassword(password),
    role: "admin",
  });
  log(`admin: created admin account ${email} (username "${username}")`);
}

async function clearSample() {
  const users = await User.find({ email: { $regex: `@${SAMPLE_DOMAIN.replace(/\./g, "\\.")}$` } }).select("_id").lean();
  const ids = users.map((u) => u._id);
  await Promise.all([
    Game.deleteMany({ userId: { $in: ids } }),
    Round.deleteMany({ userId: { $in: ids } }),
    UserAchievement.deleteMany({ userId: { $in: ids } }),
    User.deleteMany({ _id: { $in: ids } }),
  ]);
  log(`sample: removed ${ids.length} sample players and their games`);
}

/** Development only: sample players who play real games through the game engine. */
async function seedSample() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to create sample players with NODE_ENV=production.");
  }
  const { createGame, getCurrentRound, submitGuess } = await import("../src/server/games");
  const players = [
    { username: "atlas_amy", skill: 1.5 },
    { username: "compass_kai", skill: 4 },
    { username: "meridian_mo", skill: 9 },
  ];
  for (const p of players) {
    const email = `${p.username}@${SAMPLE_DOMAIN}`;
    if (await User.exists({ email })) continue;
    const user = await User.create({
      username: p.username,
      usernameLower: p.username,
      email,
      passwordHash: await hashPassword(`sample-${Math.random().toString(36).slice(2)}A1`),
      avatar: "preset:ocean",
    });
    const uid = user._id.toString();
    for (let g = 0; g < 3; g++) {
      const game = await createGame(uid, { mode: "classic" });
      for (let n = 1; n <= 5; n++) {
        await getCurrentRound(uid, game.id);
        const round = await Round.findOne({ gameId: game.id, roundNumber: n }).lean();
        const loc = await Location.findById(round!.locationId).lean();
        // Simulated guess: offset from the real location by up to `skill` degrees.
        const jitter = () => (Math.random() - 0.5) * 2 * p.skill;
        await submitGuess(uid, game.id, {
          roundNumber: n,
          lat: Math.max(-90, Math.min(90, loc!.latitude + jitter())),
          lng: ((loc!.longitude + jitter() + 540) % 360) - 180,
        });
      }
    }
    log(`sample: created ${p.username} with 3 played games`);
  }
}

async function main() {
  await connectDB();
  log(`connected to ${mongoose.connection.host}/${mongoose.connection.name}`);
  await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).syncIndexes()));
  log("indexes synced");

  if (args.has("--clear-sample")) {
    await clearSample();
    return;
  }
  await seedLocations();
  await ensureAchievementDefinitions();
  log("achievements: definitions upserted");
  await seedAdmin();
  if (args.has("--sample")) await seedSample();
}

main()
  .then(() => log("done"))
  .catch((err) => {
    console.error("[seed] failed:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
