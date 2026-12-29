import * as site from "../../../taste/+server.ts";
import { preferences } from "../../../../../features/you/you.ts";
import { asPlayer, reads, refusals } from "../player.server.ts";

export const GET = reads(async ({ locals: { viewer } }) => ({ chips: await preferences(viewer, ["en"]) }));
export const PUT = asPlayer(site.PUT, { 403: refusals.ownGame, 409: refusals.learning });
