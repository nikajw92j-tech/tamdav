import { ok, route } from "@/lib/api";
import { usernameSchema } from "@/lib/validation";
import { notFound } from "@/lib/errors";
import { getProfile } from "@/server/users";

/** Public profile of any player (no email or private data). */
export const GET = route<{ username: string }>(async (_req, { params }) => {
  const { username } = await params;
  const parsed = usernameSchema.safeParse(decodeURIComponent(username));
  if (!parsed.success) throw notFound("Player");
  const profile = await getProfile({ username: parsed.data });
  return ok({ ...profile, recentGames: profile.recentGames.slice(0, 5) });
});
