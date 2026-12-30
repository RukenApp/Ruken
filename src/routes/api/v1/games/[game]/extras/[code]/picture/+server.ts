import { PICTURE_MAX_BYTES } from "../../../../../../../../features/games/games.ts";
import { makingExtras } from "../../../../../../../../features/store/store.ts";
import { upload } from "../../../../../api.server.ts";
import { onGame } from "../../../../../games/game-call.server.ts";

export const PUT = onGame(async ({ event, game, caller }) =>
  Response.json(
    await makingExtras(event.locals.root.files, game).picture(
      { code: event.params.code! },
      await upload(event, caller, PICTURE_MAX_BYTES),
    ),
  ),
);
