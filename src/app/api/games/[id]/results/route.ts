import { ok, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { conflict } from "@/lib/errors";
import { getGameDetail } from "@/server/games";
import { getDailyLeaderboard } from "@/server/leaderboard";

/** Final results of a finished game. */
export const GET = route<{ id: string }>(async (_req, { params }) => {
  const me = await requireUser();
  const { id } = await params;
  const game = await getGameDetail(me.id, id);
  if (game.status === "active") throw conflict("GAME_IN_PROGRESS", "This game is still in progress.");

  let dailyRank: number | null = null;
  if (game.mode === "daily" && game.dailyDate && game.status === "completed") {
    const board = await getDailyLeaderboard(game.dailyDate, 1000);
    dailyRank = board.entries.find((e) => e.userId === me.id)?.rank ?? null;
  }
  return ok({ game, dailyRank });
});
