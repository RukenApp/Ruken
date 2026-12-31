import type { AppRoot } from "../../../lib/server/root.ts";
import { pickStaffWords } from "../../../lib/words/staff/index.ts";
import { tellLetIn } from "../../accounts/accounts.ts";
import { empty, fingerprint, keyed } from "../../actions/actions.ts";
import { GameError } from "../../games/games.ts";
import { endInvite, invites, letIn, makeInvite, pressOnce, stillHere, waitList } from "../repository.ts";
import { PLACES, type InvitesView } from "./invites.browser.ts";
import type { PressRun } from "./shell.ts";

export async function invitesNow({
  inviteOnly,
  adultsOnly,
  auth,
}: Pick<AppRoot, "inviteOnly" | "adultsOnly" | "auth">): Promise<InvitesView> {
  const [links, { n, people }] = await Promise.all([invites(), waitList(adultsOnly)]);
  return {
    only: inviteOnly,
    n,
    waiting: people.map(({ id, name, makerPage, waitingSince }) => ({
      id,
      name,
      handle: makerPage?.handle ?? null,
      since: waitingSince!.toISOString(),
    })),
    links: links.map(({ token, places, used, madeAt, offAt }) => ({
      token,
      link: new URL("/i/" + token, auth.baseURL).href,
      places,
      used,
      madeAt: madeAt.toISOString(),
      off: !!offAt,
    })),
  };
}

/** What a press asks for: a new link, the end of one, or a person let in. Null when it doesn't add up. */
function askedOf({ do: act, places, token, id, ...rest }: Record<string, unknown>) {
  if (Object.keys(rest).length) return null;
  const size = PLACES.find(one => one === places),
    text = [places, token, id].filter(one => one !== undefined).length === 1;
  if (!text) return null;
  if (act === "make" && size) return { act, size } as const;
  if (act === "end" && typeof token === "string" && /^[\w-]{22}$/.test(token)) return { act, token } as const;
  if (act === "let_in" && typeof id === "string" && id.length < 65) return { act, id } as const;
  return null;
}

/** The Owner's alone. */
export const pressInvite: PressRun = async ({ staff, userId }, body, { request, locals: { root } }) => {
  const ask = askedOf(body);
  if (!ask) return empty(400);
  const kind = "staff-invite",
    by = { actorId: userId, job: staff.job, doneAlone: false };
  const refuse = (): never => {
    throw new GameError(pickStaffWords("en").shell.fresh, 409);
  };
  let isIn = false;
  const answer = await keyed(request, async id =>
    pressOnce(
      {
        userId,
        id,
        kind,
        fingerprint: await fingerprint(kind, ask.act === "make" ? ask.size : ask.act === "end" ? ask.token : ask.id),
      },
      staff,
      undefined,
      refuse,
      async (tx, at) => {
        if (ask.act === "make") return makeInvite(tx, at, by, ask.size);
        if (ask.act === "end") return endInvite(tx, at, by, ask.token);
        const no = await letIn(tx, at, by, ask.id);
        isIn = !no;
        return no;
      },
    ),
  );
  if (!answer.ok) return answer;
  // Only the press that let them in tells them, never the same one sent again. A message that didn't go isn't kept, so the Owner hears of it.
  const told = !isIn || ask.act !== "let_in" || (await tellLetIn(root, ask.id));
  return (await stillHere(staff)) ? Response.json({ ...(await invitesNow(root)), told }) : empty(404);
};
