import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { systemClock } from "../../lib/clock.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { ADDRESS_MS } from "./limits.ts";
import type { SignedPost } from "./ports.ts";

// The signed addresses of fan clips' files. Every request may ask about one (hooks.server.ts), so this loads nothing that reads or writes a file.

/** The post and the round an address names. */
export const POST = /^[a-z][a-z0-9]{23}$/,
  ROUND = /^[1-9]\d{0,8}$/;

/** One signature for all files of a clip, for one reader and until one time. `cookie` is their session's, so nobody else's browser can use it. */
function signed(
  { auth: { secret } }: Pick<AppRoot, "auth">,
  post: string,
  round: string,
  until: string,
  cookie: string | null,
) {
  // With no secret anybody could sign.
  if (!secret.trim()) throw new Error("The Worker has no BETTER_AUTH_SECRET.");
  const reader = cookie ? createHash("sha256").update(cookie).digest("hex") : "";
  return createHmac("sha256", secret).update(`fan-clip:${post}:${round}:${until}:${reader}`).digest("base64url");
}

/** Where this person's browser gets one file of a clip that others see too: signed for five minutes and for them alone. `cookie` is null when they aren't signed in. */
export function fileAddress(
  root: Pick<AppRoot, "auth">,
  seen: SignedPost,
  file: string,
  cookie: string | null,
  clock = systemClock,
) {
  const until = String(clock.epochMs() + ADDRESS_MS),
    round = String(seen.round);
  return `/media/fan/${seen.post}/${round}/${file}?until=${until}&key=${signed(root, seen.post, round, until, cookie)}`;
}

/** Whether an address was made for this reader and is still good. It asks the database nothing. */
export function isGoodAddress(root: Pick<AppRoot, "auth">, address: URL, cookie: string | null, clock = systemClock) {
  if (!root.auth.secret.trim()) return false;
  const [, post, round] = /^\/media\/fan\/([^/]+)\/([^/]+)\/[^/]+$/.exec(address.pathname) ?? [],
    until = address.searchParams.get("until") ?? "";
  if (
    !post ||
    !POST.test(post) ||
    !round ||
    !ROUND.test(round) ||
    !/^\d{13}$/.test(until) ||
    Number(until) <= clock.epochMs()
  )
    return false;
  const key = Buffer.from(address.searchParams.get("key") ?? ""),
    wanted = Buffer.from(signed(root, post, round, until, cookie));
  return key.length === wanted.length && timingSafeEqual(key, wanted);
}
