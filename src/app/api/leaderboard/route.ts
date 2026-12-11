import { ok, parseQuery, route } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { leaderboardQuerySchema } from "@/lib/validation";
import { getLeaderboard } from "@/server/leaderboard";

export const GET = route(async (req) => {
  const { period, page, pageSize } = parseQuery(req, leaderboardQuerySchema);
  const me = await getSessionUser();
  return ok(await getLeaderboard({ period, page, pageSize, userId: me?.id }));
});
