import { redirect } from "@sveltejs/kit";
import { OLD_POSTS } from "../../../../features/pages/changelog/changes.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ params }) => redirect(308, "/changelog#" + OLD_POSTS[params.story]);
