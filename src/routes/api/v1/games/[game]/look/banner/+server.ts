import { PICTURE_MAX_BYTES } from "../../../../../../../features/games/games.ts";
import { newGamesOpen } from "../../../../../new-games.server.ts";
import { upload } from "../../../../api.server.ts";
import { cleanUp, onGame } from "../../../../games/game-call.server.ts";

export const PUT = onGame(async ({ event, caller, game, service }) => {
  const unsent = await service.saveLook(
    game,
    await upload(event, caller, PICTURE_MAX_BYTES),
    event.locals.root.files,
    newGamesOpen,
  );
  return Response.json({ waitsForReview: !unsent });
});

export const DELETE = onGame(async ({ event, game, userId, service }) => {
  await cleanUp(event.locals.root.files, await service.removeBanner(game.slug, userId));
  return Response.json({ removed: true });
});
