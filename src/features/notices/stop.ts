// The link in each email of news that stops them all, for someone who isn't signed in. It says whose they are and which, signed by
// Ruken, and works for as long as the account does: the law gives every email's link at least 30 days.
import { createHmac, timingSafeEqual } from "node:crypto";

/** News about playtests and wishlists, or about games they make. */
export const SIDES = ["player", "maker"] as const;
export type Side = (typeof SIDES)[number];
export interface Stop {
  userId: string;
  side: Side;
}

const signed = (said: string, key: Uint8Array) => createHmac("sha256", key).update(said).digest();

export function stopToken({ userId, side }: Stop, key: Uint8Array) {
  const said = Buffer.from(`${side}:${userId}`).toString("base64url");
  return `${said}.${signed(said, key).toString("base64url")}`;
}

export function openStopToken(token: string, key: Uint8Array): Stop | null {
  const [said, signature, more] = token.split(".");
  if (!said || !signature || more !== undefined) return null;
  const right = signed(said, key),
    given = Buffer.from(signature, "base64url");
  if (given.length !== right.length || !timingSafeEqual(given, right)) return null;
  const [, side, userId] = /^(player|maker):(.+)$/.exec(Buffer.from(said, "base64url").toString()) ?? [];
  return side && userId ? { side: side as Side, userId } : null;
}

/** Where a person opens it, which asks first, and where a mail app calls, which stops them at once. */
export const stopLinks = (site: string, token: string) => ({
  page: `${site}/stop-emails/${token}`,
  call: `${site}/webhooks/stop-emails/${token}`,
});
