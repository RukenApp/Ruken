import * as site from "../../../../../games/[slug]/review/+server.ts";
import { asPlayer, refusals } from "../../../player.server.ts";

export const PUT = asPlayer(site.PUT, { 403: refusals.review });
export const DELETE = asPlayer(site.DELETE);
