import { z } from "zod";
import { ok, parseBody, parseQuery, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { CONTINENTS } from "@/lib/constants";
import { locationInputSchema, paginationSchema } from "@/lib/validation";
import { createLocation, listLocationsForAdmin } from "@/server/locations";
import { serializeLocation, type LeanLocation } from "@/server/serialize";

const querySchema = paginationSchema.extend({
  q: z.string().trim().max(80).optional(),
  continent: z.enum(CONTINENTS).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const GET = route(async (req) => {
  await requireAdmin();
  return ok(await listLocationsForAdmin(parseQuery(req, querySchema)));
});

export const POST = route(async (req) => {
  await requireAdmin();
  const input = await parseBody(req, locationInputSchema);
  const doc = await createLocation(input);
  return ok({ location: { ...serializeLocation(doc as unknown as LeanLocation), isActive: doc.isActive } }, 201);
});
