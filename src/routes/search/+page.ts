import { pickWords } from "../../lib/words/index.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ data, parent }) => ({
  ...data,
  title: pickWords((await parent()).languages).common.search,
  menu: "computer",
  topRow: false,
});
