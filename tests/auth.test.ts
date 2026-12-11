import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as register from "@/app/api/auth/register/route";
import * as login from "@/app/api/auth/login/route";
import * as logout from "@/app/api/auth/logout/route";
import * as me from "@/app/api/auth/me/route";
import * as profile from "@/app/api/users/profile/route";
import { User } from "@/models/User";
import { call, createUser, loginAs, resetDb, sessionCookie, startDb, stopDb } from "./helpers";

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

const valid = { username: "Explorer_1", email: "Explorer@Example.com", password: "secret123", confirmPassword: "secret123" };

describe("registration", () => {
  it("creates an account, hashes the password and signs in", async () => {
    const res = await call(register.POST, { body: valid });
    expect(res.status).toBe(201);
    expect(res.json.success).toBe(true);
    expect(res.json.data.user.username).toBe("Explorer_1");
    expect(res.json.data.user.email).toBe("explorer@example.com");
    expect(JSON.stringify(res.json)).not.toContain("passwordHash");
    expect(sessionCookie()).toBeTruthy();

    const stored = await User.findOne({ usernameLower: "explorer_1" }).select("+passwordHash").lean();
    expect(stored!.passwordHash).not.toBe("secret123");
    expect(stored!.passwordHash.startsWith("$2")).toBe(true);
  });

  it("validates fields", async () => {
    const cases = [
      { ...valid, username: "ab" },
      { ...valid, username: "bad name!" },
      { ...valid, username: "admin" },
      { ...valid, email: "not-an-email" },
      { ...valid, password: "short1", confirmPassword: "short1" },
      { ...valid, password: "lettersonly", confirmPassword: "lettersonly" },
      { ...valid, confirmPassword: "different1" },
    ];
    for (const [i, body] of cases.entries()) {
      const res = await call(register.POST, { body, ip: `10.1.0.${i}` });
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.json.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("rejects duplicate usernames (case-insensitive) and emails", async () => {
    expect((await call(register.POST, { body: valid })).status).toBe(201);
    const dupUser = await call(register.POST, { body: { ...valid, email: "other@example.com", username: "EXPLORER_1" } });
    expect(dupUser.status).toBe(409);
    expect(dupUser.json.error.code).toBe("USERNAME_TAKEN");
    const dupEmail = await call(register.POST, { body: { ...valid, username: "someone" } });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.json.error.code).toBe("EMAIL_TAKEN");
  });

  it("rejects malformed JSON", async () => {
    const res = await call(register.POST, { body: "{not json" });
    expect(res.status).toBe(400);
    expect(res.json.error.code).toBe("INVALID_JSON");
  });
});

describe("login / logout / session", () => {
  it("logs in with email or username and rejects bad passwords", async () => {
    await createUser("traveller", { password: "goodpass1" });
    const bad = await call(login.POST, { body: { identifier: "traveller", password: "wrongpass1" } });
    expect(bad.status).toBe(401);
    expect(bad.json.error.code).toBe("INVALID_CREDENTIALS");
    expect(sessionCookie()).toBeUndefined();

    const unknown = await call(login.POST, { body: { identifier: "nobody@example.com", password: "goodpass1" } });
    expect(unknown.status).toBe(401);
    expect(unknown.json.error.message).toBe(bad.json.error.message); // no user enumeration

    const byName = await call(login.POST, { body: { identifier: "TRAVELLER", password: "goodpass1" } });
    expect(byName.status).toBe(200);
    const byEmail = await call(login.POST, { body: { identifier: "traveller@example.com", password: "goodpass1" } });
    expect(byEmail.status).toBe(200);
    expect(sessionCookie()).toBeTruthy();

    const who = await call(me.GET);
    expect(who.json.data.user.username).toBe("traveller");

    await call(logout.POST, { body: {} });
    expect(sessionCookie()).toBeUndefined();
    expect((await call(me.GET)).json.data.user).toBeNull();
  });

  it("blocks suspended accounts and invalidates their sessions", async () => {
    const u = await createUser("suspect", { password: "goodpass1" });
    await loginAs(u);
    expect((await call(me.GET)).json.data.user.username).toBe("suspect");
    await User.updateOne({ _id: u._id }, { $set: { suspended: true }, $inc: { tokenVersion: 1 } });
    expect((await call(me.GET)).json.data.user).toBeNull();
    const res = await call(login.POST, { body: { identifier: "suspect", password: "goodpass1" } });
    expect(res.status).toBe(403);
  });

  it("rejects forged session tokens", async () => {
    const { jar } = await import("./helpers");
    jar.set("wai_session", "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.forged");
    expect((await call(me.GET)).json.data.user).toBeNull();
    expect((await call(profile.GET)).status).toBe(401);
  });

  it("rate-limits repeated failed logins", async () => {
    await createUser("target", { password: "goodpass1" });
    let last = 0;
    for (let i = 0; i < 10; i++) {
      last = (await call(login.POST, { body: { identifier: "target", password: "nope12345" } })).status;
    }
    expect(last).toBe(429);
  });
});

describe("profile", () => {
  it("requires authentication", async () => {
    expect((await call(profile.GET)).status).toBe(401);
    expect((await call(profile.PATCH, { method: "PATCH", body: { bio: "hi" } })).status).toBe(401);
  });

  it("updates allowed fields only and enforces unique usernames", async () => {
    const u = await createUser("alpha");
    await createUser("beta");
    await loginAs(u);

    const ok = await call(profile.PATCH, { method: "PATCH", body: { bio: "Map nerd", avatar: "preset:ocean", username: "Alpha2" } });
    expect(ok.status).toBe(200);
    expect(ok.json.data.user.username).toBe("Alpha2");

    const taken = await call(profile.PATCH, { method: "PATCH", body: { username: "BETA" } });
    expect(taken.status).toBe(409);

    const cheat = await call(profile.PATCH, { method: "PATCH", body: { xp: 999999 } });
    expect(cheat.status).toBe(400);
    const roleCheat = await call(profile.PATCH, { method: "PATCH", body: { role: "admin" } });
    expect(roleCheat.status).toBe(400);
    const stored = await User.findById(u._id).lean();
    expect(stored!.xp).toBe(0);
    expect(stored!.role).toBe("user");

    const badAvatar = await call(profile.PATCH, { method: "PATCH", body: { avatar: "javascript:alert(1)" } });
    expect(badAvatar.status).toBe(400);

    const full = await call(profile.GET);
    expect(full.json.data.user.bio).toBe("Map nerd");
    expect(full.json.data.stats.gamesPlayed).toBe(0);
    expect(full.json.data.achievements.length).toBeGreaterThan(5);
  });
});
