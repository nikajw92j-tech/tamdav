import { ok, parseBody, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { locationUpdateSchema } from "@/lib/validation";
import { deleteLocation, updateLocation } from "@/server/locations";
import { serializeLocation, type LeanLocation } from "@/server/serialize";

export const PATCH = route<{ id: string }>(async (req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  const input = await parseBody(req, locationUpdateSchema);
  const doc = await updateLocation(id, input);
  return ok({ location: { ...serializeLocation(doc as unknown as LeanLocation), isActive: doc.isActive } });
});

export const DELETE = route<{ id: string }>(async (_req, { params }) => {
  await requireAdmin();
  const { id } = await params;
  return ok(await deleteLocation(id));
});
