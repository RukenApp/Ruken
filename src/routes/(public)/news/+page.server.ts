import { redirect } from "@sveltejs/kit";

// News became the changelog. Links to it are out in the world.
export const load = () => redirect(308, "/changelog");
