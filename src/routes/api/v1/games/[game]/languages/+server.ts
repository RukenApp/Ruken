import { withReasons } from "../../../../../../features/checks/checks.ts";
import { makingLanguages } from "../../../../../../features/languages/languages.ts";
import { readJson } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ event, game }) => {
  const making = makingLanguages(game, event.locals.root);
  return Response.json({ ai: making.ai, languages: await withReasons(game, await making.list()) });
});

export const POST = onGame(async ({ event, game }) =>
  Response.json(await makingLanguages(game, event.locals.root).add((await readJson(event.request))?.language), {
    status: 201,
  }),
);
