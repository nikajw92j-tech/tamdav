import { ok, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { getGameDetail } from "@/server/games";

/** Game state, with only already-guessed rounds revealed. Owner only. */
export const GET = route<{ id: string }>(async (_req, { params }) => {
  const me = await requireUser();
  const { id } = await params;
  return ok({ game: await getGameDetail(me.id, id) });
});
