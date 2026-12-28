import type { RequestHandler } from "@sveltejs/kit";
import { empty, noStore } from "../../../features/actions/actions.ts";
import { sendFromGitHub } from "../../../features/gamefiles/gamefiles.ts";
import { GameError } from "../../../features/games/games.ts";
import { historyOpen } from "../../../features/studios/studios.ts";
import { hasJobSecret } from "../../../lib/server/job-secret.ts";
import { newGamesOpen } from "../../api/new-games.server.ts";

/** Sends new files on GitHub for a check, for the makers who asked for that. */
export const POST: RequestHandler = async ({ request, locals }) => {
  if (!hasJobSecret(request, locals.root.jobs.secret)) return empty(404);
  if (!historyOpen(locals.root)) return Response.json({ sent: 0 }, { headers: noStore });
  try {
    return Response.json({ sent: await sendFromGitHub(locals.root, newGamesOpen) }, { headers: noStore });
  } catch (error) {
    // While staff have new games off nothing is sent, and that is no failed job.
    if (error instanceof GameError) return Response.json({ sent: 0 }, { headers: noStore });
    throw error;
  }
};
