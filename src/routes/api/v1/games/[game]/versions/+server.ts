import { versionRows } from "../../../../../../features/studio/studio.ts";
import { readJson } from "../../../api.server.ts";
import { onGame } from "../../game-call.server.ts";

export const GET = onGame(async ({ service, game, userId }) =>
  Response.json({ versions: versionRows(game.name, await service.versions(game.slug, userId)) }),
);

/** Gives players an older version again, or a newer one they had. */
export const POST = onGame(async ({ service, game, userId, event }) =>
  Response.json({
    versions: versionRows(
      game.name,
      await service.useVersion(game.slug, userId, (await readJson(event.request))?.number),
    ),
  }),
);
