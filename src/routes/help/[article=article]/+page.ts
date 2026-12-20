import { pickHelpWords } from "../../../lib/words/help/index.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent, params, url }) => {
  const w = pickHelpWords((await parent()).languages);
  return { article: params.article, from: url.searchParams.get("from"), title: w.answers[params.article].title, description: w.answers[params.article].lines[0], menu: false, backTo: "/help" };
};
