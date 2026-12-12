// The Cookies page names itself in the top row (the frame reads `title`).
import { pickWords } from "../../lib/words/index.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent }) => ({ title: pickWords((await parent()).languages).cookiePage.title });
