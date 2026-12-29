import * as site from "../../../../../games/[slug]/talks/+server.ts";
import { asPlayer, refusals } from "../../../player.server.ts";

export const GET = asPlayer(site.GET);
export const POST = asPlayer(site.POST, { 403: refusals.talk });
