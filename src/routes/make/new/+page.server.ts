import { maker } from "../studio.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = event => {
  maker(event);
  return { menu: false, as: event.locals.studio?.id ?? "me" };
};
