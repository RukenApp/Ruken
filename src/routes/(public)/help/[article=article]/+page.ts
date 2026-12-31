import { error } from "@sveltejs/kit";
import { isOpen } from "../../../../features/pages/help/articles.ts";
import { pickHelpWords } from "../../../../lib/words/help/index.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent, params, url }) => {
  const { languages, pays, hides } = await parent(),
    w = pickHelpWords(languages);
  if (!isOpen(params.article, pays, what => hides.includes(what))) error(404);
  return {
    article: params.article,
    from: url.searchParams.get("from"),
    title: w.answers[params.article].title,
    description: w.answers[params.article].lines[0],
  };
};
