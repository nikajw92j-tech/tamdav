import { ok, parseBody, route } from "@/lib/api";
import { startSession } from "@/lib/auth/session";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";
import { serializeUser } from "@/server/serialize";
import { authenticate } from "@/server/users";

export const POST = route(async (req) => {
  const input = await parseBody(req, loginSchema);
  rateLimit(`login:ip:${clientIp(req)}`, 20, 15 * 60_000);
  rateLimit(`login:id:${input.identifier.toLowerCase()}`, 8, 15 * 60_000);
  const user = await authenticate(input);
  await startSession(user);
  return ok({ user: { ...serializeUser(user.toObject()), email: user.email } });
});
