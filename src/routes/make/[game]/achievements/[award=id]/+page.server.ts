import { redirect } from "@sveltejs/kit";
import { isFresh, nextStep } from "../../../../../features/studio/studio.ts";
import { awardPage } from "../award.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const page = await awardPage(event),
    { slug, award, off } = page;
  // One that was never sent goes on from the first question without an answer.
  if (isFresh(award) && !off) redirect(303, `/make/${slug}/achievements/${award.id}/${nextStep(award)}`);
  return page;
};
