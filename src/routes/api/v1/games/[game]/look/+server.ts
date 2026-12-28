import { themeEditor } from "../../../../../../features/games/games.ts";
import { problem } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ game, userId }) => {
  const editor = await themeEditor(game.slug, [userId]);
  return editor ? Response.json({ ...editor, banner: !!game.bannerKey }) : problem(404, "We can't find that game.");
});

export const PATCH = onGame(async ({ event, game, service }) => {
  await service.saveLook(game, event.request, event.locals.root.files);
  return Response.json({ saved: true });
});
