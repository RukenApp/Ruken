import { loadTranslated } from "../../../../features/games/games.browser.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent }) => ({
  translated: (await parent()).translates ? await loadTranslated() : null,
});
