import { loadAchievementsList, loadTranslated } from "../../../../features/games/games.browser.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent }) => {
  const { translates } = await parent(),
    [Achievements, translated] = await Promise.all([loadAchievementsList(), translates ? loadTranslated() : null]);
  return { Achievements, translated };
};
