import { deeperOpen } from "../../features/games/games.ts";
import type { LayoutServerLoad } from "./$types";

/** `counts` is whether the feed counts how its clips do. */
export const load: LayoutServerLoad = ({ locals }) => ({ fullBleed: true, counts: deeperOpen(locals.root) });
