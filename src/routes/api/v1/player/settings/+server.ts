import { accountsOf } from "../../../../../features/accounts/accounts.ts";
import { alerts } from "../../../../../features/inbox/inbox.ts";
import { friendsSee } from "../../../../../features/people/people.ts";
import { reads } from "../player.server.ts";

export const GET = reads(async ({ locals: { viewer, root } }) => {
  const service = accountsOf(root),
    { userId } = viewer;
  const [learner, player, pings, seen] = await Promise.all([
    service.learnerOf(userId),
    service.playerOf(userId, viewer.sessionId),
    alerts(viewer),
    friendsSee(userId),
  ]);
  return {
    name: viewer.name,
    handle: viewer.handle,
    language: player?.language ?? null,
    learning: learner.learning,
    alerts: pings,
    friendsSee: seen,
  };
});
