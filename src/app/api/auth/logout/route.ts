import { ok, toErrorResponse } from "@/lib/api";
import { endSession } from "@/lib/auth/session";

export async function POST() {
  try {
    await endSession();
    return ok({ loggedOut: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
