import * as site from "../../../../../replies/[reply=id]/report/+server.ts";
import { asPlayer, refusals } from "../../../player.server.ts";

export const PUT = asPlayer(site.PUT, { 403: refusals.own });
export const DELETE = asPlayer(site.DELETE);
