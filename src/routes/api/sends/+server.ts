import type { RequestHandler } from "./$types";
import { command, empty, noStore } from "../../../features/actions/actions.ts";
import { readSend, sendGame } from "../../../features/sends/sends.ts";

export const POST: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return empty(401);
  return command(request, readSend, async (id, input) =>
    input === 404 ? 404 : sendGame(viewer, id, input, () => locals.root.sendLimits()),
  );
};
