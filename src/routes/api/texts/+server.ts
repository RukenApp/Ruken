import type { RequestHandler } from "./$types";
import { command } from "../../../features/actions/actions.ts";
import { languageOfRequest } from "../../../features/shell/languages.ts";
import { choose, noticeTextsOpen, readChoice } from "../../../features/texts/texts.ts";
import { fromHerePrivately, privately } from "../../../lib/server/from-here.ts";

export const PUT: RequestHandler = fromHerePrivately(async ({ request, locals, cookies }) => {
  if (!noticeTextsOpen(locals.root)) return new Response(null, { status: 404, headers: privately });
  const viewer = locals.viewer;
  if (!viewer) return new Response(null, { status: 401, headers: privately });
  // Notices are for adults only.
  if (viewer.ageBand !== "adult") return new Response(null, { status: 403, headers: privately });
  // As the root layout picks them, so the words kept with a yes are the words that were on the screen.
  const languages = [languageOfRequest(request, cookies)];
  const answer = await command(request, readChoice, (id, choice) => choose(viewer, id, choice, languages));
  answer.headers.set("cache-control", privately["cache-control"]);
  return answer;
});
