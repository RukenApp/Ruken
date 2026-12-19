import { CLIP_MAX_BYTES, clipsOf, clipShape } from "../../../../../../../features/games/games.ts";
import { countUpload, problem } from "../../../../api.server.ts";
import { onGame } from "../../../game-call.server.ts";

export const PUT = onGame(async ({ event, caller, game }) => {
  const shape = clipShape(event.params.shape!);
  const length = event.request.headers.get("content-length");
  if (length === null || !/^\d+$/.test(length)) return problem(411, "Send the video again.");
  if (Number(length) > CLIP_MAX_BYTES) return problem(413, "A video can be up to 30 MB.");
  await countUpload(caller);
  await clipsOf(event.locals.root, game, shape).upload(event.request, "first");
});
