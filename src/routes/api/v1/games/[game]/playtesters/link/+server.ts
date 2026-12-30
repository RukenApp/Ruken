import { linkPath, computerPlaytests } from "../../../../../../../features/playtest/playtest.ts";
import { problem, readJson } from "../../../../api.server.ts";
import { onGame } from "../../../../games/game-call.server.ts";

export const POST = onGame(async ({ game, event, userId }) => {
  const body = await readJson(event.request);
  if (!body || (body.new !== undefined && typeof body.new !== "boolean"))
    return problem(400, "That didn't work. Try again.");
  const result = await computerPlaytests(event.locals.root).manage(game.slug, userId, {
    link: body.new ? "new" : "get",
  });
  if (!("token" in result)) throw new Error("Missing link");
  return Response.json({ link: event.url.origin + linkPath(result.token) });
});
