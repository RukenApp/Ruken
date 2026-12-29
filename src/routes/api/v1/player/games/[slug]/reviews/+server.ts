import * as site from "../../../../../games/[slug]/reviews/+server.ts";
import { asPlayer } from "../../../player.server.ts";

export const GET = asPlayer(site.GET);
