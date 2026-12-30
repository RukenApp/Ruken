import { editionFilesOf } from "../../../../../../../features/gamefiles/gamefiles.ts";
import { deleteRemoved, editionsOf } from "../../../../../../../features/games/games.ts";
import { pickEditionWords } from "../../../../../../../lib/words/editions/index.ts";
import { problem, readJson } from "../../../../api.server.ts";
import { onGame } from "../../../game-call.server.ts";
import { pickId, pickView } from "../../../pick-view.server.ts";

/** Changes what its maker said about one, or gets its files from GitHub. */
export const PATCH = onGame(async ({ event, game }) => {
  const { files, says, ...other } = (await readJson(event.request)) ?? {},
    code = event.params.pick!;
  if (files !== undefined) {
    if (!files || typeof files !== "object" || says !== undefined || Object.keys(other).length)
      return problem(400, pickEditionWords("en").wrong.invalid);
    const { repo, branch, folder } = files as Record<string, unknown>;
    await editionFilesOf(event.locals.root, game, await pickId(game, code)).pull({
      repoFullName: repo,
      repoBranch: branch || null,
      repoFolder: folder ?? "",
    });
  } else await editionsOf(game).change(code, { ...other, ...(says !== undefined && { line: says }) });
  return Response.json(await pickView(game, code));
});

export const DELETE = onGame(async ({ event, game }) => {
  await deleteRemoved(event.locals.root.files, await editionsOf(game).throwAway(event.params.pick!));
  return Response.json({ removed: true });
});
