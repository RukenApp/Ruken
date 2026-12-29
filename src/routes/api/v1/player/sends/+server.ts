import * as site from "../../../sends/+server.ts";
import { asPlayer, refusals } from "../player.server.ts";

export const POST = asPlayer(site.POST, { 403: refusals.friends });
