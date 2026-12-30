import { andLook } from "../../../../../../features/looks/looks.ts";
import { readSort, readTopic, startTalk, talkRepository, makerTalks } from "../../../../../../features/talks/talks.ts";
import { problem } from "../../../api.server.ts";
import { onGame } from "../../game-call.server.ts";
import { changePost, missing, player } from "../../social.server.ts";

export const GET = onGame(
  async call => {
    const query = call.event.url.searchParams;
    const page = await makerTalks(await player(call), call.game.slug, readSort(query)!, Number(query.get("offset")));
    return page ? Response.json(page) : missing();
  },
  ({ url }) => {
    const offset = url.searchParams.get("offset") ?? "0";
    return readSort(url.searchParams) && /^(0|[1-9]\d*)$/.test(offset) && Number(offset) <= 2147483647
      ? null
      : problem(400, "Check the talk order and offset.");
  },
);

export const POST = changePost(
  fields => readTopic({ body: null, ...fields }),
  (
    {
      game,
      event: {
        locals: { root },
      },
    },
    viewer,
    id,
    input,
  ) =>
    andLook(
      root,
      viewer.userId,
      startTalk(talkRepository(undefined, undefined, root.looker), viewer, id, game.slug, input),
    ),
);
