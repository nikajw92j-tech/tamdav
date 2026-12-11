import { z } from "zod";
import { ok, parseQuery, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { paginationSchema } from "@/lib/validation";
import { listUsersForAdmin } from "@/server/users";

const querySchema = paginationSchema.extend({ q: z.string().trim().max(80).optional() });

export const GET = route(async (req) => {
  await requireAdmin();
  return ok(await listUsersForAdmin(parseQuery(req, querySchema)));
});
