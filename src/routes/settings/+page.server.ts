import { peopleCount } from "../../features/people/people.ts";
import { makerGameCount } from "../../features/games/games.ts";
import { redirect } from "@sveltejs/kit";
import { accountsOf } from "../../features/accounts/accounts.ts";
import { gate } from "../../features/creators/creators.ts";
import { lastPayOf, moneyOn } from "../../features/money/money.ts";
import { membershipOf } from "../../features/membership/membership.ts";
import { playerEmailsOpen, playerNewsOpen, playerNoticesOf } from "../../features/notices/notices.ts";
import { choicesOf, noticeTextsOpen } from "../../features/texts/texts.ts";
import { isOff } from "../../lib/hidden.ts";
import type { Actions, PageServerLoad } from "./$types";

const signIn = "/sign-in?next=/settings";
export const load: PageServerLoad = async ({ locals, request, url, setHeaders }) => {
  setHeaders({ "cache-control": "private, no-store" });
  const { viewer, pendingDeletion, root, consent } = locals;
  const id = viewer?.userId ?? pendingDeletion?.userId;
  if (!id) redirect(303, signIn);
  const settings = await accountsOf(root).settings(
    id,
    consent,
    root.placeOf(request).country,
    viewer ? undefined : pendingDeletion?.purgeAfter,
  );
  settings.people = viewer ? await peopleCount(id) : 0;
  const free = !!viewer && !isOff(root, "store") && (await membershipOf(root).mine(id)).state === "free";
  const lastPay = viewer ? null : await lastPayOf(moneyOn(root), id, undefined, undefined, gate(locals.root, "pool"));
  // Someone who joined with an email has no number to text.
  const texts =
    viewer?.ageBand === "adult" && settings.ending && noticeTextsOpen(root) && !isOff(root, "phone")
      ? await choicesOf(id)
      : null;
  const emails =
    viewer?.ageBand === "adult" && playerEmailsOpen(root) ? await playerNoticesOf(id, playerNewsOpen(root)) : null;
  return {
    settings,
    texts,
    emails,
    lastPay,
    free,
    games: viewer ? await makerGameCount(id) : 0,
    kept: !!viewer && url.searchParams.has("kept"),
  };
};

export const actions: Actions = {
  keep: async ({ locals }) => {
    const waiting = locals.pendingDeletion;
    if (!waiting || !(await accountsOf(locals.root).restoreOnSignIn(waiting.userId))) redirect(303, signIn);
    redirect(303, "/settings?kept");
  },
};
