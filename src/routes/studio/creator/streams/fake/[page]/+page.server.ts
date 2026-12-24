import { error } from "@sveltejs/kit";
import { fakeCode, gate, signInQuery } from "../../../../../../features/creators/creators.ts";
import { match } from "../../../../../../params/place.ts";
import type { PageServerLoad } from "./$types";

// A plain form, without browser analytics, script or a request to either place.
export const csr = false;
const names = ["rosa", "leo", "rosa_ended", "rosa_gone", "rosa_grownups", "rosa_unsure", "rosa_renamed", "rosa_untitled", "rosa_missing", "rosa_down"];
const proof = /^[A-Za-z0-9_-]{43}$/;

export const load: PageServerLoad = ({ locals, params, setHeaders }) => {
  if (!gate(locals.root, "/studio/creator/streams/fake/[page]")) error(404);
  if (params.page !== "sign-in" || !locals.viewer) error(404);
  setHeaders({ "cache-control": "no-store", "referrer-policy": "no-referrer" });
  const query = signInQuery(locals);
  const place = query.get("place") ?? "", state = query.get("state") ?? "", challenge = query.get("challenge") ?? "";
  if (!match(place) || !proof.test(state) || !proof.test(challenge)) error(404);
  return { menu: false, place, state, choices: names.map(name => ({ name, code: fakeCode(name, challenge) })) };
};
