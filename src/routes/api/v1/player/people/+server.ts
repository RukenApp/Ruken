import * as site from "../../../people/limits/+server.ts";
import { asPlayer } from "../player.server.ts";

export const GET = asPlayer(site.GET);
