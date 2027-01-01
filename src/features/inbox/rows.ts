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
  /** On who follows them: whether they follow back, or null when they can't. */
  following?: boolean | null;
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

/** A notice as its row in the inbox says it. */
interface Item {
  title: string;
  line?: string;
  href: string | null;
  icon?: IconName;
  quote?: string;
  /** The strike it is about, to ask us to look again. */
  strike?: string;
  care?: string[];
  help?: ReturnType<typeof helpIn>;
}
/** What the words of a notice are made with. `base` is the game's page and `talk` the talk on it. */
interface About {
  row: InboxRow;
  extra: InboxRow["extra"];
  w: InboxWordsShape;
  own: ProfileWords;
  game: string;
  name: string;
  base: string;
  talk: string;
}

/** What each kind of notice says, and where it goes. */
const SAYS: Record<NoticeKind, (about: About) => Item> = {
  help_answer: ({ w, name, game, row, extra }) => ({
    title: w.helpAnswer(name),
    line: game,
    href: "/inbox/help/" + row.targetId,
    quote: extra.quote,
  }),
  ruken_answer({ w, row, extra }) {
    const chat = pickHelpChatWords(w.locale);
    return {
      title: chat.answered(extra.by ?? null),
      line: chat.title,
      href: "/inbox/ruken/" + row.targetId,
      icon: "chat",
      quote: extra.quote,
    };
  },
  talk_shared: ({ w, name, game, extra, talk }) => ({
    title: w.shared(name),
    line: w.talk(game, extra.title!),
    href: talk,
  }),
  talk_reply: ({ w, name, game, extra, talk }) => ({
    title: w.talkReply(name),
    line: w.talk(game, extra.title!),
    href: talk,
    quote: extra.quote,
  }),
  review_answer: ({ w, name, game, extra, base }) => ({
    title: w.reviewAnswer(name),
    line: w.review(game, extra.stars!),
    href: base + "/reviews",
    quote: extra.quote,
  }),
  review_liked: ({ w, name, row, game, base }) => ({
    title: w.likedReview(name, row.n),
    line: game,
    href: base + "/reviews",
    icon: "heart",
  }),
  talk_liked: ({ w, name, row, extra, game, talk }) => ({
    title: (extra.reply ? w.likedAnswer : w.likedTalk)(name, row.n),
    line: w.talk(game, extra.title!),
    href: talk,
    icon: "heart",
  }),
  follower: ({ w, name, row: { href } }) => ({
    title: w.follower(name),
    line: href ? w.page(href.slice(2)) : undefined,
    href,
  }),
  playtest: ({ w, name, game, extra, base }) => ({
    title: w.playtest(game),
    line: extra.via === "ask" ? w.accepted(name) : w.invited(name),
    href: base,
    icon: "pad",
  }),
  wishlist_out: ({ w, game, base }) => ({ title: w.out(game), line: w.wished, href: base, icon: "games" }),
  game_update: ({ w, game, extra, base }) => ({
    title: w.update(game),
    line: extra.title,
    href: base + "/updates",
    icon: "games",
  }),
  report_outcome: ({ w, extra }) => ({
    title: w.report,
    line: w.outcomes[extra.kind!][extra.outcome!],
    href: null,
    icon: "flag",
  }),
  refund: ({ w, extra }) => ({
    title: w.refund(new Intl.NumberFormat(w.locale, { style: "currency", currency: "USD" }).format(extra.cents! / 100)),
    line: w.refundLine,
    href: "/settings/membership",
    icon: "coin",
  }),
  moderation: toldItem,
  creator: creatorItem,
  care: ({ w, extra }) => ({
    title: w.care.title,
    href: null,
    icon: "heart",
    care: careLines(w, extra.country ?? null),
    help: helpIn(w, extra.country ?? null),
  }),
  studio_invite({ w, name, row, extra }) {
    const { notice: said } = pickStudiosWords(w.locale);
    return { title: said.asked(name, extra.studio ?? ""), line: said.askedLine, href: "/studio/join/" + row.targetId };
  },
  studio_owner({ w, row, extra }) {
    const { notice: said } = pickStudiosWords(w.locale);
    return {
      title: said.handed(extra.studio ?? ""),
      line: said.handedLine,
      href: "/studio/team/" + row.targetId,
      icon: "check",
    };
  },
  parent_answer: ({ w, extra }) =>
    extra.answer === "yes"
      ? { title: w.parentAgreed, line: w.learns, href: "/me/feed", icon: "check" }
      : { title: w.parentDeclined, line: w.same, href: "/me/feed", icon: "bell" },
};

