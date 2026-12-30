import { redirect } from "@sveltejs/kit";
import { unanswered } from "../../../../../features/studio/studio.ts";
import { extraPage } from "../extra.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const page = await extraPage(event),
    { slug, extra, closed } = page,
    next = closed !== "gameOff" && extra.state === "draft" && unanswered(extra);
  // A new one goes on from the first question without an answer. Once each has one, this is the last question.
  if (next) redirect(303, `/make/${slug}/store/${extra.id}/${next}`);
  return page;
};
