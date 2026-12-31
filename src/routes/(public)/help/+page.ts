import { featured } from "../../../features/pages/help/articles.ts";
import { helpWords } from "./help-words.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent }) => {
  const w = await helpWords((await parent()).languages);
  return { title: w.title, description: featured.map(id => w.answers[id].title).join(" · ") };
};
