import { makingLanguages } from "../../../../../../../../features/languages/languages.ts";
import { pickLanguagesWords } from "../../../../../../../../lib/words/gamelanguages/index.ts";
import { problem, readJson } from "../../../../../api.server.ts";
import { onGame } from "../../../../../games/game-call.server.ts";

export const POST = onGame(async ({ event, game }) => {
  const { action, language } = event.params,
    making = makingLanguages(game, event.locals.root);
  if (action === "send") return Response.json(await making.send(language!, (await readJson(event.request))?.seen));
  if (action === "translate") return Response.json(await making.translate(language!));
  if (action === "take-off") return Response.json(await making.takeOff(language!));
  return problem(400, pickLanguagesWords("en").wrong.failed);
});
