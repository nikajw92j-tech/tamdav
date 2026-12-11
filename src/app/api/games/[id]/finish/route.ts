import { ok, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { finishGame } from "@/server/games";

/** End a game early (practice "finish" or quitting a game). */
export const POST = route<{ id: string }>(async (_req, { params }) => {
  const me = await requireUser();
  const { id } = await params;
  return ok({ game: await finishGame(me.id, id) });
});
