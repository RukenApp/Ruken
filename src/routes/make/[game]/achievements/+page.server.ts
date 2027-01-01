import { captureException } from "@sentry/sveltekit";
import { withReasons } from "../../../../features/checks/checks.ts";
import { makingAchievements } from "../../../../features/kit/kit.ts";
import { awardGame } from "./award.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const game = await awardGame(event),
    { slug, name } = game;
  const page = { menu: "computer", slug, name, off: game.state === "taken_off" };
  try {
    return { ...page, awards: await withReasons(game, await makingAchievements(game).list()) };
  } catch (cause) {
    captureException(cause);
    return { ...page, awards: null };
  }
};
