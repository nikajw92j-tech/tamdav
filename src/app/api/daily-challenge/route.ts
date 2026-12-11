import { ok, route } from "@/lib/api";
import { getSessionUser, requireUser } from "@/lib/auth/session";
import { nextUtcMidnight, utcDateKey } from "@/lib/date";
import { rateLimit } from "@/lib/rate-limit";
import { Game } from "@/models/Game";
import { createGame, isExpired } from "@/server/games";
import { getDailyLeaderboard } from "@/server/leaderboard";
import { ROUNDS_PER_GAME } from "@/lib/constants";
import type { DailyInfo } from "@/types/api";

/** Today's challenge info: countdown, your attempt, and the daily leaderboard. */
export const GET = route(async () => {
  const me = await getSessionUser();
  const date = utcDateKey();
  const [board, attempt] = await Promise.all([
    getDailyLeaderboard(date, 20),
    me ? Game.findOne({ userId: me.id, mode: "daily", dailyDate: date }).lean() : null,
  ]);
  const data: DailyInfo = {
    date,
    nextResetAt: nextUtcMidnight().toISOString(),
    rounds: ROUNDS_PER_GAME,
    attempt: attempt
      ? {
          gameId: attempt._id.toString(),
          status: isExpired(attempt) ? "abandoned" : (attempt.status as "active" | "completed" | "abandoned"),
          totalScore: attempt.totalScore,
          roundsCompleted: attempt.roundsCompleted,
        }
      : null,
    leaderboard: board.entries,
    players: board.players,
  };
  return ok(data);
});

/** Start (or resume) today's official attempt. One per player per UTC day. */
export const POST = route(async () => {
  const me = await requireUser();
  rateLimit(`games:create:${me.id}`, 30, 60_000);
  return ok({ game: await createGame(me.id, { mode: "daily" }) }, 201);
});
