import { ok, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { listAchievements } from "@/server/achievements";

export const GET = route(async () => {
  const me = await requireUser();
  return ok({ achievements: await listAchievements(me.id) });
});
