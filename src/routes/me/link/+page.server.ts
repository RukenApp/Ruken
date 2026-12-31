import { redirect, type RequestEvent } from "@sveltejs/kit";
import { accountsOf, placeWarning, placeWords, type TeamRole } from "../../../features/accounts/accounts.ts";
import { moneyOn } from "../../../features/money/money.ts";
import { languageOfRequest } from "../../../features/shell/languages.ts";
import { historyOpen, isRole } from "../../../features/studios/studios.ts";
import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";
import type { Actions, PageServerLoad } from "./$types";

/** The code is never taken from an address: whoever sent the link could have got it for a computer of theirs. */
function signIn(): never {
  redirect(303, "/sign-in?next=/me/link");
}

/** Whom a key with a role is for: the studio they work in now, or their own games. */
function makerFor({ root, viewer }: App.Locals) {
  if (!viewer || !historyOpen(root)) return null;
  const team = viewer.teams?.find(one => one.working);
  return team
    ? { id: team.id, name: team.name, role: team.role, own: false }
    : { id: viewer.userId, name: viewer.name, role: "owner" as TeamRole, own: true };
}

export const load: PageServerLoad = ({ locals }) => {
  if (!locals.viewer) signIn();
};

/** The computer behind a code somebody typed, as they are asked about it. */
async function askFor({ locals, request, getClientAddress, cookies }: RequestEvent, code: string) {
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
      reads: moneyOn(locals.root) ? pickMoneyPageWords([languageOfRequest(request, cookies)]).computer.reads : null,
      for: makerFor(locals),
    },
    problem: null,
  };
}

export const actions = {
  look: async event => {
    if (!event.locals.viewer) signIn();
    const { ask, problem } = await askFor(event, String((await event.request.formData()).get("code") ?? ""));
    return { ask, result: problem };
  },
  answer: async event => {
    const { locals, request, getClientAddress } = event;
    if (!locals.viewer) signIn();
    const form = await request.formData(),
      answer = form.get("answer"),
      can = form.get("can") ?? (historyOpen(locals.root) ? null : "all"),
      makerId = form.get("for");
    const { ask, problem } = await askFor(event, String(form.get("code") ?? ""));
    if (!ask) return { ask, result: problem };
    if (answer !== "yes" && answer !== "no") return { ask, result: "wrong" as const };
    // What the computer may do is what they picked, never more because the choice didn't come through.
    const as =
      can === "all" || answer === "no"
        ? null
        : typeof can === "string" && isRole(can) && typeof makerId === "string" && historyOpen(locals.root)
          ? { makerId, role: can }
          : undefined;
    if (as === undefined) return { ask, result: "no_role" as const };
    const service = accountsOf(locals.root);
    if (answer === "yes") {
      const them = await service.credentials.isThem(locals.viewer, getClientAddress(), form.get("password"));
      if (them !== "ok") return { ask, result: them };
    }
    return {
      ask,
      result: await service.answerSignIn({
        code: ask.code,
        userId: locals.viewer.userId,
        yes: answer === "yes",
        as,
      }),
      key: !!as,
    };
  },
} satisfies Actions;
