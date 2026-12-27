import { error } from "@sveltejs/kit";
import { captureException } from "@sentry/sveltekit";
import { gate } from "../../../features/creators/creators.ts";
import { forMaker, studioQuery } from "../../../features/gethelp/gethelp.ts";
import { shownUnder } from "../../../features/studio/studio.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { maker } from "../studio.server.ts";
import { moneyNotices } from "./money.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const pool = gate(event.locals.root, "pool");
  const { userId } = maker(event, "private, no-store");
  event.setHeaders({ "x-robots-tag": "noindex" });
  event.depends("studio:inbox");
  const query = studioQuery(event.url.searchParams);
  if (!query) error(400);
  const { languages } = await event.parent(), title = pickMakerWords(languages).inbox.title;
  const page = { title, show: query.show, menu: true, topRow: true, backTo: "/studio" };
  try {
    // Money is on the first page, as the news is.
    const [inbox, money] = await Promise.all([forMaker(userId, query), query.cursor ? { notices: [], failed: false, canPass: false } : moneyNotices(event.locals, userId, languages, pool)]);
    return { ...page, inbox, money: shownUnder(query.show, money.notices), moneyFailed: money.failed, moneyCanPass: money.canPass };
  } catch (cause) { captureException(cause); return { ...page, inbox: null, money: [], moneyFailed: false, moneyCanPass: false }; }
};
