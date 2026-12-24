import { error, redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { fansOpen } from "../../../features/money/money.ts";

/** A maker's link that someone typed without the @. */
export const load: PageServerLoad = ({ locals, params, url }) => {
  if (!fansOpen(locals.root)) error(404);
  redirect(308, "/join/@" + params.bare + url.search);
};
