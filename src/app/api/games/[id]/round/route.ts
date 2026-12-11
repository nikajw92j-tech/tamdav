import { ok, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { getCurrentRound } from "@/server/games";

/** The current round: an image URL and round number. Coordinates are never included. */
export const GET = route<{ id: string }>(async (_req, { params }) => {
  const me = await requireUser();
  const { id } = await params;
  return ok({ round: await getCurrentRound(me.id, id) });
});
