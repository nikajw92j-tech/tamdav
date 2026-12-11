import { ok, route } from "@/lib/api";
import { getGlobalStats } from "@/server/stats";

/** Global player statistics for the landing page. */
export const GET = route(async () => ok(await getGlobalStats()));
