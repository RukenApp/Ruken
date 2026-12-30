import { pickWords } from "../../lib/words/index.ts";
import { pickHelpChatWords } from "../../lib/words/helpchat/index.ts";
import { pickCreatorsWords, type CreatorsWords } from "../../lib/words/creators/index.ts";
import { careLines, helpIn, type InboxWordsShape } from "../../lib/words/inbox/index.ts";
import { pickStudiosWords } from "../../lib/words/studios/index.ts";
import type { ProfileWords } from "../../lib/words/profiles/index.ts";
import type { IconName } from "../../lib/ui/icons.ts";
import { together } from "../../lib/words/together.ts";

export type InboxFilter = "everything" | "answers" | "games";
const kinds = [
  "help_answer",
  "ruken_answer",
  "talk_shared",
  "talk_reply",
  "review_answer",
  "review_liked",
  "talk_liked",
  "follower",
  "playtest",
  "wishlist_out",
  "game_update",
  "parent_answer",
  "report_outcome",
  "moderation",
  "refund",
  "care",
  "creator",
  "studio_invite",
  "studio_owner",
] as const;
export type NoticeKind = (typeof kinds)[number];
/** What Ruken decided about them, by the database's own names. The Studio inbox shows the rest. */
type Told = keyof InboxWordsShape["told"];

// Good news or not, and where each leads: the person's page, where they can see why and change it, or nowhere.
const page = "/make/page",
  links = "/make/page/links";
const told: Record<Told, [icon: IconName, href: string | null]> = {
  page_report_left_up: ["flag", null],
  page_report_taken_down: ["flag", null],
  page_taken_down: ["info", page],
  page_back: ["check", page],
  picture_refused: ["info", page],
  picture_back: ["check", page],
  link_refused: ["info", links],
  link_back: ["check", links],
  post_hidden: ["info", null],
  post_back: ["check", null],
  message_taken_down: ["info", null],
  strike: ["info", null],
  hold: ["info", null],
  hold_lifted: ["check", null],
  appeal_changed: ["check", null],
  appeal_kept: ["info", null],
};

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
    /** Who at Ruken answered, by first name. */
    by?: string;
    reply?: boolean;
    via?: "ask" | "invite";
    answer?: "yes" | "no";
    told?: Told;
    event?: Exclude<keyof CreatorsWords["notice"], "of">;
    /** A code, for `whys`. */
    reason?: string;
    /** The picture is a banner. */
    banner?: boolean;
    /** What went back. */
    cents?: number;
    /** The strike it is about, to ask us to look again. */
    strike?: string;
    /** Where they live, which says whose help line to show. */
    country?: string | null;
    /** The studio someone asks them onto, that they were made an Owner of, or that Ruken decided something about. */
    studio?: string;
  };
}

export type Cursor = Pick<InboxRow, "at" | "key">;

export function isoDate(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value) &&
    !value.startsWith("0000") &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString() === value
  );
}

