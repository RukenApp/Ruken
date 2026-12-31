import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { bringing, fansOpen } from "../../../features/money/money.ts";
import { pickMoneyPageWords } from "../../../lib/words/moneypages/index.ts";

/** The join page from one maker's link. When a join from it would count for nobody, it is the plain join page, so it never says what isn't so. Search engines leave it out, as the layout says for every page here. */
export const load: PageServerLoad = async ({ locals, params, parent }) => {
  if (!fansOpen(locals.root)) error(404);
  const handle = params.handle.slice(1),
    maker = await bringing(handle, locals.viewer?.userId ?? null);
  if (!maker) return { from: null };
  // Its words come from here, so the join page itself loads none of the money pages' words.
  const { join } = pickMoneyPageWords((await parent()).languages);
  return { from: { handle, line: join.from(maker.name), pays: join.line(maker.name) } };
};