/** One this page has no words for yet says so plainly, and leaves the rest of the inbox alone. */
const unknown = (w: InboxWordsShape): Item => ({ title: w.toldOther, href: null, icon: "info" });

/** Where a notice about a studio goes: its own page as the studio, its team when the account is on hold, or nowhere. */
function studioLink(about: Told, link: string | null, studioId: string) {
  if (link) return link + "?as=" + studioId;
  return about === "hold" || about === "hold_lifted" || about.startsWith("appeal") ? "/studio/team/" + studioId : null;
}

/** Something staff decided about this person, or about a studio of theirs. */
function toldItem({ row, extra, w, own }: About): Item {
  const about = extra.told!;
  if (!Object.hasOwn(told, about)) return unknown(w);
  const [icon, link] = told[about],
    { studio, reason } = extra,
    { notice: of } = pickStudiosWords(w.locale);
  const team =
      studio && { hold: of.held(studio), hold_lifted: of.back(studio), strike: of.warned(studio) }[about as string],
    more = w.toldMore[about as keyof typeof w.toldMore],
    banner = extra.banner ? w.toldBanner[about as keyof typeof w.toldBanner] : undefined;
  return {
    title: (team || banner) ?? w.told[about],
    line:
      together(
        !team && studio && pickWords(w.locale).common.sentence(studio),
        about === "appeal_changed" ? reason && w.pickAgain : reason && whyOf(about, reason, w, own),
        more,
      ) || undefined,
    href: studio ? studioLink(about, link, row.targetId!) : link,
    icon,
    strike: extra.strike,
  };
}

/** Why a creator's clip didn't get to be seen, in the words its page says it in. */
function clipWhy(event: string, reason: string | undefined, { broke, why }: CreatorsWords) {
  if (event === "failed")
    return reason && Object.hasOwn(broke, reason) ? broke[reason as keyof typeof broke] : undefined;
  if (event !== "sent_back" && event !== "taken_down") return undefined;
  return reason && Object.hasOwn(why, reason) ? why[reason as keyof typeof why].what : why.other.what;
}

/** What became of a creator's clip or stream. */
function creatorItem({ row, extra: { event, reason }, w, game }: About): Item {
  const words = pickCreatorsWords(w.locale),
    { notice } = words;
  if (!event || !Object.hasOwn(notice, event) || typeof notice[event] !== "string") return unknown(w);
  if (event === "streams_on" || event === "streams_stopped")
    return { title: notice[event], href: "/studio/creator/streams", icon: event === "streams_on" ? "check" : "info" };
  return {
    title: notice[event],
    line: game ? notice.of(game) : undefined,
    href: row.targetId ? "/studio/creator/clip/" + row.targetId : null,
    icon: event === "shown" ? "check" : "info",
    quote: clipWhy(event, reason, words),
  };
}

export function notice(
  row: InboxRow,
  asOf: string,
  w: InboxWordsShape,
  own: ProfileWords,
  ago: (ms: number) => string,
) {
  const game = row.game ?? "",
    name = row.name ?? "",
    base = "/g/" + row.slug;
  const { title, line, href, icon, quote, strike, care, help } = SAYS[row.kind]({
    row,
    extra: row.extra,
    w,
    own,
    game,
    name,
    base,
    talk: base + "/talks/" + row.targetId,
  });
  return {
    title,
    line,
    href,
    icon,
    quote,
    time: ago(Date.parse(asOf) - Date.parse(row.at)),
    name,
    strike,
    care,
    help,
    photo: row.photoKey ? "/media/" + row.photoKey : undefined,
  };
}
