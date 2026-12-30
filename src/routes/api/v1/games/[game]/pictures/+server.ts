import { PICTURE_MAX_BYTES, picturesOf } from "../../../../../../features/games/games.ts";
import { upload } from "../../../api.server.ts";
import { onGame } from "../../../games/game-call.server.ts";

export const GET = onGame(async ({ game, event }) => {
  const rows = await picturesOf(event.locals.root.files, game).list();
  const pictures = [...rows.public, ...rows.held].sort((a, b) => a.position - b.position);
  return Response.json({
    pictures: pictures.map(({ position, bytes, width, height, key }) => ({
      position,
      bytes,
      width,
      height,
      key,
      held: rows.held.some(row => row.key === key),
    })),
  });
});

export const POST = onGame(async ({ event, game, caller }) => {
  const pictures = picturesOf(event.locals.root.files, game);
  const { position } = await pictures.upload(await upload(event, caller, PICTURE_MAX_BYTES));
  return Response.json({ position }, { status: 201 });
});
