import { readReport, talkRepository } from "../../../../../../../../features/talks/talks.ts";
import { changePost } from "../../../../social.server.ts";

export const PUT = changePost(
  fields => readReport({ note: null, ...fields }),
  ({ game, event }, viewer, id, report) =>
    talkRepository().save(viewer, id, {
      kind: "report",
      gameId: game.id,
      post: { talkId: event.params.talk! },
      report,
    }),
);
