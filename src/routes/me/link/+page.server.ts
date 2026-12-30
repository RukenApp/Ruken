import { redirect } from "@sveltejs/kit";
import { accountsOf, placeWarning, placeWords, type TeamRole } from "../../../features/accounts/accounts.ts";
import { moneyOn } from "../../../features/money/money.ts";
import { historyOpen, isRole } from "../../../features/studios/studios.ts";
import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
import type { Actions, PageServerLoad } from "./$types";

function signIn(url: URL): never {
  redirect(303, "/sign-in?next=" + encodeURIComponent("/me/link" + url.search));
}

/** Whom a key with a role is for: the studio they work in now, or their own games. */
function makerFor({ root, viewer }: App.Locals) {
  if (!viewer || !historyOpen(root)) return null;
  const team = viewer.teams?.find(one => one.working);
  return team
    ? { id: team.id, name: team.name, role: team.role, own: false }
    : { id: viewer.userId, name: viewer.name, role: "owner" as TeamRole, own: true };
}

export const load: PageServerLoad = async ({ locals, parent, request, url, getClientAddress }) => {
  if (!locals.viewer) signIn(url);
  const code = url.searchParams.get("code");
  if (!code) return { ask: null, problem: null };
  const result = await accountsOf(locals.root).lookAtSignIn(code, getClientAddress());
  if (!result.found) return { ask: null, problem: result.reason };
  const { code: clean, name, startedFrom, secondsAgo } = result.asked;
  return {
    ask: {
      code: clean,
      name,
      seconds: secondsAgo,
      from: placeWords(startedFrom),
      warning: placeWarning(startedFrom, locals.root.placeOf(request)),
      reads: moneyOn(locals.root) ? pickMoneyPageWords((await parent()).languages).computer.reads : null,
      for: makerFor(locals),
    },
    problem: null,
  };
};

export const actions = {
  default: async ({ locals, request, url, getClientAddress }) => {
    if (!locals.viewer) signIn(url);
    const form = await request.formData(),
      answer = form.get("answer"),
      can = form.get("can") ?? (historyOpen(locals.root) ? null : "all"),
      makerId = form.get("for");
    if (answer !== "yes" && answer !== "no") return { result: "wrong" as const };
    // What the computer may do is what they picked, never more because the choice didn't come through.
    const as =
      can === "all" || answer === "no"
        ? null
        : typeof can === "string" && isRole(can) && typeof makerId === "string" && historyOpen(locals.root)
          ? { makerId, role: can }
          : undefined;
    if (as === undefined) return { result: "no_role" as const };
    const service = accountsOf(locals.root);
    const lookup = await service.lookAtSignIn(url.searchParams.get("code") ?? "", getClientAddress());
    if (!lookup.found) return { result: lookup.reason };
    return {
      result: await service.answerSignIn({
        code: lookup.asked.code,
        userId: locals.viewer.userId,
        yes: answer === "yes",
        as,
      }),
      key: !!as,
    };
  },
} satisfies Actions;
