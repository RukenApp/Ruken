import { pickWords } from "../../lib/words/index.ts";
import type { PageLoad } from "./$types";
export const load: PageLoad = async ({ parent }) => {
  const words = pickWords((await parent()).languages);
  return { title: words.signInAsk.make, line: words.feed.makeSoon, menu: false };
};
