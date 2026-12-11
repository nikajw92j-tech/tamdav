import mongoose from "mongoose";
import { DatabaseError } from "./errors";

type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

// Reuse one connection across hot reloads and serverless invocations.
const g = globalThis as unknown as { __mongoose?: Cache };
const cached: Cache = g.__mongoose ?? (g.__mongoose = { conn: null, promise: null });

export async function connectDB(): Promise<typeof mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) return cached.conn;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new DatabaseError("The server database is not configured (MONGODB_URI is missing).");
  }

  if (!cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        serverSelectionTimeoutMS: 8000,
        maxPoolSize: 10,
      })
      .catch((err: unknown) => {
        cached.promise = null;
        console.error("[db] connection failed:", err instanceof Error ? err.message : err);
        throw new DatabaseError();
      });
  }
  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.conn = null;
    throw err;
  }
  return cached.conn;
}

export async function disconnectDB() {
  await mongoose.disconnect();
  cached.conn = null;
  cached.promise = null;
}

export const isValidObjectId = (id: unknown): id is string =>
  typeof id === "string" && mongoose.isValidObjectId(id) && /^[a-f0-9]{24}$/i.test(id);
