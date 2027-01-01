import { error } from "@sveltejs/kit";
import { stopOf } from "../../../../features/notices/notices.ts";
import type { PageServerLoad } from "./$types";

/** Opening the link changes nothing: mail apps open links by themselves to check them. */
export const load: PageServerLoad = ({ locals, params, setHeaders }) => {
  setHeaders({ "referrer-policy": "no-referrer" });
  const stop = stopOf(locals.root, params.token);
  if (!stop) error(404);
  return { side: stop.side };
};
