import { redirect } from "@sveltejs/kit";
import { extraPage } from "../../extra.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const page = await extraPage(event);
  // A game its maker took off can only be read.
  if (page.closed === "gameOff") redirect(303, `/make/${page.slug}/store/${page.extra.id}`);
  // Only a new one that was not sent yet is asked question after question.
  return {
    ...page,
    menu: false,
    step: event.params.step,
    onechange: event.url.searchParams.has("onechange") || page.extra.state !== "draft",
  };
};
