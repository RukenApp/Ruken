import type { RequestHandler } from "./$types";
import { slugProblem } from "../../../../../features/games/games.ts";
import { wantedLanguages } from "../../../../../features/shell/languages.ts";
import { pageOf, storeOf, storePaymentsOf } from "../../../../../features/store/store.ts";
import { pickWords } from "../../../../../lib/words/index.ts";
import { pickStoreWords } from "../../../../../lib/words/store/index.ts";

const headers = { "cache-control": "private, no-store" };

/** A game's store for someone who is playing it, in their words. While buying isn't open, this address doesn't exist. */
export const GET: RequestHandler = async ({ params, request, cookies, locals: { root, viewer } }) => {
  if (slugProblem(params.slug)) return new Response(null, { status: 404, headers });
  // Ruken's own switch for buying comes with Unit O.
  const store = await storeOf(params.slug, viewer, { payments: storePaymentsOf(root), paused: false });
  if (!store) return new Response(null, { status: 404, headers });
  const languages = [cookies.get("rk_lang") ?? "", ...wantedLanguages(request.headers.get("accept-language"))];
  // Only a store with nothing in it names the maker, and that line isn't drawn in a game.
  return Response.json({ ...pageOf(store, "", pickStoreWords(languages), pickWords(languages).locale), line: undefined }, { headers });
};
