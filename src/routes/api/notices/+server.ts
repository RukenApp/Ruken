import type { RequestHandler } from "./$types";
import { command } from "../../../features/actions/actions.ts";
import { noticesOpen, pickNotice, readPick } from "../../../features/notices/notices.ts";

const noStore = { "cache-control": "private, no-store" };

export const PUT: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!noticesOpen(locals.root)) return new Response(null, { status: 404, headers: noStore });
  const { viewer } = locals;
  if (!viewer) return new Response(null, { status: 401, headers: noStore });
  // Notices are for adults only.
  if (viewer.ageBand !== "adult") return new Response(null, { status: 403, headers: noStore });
  const answer = await command(request, readPick, (id, pick) => pickNotice(viewer, id, pick));
  answer.headers.set("cache-control", noStore["cache-control"]);
  return answer;
};
