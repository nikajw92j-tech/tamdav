import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import { connectDB, disconnectDB } from "@/lib/db";
import { SESSION_COOKIE } from "@/lib/auth/jwt";
import { resetRateLimits } from "@/lib/rate-limit";
import { Location } from "@/models/Location";
import { User } from "@/models/User";
import { hashPassword } from "@/lib/auth/password";

export const jar = (globalThis as unknown as { __cookieJar: Map<string, string> }).__cookieJar;

let server: MongoMemoryServer | null = null;

export async function startDb() {
  server = await MongoMemoryServer.create();
  process.env.MONGODB_URI = server.getUri("whereami-test");
  await connectDB();
  await Promise.all(mongoose.modelNames().map((n) => mongoose.model(n).syncIndexes()));
}

export async function stopDb() {
  await disconnectDB();
  await server?.stop();
}

export async function resetDb() {
  const db = mongoose.connection.db!;
  const collections = await db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
  jar.clear();
  resetRateLimits();
}

/** Calls a route handler like Next.js would. */
export async function call(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- route handlers have route-specific params
  handler: (req: Request, ctx: { params: Promise<any> }) => Promise<Response>,
  opts: { method?: string; url?: string; body?: unknown; params?: Record<string, string>; ip?: string } = {},
) {
  const req = new Request(opts.url ?? "http://localhost/api/test", {
    method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
    headers: { "content-type": "application/json", "x-forwarded-for": opts.ip ?? "10.0.0.1" },
    body: opts.body !== undefined ? (typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body)) : undefined,
  });
  const res = await handler(req, { params: Promise.resolve(opts.params ?? {}) });
  const text = await res.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- test responses are asserted loosely
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, json, headers: res.headers };
}

export const sessionCookie = () => jar.get(SESSION_COOKIE);
export const setSession = (token: string | undefined) =>
  token ? jar.set(SESSION_COOKIE, token) : jar.delete(SESSION_COOKIE);

/** Five continents × N locations with real coordinates and placeholder image URLs. */
export const FIXTURE_LOCATIONS = [
  { name: "Eiffel Tower", country: "France", countryCode: "FR", continent: "Europe", latitude: 48.8584, longitude: 2.2945 },
  { name: "Colosseum", country: "Italy", countryCode: "IT", continent: "Europe", latitude: 41.8902, longitude: 12.4922 },
  { name: "Mont-Saint-Michel", country: "France", countryCode: "FR", continent: "Europe", latitude: 48.636, longitude: -1.5114 },
  { name: "Louvre", country: "France", countryCode: "FR", continent: "Europe", latitude: 48.8606, longitude: 2.3376 },
  { name: "Taj Mahal", country: "India", countryCode: "IN", continent: "Asia", latitude: 27.1751, longitude: 78.0421 },
  { name: "Mount Fuji", country: "Japan", countryCode: "JP", continent: "Asia", latitude: 35.3606, longitude: 138.7274 },
  { name: "Giza Pyramids", country: "Egypt", countryCode: "EG", continent: "Africa", latitude: 29.9792, longitude: 31.1342 },
  { name: "Table Mountain", country: "South Africa", countryCode: "ZA", continent: "Africa", latitude: -33.9628, longitude: 18.4098 },
  { name: "Statue of Liberty", country: "United States", countryCode: "US", continent: "North America", latitude: 40.6892, longitude: -74.0445 },
  { name: "Machu Picchu", country: "Peru", countryCode: "PE", continent: "South America", latitude: -13.1631, longitude: -72.545 },
  { name: "Sydney Opera House", country: "Australia", countryCode: "AU", continent: "Oceania", latitude: -33.8568, longitude: 151.2153 },
] as const;

export async function seedLocations(extra: Array<Record<string, unknown>> = []) {
  const docs = [...FIXTURE_LOCATIONS, ...extra].map((l, i) => ({
    ...l,
    imageUrl: `https://upload.wikimedia.org/test/${i}.jpg`,
    imageSource: `https://commons.wikimedia.org/wiki/File:Test_${i}.jpg`,
    imageAttribution: "Test author — CC BY-SA 4.0",
    category: "Landmark",
    difficulty: "easy",
  }));
  return Location.insertMany(docs);
}

export async function createUser(username: string, opts: { role?: "user" | "admin"; password?: string } = {}) {
  return User.create({
    username,
    usernameLower: username.toLowerCase(),
    email: `${username.toLowerCase()}@example.com`,
    passwordHash: await hashPassword(opts.password ?? "password123"),
    role: opts.role ?? "user",
  });
}

export async function loginAs(user: { _id: { toString(): string }; tokenVersion?: number | null }) {
  const { signSession } = await import("@/lib/auth/jwt");
  setSession(await signSession({ sub: user._id.toString(), ver: user.tokenVersion ?? 0 }));
}
