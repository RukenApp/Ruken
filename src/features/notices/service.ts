import { systemClock, type Clock } from "../../lib/clock.ts";
import { MailError, mailFailureCode, type MailMessage } from "../../lib/server/mail.ts";
import type { AppRoot } from "../../lib/server/root.ts";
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

/** The email. It says how much there is and where, and never what a player wrote or who they are. */
export function newsMail(site: string, { email, news }: Pick<Due, "email" | "news">): MailMessage {
  const { mail } = pickNoticesWords();
  return {
    to: email, subject: mail.subject,
    text: [mail.hello, ...news.map(one => `${mail.lines[one.kind](one.n, one.name)}\n${site}${pathOf(one)}`), `${mail.change}\n${site}/studio/notices`].join("\n\n"),
  };
}

/** Whether another email may still go after this answer. A refused address is about that address, and anything else says that Resend has a problem. */
const onlyThisOne = (error: MailError) => [400, 422].includes(error.responseCode);

/** Emails makers what happened to their games since they were last told. The hourly job calls it. */
export async function sendNews(root: Pick<AppRoot, "auth" | "mailer" | "play">, clock: Clock = systemClock, since = NOTICES_SINCE): Promise<number> {
  if (!noticesOpen(root, since, clock)) return 0;
  let sent = 0;
  for (const due of await dueNews(root.auth.production && since ? new Date(since) : null, clock)) {
    if (!await roomForNews(clock)) break;
    if (!await claimNews(due, clock)) continue;
    try {
      if (await root.mailer.send(newsMail(root.play.siteOrigin, due))) sent += 1;
    } catch (error) {
      console.error(`maker notices: one did not go: ${mailFailureCode(error)}`);
      // With no answer it may have gone, so it isn't sent again.
      if (!(error instanceof MailError)) break;
      if (onlyThisOne(error)) continue;
      await unclaimNews(due);
      break;
    }
  }
  return sent;
}
