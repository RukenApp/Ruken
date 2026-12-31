import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { pageAs } from "../../features/studios/studios.ts";
import { viewerOf } from "./private.server.ts";
import { ownHome } from "../own-page.server.ts";

/** The address of You for anyone: it leads to your own page, under the username you have now. Without one, your rows stand alone. */
export const load: PageServerLoad = async event => {
  const viewer = viewerOf(event);
  if (viewer.handle) redirect(303, "/@" + viewer.handle);
  return { ...pageAs(event.locals), screen: await ownHome(event, viewer) };
};
