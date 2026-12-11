import { ok, parseBody, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { profileUpdateSchema } from "@/lib/validation";
import { getProfile, updateProfile } from "@/server/users";

export const GET = route(async () => {
  const me = await requireUser();
  return ok(await getProfile({ id: me.id }, { includeEmail: true }));
});

export const PATCH = route(async (req) => {
  const me = await requireUser();
  rateLimit(`profile:${me.id}`, 20, 60_000);
  const input = await parseBody(req, profileUpdateSchema);
  return ok({ user: await updateProfile(me.id, input) });
});
