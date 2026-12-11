import type { Types } from "mongoose";
import { accuracyPercent } from "@/lib/geo";
import { levelFromXp } from "@/lib/xp";
import type { Continent, GameMode } from "@/lib/constants";
import type { GameSummary, PublicUser, RevealedLocation, RoundResult } from "@/types/api";

type Id = Types.ObjectId | string;
const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null);

export function serializeUser(u: {
  _id: Id;
  username: string;
  avatar?: string | null;
  role?: string | null;
  xp?: number | null;
  bio?: string | null;
  homeCountry?: string | null;
  createdAt?: Date | string;
}): PublicUser {
  const xp = u.xp ?? 0;
  return {
    id: u._id.toString(),
    username: u.username,
    avatar: u.avatar ?? "preset:aurora",
    role: u.role === "admin" ? "admin" : "user",
    xp,
    level: levelFromXp(xp),
    bio: u.bio ?? "",
    homeCountry: u.homeCountry ?? "",
    createdAt: iso(u.createdAt) ?? new Date(0).toISOString(),
  };
}

export interface LeanGame {
  _id: Id;
  mode: string;
  filter?: { countryCode?: string | null; continent?: string | null } | null;
  totalRounds?: number | null;
  roundsCompleted: number;
  totalScore: number;
  maxScore: number;
  status: string;
  competitive: boolean;
  dailyDate?: string | null;
  xpEarned?: number | null;
  createdAt: Date | string;
  completedAt?: Date | string | null;
}

export function serializeGame(g: LeanGame, countryName?: string): GameSummary {
  return {
    id: g._id.toString(),
    mode: g.mode as GameMode,
    filter: {
      ...(g.filter?.countryCode ? { countryCode: g.filter.countryCode } : {}),
      ...(g.filter?.continent ? { continent: g.filter.continent as Continent } : {}),
      ...(countryName ? { country: countryName } : {}),
    },
    totalRounds: g.totalRounds ?? null,
    roundsCompleted: g.roundsCompleted,
    totalScore: g.totalScore,
    maxScore: g.maxScore,
    accuracy: accuracyPercent(g.totalScore, g.maxScore || 1),
    status: g.status as GameSummary["status"],
    competitive: g.competitive,
    dailyDate: g.dailyDate ?? null,
    xpEarned: g.xpEarned ?? 0,
    createdAt: iso(g.createdAt)!,
    completedAt: iso(g.completedAt),
  };
}

export interface LeanLocation {
  _id: Id;
  name: string;
  country: string;
  countryCode: string;
  continent: string;
  category: string;
  difficulty?: string | null;
  description?: string | null;
  latitude: number;
  longitude: number;
  imageUrl: string;
  imageSource: string;
  imageAttribution: string;
  gallery?: Array<{ imageUrl: string; imageSource: string; imageAttribution: string; license?: string | null }> | null;
}

export function serializeLocation(l: LeanLocation): RevealedLocation {
  return {
    id: l._id.toString(),
    name: l.name,
    country: l.country,
    countryCode: l.countryCode,
    continent: l.continent as RevealedLocation["continent"],
    category: l.category as RevealedLocation["category"],
    difficulty: (l.difficulty ?? "medium") as RevealedLocation["difficulty"],
    description: l.description ?? "",
    latitude: l.latitude,
    longitude: l.longitude,
    imageUrl: l.imageUrl,
    imageSource: l.imageSource,
    imageAttribution: l.imageAttribution,
    gallery: (l.gallery ?? []).map((g) => ({
      imageUrl: g.imageUrl,
      imageSource: g.imageSource,
      imageAttribution: g.imageAttribution,
      license: g.license ?? "",
    })),
  };
}

export function serializeRound(
  r: {
    roundNumber: number;
    guess?: { lat?: number | null; lng?: number | null } | null;
    distanceKm?: number | null;
    score?: number | null;
    timeTakenMs?: number | null;
  },
  location: LeanLocation,
): RoundResult {
  const score = r.score ?? 0;
  return {
    roundNumber: r.roundNumber,
    guess: { lat: r.guess?.lat ?? 0, lng: r.guess?.lng ?? 0 },
    distanceKm: Math.round((r.distanceKm ?? 0) * 1000) / 1000,
    score,
    accuracy: accuracyPercent(score),
    timeTakenMs: r.timeTakenMs ?? null,
    location: serializeLocation(location),
  };
}
