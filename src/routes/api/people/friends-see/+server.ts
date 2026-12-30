import type { RequestHandler } from "./$types";
import { command } from "../../../../features/actions/actions.ts";
import { saveFriendsSee } from "../../../../features/profiles/profiles.ts";
import { privately, signedInPrivately } from "../../../../lib/server/from-here.ts";

function read(fields: Record<string, unknown>) {
  const keys = Object.keys(fields);
  const key = keys[0];
  if (keys.length !== 1 || (key !== "playing" && key !== "played" && key !== "earned")) return null;
  const on = fields[key];
  return typeof on === "boolean" ? ({ key, on } as const) : null;
}

export const PUT: RequestHandler = signedInPrivately(async ({ request }, viewer) => {
  const answer = await command(request, read, (id, change) => saveFriendsSee(viewer.userId, id, change));
  answer.headers.set("cache-control", privately["cache-control"]);
  return answer;
});
