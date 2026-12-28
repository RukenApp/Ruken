import { redirect } from "@sveltejs/kit";
import { awardGame } from "../award.server.ts";
import type { PageServerLoad } from "./$types";

/** The first question about a new achievement. Its answer makes it, so nothing is kept of one that was only opened. */
export const load: PageServerLoad = async event => {
  const { slug, state, hand } = await awardGame(event);
  if (state === "taken_off") redirect(303, `/make/${slug}/achievements`);
  return { menu: false, slug, edits: !!hand?.edits };
};
