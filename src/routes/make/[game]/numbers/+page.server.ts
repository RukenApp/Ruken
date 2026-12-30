import { shownNumbers } from "./numbers.server.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async event => ({ menu: false, ...(await shownNumbers(event)) });
