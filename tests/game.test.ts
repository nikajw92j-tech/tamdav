import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as games from "@/app/api/games/route";
import * as gameById from "@/app/api/games/[id]/route";
import * as roundRoute from "@/app/api/games/[id]/round/route";
import * as guessRoute from "@/app/api/games/[id]/guess/route";
import * as resultsRoute from "@/app/api/games/[id]/results/route";
import * as finishRoute from "@/app/api/games/[id]/finish/route";
import * as achievementsRoute from "@/app/api/achievements/route";
import * as imageRoute from "@/app/api/games/[id]/image/route";
import { getRoundImageUrl } from "@/server/games";
import { Game } from "@/models/Game";
import { Location } from "@/models/Location";
import { Round } from "@/models/Round";
import { User } from "@/models/User";
import { call, createUser, loginAs, resetDb, seedLocations, setSession, startDb, stopDb } from "./helpers";

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

async function start(body: object = { mode: "classic" }) {
  const res = await call(games.POST, { body });
  return res;
}
const getRound = (id: string) => call(roundRoute.GET, { params: { id } });
const guess = (id: string, body: object) => call(guessRoute.POST, { params: { id }, body });

/** Finds the answer of the current round straight from the DB (tests only). */
async function answerFor(gameId: string, roundNumber: number) {
  const r = await Round.findOne({ gameId, roundNumber }).lean();
  const l = await Location.findById(r!.locationId).lean();
  return { lat: l!.latitude, lng: l!.longitude };
}

describe("game creation", () => {
  it("requires authentication", async () => {
    expect((await start()).status).toBe(401);
  });

  it("creates a classic game with 5 distinct, active locations", async () => {
    await seedLocations();
    await loginAs(await createUser("player"));
    const res = await start();
    expect(res.status).toBe(201);
    const g = res.json.data.game;
    expect(g.mode).toBe("classic");
    expect(g.totalRounds).toBe(5);
    expect(g.status).toBe("active");
    expect(JSON.stringify(res.json)).not.toMatch(/latitude|longitude|locationIds/);

    const stored = await Game.findById(g.id).lean();
    expect(new Set(stored!.locationIds.map(String)).size).toBe(5);
  });

  it("randomises location selection", async () => {
    await seedLocations();
    await loginAs(await createUser("player"));
    const sets = new Set<string>();
    for (let i = 0; i < 8; i++) {
      const g = (await start()).json.data.game;
      const stored = await Game.findById(g.id).lean();
      sets.add(stored!.locationIds.map(String).join(","));
    }
    expect(sets.size).toBeGreaterThan(1);
  });

  it("never selects inactive locations", async () => {
    const locs = await seedLocations();
    // Deactivate all but 5.
    const inactive = locs.slice(5).map((l) => l._id);
    await Location.updateMany({ _id: { $in: inactive } }, { $set: { isActive: false } });
    await loginAs(await createUser("player"));
    for (let i = 0; i < 5; i++) {
      const g = (await start()).json.data.game;
      const stored = await Game.findById(g.id).lean();
      for (const id of stored!.locationIds) expect(inactive.map(String)).not.toContain(String(id));
    }
  });

  it("fails cleanly when there are not enough locations", async () => {
    await loginAs(await createUser("player"));
    const res = await start();
    expect(res.status).toBe(422);
    expect(res.json.error.code).toBe("NOT_ENOUGH_LOCATIONS");
  });

  it("validates mode input", async () => {
    await seedLocations();
    await loginAs(await createUser("player"));
    expect((await start({ mode: "hacker" })).status).toBe(400);
    expect((await start({ mode: "continent", continent: "Atlantis" })).status).toBe(400);
    expect((await start({ mode: "country", countryCode: "123" })).status).toBe(400);
  });

  it("country and continent challenges stay within their region", async () => {
    await seedLocations();
    await loginAs(await createUser("player"));
    const fr = (await start({ mode: "country", countryCode: "fr" })).json.data.game;
    expect(fr.totalRounds).toBe(3); // only 3 French fixtures
    const frLocs = await Location.find({ _id: { $in: (await Game.findById(fr.id).lean())!.locationIds } }).lean();
    expect(frLocs.every((l) => l.countryCode === "FR")).toBe(true);

    const eu = (await start({ mode: "continent", continent: "Europe" })).json.data.game;
    expect(eu.totalRounds).toBe(4);
    const euLocs = await Location.find({ _id: { $in: (await Game.findById(eu.id).lean())!.locationIds } }).lean();
    expect(euLocs.every((l) => l.continent === "Europe")).toBe(true);

    const tooFew = await start({ mode: "country", countryCode: "PE" });
    expect(tooFew.status).toBe(422);
  });
});

