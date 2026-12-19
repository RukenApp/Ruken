import { gameFilesOf } from "../../../../../features/gamefiles/gamefiles.ts";
import { api, maker } from "../../api.server.ts";

export const GET = api(async event => {
  const { userId } = await maker(event);
  const rows = await gameFilesOf(event.locals.root).repositories(userId);
  return Response.json({ repos: rows.map(({ fullName, defaultBranch }) => ({ repo: fullName, defaultBranch })) });
});
