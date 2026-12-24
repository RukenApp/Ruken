// Every address no other route takes. A form sent to one gets the same answer as a visit.
import { error } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = ({ setHeaders }) => {
  setHeaders({ "cache-control": "no-store" });
  error(404);
};

export const actions: Actions = { default: () => error(404) };
