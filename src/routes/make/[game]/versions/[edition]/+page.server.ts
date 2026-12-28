import { editionPage } from "../edition.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = editionPage;
