import type { RequestHandler } from "./$types";
import { slugProblem } from "../../../../../features/games/games.ts";
import { extraIn } from "../../../../../features/languages/languages.ts";
import { wantedLanguages } from "../../../../../features/shell/languages.ts";
import { pageOf, storeOf } from "../../../../../features/store/store.ts";
import { pickWords } from "../../../../../lib/words/index.ts";
import { pickStoreWords } from "../../../../../lib/words/store/index.ts";
import { buyingOf } from "../../../buying.server.ts";
import { inTheirs } from "../../../their-language.server.ts";

const headers = { "cache-control": "private, no-store" };

/** A game's store for someone who is playing it, in their words, as its page and its store say it. While buying isn't open, this address doesn't exist. */
export const GET: RequestHandler = async ({ params, request, cookies, locals: { root, viewer } }) => {
  if (slugProblem(params.slug)) return new Response(null, { status: 404, headers });
  const store = await storeOf(params.slug, viewer, buyingOf(root));
  if (!store) return new Response(null, { status: 404, headers });
  const languages = [cookies.get("rk_lang") ?? "", ...wantedLanguages(request.headers.get("accept-language"))];
  const theirs = store.rows.length ? await inTheirs(params.slug, languages) : null, rows = store.rows.map(row => extraIn(row, theirs));
  // Only a store with nothing in it names the maker, and that line isn't drawn in a game.
  return Response.json({ ...pageOf({ ...store, rows }, "", pickStoreWords(languages), pickWords(languages).locale), line: undefined }, { headers });
};
