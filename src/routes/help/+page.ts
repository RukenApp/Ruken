import { pickHelpWords } from "../../lib/words/help/index.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent }) => {
  const w = pickHelpWords((await parent()).languages);
  return { title: w.title, description: w.often, menu: false, backTo: "/" };
};
