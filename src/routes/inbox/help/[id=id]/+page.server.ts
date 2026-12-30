import { captureException } from "@sentry/sveltekit";
import { systemClock } from "../../../../lib/clock.ts";
import { error, redirect } from "@sveltejs/kit";
import { noStore, threadForAsker } from "../../../../features/gethelp/gethelp.ts";
import { helpChatOpen } from "../../../../features/helpchat/helpchat.ts";
import { checksMessages } from "../../../../features/looks/looks.ts";
import { pickGetHelpWords } from "../../../../lib/words/gethelp/index.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent, setHeaders }) => {
  setHeaders({ ...noStore, "x-robots-tag": "noindex" });
  if (!locals.viewer) redirect(303, "/sign-in?next=" + encodeURIComponent("/inbox/help/" + params.id));
  const page = {
    now: systemClock.epochMs(),
    title: pickGetHelpWords((await parent()).languages).thread.title,
    menu: true,
    topRow: false,
    backTo: "/inbox",
    chat: helpChatOpen(locals.root),
  };
  const found = await Promise.all([threadForAsker(locals.viewer, params.id), checksMessages(locals.root.looker)]).catch(
    (cause: unknown) => {
      captureException(cause);
      return null;
    },
  );
  if (!found) return { ...page, thread: null, aiChecks: null };
  const [thread, aiChecks] = found;
  if (!thread) error(404);
  return { ...page, thread, aiChecks };
};
