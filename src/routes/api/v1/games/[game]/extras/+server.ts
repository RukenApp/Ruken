import { withReasons } from "../../../../../../features/checks/checks.ts";
import { makingExtras } from "../../../../../../features/store/store.ts";
import { pickSellingWords } from "../../../../../../lib/words/selling/index.ts";
import { problem, readJson } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ event, game }) =>
  Response.json({ extras: await withReasons(game, await makingExtras(event.locals.root.files, game).list()) }));

export const POST = onGame(async ({ event, game }) => {
  const input = await readJson(event.request) ?? {};
  // Its code, which its maker gives or its name makes, is the only way to say which extra here.
  if (input.name === undefined) return problem(400, pickSellingWords("en").wrong.name);
  return Response.json(await makingExtras(event.locals.root.files, game).add(input), { status: 201 });
});
