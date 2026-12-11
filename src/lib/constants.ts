// Shared constants used by both the server and the client.

export const CONTINENTS = [
  "Europe",
  "Asia",
  "Africa",
  "North America",
  "South America",
  "Oceania",
] as const;
export type Continent = (typeof CONTINENTS)[number];

export const CATEGORIES = [
  "City",
  "Nature",
  "Beach",
  "Mountains",
  "Architecture",
  "Landmark",
  "Rural",
  "Street",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const DIFFICULTIES = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const GAME_MODES = ["classic", "daily", "practice", "country", "continent"] as const;
export type GameMode = (typeof GAME_MODES)[number];

export const MODE_LABELS: Record<GameMode, string> = {
  classic: "Classic",
  daily: "Daily Challenge",
  practice: "Practice",
  country: "Country Challenge",
  continent: "Continent Challenge",
};

export const ROLES = ["user", "admin"] as const;
export type Role = (typeof ROLES)[number];

/** Rounds in a standard game. */
export const ROUNDS_PER_GAME = 5;
/** A country game needs at least this many locations to be playable. */
export const MIN_ROUNDS_PER_GAME = 3;
export const MAX_ROUND_SCORE = 5000;
/** Active games older than this are treated as expired. */
export const GAME_TTL_HOURS = 24;

export const AVATAR_PRESETS = [
  "aurora",
  "ocean",
  "ember",
  "forest",
  "dusk",
  "glacier",
  "sunset",
  "orbit",
] as const;
export type AvatarPreset = (typeof AVATAR_PRESETS)[number];
