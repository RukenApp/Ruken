import { captureException } from "@sentry/sveltekit";
import { error, redirect } from "@sveltejs/kit";
import { noStore } from "../../../../features/gethelp/gethelp.ts";
import { chatPage, helpChatOpen } from "../../../../features/helpchat/helpchat.ts";
import { systemClock } from "../../../../lib/clock.ts";
import { pickHelpChatWords } from "../../../../lib/words/helpchat/index.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, params, parent, setHeaders }) => {
  if (!helpChatOpen(locals.root)) error(404);
  setHeaders({ ...noStore, "x-robots-tag": "noindex" });
  if (!locals.viewer) redirect(303, "/sign-in?next=" + encodeURIComponent("/inbox/ruken/" + params.chat));
  const chat = await chatPage(locals.root, locals.viewer, params.chat).catch((cause: unknown) => {
    captureException(cause);
    return "failed" as const;
  });
  if (!chat) error(404);
  return {
    chat: chat === "failed" ? null : chat,
    failed: chat === "failed",
    now: systemClock.epochMs(),
    title: pickHelpChatWords((await parent()).languages).title,
    menu: true,
    topRow: false,
    backTo: "/inbox",
  };
};
