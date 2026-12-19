import { offeredThemes } from "../../../../../features/profiles/profiles.ts";
import { onPage } from "../page-call.server.ts";

export const GET = onPage(async () => Response.json({ colours: offeredThemes() }));
