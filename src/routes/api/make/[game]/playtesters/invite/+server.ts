import type { RequestHandler } from "./$types";
import { validHandle } from "../../../../../../features/accounts/accounts.ts";
import { command, empty } from "../../../../../../features/actions/actions.ts";
import { slugProblem } from "../../../../../../features/games/games.ts";
import { inviteFriend } from "../../../../../../features/playtest/playtest.ts";
import { signedIn } from "../../../../../../lib/server/from-here.ts";

function readInvite(fields: Record<string, unknown>) {
  return Object.keys(fields).length === 1 && typeof fields.to === "string" && validHandle(fields.to) ? fields.to : null;
}

export const POST: RequestHandler = signedIn(async ({ request, locals, params }, viewer) => {
  if (slugProblem(params.game)) return empty(404);
  return command(request, readInvite, (id, to) =>
    inviteFriend(viewer.userId, id, params.game, to, locals.root.opensAt, undefined, locals.person?.userId),
  );
});
