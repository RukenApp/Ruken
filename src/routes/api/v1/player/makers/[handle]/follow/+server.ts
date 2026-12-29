import * as site from "../../../../../makers/[handle]/follow/+server.ts";
import { asPlayer, refusals } from "../../../player.server.ts";

export const PUT = asPlayer(site.PUT, { 403: refusals.self });
