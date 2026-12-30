import type { RequestHandler } from "./$types";
import { command } from "../../../../features/actions/actions.ts";
import { saveFriendsSee } from "../../../../features/profiles/profiles.ts";

const noStore = { "cache-control": "private, no-store" };

function read(fields: Record<string, unknown>) {
  const keys = Object.keys(fields);
  const key = keys[0];
  if (keys.length !== 1 || (key !== "playing" && key !== "played" && key !== "earned")) return null;
  const on = fields[key];
  return typeof on === "boolean" ? ({ key, on } as const) : null;
}

export const PUT: RequestHandler = async ({ request, url, locals }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return new Response(null, { status: 401, headers: noStore });
  const answer = await command(request, read, (id, change) => saveFriendsSee(viewer.userId, id, change));
  answer.headers.set("cache-control", noStore["cache-control"]);
  return answer;
};
