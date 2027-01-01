import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";

// News became the changelog. Links to it are out in the world, some with the language to read them in.
export const load: PageServerLoad = ({ url }) => redirect(308, "/changelog" + url.search);
