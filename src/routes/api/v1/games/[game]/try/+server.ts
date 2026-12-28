import { tries, tryPath } from "../../../../../../features/playtest/playtest.ts";
import { problem } from "../../../api.server.ts";
import { onGame } from "../../game-call.server.ts";

/** The game's try link, or a new one once that has stopped. */
export const POST = onGame(async ({ game, event }) => {
  const links = tries(event.locals.root);
  if (!links.has(game)) return problem(409, "There's nothing to try yet. Copy your game first.");
  const { token, until } = await links.working(game);
  return Response.json({ link: event.url.origin + tryPath(token), until });
});
