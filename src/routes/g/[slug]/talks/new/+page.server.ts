import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { access } from "../../talks-slot.server.ts";

export const load: PageServerLoad = async ({ locals, params, parent }) => {
  const { game } = await parent();
  if (game.state !== "ready") error(404);
  return { name: game.name, access: await access(params.slug, locals) };
};