describe("rounds and guesses", () => {
  it("plays a full 5-round game with server-side scoring", async () => {
    await seedLocations();
    const user = await createUser("player");
    await loginAs(user);
    const g = (await start()).json.data.game;

    let expectedTotal = 0;
    for (let n = 1; n <= 5; n++) {
      const r = await getRound(g.id);
      expect(r.status).toBe(200);
      expect(r.json.data.round.roundNumber).toBe(n);
      expect(r.json.data.round.imageUrl).toBe(`/api/games/${g.id}/image?round=${n}`);
      expect(JSON.stringify(r.json)).not.toMatch(/latitude|longitude|wikimedia|"lat"|"lng"/);

      // Re-fetching the round returns the same round (no re-rolls).
      expect((await getRound(g.id)).json.data.round.roundNumber).toBe(n);

      const answer = await answerFor(g.id, n);
      const target = n === 1 ? answer : { lat: answer.lat + 1, lng: answer.lng };
      const res = await guess(g.id, { roundNumber: n, ...target });
      expect(res.status).toBe(200);
      const { result, game, isGameOver } = res.json.data;
      if (n === 1) {
        expect(result.score).toBe(5000);
        expect(result.distanceKm).toBe(0);
      } else {
        expect(result.distanceKm).toBeGreaterThan(110);
        expect(result.distanceKm).toBeLessThan(112);
        expect(result.score).toBe(Math.round(5000 * Math.exp(-result.distanceKm / 2000)));
      }
      expect(result.location.latitude).toBeCloseTo(answer.lat);
      expectedTotal += result.score;
      expect(game.totalScore).toBe(expectedTotal);
      expect(isGameOver).toBe(n === 5);
    }

    const after = await getRound(g.id);
    expect(after.status).toBe(409);

    const results = await call(resultsRoute.GET, { params: { id: g.id } });
    expect(results.status).toBe(200);
    expect(results.json.data.game.rounds).toHaveLength(5);
    expect(results.json.data.game.status).toBe("completed");
    expect(results.json.data.game.totalScore).toBe(expectedTotal);
    expect(results.json.data.game.maxScore).toBe(25000);

    expect(await Round.countDocuments({ gameId: g.id, status: "guessed" })).toBe(5);
    const stored = await User.findById(user._id).lean();
    expect(stored!.xp).toBeGreaterThan(0);

    const ach = await call(achievementsRoute.GET);
    const first = ach.json.data.achievements.find((a: { key: string }) => a.key === "first-explorer");
    expect(first.unlockedAt).not.toBeNull();
    const perfect = ach.json.data.achievements.find((a: { key: string }) => a.key === "perfect-guess");
    expect(perfect.unlockedAt).not.toBeNull();

    const history = await call(games.GET, { url: "http://localhost/api/games?page=1&pageSize=5" });
    expect(history.json.data.items[0].id).toBe(g.id);
  });

  it("ignores any score sent by the client", async () => {
    await seedLocations();
    await loginAs(await createUser("cheater"));
    const g = (await start()).json.data.game;
    await getRound(g.id);
    const res = await guess(g.id, { roundNumber: 1, lat: 0, lng: 0, score: 5000, distanceKm: 0 });
    // Unknown fields are stripped; score comes from the real distance.
    expect(res.status).toBe(200);
    const answer = await answerFor(g.id, 1);
    if (Math.abs(answer.lat) + Math.abs(answer.lng) > 5) expect(res.json.data.result.score).toBeLessThan(5000);
  });

  it("rejects missing or invalid coordinates", async () => {
    await seedLocations();
    await loginAs(await createUser("player"));
    const g = (await start()).json.data.game;
    await getRound(g.id);
    const bad = [
      { roundNumber: 1 },
      { roundNumber: 1, lat: 95, lng: 0 },
      { roundNumber: 1, lat: 0, lng: 200 },
      { roundNumber: 1, lat: "12", lng: "3" },
      { roundNumber: 1, lat: null, lng: null },
      { roundNumber: 0, lat: 1, lng: 1 },
    ];
    for (const body of bad) {
      const res = await guess(g.id, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
    expect(await Round.countDocuments({ gameId: g.id, status: "guessed" })).toBe(0);
  });

  it("prevents duplicate and concurrent submissions", async () => {
    await seedLocations();
    await loginAs(await createUser("player"));
    const g = (await start()).json.data.game;
    await getRound(g.id);
    const results = await Promise.all(Array.from({ length: 6 }, () => guess(g.id, { roundNumber: 1, lat: 10, lng: 10 })));
    const okCount = results.filter((r) => r.status === 200).length;
    expect(okCount).toBe(1);
    expect(results.filter((r) => r.status === 409).length).toBe(5);

    const again = await guess(g.id, { roundNumber: 1, lat: 10, lng: 10 });
    expect(again.status).toBe(409);
    expect(again.json.error.code).toBe("ALREADY_GUESSED");

    const stored = await Game.findById(g.id).lean();
    expect(stored!.roundsCompleted).toBe(1);
    expect(await Round.countDocuments({ gameId: g.id, status: "guessed" })).toBe(1);
  });

  it("rejects guesses for rounds that have not started", async () => {
    await seedLocations();
    await loginAs(await createUser("player"));
    const g = (await start()).json.data.game;
    const early = await guess(g.id, { roundNumber: 1, lat: 1, lng: 1 });
    expect(early.status).toBe(409);
    expect(early.json.error.code).toBe("ROUND_NOT_STARTED");
    await getRound(g.id);
    const skip = await guess(g.id, { roundNumber: 3, lat: 1, lng: 1 });
    expect(skip.status).toBe(409);
    expect(skip.json.error.code).toBe("ROUND_MISMATCH");
  });

  it("hides other players' games", async () => {
    await seedLocations();
    const owner = await createUser("owner");
    const intruder = await createUser("intruder");
    await loginAs(owner);
    const g = (await start()).json.data.game;
    await getRound(g.id);

    await loginAs(intruder);
    expect((await call(gameById.GET, { params: { id: g.id } })).status).toBe(404);
    expect((await getRound(g.id)).status).toBe(404);
    expect((await guess(g.id, { roundNumber: 1, lat: 1, lng: 1 })).status).toBe(404);
    expect((await call(resultsRoute.GET, { params: { id: g.id } })).status).toBe(404);

    setSession(undefined);
    expect((await getRound(g.id)).status).toBe(401);
  });

  it("handles invalid and expired games", async () => {
    await seedLocations();
    await loginAs(await createUser("player"));
    expect((await getRound("not-an-id")).status).toBe(404);
    expect((await getRound("0123456789abcdef01234567")).status).toBe(404);

    const g = (await start()).json.data.game;
    await getRound(g.id);
    await Game.collection.updateOne({ _id: new (await import("mongoose")).Types.ObjectId(g.id) }, { $set: { createdAt: new Date(Date.now() - 48 * 3_600_000) } });
    const res = await guess(g.id, { roundNumber: 1, lat: 1, lng: 1 });
    expect(res.status).toBe(410);
    expect(res.json.error.code).toBe("GAME_EXPIRED");
    expect((await Game.findById(g.id).lean())!.status).toBe("abandoned");
  });

  it("substitutes a location deactivated mid-game", async () => {
    await seedLocations();
    await loginAs(await createUser("player"));
    const g = (await start()).json.data.game;
    const stored = await Game.findById(g.id).lean();
    await Location.updateOne({ _id: stored!.locationIds[0] }, { $set: { isActive: false } });
    const r = await getRound(g.id);
    expect(r.status).toBe(200);
    const round = await Round.findOne({ gameId: g.id, roundNumber: 1 }).lean();
    expect(String(round!.locationId)).not.toBe(String(stored!.locationIds[0]));
  });
});

describe("practice mode", () => {
  it("allows unlimited rounds and is not competitive", async () => {
    await seedLocations();
    await loginAs(await createUser("learner"));
    const g = (await start({ mode: "practice" })).json.data.game;
    expect(g.totalRounds).toBeNull();
    expect(g.competitive).toBe(false);
    for (let n = 1; n <= 13; n++) {
      // More rounds than locations: the pool recycles.
      const r = await getRound(g.id);
      expect(r.json.data.round.roundNumber).toBe(n);
      const res = await guess(g.id, { roundNumber: n, lat: 0, lng: 0 });
      expect(res.json.data.isGameOver).toBe(false);
    }
    const fin = await call(finishRoute.POST, { params: { id: g.id }, body: {} });
    expect(fin.json.data.game.status).toBe("completed");
    expect(fin.json.data.game.roundsCompleted).toBe(13);
  });

  it("quitting a competitive game abandons it", async () => {
    await seedLocations();
    await loginAs(await createUser("quitter"));
    const g = (await start()).json.data.game;
    const fin = await call(finishRoute.POST, { params: { id: g.id }, body: {} });
    expect(fin.json.data.game.status).toBe("abandoned");
    expect((await getRound(g.id)).status).toBe(409);
  });
});

describe("multiple photos per place", () => {
  it("offers every photo of the place through the proxy without leaking sources", async () => {
    await seedLocations();
    const gallery = [1, 2, 3, 4].map((k) => ({
      imageUrl: `https://upload.wikimedia.org/test/extra-${k}.jpg`,
      imageSource: `https://commons.wikimedia.org/wiki/File:Extra_${k}.jpg`,
      imageAttribution: `Extra author ${k} — CC BY 4.0`,
      license: "CC BY 4.0",
    }));
    await Location.updateMany({}, { $set: { gallery } });
    const user = await createUser("viewer");
    await loginAs(user);
    const g = (await start()).json.data.game;

    const r = await getRound(g.id);
    const { imageUrls, imageUrl } = r.json.data.round;
    expect(imageUrls).toEqual([
      `/api/games/${g.id}/image?round=1`,
      ...[2, 3, 4, 5].map((p) => `/api/games/${g.id}/image?round=1&photo=${p}`),
    ]);
    expect(imageUrl).toBe(imageUrls[0]);
    expect(JSON.stringify(r.json)).not.toMatch(/wikimedia|Extra_|latitude/);

    // Each photo number resolves to the matching source for the owner only.
    expect(await getRoundImageUrl(String(user._id), g.id, 1, 1)).toMatch(/\/test\/\d+\.jpg$/);
    expect(await getRoundImageUrl(String(user._id), g.id, 1, 3)).toBe(gallery[1].imageUrl);
    await expect(getRoundImageUrl(String(user._id), g.id, 1, 6)).rejects.toMatchObject({ status: 404 });
    const other = await createUser("snoop");
    await expect(getRoundImageUrl(String(other._id), g.id, 1, 2)).rejects.toMatchObject({ status: 404 });

    // Invalid photo numbers and future rounds are refused before any upstream fetch.
    const bad = await call(imageRoute.GET, { url: `http://localhost/api/games/${g.id}/image?round=1&photo=9`, params: { id: g.id } });
    expect(bad.status).toBe(400);
    const future = await call(imageRoute.GET, { url: `http://localhost/api/games/${g.id}/image?round=2&photo=2`, params: { id: g.id } });
    expect(future.status).toBe(404);

    // After the guess, the reveal credits every photo.
    const answer = await answerFor(g.id, 1);
    const res = await guess(g.id, { roundNumber: 1, ...answer });
    expect(res.json.data.result.location.gallery).toHaveLength(4);
    expect(res.json.data.result.location.gallery[0].imageAttribution).toBe("Extra author 1 — CC BY 4.0");
  });

  it("uses a single photo when a place has no extra photos", async () => {
    await seedLocations();
    const user = await createUser("solo");
    await loginAs(user);
    const g = (await start()).json.data.game;
    expect((await getRound(g.id)).json.data.round.imageUrls).toEqual([`/api/games/${g.id}/image?round=1`]);
  });
});
