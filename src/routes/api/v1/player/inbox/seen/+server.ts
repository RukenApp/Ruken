import * as site from "../../../../inbox/seen/+server.ts";
import { asPlayer } from "../../player.server.ts";

export const POST = asPlayer(site.POST);
