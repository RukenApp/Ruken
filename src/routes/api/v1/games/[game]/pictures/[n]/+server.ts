import { picturesOf } from "../../../../../../../features/games/games.ts";
import { problem } from "../../../../api.server.ts";
import { onGame } from "../../../../games/game-call.server.ts";

export const DELETE = onGame(async ({ event, game }) => {
  const pictures = picturesOf(event.locals.root.files, game);
  const rows = await pictures.list();
  const item = [...rows.held, ...rows.public].find(row => row.position === Number(event.params.n));
  if (!item) return problem(404, "We can't find that picture.");
  await pictures.remove(item.key);
  return Response.json({ removed: true });
});
