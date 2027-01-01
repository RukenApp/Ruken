import { redirect } from "@sveltejs/kit";
import { isFresh } from "../../../../../../features/studio/studio.ts";
import { awardPage } from "../../award.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const page = await awardPage(event),
    { slug, award } = page;
  // A retired one can't change, and a game its maker took off can only be read.
  if (award.state === "retired" || page.off) redirect(303, `/make/${slug}/achievements/${award.id}`);
  // Only one that was never sent is asked question after question.
  return { ...page, menu: false, step: event.params.step, onechange: !isFresh(award) };
};
