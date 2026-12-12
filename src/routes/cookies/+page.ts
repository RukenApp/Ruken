// The Cookies page names itself in the top row and has no menu (the frame reads `title` and `menu`).
import { pickWords } from "../../lib/words/index.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent }) => ({ title: pickWords((await parent()).languages).cookiePage.title, menu: false });
