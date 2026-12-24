import { chicagoDayOf, systemClock } from "../../../../../lib/clock.ts";
import { editable } from "../../../studio.server.ts";
import type { PageServerLoad } from "./$types";

/** The first question about a new extra. Its answer makes it, so nothing is kept of one that was only opened. */
export const load: PageServerLoad = async event => {
  const { slug } = await editable(event);
  return { menu: false, slug, today: chicagoDayOf(systemClock.epochMs()) };
};
