import { Types } from "mongoose";
import type { z } from "zod";
import { CONTINENTS } from "@/lib/constants";
import { notFound } from "@/lib/errors";
import type { locationInputSchema, locationUpdateSchema } from "@/lib/validation";
import { Location } from "@/models/Location";
import { Round } from "@/models/Round";
import type { AdminLocation, LocationCatalog } from "@/types/api";
import { serializeLocation, type LeanLocation } from "./serialize";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Public catalogue: counts per country and continent. Never includes coordinates. */
export async function getLocationCatalog(): Promise<LocationCatalog> {
  const rows = await Location.aggregate<{ _id: string; country: string; continent: string; count: number }>([
    { $match: { isActive: true, imageUrl: { $nin: ["", null] } } },
    { $group: { _id: "$countryCode", country: { $first: "$country" }, continent: { $first: "$continent" }, count: { $sum: 1 } } },
    { $sort: { country: 1 } },
  ]);
  const continents = CONTINENTS.map((c) => ({
    continent: c,
    count: rows.filter((r) => r.continent === c).reduce((s, r) => s + r.count, 0),
  }));
  return {
    total: rows.reduce((s, r) => s + r.count, 0),
    countries: rows.map((r) => ({ countryCode: r._id, country: r.country, continent: r.continent, count: r.count })),
    continents,
  };
}

/** A handful of destinations for the landing page (name + photo only). */
export async function getFeaturedLocations(limit = 6) {
  const docs = await Location.aggregate<LeanLocation>([
    { $match: { isActive: true, difficulty: "easy" } },
    { $sample: { size: limit } },
  ]);
  return docs.map((d) => {
    const l = serializeLocation(d);
    return { id: l.id, name: l.name, country: l.country, continent: l.continent, category: l.category, imageUrl: l.imageUrl, imageSource: l.imageSource, imageAttribution: l.imageAttribution };
  });
}

export async function listLocationsForAdmin(opts: {
  q?: string;
  continent?: string;
  status?: "active" | "inactive";
  page: number;
  pageSize: number;
}) {
  const filter: Record<string, unknown> = {};
  if (opts.q) {
    const rx = { $regex: escapeRegex(opts.q), $options: "i" };
    filter.$or = [{ name: rx }, { country: rx }, { countryCode: rx }];
  }
  if (opts.continent) filter.continent = opts.continent;
  if (opts.status) filter.isActive = opts.status === "active";

  const [docs, total] = await Promise.all([
    Location.find(filter)
      .sort({ updatedAt: -1 })
      .skip((opts.page - 1) * opts.pageSize)
      .limit(opts.pageSize)
      .lean(),
    Location.countDocuments(filter),
  ]);
  const stats = await Round.aggregate<{ _id: Types.ObjectId; plays: number; avg: number }>([
    { $match: { locationId: { $in: docs.map((d) => d._id) }, status: "guessed" } },
    { $group: { _id: "$locationId", plays: { $sum: 1 }, avg: { $avg: "$score" } } },
  ]);
  const byId = new Map(stats.map((s) => [s._id.toString(), s]));
  const items: AdminLocation[] = docs.map((d) => {
    const s = byId.get(d._id.toString());
    return {
      ...serializeLocation(d as unknown as LeanLocation),
      isActive: d.isActive,
      license: d.license ?? "",
      timesPlayed: s?.plays ?? 0,
      averageScore: s ? Math.round(s.avg) : null,
      createdAt: new Date((d as { createdAt?: Date }).createdAt ?? 0).toISOString(),
      updatedAt: new Date((d as { updatedAt?: Date }).updatedAt ?? 0).toISOString(),
    };
  });
  return { items, total, page: opts.page, pageSize: opts.pageSize };
}

export async function createLocation(input: z.infer<typeof locationInputSchema>) {
  const doc = await Location.create(input);
  return doc.toObject();
}

export async function updateLocation(id: string, input: z.infer<typeof locationUpdateSchema>) {
  if (!Types.ObjectId.isValid(id)) throw notFound("Location");
  const doc = await Location.findByIdAndUpdate(id, { $set: input }, { returnDocument: "after", runValidators: true }).lean();
  if (!doc) throw notFound("Location");
  return doc;
}

/**
 * Deletes a location. Locations that already appear in played rounds are
 * deactivated instead so game history and statistics stay intact.
 */
export async function deleteLocation(id: string): Promise<{ deleted: boolean; deactivated: boolean }> {
  if (!Types.ObjectId.isValid(id)) throw notFound("Location");
  const used = await Round.exists({ locationId: new Types.ObjectId(id) });
  if (used) {
    const res = await Location.updateOne({ _id: id }, { $set: { isActive: false } });
    if (res.matchedCount === 0) throw notFound("Location");
    return { deleted: false, deactivated: true };
  }
  const res = await Location.deleteOne({ _id: id });
  if (res.deletedCount === 0) throw notFound("Location");
  return { deleted: true, deactivated: false };
}
