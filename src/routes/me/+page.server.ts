import type { PageServerLoad } from "./$types";
import { readScreen, viewerOf } from "./private.server.ts";
import { ownHome, ownLists } from "../own-page.server.ts";
import { fileReader } from "../feed/viewer.server.ts";
import { gate } from "../../features/creators/creators.ts";
import { reportsOpen } from "../../features/kit/kit.ts";
import { makerPage } from "../../features/profiles/profiles.ts";

async function ownPage(
  event: Parameters<PageServerLoad>[0],
  viewer: NonNullable<App.Locals["viewer"]>,
  handle: string,
) {
  const { root } = event.locals,
    { languages } = await event.parent();
  const reader = gate(root, "uploads") || gate(root, "streams") ? fileReader(event.locals, event.cookies) : undefined;
  return makerPage(handle, viewer, undefined, undefined, languages, reportsOpen(root), reader, root.hides);
}

/** Your own page, open at your Library. Without a page to show, or when it can't be read, your rows stand alone. */
export const load: PageServerLoad = async event => {
  const viewer = viewerOf(event),
    { handle } = viewer;
  const profile = handle ? await readScreen(ownPage(event, viewer, handle)) : null;
  if (!profile) return { screen: await ownHome(event, viewer) };
  return {
    profile,
    own: await ownLists(event, viewer),
    following: false,
    initialList: null,
    viewerHandle: handle,
    fullBleed: true,
    // Whichever studio they work in, this page is about themselves.
    keep: viewer.teams?.length ? "?as=me" : "",
  };
};
