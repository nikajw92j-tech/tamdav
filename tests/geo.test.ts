import { describe, expect, it } from "vitest";
import { accuracyPercent, formatDistance, haversineKm, isValidLatLng, scoreForDistance, wrapLng } from "@/lib/geo";
import { levelFromXp, levelProgress, xpForRound, xpToReachLevel } from "@/lib/xp";
import { pickDailyLocations } from "@/server/daily";

describe("haversine distance", () => {
  it("is zero for identical points", () => {
    expect(haversineKm({ lat: 10, lng: 20 }, { lat: 10, lng: 20 })).toBe(0);
  });
  it("matches known city distances", () => {
    // Paris -> London ≈ 343.5 km
    expect(haversineKm({ lat: 48.8566, lng: 2.3522 }, { lat: 51.5074, lng: -0.1278 })).toBeCloseTo(343.5, 0);
    // New York -> Los Angeles ≈ 3936 km
    expect(haversineKm({ lat: 40.7128, lng: -74.006 }, { lat: 34.0522, lng: -118.2437 })).toBeCloseTo(3936, -1);
  });
  it("handles the antimeridian and antipodes", () => {
    expect(haversineKm({ lat: 0, lng: 179.5 }, { lat: 0, lng: -179.5 })).toBeCloseTo(111.2, 0);
    expect(haversineKm({ lat: 0, lng: 0 }, { lat: 0, lng: 180 })).toBeCloseTo(20015.1, -1);
    expect(haversineKm({ lat: 90, lng: 0 }, { lat: -90, lng: 0 })).toBeCloseTo(20015.1, -1);
  });
  it("is symmetric", () => {
    const a = { lat: -33.86, lng: 151.21 };
    const b = { lat: 35.68, lng: 139.69 };
    expect(haversineKm(a, b)).toBeCloseTo(haversineKm(b, a), 9);
  });
});

describe("scoring", () => {
  it("gives 5000 for a perfect guess", () => {
    expect(scoreForDistance(0)).toBe(5000);
    expect(scoreForDistance(0.1)).toBe(5000);
  });
  it("follows round(5000 * exp(-d / 2000))", () => {
    expect(scoreForDistance(2000)).toBe(Math.round(5000 * Math.exp(-1)));
    expect(scoreForDistance(500)).toBe(3894);
    expect(scoreForDistance(10000)).toBe(34);
    expect(scoreForDistance(20015)).toBe(0);
  });
  it("never increases with distance", () => {
    let prev = 5001;
    for (let d = 0; d <= 20000; d += 137) {
      const s = scoreForDistance(d);
      expect(s).toBeLessThanOrEqual(prev);
      prev = s;
    }
  });
  it("returns 0 for invalid distances", () => {
    expect(scoreForDistance(NaN)).toBe(0);
    expect(scoreForDistance(-5)).toBe(0);
    expect(scoreForDistance(Infinity)).toBe(0);
  });
  it("computes accuracy", () => {
    expect(accuracyPercent(5000)).toBe(100);
    expect(accuracyPercent(2500)).toBe(50);
    expect(accuracyPercent(12345, 25000)).toBe(49.4);
    expect(accuracyPercent(10, 0)).toBe(0);
  });
});

describe("coordinate helpers", () => {
  it("validates coordinates", () => {
    expect(isValidLatLng({ lat: 0, lng: 0 })).toBe(true);
    expect(isValidLatLng({ lat: 91, lng: 0 })).toBe(false);
    expect(isValidLatLng({ lat: 0, lng: -181 })).toBe(false);
    expect(isValidLatLng({ lat: NaN, lng: 0 })).toBe(false);
    expect(isValidLatLng(null)).toBe(false);
  });
  it("wraps longitudes", () => {
    expect(wrapLng(190)).toBe(-170);
    expect(wrapLng(-190)).toBe(170);
    expect(wrapLng(540)).toBe(180);
    expect(wrapLng(45)).toBe(45);
  });
  it("formats distances", () => {
    expect(formatDistance(0.25)).toBe("250 m");
    expect(formatDistance(12.345)).toBe("12.3 km");
    expect(formatDistance(1234.5)).toBe("1,235 km");
  });
});

describe("xp & levels", () => {
  it("awards xp per round", () => {
    expect(xpForRound(5000)).toBe(100);
    expect(xpForRound(49)).toBe(0);
  });
  it("is consistent between thresholds and levels", () => {
    expect(levelFromXp(0)).toBe(1);
    for (let l = 1; l < 40; l++) {
      expect(levelFromXp(xpToReachLevel(l))).toBe(l);
      expect(levelFromXp(xpToReachLevel(l + 1) - 1)).toBe(l);
    }
    const p = levelProgress(750);
    expect(p.level).toBe(2);
    expect(p.percent).toBe(25);
  });
});

describe("daily location picking", () => {
  const pool = Array.from({ length: 30 }, (_, i) => ({
    _id: i.toString(16).padStart(24, "0"),
    continent: ["Europe", "Asia", "Africa", "Oceania", "North America", "South America"][i % 6]!,
    countryCode: `C${i % 12}`,
  }));
  it("is deterministic per date and independent of input order", () => {
    const a = pickDailyLocations(pool, "2026-12-11").map((l) => l._id);
    const b = pickDailyLocations(pool.slice().reverse(), "2026-12-11").map((l) => l._id);
    expect(a).toEqual(b);
    expect(a).toHaveLength(5);
    expect(new Set(a).size).toBe(5);
  });
  it("changes between days and prefers distinct continents", () => {
    const a = pickDailyLocations(pool, "2026-12-11");
    const b = pickDailyLocations(pool, "2026-12-12");
    expect(a.map((l) => l._id)).not.toEqual(b.map((l) => l._id));
    expect(new Set(a.map((l) => l.continent)).size).toBe(5);
  });
});
