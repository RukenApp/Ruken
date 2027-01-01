import { systemClock, type Clock } from "../../lib/clock.ts";
import { MailError, mailFailureCode, onlyThisMail, type Mailer, type MailMessage } from "../../lib/server/mail.ts";
import { stopEmailsKey } from "../../lib/server/keys.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { speak, spoken } from "../../lib/words/every.ts";
import { pickNoticesWords } from "../../lib/words/notices/index.ts";
import { pickPlayerNewsWords } from "../../lib/words/playernews/index.ts";
import {
  FOLLOW_EMAILS_SINCE,
  playerNewsOpen,
  NOTICES_SINCE,
  noticesOpen,
  PLAYER_EMAILS_SINCE,
  playerEmailsOpen,
} from "./gate.ts";
import { NOTICE_KINDS } from "./kinds.ts";
import { openStopToken, stopLinks, stopToken, type Side } from "./stop.ts";
import { PLAYER_KINDS } from "./player-kinds.ts";
import {
  claimNews,
  claimPlayerNews,
  dueNews,
  duePlayerNews,
  keepOuts,
  roomForNews,
  unclaimNews,
  unclaimPlayerNews,
  type Due,
  type News,
  type PlayerDue,
} from "./repository.ts";

function pickOf<Kind extends string>(kinds: readonly Kind[], fields: Record<string, unknown>) {
  const kind = kinds.find(one => one === fields.kind);
  return kind && typeof fields.on === "boolean" && Object.keys(fields).length === 2 ? { kind, on: fields.on } : null;
}

export function readPick(fields: Record<string, unknown>) {
  return pickOf(NOTICE_KINDS, fields);
}
export function readPlayerPick(fields: Record<string, unknown>) {
  return pickOf(PLAYER_KINDS, fields);
}

/** Where one piece of news is looked at. */
function pathOf({ kind, maker, slug }: News) {
  const as = "?as=" + (maker ?? "me");
  if (kind === "team") return "/studio/team/" + maker;
  // An achievement is asked about by itself, so the list of games says which one it is.
  if (kind === "oks") return "/make" + as;
  if (kind === "help" || kind === "reports" || !slug) return "/make/inbox" + as;
  return "/make/" + slug + (kind === "checks" ? "" : kind === "sales" ? "/store" : "/" + kind);
}

/** The language an email is in: the one they picked, read and ready. */
async function languageFor(language: string | null) {
  const to = language && spoken.includes(language) ? language : "en";
  await speak(to);
  return to;
}

/** The email. It says how much there is and where, in the language they picked, and never what a player wrote or who they are. */
export async function newsMail(
  site: string,
  { email, news, language }: Pick<Due, "email" | "news" | "language">,
  token: string,
): Promise<MailMessage> {
  const to = await languageFor(language),
    { mail } = pickNoticesWords(to),
    stop = stopLinks(site, token);
  return {
    to: email,
    subject: mail.subject,
    text: [
      mail.hello,
      ...news.map(one => `${mail.lines[one.kind](one.n, one.name)}\n${site}${pathOf(one)}`),
      `${mail.change}\n${site}/studio/notices`,
      `${mail.stop}\n${stop.page}`,
    ].join("\n\n"),
    stopAt: stop.call,
    look: {
      language: to,
      stop: { label: mail.stop, href: stop.page },
      change: { label: mail.pick, href: `${site}/studio/notices` },
      things: news.map(one => ({
        line: mail.lines[one.kind](one.n, one.name),
        button: { label: mail.look, href: site + pathOf(one) },
      })),
    },
  };
}

/** A player's email. One thing to tell is the subject itself, so it is read without opening it. */
export async function playerMail(
  site: string,
  { email, news, language }: Pick<PlayerDue, "email" | "news" | "language">,
  token: string,
): Promise<MailMessage> {
  const to = await languageFor(language),
    { mail } = pickPlayerNewsWords(to),
    stop = stopLinks(site, token),
    said = news.map(({ kind, game }) => mail[kind](game));
  const lines = news.map(({ slug }, nth) => `${said[nth]}\n${site}/g/${slug}`);
  const buttons = news.map(({ slug, game }) => ({ label: mail.open(game), href: `${site}/g/${slug}` }));
  return {
    to: email,
    subject: news.length === 1 ? said[0]! : mail.subject,
    text: [
      ...(news.length === 1 ? [] : [mail.hello]),
      ...lines,
      `${mail.change}\n${site}/settings/emails`,
      `${mail.stop}\n${stop.page}`,
    ].join("\n\n"),
    stopAt: stop.call,
    look: {
      language: to,
      stop: { label: mail.stop, href: stop.page },
      change: { label: mail.pick, href: `${site}/settings/emails` },
      ...(news.length === 1
        ? { button: buttons[0] }
        : { things: buttons.map((button, nth) => ({ line: said[nth]!, button })) }),
    },
  };
}

