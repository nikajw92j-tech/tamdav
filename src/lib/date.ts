// All "day" logic uses UTC so every player shares the same daily challenge.

export function utcDateKey(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

export function startOfUtcDay(d: Date = new Date()): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function nextUtcMidnight(d: Date = new Date()): Date {
  return new Date(startOfUtcDay(d).getTime() + 86_400_000);
}

/** Monday 00:00 UTC of the current ISO week. */
export function startOfUtcWeek(d: Date = new Date()): Date {
  const day = startOfUtcDay(d);
  const dow = (day.getUTCDay() + 6) % 7; // 0 = Monday
  return new Date(day.getTime() - dow * 86_400_000);
}

export function startOfUtcMonth(d: Date = new Date()): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
}
