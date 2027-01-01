import { error } from "@sveltejs/kit";
import { captureException } from "@sentry/sveltekit";
import { gate } from "../../../features/creators/creators.ts";
import { forMaker, studioQuery, type StudioNotice } from "../../../features/gethelp/gethelp.ts";
import { asksFor } from "../../../features/games/games.ts";
import { askNotice, shownUnder } from "../../../features/studio/studio.ts";
import { handOf } from "../../../features/studios/studios.ts";
import { pickChangesWords } from "../../../lib/words/changes/index.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { pickInboxWords } from "../../../lib/words/inbox/index.ts";
import { pickStudiosWords } from "../../../lib/words/studios/index.ts";
import { keepAs } from "../page/editor.server.ts";
import { maker } from "../studio.server.ts";
import { moneyNotices } from "./money.server.ts";
import type { PageServerLoad } from "./$types";

/** What only a studio is told here, written here so the page loads none of those words. The rest the page says itself. */
function titleOf({ kind, name }: StudioNotice, languages: string[]) {
  if (kind === "joined") return pickStudiosWords(languages).notice.joined(name ?? "");
  const { told } = pickInboxWords(languages);
  return Object.hasOwn(pickMakerWords(languages).inbox.told, kind)
    ? undefined
    : Object.hasOwn(told, kind)
      ? told[kind as keyof typeof told]
      : undefined;
}

export const load: PageServerLoad = async event => {
  const pool = gate(event.locals.root, "pool");
  const { userId } = maker(event, "private, no-store");
  event.setHeaders({ "x-robots-tag": "noindex" });
  event.depends("studio:inbox");
  const query = studioQuery(event.url.searchParams);
  if (!query) error(400);
  const { languages } = await event.parent(),
    title = pickMakerWords(languages).inbox.title;
  const { person, studio } = event.locals,
    hand = handOf(person?.userId, studio),
    edits = !!hand?.edits;
  const page = {
    edits,
    as: event.locals.studio?.id ?? "me",
    keep: keepAs(event),
    title,
    show: query.show,
    menu: true,
    topRow: true,
    backTo: "/studio",
  };
  try {
    // Money is on the first page, as the news is, and so is what an Owner is asked.
    const [inbox, money, asks] = await Promise.all([
      forMaker(userId, { ...query, edits, hides: event.locals.root.hides }),
      query.cursor || edits
        ? { notices: [], failed: false, canPass: false }
        : moneyNotices(event.locals, userId, languages, pool),
      hand && !query.cursor ? asksFor(userId, hand) : [],
    ]);
    const notices = inbox.notices.map(one =>
      one.kind === "listing" ? one : { ...one, title: titleOf(one, languages) },
    );
    return {
      ...page,
      inbox: { ...inbox, notices },
      money: shownUnder(query.show, [
        ...asks.map(one => askNotice(one, pickChangesWords(languages))),
        ...money.notices,
      ]),
      moneyFailed: money.failed,
      moneyCanPass: money.canPass,
    };
  } catch (cause) {
    captureException(cause);
    return { ...page, inbox: null, money: [], moneyFailed: false, moneyCanPass: false };
  }
};
