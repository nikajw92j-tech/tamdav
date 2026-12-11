import { ok, parseBody, route } from "@/lib/api";
import { startSession } from "@/lib/auth/session";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validation";
import { serializeUser } from "@/server/serialize";
import { registerUser } from "@/server/users";

export const POST = route(async (req) => {
  rateLimit(`register:${clientIp(req)}`, 5, 15 * 60_000);
  const input = await parseBody(req, registerSchema);
  const user = await registerUser(input);
  await startSession(user);
  return ok({ user: { ...serializeUser(user.toObject()), email: user.email } }, 201);
});
