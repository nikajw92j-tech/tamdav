import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as adminLocations from "@/app/api/admin/locations/route";
import * as adminLocation from "@/app/api/admin/locations/[id]/route";
import * as adminUsers from "@/app/api/admin/users/route";
import * as adminUser from "@/app/api/admin/users/[id]/route";
import * as analytics from "@/app/api/admin/analytics/route";
import * as games from "@/app/api/games/route";
import * as roundRoute from "@/app/api/games/[id]/round/route";
import * as guessRoute from "@/app/api/games/[id]/guess/route";
import * as stats from "@/app/api/stats/route";
import * as me from "@/app/api/auth/me/route";
import { Location } from "@/models/Location";
import { User } from "@/models/User";
import { call, createUser, loginAs, resetDb, seedLocations, setSession, startDb, stopDb } from "./helpers";

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

const newLocation = {
  name: "Ha Long Bay",
  country: "Vietnam",
  countryCode: "vn",
  continent: "Asia",
  latitude: 20.91,
  longitude: 107.18,
  imageUrl: "https://upload.wikimedia.org/x/halong.jpg",
  imageSource: "https://commons.wikimedia.org/wiki/File:Halong.jpg",
  imageAttribution: "Someone — CC BY-SA 4.0, via Wikimedia Commons",
  difficulty: "medium",
  category: "Nature",
  description: "Limestone karsts in the Gulf of Tonkin.",
  gallery: [
    {
      imageUrl: "https://upload.wikimedia.org/x/halong-2.jpg",
      imageSource: "https://commons.wikimedia.org/wiki/File:Halong_2.jpg",
      imageAttribution: "Someone else — CC BY 4.0, via Wikimedia Commons",
      license: "CC BY 4.0",
    },
  ],
};

describe("admin authorization", () => {
  it("rejects anonymous users and regular players on every admin endpoint", async () => {
    const endpoints = [
      () => call(adminLocations.GET),
      () => call(adminLocations.POST, { body: newLocation }),
      () => call(adminLocation.PATCH, { method: "PATCH", params: { id: "0123456789abcdef01234567" }, body: { isActive: false } }),
      () => call(adminLocation.DELETE, { method: "DELETE", params: { id: "0123456789abcdef01234567" } }),
      () => call(adminUsers.GET),
      () => call(adminUser.GET, { params: { id: "0123456789abcdef01234567" } }),
      () => call(adminUser.PATCH, { method: "PATCH", params: { id: "0123456789abcdef01234567" }, body: { role: "admin" } }),
      () => call(analytics.GET),
    ];
    setSession(undefined);
    for (const e of endpoints) expect((await e()).status).toBe(401);
    await loginAs(await createUser("pleb"));
    for (const e of endpoints) expect((await e()).status).toBe(403);
    expect(await Location.countDocuments()).toBe(0);
  });

  it("re-checks the role from the database, not the token", async () => {
    const admin = await createUser("boss", { role: "admin" });
    await loginAs(admin);
    expect((await call(analytics.GET)).status).toBe(200);
    await User.updateOne({ _id: admin._id }, { $set: { role: "user" } });
    expect((await call(analytics.GET)).status).toBe(403);
  });
});

