import { awardGame } from "../award.server.ts";
import type { PageServerLoad } from "./$types";

/** The first question about a new achievement. Its answer makes it, so nothing is kept of one that was only opened. */
export const load: PageServerLoad = async event => {
  const { slug } = await awardGame(event);
  return { menu: false, slug };
};
