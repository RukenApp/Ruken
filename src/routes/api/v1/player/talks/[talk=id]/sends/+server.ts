import * as site from "../../../../../talks/[talk=id]/sends/+server.ts";
import { asPlayer, refusals } from "../../../player.server.ts";

export const POST = asPlayer(site.POST, { 403: refusals.friends });
