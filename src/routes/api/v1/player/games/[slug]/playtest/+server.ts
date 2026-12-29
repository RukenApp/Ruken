import * as site from "../../../../../playtest/[slug]/+server.ts";
import { asPlayer } from "../../../player.server.ts";

export const POST = asPlayer(site.POST);
export const DELETE = asPlayer(site.DELETE);
