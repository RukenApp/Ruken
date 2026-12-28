import { onTeams } from "../studios.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = event => ({ menu: false, adult: onTeams(event).ageBand === "adult" });
