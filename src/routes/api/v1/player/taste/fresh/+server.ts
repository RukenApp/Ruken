import * as site from "../../../../me/feed/fresh/+server.ts";
import { asPlayer } from "../../player.server.ts";

export const POST = asPlayer(site.POST);
