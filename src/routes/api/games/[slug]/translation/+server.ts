import type { RequestHandler } from "./$types";
import { gamePage, slugProblem } from "../../../../../features/games/games.ts";
import { reportsOpen } from "../../../../../features/kit/kit.ts";
import { liveGameId, translatePage } from "../../../../../features/languages/languages.ts";
import { askedLanguages } from "../../../../../features/shell/languages.ts";
import { empty, fromHere } from "../../../../../lib/server/from-here.ts";

/**
 * Puts what a game's page says in the language of whoever reads it. The page asks once it is drawn, so nobody waits for our AI to see it. It
 * takes no words and no language: both are the server's own. 200 is more to read now, 202 is that somebody just asked, 204 is nothing.
 */
export const POST: RequestHandler = fromHere(async ({ params, request, cookies, locals: { root, viewer } }) => {
  if (slugProblem(params.slug)) return empty(404);
  const [page, everyones, id] = await Promise.all([
    gamePage(params.slug, viewer),
    gamePage(params.slug, null),
    liveGameId(params.slug),
  ]);
  if (page.state !== "ready" || !id) return empty(404);
  // Only public words go to our AI. A secret one that this person earned isn't, so it stays in English.
  page.achievements = reportsOpen(root) && everyones.state === "ready" ? everyones.achievements : [];
  const work = translatePage(page, id, askedLanguages(request, cookies), root);
  // Somebody who leaves meanwhile paid for nothing: it is finished and kept for the next one.
  root.runInBackground(() =>
    work.then(
      () => undefined,
      () => undefined,
    ),
  );
  return empty({ done: 200, busy: 202, none: 204 }[await work]);
});
