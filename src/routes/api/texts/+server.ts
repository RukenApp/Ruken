import type { RequestHandler } from "./$types";
import { command } from "../../../features/actions/actions.ts";
import { wantedLanguages } from "../../../features/shell/languages.ts";
import { choose, noticeTextsOpen, readChoice } from "../../../features/texts/texts.ts";

const noStore = { "cache-control": "private, no-store" };

export const PUT: RequestHandler = async ({ request, url, locals, cookies }) => {
  if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });
  if (!noticeTextsOpen(locals.root)) return new Response(null, { status: 404, headers: noStore });
  const viewer = locals.viewer;
  if (!viewer) return new Response(null, { status: 401, headers: noStore });
  // Notices are for adults only.
  if (viewer.ageBand !== "adult") return new Response(null, { status: 403, headers: noStore });
  // As the root layout picks them, so the words kept with a yes are the words that were on the screen.
  const languages = [cookies.get("rk_lang") ?? "", ...wantedLanguages(request.headers.get("accept-language"))];
  const answer = await command(request, readChoice, (id, choice) => choose(viewer, id, choice, languages));
  answer.headers.set("cache-control", noStore["cache-control"]);
  return answer;
};
