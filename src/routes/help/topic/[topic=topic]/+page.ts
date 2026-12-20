import { pickHelpWords } from "../../../../lib/words/help/index.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent, params }) => {
  const w = pickHelpWords((await parent()).languages);
  return { topic: params.topic, title: w.topics[params.topic], description: w.title, menu: false, backTo: "/help" };
};