describe("location management", () => {
  it("creates, lists, updates, deactivates and deletes locations", async () => {
    await loginAs(await createUser("boss", { role: "admin" }));
    const created = await call(adminLocations.POST, { body: newLocation });
    expect(created.status).toBe(201);
    const id = created.json.data.location.id;
    expect(created.json.data.location.countryCode).toBe("VN");

    const dup = await call(adminLocations.POST, { body: newLocation });
    expect(dup.status).toBe(409);

    const invalid = await call(adminLocations.POST, { body: { ...newLocation, name: "X2", latitude: 123 } });
    expect(invalid.status).toBe(400);
    const badUrl = await call(adminLocations.POST, { body: { ...newLocation, name: "X3", imageUrl: "http://insecure.example/a.jpg" } });
    expect(badUrl.status).toBe(400);
    const noAttribution = await call(adminLocations.POST, { body: { ...newLocation, name: "X4", imageAttribution: "" } });
    expect(noAttribution.status).toBe(400);

    const list = await call(adminLocations.GET, { url: "http://localhost/api/admin/locations?q=long" });
    expect(list.json.data.total).toBe(1);

    const upd = await call(adminLocation.PATCH, { method: "PATCH", params: { id }, body: { isActive: false, difficulty: "hard" } });
    expect(upd.status).toBe(200);
    expect(upd.json.data.location.isActive).toBe(false);
    // Partial updates leave the fields that weren't sent untouched.
    expect(upd.json.data.location.description).toBe(newLocation.description);
    expect(upd.json.data.location.gallery).toHaveLength(1);
    const tooMany = await call(adminLocation.PATCH, {
      method: "PATCH",
      params: { id },
      body: { gallery: Array(5).fill(newLocation.gallery[0]) },
    });
    expect(tooMany.status).toBe(400);

    const inactive = await call(adminLocations.GET, { url: "http://localhost/api/admin/locations?status=inactive" });
    expect(inactive.json.data.total).toBe(1);

    const del = await call(adminLocation.DELETE, { method: "DELETE", params: { id } });
    expect(del.json.data.deleted).toBe(true);
    expect(await Location.countDocuments()).toBe(0);
    expect((await call(adminLocation.DELETE, { method: "DELETE", params: { id } })).status).toBe(404);
  });

  it("deactivates instead of deleting locations that have been played", async () => {
    await seedLocations();
    const admin = await createUser("boss", { role: "admin" });
    await loginAs(admin);
    const g = (await call(games.POST, { body: { mode: "classic" } })).json.data.game;
    await call(roundRoute.GET, { params: { id: g.id } });
    await call(guessRoute.POST, { params: { id: g.id }, body: { roundNumber: 1, lat: 0, lng: 0 } });
    const { Round } = await import("@/models/Round");
    const played = await Round.findOne({ gameId: g.id }).lean();
    const res = await call(adminLocation.DELETE, { method: "DELETE", params: { id: String(played!.locationId) } });
    expect(res.json.data).toEqual({ deleted: false, deactivated: true });
    expect((await Location.findById(played!.locationId).lean())!.isActive).toBe(false);
  });
});

describe("user management & analytics", () => {
  it("searches users, changes roles, suspends, and protects self", async () => {
    const admin = await createUser("boss", { role: "admin" });
    const target = await createUser("target");
    await loginAs(admin);

    const search = await call(adminUsers.GET, { url: "http://localhost/api/admin/users?q=targ" });
    expect(search.json.data.total).toBe(1);
    expect(search.json.data.items[0].email).toBe("target@example.com");
    expect(JSON.stringify(search.json)).not.toContain("passwordHash");

    const promote = await call(adminUser.PATCH, { method: "PATCH", params: { id: String(target._id) }, body: { role: "admin" } });
    expect(promote.json.data.user.role).toBe("admin");

    const suspend = await call(adminUser.PATCH, { method: "PATCH", params: { id: String(target._id) }, body: { suspended: true } });
    expect(suspend.json.data.user.suspended).toBe(true);

    // The suspended user's existing session no longer works.
    await loginAs({ _id: target._id, tokenVersion: 0 });
    expect((await call(me.GET)).json.data.user).toBeNull();

    await loginAs(admin);
    const self = await call(adminUser.PATCH, { method: "PATCH", params: { id: String(admin._id) }, body: { role: "user" } });
    expect(self.status).toBe(400);

    const detail = await call(adminUser.GET, { params: { id: String(target._id) } });
    expect(detail.json.data.user.username).toBe("target");
  });

  it("returns analytics from real records", async () => {
    await seedLocations();
    const admin = await createUser("boss", { role: "admin" });
    await loginAs(admin);
    const g = (await call(games.POST, { body: { mode: "classic" } })).json.data.game;
    await call(roundRoute.GET, { params: { id: g.id } });
    await call(guessRoute.POST, { params: { id: g.id }, body: { roundNumber: 1, lat: 0, lng: 0 } });
    const res = await call(analytics.GET);
    expect(res.status).toBe(200);
    const d = res.json.data;
    expect(d.totals.users).toBe(1);
    expect(d.totals.locations).toBe(11);
    expect(d.totals.games).toBe(1);
    expect(d.totals.rounds).toBe(1);
    expect(d.totals.dailyActivePlayers).toBe(1);
    expect(d.modes[0]).toEqual({ mode: "classic", games: 1 });
    expect(d.dailyActivity).toHaveLength(14);
    expect(d.dailyActivity.at(-1).rounds).toBe(1);
    expect(d.hardestLocations).toHaveLength(1);
    expect(d.popularCountries).toHaveLength(1);

    const pub = await call(stats.GET);
    expect(pub.json.data.locations).toBe(11);
    expect(pub.json.data.roundsPlayed).toBe(1);
  });
});
