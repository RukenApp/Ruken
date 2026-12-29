import * as site from "../../../../membership/cancel/+server.ts";
import { asPlayer } from "../../player.server.ts";

export const POST = asPlayer(site.POST);
