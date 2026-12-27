import { error, type RequestEvent } from "@sveltejs/kit";
import { studiosOpen } from "../../features/studios/studios.ts";
import { maker } from "../make/studio.server.ts";

/** Whoever is signed in, on a page about their studios. Until the owner's date there is no such page in production, whoever comes. */
export function onTeams(event: RequestEvent) {
  if (!studiosOpen(event.locals.root)) error(404);
  return maker(event, "private, no-store");
}
