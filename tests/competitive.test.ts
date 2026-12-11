import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as games from "@/app/api/games/route";
import * as roundRoute from "@/app/api/games/[id]/round/route";
import * as guessRoute from "@/app/api/games/[id]/guess/route";
import * as finishRoute from "@/app/api/games/[id]/finish/route";
import * as daily from "@/app/api/daily-challenge/route";
import * as leaderboard from "@/app/api/leaderboard/route";
import { Game } from "@/models/Game";
import { Location } from "@/models/Location";
import { Round } from "@/models/Round";
import { User } from "@/models/User";
import { call, createUser, loginAs, resetDb, seedLocations, startDb, stopDb } from "./helpers";

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

/** Plays every round of a game, guessing `offsetDeg` degrees north of the answer. */
async function playAll(gameId: string, offsetDeg: number) {
  let total = 0;
  for (;;) {
    const r = await call(roundRoute.GET, { params: { id: gameId } });
    if (r.status !== 200) break;
    const n = r.json.data.round.roundNumber;
    const round = await Round.findOne({ gameId, roundNumber: n }).lean();
    const loc = await Location.findById(round!.locationId).lean();
    const res = await call(guessRoute.POST, {
      params: { id: gameId },
      body: { roundNumber: n, lat: Math.max(-90, Math.min(90, loc!.latitude + offsetDeg)), lng: loc!.longitude },
    });
    total = res.json.data.game.totalScore;
    if (res.json.data.isGameOver) break;
  }
  return total;
}

describe("leaderboard", () => {
  it("ranks players from real completed games and excludes practice", async () => {
    await seedLocations();
    const ace = await createUser("ace");
    const mid = await createUser("mid");
    const practiceOnly = await createUser("practiser");

    await loginAs(ace);
    const aceScore = await playAll((await call(games.POST, { body: { mode: "classic" } })).json.data.game.id, 0);
    await loginAs(mid);
    const midScore = await playAll((await call(games.POST, { body: { mode: "classic" } })).json.data.game.id, 5);
    // An unfinished game must not count.
    await call(games.POST, { body: { mode: "classic" } });

    await loginAs(practiceOnly);
    const p = (await call(games.POST, { body: { mode: "practice" } })).json.data.game.id;
    for (let i = 1; i <= 3; i++) {
      await call(roundRoute.GET, { params: { id: p } });
      await call(guessRoute.POST, { params: { id: p }, body: { roundNumber: i, lat: 0, lng: 0 } });
    }
    await call(finishRoute.POST, { params: { id: p }, body: {} });

    const res = await call(leaderboard.GET, { url: "http://localhost/api/leaderboard?period=all" });
    expect(res.status).toBe(200);
    const { entries, total, me } = res.json.data;
    expect(total).toBe(2);
    expect(entries.map((e: { username: string }) => e.username)).toEqual(["ace", "mid"]);
    expect(entries[0].totalPoints).toBe(aceScore);
    expect(entries[0].totalPoints).toBe(25000);
    expect(entries[1].totalPoints).toBe(midScore);
    expect(entries[0].rank).toBe(1);
    expect(entries[0].gamesPlayed).toBe(1);
    expect(me).toBeNull(); // practiser is unranked

    for (const period of ["daily", "weekly", "monthly"]) {
      const r = await call(leaderboard.GET, { url: `http://localhost/api/leaderboard?period=${period}` });
      expect(r.json.data.total).toBe(2);
    }
  });

  it("paginates and reports the current player's rank", async () => {
    await seedLocations();
    const users = [];
    for (let i = 0; i < 4; i++) users.push(await createUser(`pl${i}`));
    for (let i = 0; i < 4; i++) {
      await loginAs(users[i]!);
      await playAll((await call(games.POST, { body: { mode: "classic" } })).json.data.game.id, i * 3);
    }
    await loginAs(users[3]!);
    const page2 = await call(leaderboard.GET, { url: "http://localhost/api/leaderboard?period=all&page=2&pageSize=2" });
    expect(page2.json.data.entries.map((e: { rank: number }) => e.rank)).toEqual([3, 4]);
    expect(page2.json.data.total).toBe(4);
    const page1 = await call(leaderboard.GET, { url: "http://localhost/api/leaderboard?period=all&page=1&pageSize=2" });
    expect(page1.json.data.me.username).toBe("pl3");
    expect(page1.json.data.me.rank).toBe(4);
  });

  it("excludes old games from period boards and suspended players", async () => {
    await seedLocations();
    const old = await createUser("oldtimer");
    await loginAs(old);
    const id = (await call(games.POST, { body: { mode: "classic" } })).json.data.game.id;
    await playAll(id, 0);
    await Game.updateOne({ _id: id }, { $set: { completedAt: new Date(Date.now() - 40 * 86_400_000) } });
    expect((await call(leaderboard.GET, { url: "http://localhost/api/leaderboard?period=monthly" })).json.data.total).toBe(0);
    expect((await call(leaderboard.GET, { url: "http://localhost/api/leaderboard?period=all" })).json.data.total).toBe(1);
    await User.updateOne({ _id: old._id }, { $set: { suspended: true } });
    expect((await call(leaderboard.GET, { url: "http://localhost/api/leaderboard?period=all" })).json.data.total).toBe(0);
  });

  it("validates query parameters", async () => {
    expect((await call(leaderboard.GET, { url: "http://localhost/api/leaderboard?period=yearly" })).status).toBe(400);
    expect((await call(leaderboard.GET, { url: "http://localhost/api/leaderboard?page=-1" })).status).toBe(400);
  });
});

