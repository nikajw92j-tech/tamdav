import { ok, parseBody, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { guessSchema } from "@/lib/validation";
import { submitGuess } from "@/server/games";

/** Submit a guess. Distance and score are computed here, never by the client. */
export const POST = route<{ id: string }>(async (req, { params }) => {
  const me = await requireUser();
  rateLimit(`guess:${me.id}`, 30, 60_000);
  const { id } = await params;
  const input = await parseBody(req, guessSchema);
  return ok(await submitGuess(me.id, id, input));
});
