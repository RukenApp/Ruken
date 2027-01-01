import { loadAchievementsList } from "../../../../features/games/games.browser.ts";
import type { PageLoad } from "./$types";

export const load: PageLoad = async () => ({ Achievements: await loadAchievementsList() });
