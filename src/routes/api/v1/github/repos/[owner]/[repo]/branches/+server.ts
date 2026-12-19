import { gameFilesOf } from "../../../../../../../../features/gamefiles/gamefiles.ts";
import { api, maker, problem } from "../../../../../api.server.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = api(async event => {
  const { userId } = await maker(event);
  const service = gameFilesOf(event.locals.root);
  const repo = event.params.owner + "/" + event.params.repo;
  if (!(await service.repositories(userId)).some(row => row.fullName === repo))
    return problem(404, "We can't find that repository.");
  return Response.json({ repo, branches: await service.branchesOf(userId, repo) });
});
