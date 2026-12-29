import * as site from "../../../../../talks/[talk=id]/like/+server.ts";
import { asPlayer } from "../../../player.server.ts";

export const PUT = asPlayer(site.PUT);
