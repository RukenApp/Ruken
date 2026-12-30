import { CLIP_MAX_BYTES, clipsOf, clipShape } from "../../../../../../../features/games/games.ts";
import { upload } from "../../../../api.server.ts";
import { onGame } from "../../../../games/game-call.server.ts";

export const GET = onGame(async ({ game, event }) => {
  const clips = await clipsOf(event.locals.root, game, clipShape(event.params.shape!)).list();
  return Response.json({
    clips: clips.map(({ position, bytes, held, state, durationMs }) => ({ position, bytes, held, state, durationMs })),
  });
});

export const POST = onGame(async ({ event, game, caller }) => {
  const clips = clipsOf(event.locals.root, game, clipShape(event.params.shape!));
  const { position } = await clips.upload(await upload(event, caller, CLIP_MAX_BYTES));
  return Response.json({ position }, { status: 201 });
});
