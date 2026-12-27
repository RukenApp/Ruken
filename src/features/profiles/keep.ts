import { page } from "$app/state";
import type { PathnameWithSearchOrHash } from "$app/types";

/**
 * An address of the page editor, so it opens for whoever this page is about: a studio, or the person. For someone on no team it is the plain
 * address.
 */
export const kept = (path: `/make/page${string}`) => path + (typeof page.data.keep === "string" ? page.data.keep : "") as PathnameWithSearchOrHash;
