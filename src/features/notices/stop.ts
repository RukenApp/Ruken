import { createHmac, timingSafeEqual } from "node:crypto";

/** The two kinds of news email. Each can be stopped by itself, from the mail app, without signing in (RFC 8058). */
export const NEWS_LISTS = ["maker", "player"] as const;
export type NewsList = (typeof NEWS_LISTS)[number];

/** Where each kind is picked by hand. */
export const PICKED_AT = { maker: "/studio/notices", player: "/settings/emails" } as const satisfies Record<
  NewsList,
  string
>;

const seal = (key: Uint8Array, list: NewsList, userId: string) =>
  createHmac("sha256", key).update(`${list}:${userId}`).digest("base64url");

/** The address a mail app presses for its reader. It works for that one kind of email and that one account, and can only turn emails off. */
export function stopAddress(site: string, key: Uint8Array, list: NewsList, userId: string): string {
  return `${site}/stop-emails?${new URLSearchParams({ list, who: userId, ok: seal(key, list, userId) })}`;
}

export const listOf = (url: URL) => NEWS_LISTS.find(one => one === url.searchParams.get("list")) ?? null;

/** Who wants which emails stopped, or null when Ruken didn't make the address. */
export function readStop(url: URL, key: Uint8Array): { list: NewsList; userId: string } | null {
  const list = listOf(url),
    userId = url.searchParams.get("who"),
    ok = Buffer.from(url.searchParams.get("ok") ?? "");
  if (!list || !userId) return null;
  const good = Buffer.from(seal(key, list, userId));
  return ok.length === good.length && timingSafeEqual(ok, good) ? { list, userId } : null;
}
