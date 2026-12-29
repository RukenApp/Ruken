import * as site from "../../../../../pages/[handle]/report/+server.ts";
import { asPlayer, refusals } from "../../../player.server.ts";

export const POST = asPlayer(site.POST, { 403: refusals.own });
export const DELETE = asPlayer(site.DELETE);
