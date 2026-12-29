import * as site from "../../../../../../games/[slug]/marks/[kind]/+server.ts";
import { asPlayer } from "../../../../player.server.ts";

export const PUT = asPlayer(site.PUT);