export function encodeCursor({ at, key }: Cursor) {
  return btoa(at + "|" + key)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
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

const said = (reasons: { other: string }, reason: string) =>
  Object.hasOwn(reasons, reason) ? reasons[reason as "other"] : reasons.other;

/** Why, in the very words the person's own page says it in, where it says it. */
function whyOf(about: Told, reason: string, w: InboxWordsShape, { takenDown, checks }: ProfileWords) {
  return w.why(
    said(
      about === "page_taken_down"
        ? takenDown.reasons
        : about === "picture_refused"
          ? checks.pictureReasons
          : about === "link_refused"
            ? checks.linkReasons
            : w.whys,
      reason,
    ),
  );
}

export function notice(
  row: InboxRow,
  asOf: string,
  w: InboxWordsShape,
  own: ProfileWords,
  ago: (ms: number) => string,
) {
  const { extra, n, href } = row;
  const game = row.game ?? "",
    name = row.name ?? "";
  const base = "/g/" + row.slug;
  const talk = base + "/talks/" + row.targetId;
  const time = ago(Date.parse(asOf) - Date.parse(row.at));
  function item(
    title: string,
    line: string | undefined,
    link: string | null,
    icon?: IconName,
    quote?: string,
    strike?: string,
    care?: string[],
    help?: ReturnType<typeof helpIn>,
  ) {
    return {
      title,
      line,
      href: link,
      icon,
      quote,
      time,
      name,
      strike,
      care,
      help,
      photo: row.photoKey ? "/media/" + row.photoKey : undefined,
    };
  }
  switch (row.kind) {
    case "help_answer":
      return item(w.helpAnswer(name), game, "/inbox/help/" + row.targetId, undefined, extra.quote);
    case "ruken_answer": {
      const chat = pickHelpChatWords(w.locale);
      return item(chat.answered(extra.by ?? null), chat.title, "/inbox/ruken/" + row.targetId, "chat", extra.quote);
    }
    case "talk_shared":
      return item(w.shared(name), w.talk(game, extra.title!), talk);
    case "talk_reply":
      return item(w.talkReply(name), w.talk(game, extra.title!), talk, undefined, extra.quote);
    case "review_answer":
      return item(w.reviewAnswer(name), w.review(game, extra.stars!), base + "/reviews", undefined, extra.quote);
    case "review_liked":
      return item(w.likedReview(name, n), game, base + "/reviews", "heart");
    case "talk_liked":
      return item((extra.reply ? w.likedAnswer : w.likedTalk)(name, n), w.talk(game, extra.title!), talk, "heart");
    case "follower":
      return item(w.follower(name), href ? w.page(href.slice(2)) : undefined, href);
    case "playtest":
      return item(w.playtest(game), extra.via === "ask" ? w.accepted(name) : w.invited(name), base, "pad");
    case "wishlist_out":
      return item(w.out(game), w.wished, base, "games");
    case "game_update":
      return item(w.update(game), extra.title, base + "/updates", "games");
    case "report_outcome":
      return item(w.report, w.outcomes[extra.kind!][extra.outcome!], null, "flag");
    case "refund":
      return item(
        w.refund(new Intl.NumberFormat(w.locale, { style: "currency", currency: "USD" }).format(extra.cents! / 100)),
        w.refundLine,
        "/settings/membership",
        "coin",
      );
    case "moderation": {
      const about = extra.told!;
      // One this page has no words for yet says so plainly, and leaves the rest of the inbox alone.
      if (!Object.hasOwn(told, about)) return item(w.toldOther, undefined, null, "info");
      const [icon, link] = told[about],
        { studio } = extra,
        { notice: of } = pickStudiosWords(w.locale);
      const team =
          studio && { hold: of.held(studio), hold_lifted: of.back(studio), strike: of.warned(studio) }[about as string],
        more = w.toldMore[about as keyof typeof w.toldMore];
      return item(
        (team || (extra.banner ? w.toldBanner[about as keyof typeof w.toldBanner] : undefined)) ?? w.told[about],
        together(
          !team && studio && pickWords(w.locale).common.sentence(studio),
          about === "appeal_changed" ? extra.reason && w.pickAgain : extra.reason && whyOf(about, extra.reason, w, own),
          more,
        ) || undefined,
        !studio
          ? link
          : link
            ? link + "?as=" + row.targetId!
            : about === "hold" || about === "hold_lifted" || about.startsWith("appeal")
              ? "/studio/team/" + row.targetId!
              : null,
        icon,
        undefined,
        extra.strike,
      );
    }
    case "creator": {
      const { notice, broke, why } = pickCreatorsWords(w.locale);
      const event = extra.event,
        reason = extra.reason;
      if (!event || !Object.hasOwn(notice, event)) return item(w.toldOther, undefined, null, "info");
      if (typeof notice[event] !== "string") return item(w.toldOther, undefined, null, "info");
      if (event === "streams_on" || event === "streams_stopped")
        return item(notice[event], undefined, "/studio/creator/streams", event === "streams_on" ? "check" : "info");
      let line: string | undefined;
      if (event === "failed" && reason && Object.hasOwn(broke, reason)) line = broke[reason as keyof typeof broke];
      if (event === "sent_back" || event === "taken_down")
        line = reason && Object.hasOwn(why, reason) ? why[reason as keyof typeof why].what : why.other.what;
      return item(
        notice[event],
        game ? notice.of(game) : undefined,
        row.targetId ? "/studio/creator/clip/" + row.targetId : null,
        event === "shown" ? "check" : "info",
        line,
      );
    }
    case "care":
      return item(
        w.care.title,
        undefined,
        null,
        "heart",
        undefined,
        undefined,
        careLines(w, extra.country ?? null),
        helpIn(w, extra.country ?? null),
      );
    case "studio_invite":
    case "studio_owner": {
      const { notice: said } = pickStudiosWords(w.locale),
        studio = extra.studio ?? "";
      return row.kind === "studio_invite"
        ? item(said.asked(name, studio), said.askedLine, "/studio/join/" + row.targetId)
        : item(said.handed(studio), said.handedLine, "/studio/team/" + row.targetId, "check");
    }
    case "parent_answer":
      return extra.answer === "yes"
        ? item(w.parentAgreed, w.learns, "/me/feed", "check")
        : item(w.parentDeclined, w.same, "/me/feed", "bell");
  }
}
