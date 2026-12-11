import { afterEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import * as stats from "@/app/api/stats/route";
import { connectDB, disconnectDB, isValidObjectId } from "@/lib/db";
import { DatabaseError } from "@/lib/errors";
import { MongoMemoryServer } from "mongodb-memory-server";
import { call } from "./helpers";

const original = process.env.MONGODB_URI;
afterEach(async () => {
  process.env.MONGODB_URI = original;
  await disconnectDB();
});

describe("database connection", () => {
  it("connects and reuses a single connection", async () => {
    const server = await MongoMemoryServer.create();
    process.env.MONGODB_URI = server.getUri();
    const a = await connectDB();
    const b = await connectDB();
    expect(a).toBe(b);
    expect(mongoose.connection.readyState).toBe(1);
    await disconnectDB();
    await server.stop();
  });

  it("reports a missing connection string as a 503", async () => {
    delete process.env.MONGODB_URI;
    await expect(connectDB()).rejects.toBeInstanceOf(DatabaseError);
    const res = await call(stats.GET);
    expect(res.status).toBe(503);
    expect(res.json).toEqual({
      success: false,
      error: { code: "DATABASE_UNAVAILABLE", message: expect.any(String) },
    });
    expect(JSON.stringify(res.json)).not.toContain("mongodb://");
  });

  it("reports an unreachable database as a 503 without leaking details", async () => {
    process.env.MONGODB_URI = "not-a-valid-uri";
    const res = await call(stats.GET);
    expect(res.status).toBe(503);
    expect(res.json.error.code).toBe("DATABASE_UNAVAILABLE");
    expect(JSON.stringify(res.json)).not.toContain("not-a-valid-uri");
  });

  it("validates object ids", () => {
    expect(isValidObjectId("0123456789abcdef01234567")).toBe(true);
    expect(isValidObjectId("hello")).toBe(false);
    expect(isValidObjectId("123456789012")).toBe(false);
    expect(isValidObjectId(42)).toBe(false);
  });
});
