import * as site from "../../../../../games/[slug]/wishlist/+server.ts";
import { asPlayer, refusals } from "../../../player.server.ts";

export const PUT = asPlayer(site.PUT, { 409: refusals.out });
