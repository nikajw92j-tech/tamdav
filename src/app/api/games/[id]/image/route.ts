import { route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { ApiError, badRequest } from "@/lib/errors";
import { getRoundImageUrl } from "@/server/games";

const MAX_BYTES = 15 * 1024 * 1024;
const DEFAULT_HOSTS = "upload.wikimedia.org,thumb.wikimedia.org,images.unsplash.com";

/**
 * Wikimedia serves resized copies at /thumb/…/<width>px-<name>. Returns the 500 px
 * version of a Commons file URL (original or thumbnail), or null for other hosts.
 */
function wikimediaSmall(url: URL): URL | null {
  if (!/^(upload|thumb)\.wikimedia\.org$/.test(url.hostname)) return null;
  const small = new URL(url);
  if (/\/\d+px-[^/]+$/.test(url.pathname)) {
    small.pathname = url.pathname.replace(/\/\d+px-([^/]+)$/, "/500px-$1");
    return small;
  }
  const m = /^\/wikipedia\/commons\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+)$/.exec(url.pathname);
  if (!m) return null;
  small.pathname = `/wikipedia/commons/thumb/${m[1]}/${m[2]}/${m[3]}/500px-${m[3]}`;
  return small;
}

function allowedHosts() {
  return (process.env.IMAGE_PROXY_HOSTS || DEFAULT_HOSTS)
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Streams a round's photograph through the server. Image URLs on Wikimedia
 * usually contain the place name, so proxying keeps the answer hidden.
 * Only allow-listed hosts are fetched server-side (no open proxy / SSRF).
 */
export const GET = route<{ id: string }>(async (req, { params }) => {
  const me = await requireUser();
  const { id } = await params;
  const round = Number(new URL(req.url).searchParams.get("round"));
  if (!Number.isInteger(round) || round < 1) throw badRequest("INVALID_ROUND", "Invalid round number.");
  const photoParam = new URL(req.url).searchParams.get("photo");
  const photo = photoParam === null ? 1 : Number(photoParam);
  if (!Number.isInteger(photo) || photo < 1 || photo > 5) throw badRequest("INVALID_PHOTO", "Invalid photo number.");

  const imageUrl = await getRoundImageUrl(me.id, id, round, photo);
  const original = new URL(imageUrl);
  // size=small → thumbnail for the photo strip (falls back to the full image elsewhere).
  const url = new URL(req.url).searchParams.get("size") === "small" ? (wikimediaSmall(original) ?? original) : original;
  if (url.protocol !== "https:" || !allowedHosts().includes(url.hostname.toLowerCase())) {
    // Unknown host: let the browser load it directly rather than fetching arbitrary URLs server-side.
    return Response.redirect(url.toString(), 302);
  }

  const upstream = await fetch(url, {
    headers: { "User-Agent": "WhereAmI/1.0 (geography game image proxy)", Accept: "image/*" },
    redirect: "follow",
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!upstream || !upstream.ok || !upstream.body) {
    throw new ApiError(502, "IMAGE_UNAVAILABLE", "The photo for this round could not be loaded.");
  }
  const type = upstream.headers.get("content-type") ?? "";
  const length = Number(upstream.headers.get("content-length") ?? 0);
  if (!type.startsWith("image/") || length > MAX_BYTES) {
    throw new ApiError(502, "IMAGE_UNAVAILABLE", "The photo for this round could not be loaded.");
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": type,
      ...(length ? { "Content-Length": String(length) } : {}),
      "Cache-Control": "private, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
