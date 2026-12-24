import { extraPage } from "../../extra.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => {
  const page = await extraPage(event);
  // Only a new one that was not sent yet is asked question after question.
  return { ...page, step: event.params.step, onechange: event.url.searchParams.has("onechange") || page.extra.state !== "draft" };
};
