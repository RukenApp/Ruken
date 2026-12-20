import { error } from "@sveltejs/kit";
import { captureException } from "@sentry/sveltekit";
import { forMaker, studioQuery } from "../../../features/gethelp/gethelp.ts";
import { pickMakerWords } from "../../../lib/words/maker/index.ts";
import { maker } from "../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const { userId } = maker(event, "private, no-store");
  event.setHeaders({ "x-robots-tag": "noindex" });
  event.depends("studio:inbox");
  const query = studioQuery(event.url.searchParams);
  if (!query) error(400);
  const title = pickMakerWords((await event.parent()).languages).inbox.title;
  const page = { title, show: query.show, menu: true, backTo: "/studio" };
  try { return { ...page, inbox: await forMaker(userId, query) }; }
  catch (cause) { captureException(cause); return { ...page, inbox: null }; }
};
