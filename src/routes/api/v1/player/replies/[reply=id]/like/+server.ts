import * as site from "../../../../../replies/[reply=id]/like/+server.ts";
import { asPlayer } from "../../../player.server.ts";

export const PUT = asPlayer(site.PUT);
