import type { InboxWordsShape } from "../../lib/words/inbox/index.ts";
import type { IconName } from "../../lib/ui/icons.ts";

export type InboxFilter = "everything" | "answers" | "games";
const kinds = ["help_answer", "talk_shared", "talk_reply", "review_answer", "review_liked", "talk_liked", "follower",
  "playtest", "wishlist_out", "game_update", "parent_answer", "report_outcome"] as const;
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
    kind?: keyof InboxWordsShape["outcomes"];
    outcome?: "left_up" | "taken_down";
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

export interface InboxPage {
  rows: InboxRow[];
  next: string | null;
  asOf: string;
  seenAt: string;
}

export function notice(row: InboxRow, asOf: string, w: InboxWordsShape, ago: (ms: number) => string) {
  const { extra, n, href } = row;
  const game = row.game ?? "", name = row.name ?? "";
  const base = "/g/" + row.slug;
  const talk = base + "/talks/" + row.targetId;
  const time = ago(Date.parse(asOf) - Date.parse(row.at));
  function item(title: string, line: string | undefined, link: string | null, icon?: IconName, quote?: string) {
    return { title, line, href: link, icon, quote, time, name,
      photo: row.photoKey ? "/media/" + row.photoKey : undefined };
  }
  switch (row.kind) {
    case "help_answer": return item(w.helpAnswer(name), game, "/inbox/help/" + row.targetId, undefined, extra.quote);
    case "talk_shared": return item(w.shared(name), w.talk(game, extra.title!), talk);
    case "talk_reply": return item(w.talkReply(name), w.talk(game, extra.title!), talk, undefined, extra.quote);
    case "review_answer": return item(w.reviewAnswer(name), w.review(game, extra.stars!), base + "/reviews", undefined, extra.quote);
    case "review_liked": return item(w.likedReview(name, n), game, base + "/reviews", "heart");
    case "talk_liked": return item((extra.reply ? w.likedAnswer : w.likedTalk)(name, n), w.talk(game, extra.title!), talk, "heart");
    case "follower": return item(w.follower(name), href ? w.page(href.slice(2)) : undefined, href);
    case "playtest": return item(w.playtest(game), extra.via === "ask" ? w.accepted(name) : w.invited(name), base, "pad");
    case "wishlist_out": return item(w.out(game), w.wished, base, "games");
    case "game_update": return item(w.update(game), extra.title, base + "/updates", "games");
    case "report_outcome": return item(w.report, w.outcomes[extra.kind!][extra.outcome!], null, "flag");
    case "parent_answer": return extra.answer === "yes"
      ? item(w.parentAgreed, w.learns, "/me/feed", "check")
      : item(w.parentDeclined, w.same, "/me/feed", "bell");
  }
}
