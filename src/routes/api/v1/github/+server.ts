import { gameFilesOf } from "../../../../features/gamefiles/gamefiles.ts";
import { api, maker } from "../api.server.ts";

export const GET = api(async event => {
  const { userId } = await maker(event);
  const service = gameFilesOf(event.locals.root);
  const connected = await service.connected(userId);
  const repos = connected ? (await service.repositories(userId)).length : 0;
  return Response.json({ connected, repos, connect: event.url.origin + "/make/github" });
});
