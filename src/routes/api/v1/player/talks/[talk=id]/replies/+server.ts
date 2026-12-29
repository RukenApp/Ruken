import * as site from "../../../../../talks/[talk=id]/replies/+server.ts";
import { asPlayer, refusals } from "../../../player.server.ts";

export const GET = asPlayer(site.GET);
export const POST = asPlayer(site.POST, { 403: refusals.talk, 409: refusals.closed });
