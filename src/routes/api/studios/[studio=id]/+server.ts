import type { RequestHandler } from "./$types";
import type { TeamRole, Viewer } from "../../../../features/accounts/accounts.ts";
import {
  answerInvite,
  editorsOpen,
  invite,
  isRole,
  leaveStudio,
  mayPress,
  moveGame,
  removeMember,
  setRole,
  showMember,
  takeInviteBack,
} from "../../../../features/studios/studios.ts";
import { moneyOn } from "../../../../features/money/money.ts";
import { noStore, pressed, texts } from "../press.server.ts";

/** Everything someone can do about one studio's team. `do` names it, and who may do it is for the feature to say. */
export const POST: RequestHandler = async event => {
  const { request, url } = event;
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  return pressed(event, (person, fields) => change(event.params.studio, person, fields, event.locals.root));
};

function change(
  studio: string,
  { userId }: Viewer,
  { do: what, ...fields }: Record<string, unknown>,
  root: App.Locals["root"],
) {
  switch (what) {
    case "invite": {
      const input = texts(fields, "who", "role");
      return input && mayGive(input.role) ? asked(input.who, input.role) : null;
    }
    case "role": {
      const input = texts(fields, "who", "role");
      return input && mayGive(input.role) ? setRole(userId, studio, input.who, input.role) : null;
    }
    case "take-back": {
      const input = texts(fields, "who");
      return input && takeInviteBack(userId, studio, input.who);
    }
    case "remove": {
      const input = texts(fields, "who");
      return input && removeMember(userId, studio, input.who);
    }
    case "yes":
    case "no":
      return texts(fields) && answerInvite(userId, studio, what === "yes");
    case "show":
    case "hide":
      return texts(fields) && showMember(userId, studio, what === "show");
    case "leave":
      return texts(fields) && leaveStudio(userId, studio, null);
    case "hand-over": {
      const input = texts(fields, "who");
      return input && leaveStudio(userId, studio, { to: input.who });
    }
    case "close": {
      const input = texts(fields, "games");
      return input && (input.games === "keep" || input.games === "off")
        ? leaveStudio(userId, studio, input.games)
        : null;
    }
    case "move": {
      const input = texts(fields, "game");
      return input && moveGame(userId, studio, input.game, moneyOn(root));
    }
    default:
      return null;
  }

  // Nobody is let edit before the Privacy page says what the team sees of it.
  function mayGive(role: string): role is TeamRole {
    return isRole(role) && (editorsOpen(root) || role !== "edit");
  }
  async function asked(who: string, role: TeamRole) {
    return (await mayPress(userId, "invite")) ? invite(userId, studio, who, role) : { problem: "many" };
  }
}
