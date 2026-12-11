import { ok, route } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/session";
import { User } from "@/models/User";
import { serializeUser } from "@/server/serialize";
import type { MeResponse } from "@/types/api";

export const GET = route(async () => {
  const session = await getSessionUser();
  if (!session) return ok<MeResponse>({ user: null });
  const user = await User.findById(session.id).lean();
  if (!user) return ok<MeResponse>({ user: null });
  return ok<MeResponse>({ user: { ...serializeUser(user), email: user.email } });
});
