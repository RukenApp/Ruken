import { redirect } from "@sveltejs/kit";
import { accountsOf } from "../../../features/accounts/accounts.ts";
import type { RequestHandler } from "./$types";

/** The Owner's invite link. It opens the card to make an account, and lets in someone who waits already. */
export const GET: RequestHandler = async ({ params: { token }, locals: { root, viewer, waiting }, setHeaders }) => {
  setHeaders({ "cache-control": "private, no-store", "referrer-policy": "no-referrer" });
  if (viewer) redirect(303, "/feed");
  const accounts = accountsOf(root);
  if (waiting) redirect(303, (await accounts.joinWithInvite(waiting.userId, token)) ? "/feed" : "/waiting");
  if (!root.inviteOnly) redirect(303, "/sign-up");
  redirect(303, "/sign-up?invite=" + ((await accounts.inviteWorks(token)) ? token : "old"));
};
