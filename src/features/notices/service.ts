import { systemClock, type Clock } from "../../lib/clock.ts";
import { MailError, mailFailureCode, type MailMessage } from "../../lib/server/mail.ts";
import type { AppRoot } from "../../lib/server/root.ts";
import { speak, spoken } from "../../lib/words/every.ts";
import { pickNoticesWords } from "../../lib/words/notices/index.ts";
import { NOTICES_SINCE, noticesOpen } from "./gate.ts";
import { NOTICE_KINDS } from "./kinds.ts";
import { claimNews, dueNews, roomForNews, unclaimNews, type Due, type News } from "./repository.ts";

export function readPick(fields: Record<string, unknown>) {
  const kind = NOTICE_KINDS.find(one => one === fields.kind);
  return kind && typeof fields.on === "boolean" && Object.keys(fields).length === 2 ? { kind, on: fields.on } : null;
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

/** The email. It says how much there is and where, in the language they picked, and never what a player wrote or who they are. */
export async function newsMail(site: string, { email, news, language }: Pick<Due, "email" | "news" | "language">): Promise<MailMessage> {
  const to = language && spoken.includes(language) ? language : "en";
  await speak(to);
  const { mail } = pickNoticesWords(to);
  return {
    to: email, subject: mail.subject,
    text: [mail.hello, ...news.map(one => `${mail.lines[one.kind](one.n, one.name)}\n${site}${pathOf(one)}`), `${mail.change}\n${site}/studio/notices`].join("\n\n"),
  };
}

/** Refused, and about that one address, so another may still go. */
const ONLY_THIS_ONE = [400, 422];
/** This many refused in a row are no longer about their addresses, so the rest wait for the next hour. Those refused aren't tried again, or they would be first every hour. */
const MOST_REFUSED = 5;
/** Refused before anything went. After any other answer the email may have gone. */
const SURELY_NOT = [401, 403, 429, 503];

/** Emails makers what happened to their games since they were last told. The hourly job calls it. */
export async function sendNews(root: Pick<AppRoot, "auth" | "mailer" | "play">, clock: Clock = systemClock, since = NOTICES_SINCE): Promise<number> {
  if (!noticesOpen(root, since, clock)) return 0;
  let sent = 0, refused = 0;
  for (const due of await dueNews(root.auth.production && since ? new Date(since) : null, clock)) {
    if (!await roomForNews(clock)) break;
    if (!await claimNews(due, clock)) continue;
    try {
      if (await root.mailer.send(await newsMail(root.play.siteOrigin, due))) sent += 1;
      refused = 0;
    } catch (error) {
      console.error(`maker notices: one did not go: ${mailFailureCode(error)}`);
      const code = error instanceof MailError ? error.responseCode : 0;
      if (ONLY_THIS_ONE.includes(code) && ++refused < MOST_REFUSED) continue;
      if (SURELY_NOT.includes(code)) await unclaimNews(due);
      break;
    }
  }
  return sent;
}
