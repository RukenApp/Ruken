import * as site from "../../../../replies/[reply=id]/+server.ts";
import { asPlayer } from "../../player.server.ts";

export const PUT = asPlayer(site.PUT);
export const DELETE = asPlayer(site.DELETE);
