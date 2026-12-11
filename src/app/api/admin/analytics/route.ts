import { ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getAdminAnalytics } from "@/server/stats";

export const GET = route(async () => {
  await requireAdmin();
  return ok(await getAdminAnalytics());
});
