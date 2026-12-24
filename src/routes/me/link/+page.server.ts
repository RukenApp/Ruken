import { redirect } from "@sveltejs/kit";
import { accountsOf, placeWarning, placeWords } from "../../../features/accounts/accounts.ts";
import { moneyOn } from "../../../features/money/money.ts";
import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
import type { Actions, PageServerLoad } from "./$types";

function signIn(url: URL): never {
  redirect(303, "/sign-in?next=" + encodeURIComponent("/me/link" + url.search));
}

export const load: PageServerLoad = async ({ locals, parent, request, url, getClientAddress }) => {
  if (!locals.viewer) signIn(url);
  const code = url.searchParams.get("code");
  if (!code) return { ask: null, problem: null };
  const result = await accountsOf(locals.root).lookAtSignIn(code, getClientAddress());
  if (!result.found) return { ask: null, problem: result.reason };
  const { code: clean, name, startedFrom, secondsAgo } = result.asked;
  return { ask: { code: clean, name, seconds: secondsAgo, from: placeWords(startedFrom),
    warning: placeWarning(startedFrom, locals.root.placeOf(request)),
    reads: moneyOn(locals.root) ? pickMoneyPageWords((await parent()).languages).computer.reads : null }, problem: null };
};

export const actions = {
  default: async ({ locals, request, url, getClientAddress }) => {
    if (!locals.viewer) signIn(url);
    const answer = (await request.formData()).get("answer");
    if (answer !== "yes" && answer !== "no") return { result: "wrong" as const };
    const service = accountsOf(locals.root);
    const lookup = await service.lookAtSignIn(url.searchParams.get("code") ?? "", getClientAddress());
    if (!lookup.found) return { result: lookup.reason };
    return { result: await service.answerSignIn({ code: lookup.asked.code, userId: locals.viewer.userId, yes: answer === "yes" }) };
  },
} satisfies Actions;
