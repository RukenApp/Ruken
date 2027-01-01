import { redirect } from "@sveltejs/kit";
import { OLD_POSTS } from "../../../../features/pages/changelog/changes.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params, url }) =>
  redirect(308, "/changelog" + url.search + "#" + OLD_POSTS[params.story]);
