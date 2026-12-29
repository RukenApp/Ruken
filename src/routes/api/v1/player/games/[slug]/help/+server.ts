import * as site from "../../../../../games/[slug]/help/+server.ts";
import { asPlayer, refusals } from "../../../player.server.ts";

export const POST = asPlayer(site.POST, { 403: refusals.ownGame });
