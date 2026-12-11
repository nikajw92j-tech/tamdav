import { ok, route } from "@/lib/api";
import { getFeaturedLocations, getLocationCatalog } from "@/server/locations";

/**
 * Public location catalogue for the mode picker and landing page.
 * Returns counts per country/continent and a few featured destinations —
 * never the coordinates of playable rounds.
 */
export const GET = route(async (req) => {
  const featured = new URL(req.url).searchParams.get("featured");
  if (featured) return ok({ featured: await getFeaturedLocations(6) });
  return ok(await getLocationCatalog());
});