/** Refused for what the email is, so another may still go. */
const REFUSED = [400, 422];
/** This many refused in a row are about more than each one, so the rest wait for the next hour. A bad address isn't tried again, or it would be first every hour. */
const MOST_REFUSED = 5;
/** Refused before anything went. After any other answer the email may have gone. */
const SURELY_NOT = [401, 403, 429, 503];

interface Post<One> {
  claim(due: One, clock: Clock): Promise<boolean>;
  unclaim(due: One): Promise<void>;
  mail(due: One): Promise<MailMessage>;
}

/** Emails each of them once, as long as there is room today. What surely didn't go waits for the next hour. */
async function tell<One>(
  who: Side,
  mailer: Mailer,
  dues: One[],
  { claim, unclaim, mail }: Post<One>,
  clock: Clock,
): Promise<number> {
  let sent = 0,
    refused = 0;
  for (const due of dues) {
    if (!(await claim(due, clock))) continue;
    // Counted after, or two runs at once would use up the day's emails on people the other one told.
    const room = await roomForNews(clock, who).catch(async (error: unknown) => {
      await unclaim(due);
      throw error;
    });
    if (!room) {
      await unclaim(due);
      break;
    }
    try {
      if (await mailer.send(await mail(due))) sent += 1;
      refused = 0;
    } catch (error) {
      console.error(`${who} notices: one did not go: ${mailFailureCode(error)}`);
      const code = error instanceof MailError ? error.responseCode : 0;
      // A wrong sender of ours is refused in the same way as a bad address, and is no fault of theirs.
      if (SURELY_NOT.includes(code) || (REFUSED.includes(code) && !onlyThisMail(error))) await unclaim(due);
      if (REFUSED.includes(code) && ++refused < MOST_REFUSED) continue;
      break;
    }
  }
  return sent;
}

type Root = Pick<AppRoot, "auth" | "mailer" | "play"> & Partial<Pick<AppRoot, "hides">>;
/** Previews tell everything, because nobody real is there. */
const from = (root: Root, since: string | null) => (root.auth.production && since ? new Date(since) : null);

const tokens = (root: Root) => {
  const key = stopEmailsKey(root.auth.secret);
  return ({ userId }: { userId: string }, side: Side) => stopToken({ userId, side }, key);
};
/** Whose emails a link stops, and which. Null when Ruken didn't make the link. */
export const stopOf = (root: Pick<AppRoot, "auth">, token: string) =>
  openStopToken(token, stopEmailsKey(root.auth.secret));

/** Emails makers what happened to their games since they were last told. The hourly job calls it. */
export async function sendNews(
  root: Root & Partial<Pick<AppRoot, "opensAt">>,
  clock: Clock = systemClock,
  since = NOTICES_SINCE,
): Promise<number> {
  if (!noticesOpen(root, since, clock)) return 0;
  const tokenOf = tokens(root);
  return tell(
    "maker",
    root.mailer,
    await dueNews(from(root, since), clock, root.hides, root.opensAt),
    { claim: claimNews, unclaim: unclaimNews, mail: due => newsMail(root.play.siteOrigin, due, tokenOf(due, "maker")) },
    clock,
  );
}

/** Emails players about the playtests they got into, the wishlist games that came out and new games from makers they follow. The same job calls it. */
export async function sendPlayerNews(
  root: Root & Pick<AppRoot, "opensAt">,
  clock: Clock = systemClock,
  since = PLAYER_EMAILS_SINCE,
  followsSince = FOLLOW_EMAILS_SINCE,
): Promise<number> {
  const open = playerNewsOpen(root, followsSince, clock);
  if (!playerEmailsOpen(root, since, clock) || !(open.early || open.follows)) return 0;
  await keepOuts(clock);
  const follows = open.follows ? { since: from(root, followsSince) } : null;
  const tokenOf = tokens(root);
  return tell(
    "player",
    root.mailer,
    await duePlayerNews(from(root, since), { opensAt: root.opensAt, early: open.early, follows, clock }),
    {
      claim: claimPlayerNews,
      unclaim: unclaimPlayerNews,
      mail: due => playerMail(root.play.siteOrigin, due, tokenOf(due, "player")),
    },
    clock,
  );
}
