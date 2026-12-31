import { page } from "$app/state";
import type { Hidden } from "../hidden.ts";

/** Whether a feature is off here, as the root layout was told. A story, which has no layout, shows all of it. */
export const hides = (what: Hidden): boolean => (page.data.hides as Hidden[] | undefined)?.includes(what) ?? false;
