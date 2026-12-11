import { ok, parseBody, parseQuery, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { createGameSchema, paginationSchema } from "@/lib/validation";
import { createGame, listUserGames } from "@/server/games";

/** Start a new game. Location selection happens on the server. */
export const POST = route(async (req) => {
  const me = await requireUser();
  rateLimit(`games:create:${me.id}`, 30, 60_000);
  const input = await parseBody(req, createGameSchema);
  const game = await createGame(me.id, input);
  return ok({ game }, 201);
});

/** The signed-in player's game history. */
export const GET = route(async (req) => {
  const me = await requireUser();
  const { page, pageSize } = parseQuery(req, paginationSchema);
  return ok(await listUserGames(me.id, page, pageSize));
});
