import { captureException } from "@sentry/sveltekit";
import { inboxOptions, inboxPage, noStore, type InboxFilter } from "../../features/inbox/inbox.ts";
import { languageOfRequest } from "../../features/shell/languages.ts";
import { pickInboxWords } from "../../lib/words/inbox/index.ts";
import { pageAs } from "../../features/studios/studios.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, url, setHeaders, request, cookies, depends }) => {
  setHeaders({ ...noStore, "x-robots-tag": "noindex" });
  depends("inbox:rows");
  const show = url.searchParams.get("show");
  const filter: InboxFilter = show === "answers" || show === "games" ? show : "everything";
  const title = pickInboxWords(languageOfRequest(request, cookies)).title;
  const common = { ...pageAs(locals), title, menu: true, topRow: false, filter, inbox: null };
  if (!locals.viewer) return { ...common, state: "signedout" as const };
  try {
    const options = inboxOptions(locals.root);
    const inbox = await inboxPage(locals.viewer, options, filter);
    if (inbox.rows.length) return { ...common, inbox, state: "ready" as const };
    const unmatched = filter !== "everything" && (await inboxPage(locals.viewer, options)).rows.length > 0;
    return { ...common, inbox, state: unmatched ? ("nomatch" as const) : ("empty" as const) };
  } catch (error) {
    captureException(error);
    return { ...common, state: "failed" as const };
  }
};
