import * as site from "../../../../me/feed/learning/+server.ts";
import { asPlayer, refusals } from "../../player.server.ts";

export const PUT = asPlayer(site.PUT, { 409: refusals.parent });