describe("daily challenge", () => {
  it("gives every player the same locations and one official attempt", async () => {
    await seedLocations();
    const a = await createUser("alice");
    const b = await createUser("bob");

    await loginAs(a);
    const ga = (await call(daily.POST, { body: {} })).json.data.game;
    expect(ga.mode).toBe("daily");
    // Starting again resumes the same active attempt.
    expect((await call(daily.POST, { body: {} })).json.data.game.id).toBe(ga.id);
    await playAll(ga.id, 1);
    const again = await call(daily.POST, { body: {} });
    expect(again.status).toBe(409);
    expect(again.json.error.code).toBe("DAILY_ALREADY_PLAYED");
    // The daily mode via /api/games obeys the same rule.
    expect((await call(games.POST, { body: { mode: "daily" } })).status).toBe(409);

    await loginAs(b);
    const gb = (await call(daily.POST, { body: {} })).json.data.game;
    const [da, db] = await Promise.all([Game.findById(ga.id).lean(), Game.findById(gb.id).lean()]);
    expect(db!.locationIds.map(String)).toEqual(da!.locationIds.map(String));

    const info = await call(daily.GET);
    expect(info.json.data.attempt.gameId).toBe(gb.id);
    expect(info.json.data.leaderboard[0].username).toBe("alice");
    expect(new Date(info.json.data.nextResetAt).getUTCHours()).toBe(0);
  });

  it("rejects concurrent duplicate starts at the database level", async () => {
    await seedLocations();
    const u = await createUser("racer");
    await loginAs(u);
    const results = await Promise.all(Array.from({ length: 5 }, () => call(daily.POST, { body: {} })));
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(new Set(results.map((r) => r.json.data.game.id)).size).toBe(1);
    expect(await Game.countDocuments({ userId: u._id, mode: "daily" })).toBe(1);
  });

  it("abandoning still uses up the daily attempt", async () => {
    await seedLocations();
    await loginAs(await createUser("quitter"));
    const g = (await call(daily.POST, { body: {} })).json.data.game;
    await call(finishRoute.POST, { params: { id: g.id }, body: {} });
    expect((await call(daily.POST, { body: {} })).status).toBe(409);
  });
});
