import { ok, parseBody, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { isValidObjectId } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { adminUserUpdateSchema } from "@/lib/validation";
import { adminUpdateUser, getProfile } from "@/server/users";

/** Full statistics for one player. */
export const GET = route<{ id: string }>(async (_req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  if (!isValidObjectId(id)) throw notFound("User");
  return ok(await getProfile({ id }, { includeEmail: true }));
});

/** Change role or suspension status. */
export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const admin = await requireAdmin();
  const { id } = await params;
  const input = await parseBody(req, adminUserUpdateSchema);
  return ok({ user: await adminUpdateUser(admin.id, id, input) });
});
