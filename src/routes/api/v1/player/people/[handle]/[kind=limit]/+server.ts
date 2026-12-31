import * as site from "../../../../../people/[handle]/[kind=limit]/+server.ts";
import { asPlayer, refusals } from "../../../player.server.ts";

export const PUT = asPlayer(site.PUT, { 400: refusals.limit, 403: refusals.self, 409: refusals.most });
