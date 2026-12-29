import { error, redirect, type RequestEvent } from "@sveltejs/kit";
import { noticesOpen } from "../../../features/notices/notices.ts";
import { storePaymentsOf } from "../../../features/store/store.ts";
import { maker } from "../../make/studio.server.ts";

/** Whether anything can be bought, so there can be sales to tell. */
export const sells = ({ root }: App.Locals) => storePaymentsOf(root).name !== "off";

/** Whoever is signed in and of age. Until the owner's date there is no such page in production, whoever comes. */
export function told(event: RequestEvent) {
  if (!noticesOpen(event.locals.root)) error(404);
  const viewer = maker(event, "private, no-store");
  if (viewer.ageBand !== "adult") redirect(303, "/studio");
  return viewer;
}
