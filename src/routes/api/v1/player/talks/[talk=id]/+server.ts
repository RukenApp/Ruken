import * as site from "../../../../talks/[talk=id]/+server.ts";
import { asPlayer } from "../../player.server.ts";

export const GET = asPlayer(site.GET);
export const PUT = asPlayer(site.PUT);
export const DELETE = asPlayer(site.DELETE);
