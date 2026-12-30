import { finishLink, gate, signInQuery } from "../../../../../../features/creators/creators.ts";
import { match } from "../../../../../../params/place.ts";
import type { RequestHandler } from "./$types";

const noStore = { "cache-control": "private, no-store", "referrer-policy": "no-referrer" };

export const GET: RequestHandler = async ({ locals, params }) => {
  if (!gate(locals.root, "/studio/creator/streams/back/[place=place]"))
    return new Response(null, { status: 404, headers: noStore });
  const place = params.place;
  if (!match(place)) return new Response(null, { status: 404, headers: noStore });
  const query = signInQuery(locals);
  const state = query.get("state") ?? "";
  const code =
    !query.has("error") && query.getAll("state").length === 1 && query.getAll("code").length === 1
      ? query.get("code")
      : null;
  const answer = await finishLink(locals.root, locals.viewer, place, { state, code });
  // Neither the address nor the page tells another person whether this channel is linked or retained.
  const result = answer === "taken" ? "kept" : answer;
  const location = `/studio/creator/streams?place=${place}&result=${result}`;
  return new Response(null, { status: 303, headers: { ...noStore, location } });
};
