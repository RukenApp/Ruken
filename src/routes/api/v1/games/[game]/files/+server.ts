import { gameFilesOf } from "../../../../../../features/gamefiles/gamefiles.ts";
import { testPlayPullId } from "../../../../../../features/games/games.ts";
import { readJson } from "../../../api.server.ts";
import { changeFiles } from "../../change.server.ts";
import { cleanUp, onGame } from "../../game-call.server.ts";

export const PATCH = onGame(async call => {
  const body = await readJson(call.event.request);
  return changeFiles(call, body?.files ?? body);
});

export const DELETE = onGame(async ({ game, event, userId, service }) => {
  const keys = await service.deleteLeftFiles(game.slug, userId);
  await cleanUp(event.locals.root.files, keys);
});

export const GET = onGame(async ({ game, userId, event }) => {
  const pull = testPlayPullId(game);
  const service = gameFilesOf(event.locals.root);
  const scan = pull ? await service.makerReport(userId, pull) : null;
  return Response.json({ files: pull ? await service.files(pull) : [], scan, problem: game.pullProblem });
});
