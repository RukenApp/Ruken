import type { PageServerLoad } from "./$types";
import { viewerOf } from "../private.server.ts";

export const load: PageServerLoad = async event => {
  viewerOf(event);
  return {};
};
