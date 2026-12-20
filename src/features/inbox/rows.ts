export type InboxFilter = "everything" | "answers" | "games";
const kinds = ["talk_reply", "review_answer", "review_liked", "talk_liked", "follower",
  "playtest", "wishlist_out", "game_update", "parent_answer"] as const;
export type NoticeKind = typeof kinds[number];

export interface InboxRow {
  key: string;
  at: string;
  kind: NoticeKind;
  name: string | null;
  photoKey: string | null;
  href: string | null;
  game: string | null;
  slug: string | null;
  targetId: string | null;
  n: number;
  extra: {
    title?: string;
    quote?: string;
    stars?: number;
    reply?: boolean;
    via?: "ask" | "invite";
    answer?: "yes" | "no";
  };
}

export type Cursor = Pick<InboxRow, "at" | "key">;

export function isoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)
    && !value.startsWith("0000") && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
}

export function encodeCursor({ at, key }: Cursor) {
  return btoa(at + "|" + key).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function decodeCursor(value: string): Cursor | null {
  if (value.length > 200 || !/^[\w-]+$/.test(value)) return null;
  try {
    const [at, key] = atob(value.replaceAll("-", "+").replaceAll("_", "/")).split("|");
    if (!isoDate(at) || !key || !kinds.some(kind => key.startsWith(kind + ":")) || !/^\w+:[\w-]+$/.test(key))
      return null;
    return encodeCursor({ at, key }) === value ? { at, key } : null;
  } catch {
    return null;
  }
}
