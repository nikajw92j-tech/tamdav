// Payload types shared between route handlers and client components.
import type { Category, Continent, Difficulty, GameMode, Role } from "@/lib/constants";

export interface PublicUser {
  id: string;
  username: string;
  avatar: string;
  role: Role;
  xp: number;
  level: number;
  bio: string;
  homeCountry: string;
  createdAt: string;
}

export interface MeResponse {
  user: (PublicUser & { email: string }) | null;
}

export interface RoundState {
  gameId: string;
  roundNumber: number;
  totalRounds: number | null;
  /** Main photo first; every URL goes through the authenticated image proxy. */
  imageUrl: string;
  imageUrls: string[];
  startedAt: string;
  totalScore: number;
  mode: GameMode;
}

export interface GalleryPhoto {
  imageUrl: string;
  imageSource: string;
  imageAttribution: string;
  license: string;
}

export interface RevealedLocation {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  continent: Continent;
  category: Category;
  difficulty: Difficulty;
  description: string;
  latitude: number;
  longitude: number;
  imageUrl: string;
  imageSource: string;
  imageAttribution: string;
  gallery: GalleryPhoto[];
}

export interface RoundResult {
  roundNumber: number;
  guess: { lat: number; lng: number };
  distanceKm: number;
  score: number;
  accuracy: number;
  timeTakenMs: number | null;
  location: RevealedLocation;
}

export interface GameSummary {
  id: string;
  mode: GameMode;
  filter: { countryCode?: string; continent?: Continent; country?: string };
  totalRounds: number | null;
  roundsCompleted: number;
  totalScore: number;
  maxScore: number;
  accuracy: number;
  status: "active" | "completed" | "abandoned";
  competitive: boolean;
  dailyDate: string | null;
  xpEarned: number;
  createdAt: string;
  completedAt: string | null;
}

export interface GameDetail extends GameSummary {
  rounds: RoundResult[];
}

export interface AchievementInfo {
  key: string;
  name: string;
  description: string;
  icon: string;
  target: number;
  xpReward: number;
  progress: number;
  unlockedAt: string | null;
}

export interface GuessResponse {
  result: RoundResult;
  game: GameSummary;
  isGameOver: boolean;
  xpGained: number;
  level: { before: number; after: number; xp: number };
  newAchievements: AchievementInfo[];
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatar: string;
  level: number;
  totalPoints: number;
  gamesPlayed: number;
  averageScore: number;
  bestScore: number;
}

export interface LeaderboardResponse {
  period: "daily" | "weekly" | "monthly" | "all";
  page: number;
  pageSize: number;
  total: number;
  entries: LeaderboardEntry[];
  me: LeaderboardEntry | null;
}

export interface DailyInfo {
  date: string;
  nextResetAt: string;
  rounds: number;
  attempt: { gameId: string; status: GameSummary["status"]; totalScore: number; roundsCompleted: number } | null;
  leaderboard: Array<{
    rank: number;
    userId: string;
    username: string;
    avatar: string;
    totalScore: number;
    completedAt: string;
  }>;
  players: number;
}

export interface ProfileStats {
  gamesPlayed: number;
  competitiveGames: number;
  roundsCompleted: number;
  totalPoints: number;
  averageScore: number;
  averageRoundScore: number;
  bestGameScore: number;
  bestDailyScore: number;
  favoriteContinent: string | null;
  perfectGuesses: number;
  scoreHistory: Array<{ date: string; score: number; mode: GameMode }>;
  continentBreakdown: Array<{ continent: string; rounds: number; averageScore: number }>;
  modeBreakdown: Array<{ mode: GameMode; games: number }>;
}

export interface ProfileResponse {
  user: PublicUser & { email?: string };
  stats: ProfileStats;
  recentGames: GameSummary[];
  achievements: AchievementInfo[];
  rank: number | null;
}

export interface CountryOption {
  countryCode: string;
  country: string;
  continent: string;
  count: number;
}

export interface LocationCatalog {
  total: number;
  countries: CountryOption[];
  continents: Array<{ continent: string; count: number }>;
}

export interface GlobalStats {
  players: number;
  gamesPlayed: number;
  roundsPlayed: number;
  locations: number;
  countries: number;
  averageScore: number;
}

export interface AdminLocation extends RevealedLocation {
  isActive: boolean;
  license: string;
  timesPlayed: number;
  averageScore: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: Role;
  suspended: boolean;
  avatar: string;
  xp: number;
  level: number;
  createdAt: string;
  lastActiveAt: string | null;
  gamesPlayed: number;
  totalPoints: number;
}

export interface AdminAnalytics {
  totals: {
    users: number;
    locations: number;
    activeLocations: number;
    games: number;
    completedGames: number;
    rounds: number;
    dailyActivePlayers: number;
    averageGameScore: number;
  };
  modes: Array<{ mode: GameMode; games: number }>;
  dailyActivity: Array<{ date: string; games: number; rounds: number; players: number }>;
  hardestLocations: Array<{ id: string; name: string; country: string; plays: number; averageScore: number; averageDistanceKm: number }>;
  popularCountries: Array<{ countryCode: string; country: string; rounds: number }>;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}
