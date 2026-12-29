import * as site from "../../../friends/+server.ts";
import { asPlayer } from "../player.server.ts";

export const GET = asPlayer(site.GET);
