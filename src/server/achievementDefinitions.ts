// Achievement definitions (pure data, safe to import anywhere).

export type Metric =
  | "gamesCompleted"
  | "perfectGuesses"
  | "continentsPlayed"
  | "bestGameScore"
  | "dailyCompleted"
  | "bestRoundScore"
  | "roundsCompleted";

export const ACHIEVEMENT_DEFINITIONS: Array<{
  key: string;
  name: string;
  description: string;
  icon: string;
  metric: Metric;
  target: number;
  xpReward: number;
}> = [
  { key: "first-explorer", name: "First Explorer", description: "Complete your first game.", icon: "compass", metric: "gamesCompleted", target: 1, xpReward: 100 },
  { key: "sharpshooter", name: "Sharpshooter", description: "Score 4,500+ points in a single round.", icon: "target", metric: "bestRoundScore", target: 4500, xpReward: 100 },
  { key: "perfect-guess", name: "Perfect Guess", description: "Guess a location within 1 km.", icon: "crosshair", metric: "perfectGuesses", target: 1, xpReward: 250 },
  { key: "world-traveler", name: "World Traveler", description: "Play locations from 5 continents.", icon: "globe", metric: "continentsPlayed", target: 5, xpReward: 200 },
  { key: "consistent-player", name: "Consistent Player", description: "Complete 10 games.", icon: "repeat", metric: "gamesCompleted", target: 10, xpReward: 200 },
  { key: "geography-expert", name: "Geography Expert", description: "Reach 20,000 points in one game.", icon: "graduation-cap", metric: "bestGameScore", target: 20000, xpReward: 300 },
  { key: "daily-explorer", name: "Daily Explorer", description: "Complete 7 daily challenges.", icon: "calendar-check", metric: "dailyCompleted", target: 7, xpReward: 300 },
  { key: "globetrotter", name: "Globetrotter", description: "Complete 100 rounds.", icon: "plane", metric: "roundsCompleted", target: 100, xpReward: 300 },
];
