import { load as feed } from "../feed/+page.server.ts";
import type { PageServerLoad } from "./$types";

// The feed, behind the sheet. Search engines have the feed itself, and an address here can carry an invite.
export const load: PageServerLoad = event => {
  event.setHeaders({ "x-robots-tag": "noindex" });
  return feed(event as unknown as Parameters<typeof feed>[0]);
};
