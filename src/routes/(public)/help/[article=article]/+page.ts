import { error } from "@sveltejs/kit";
import { isOpen } from "../../../../features/pages/help/articles.ts";
import { helpWords } from "../help-words.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent, params, url }) => {
  const { languages, pays, hides } = await parent(),
    w = await helpWords(languages);
  if (!isOpen(params.article, pays, what => hides.includes(what))) error(404);
  return {
    article: params.article,
    from: url.searchParams.get("from"),
    title: w.answers[params.article].title,
    description: w.answers[params.article].lines[0],
  };
};
