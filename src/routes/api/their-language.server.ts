import { captureException } from "@sentry/sveltekit";
import { spokenFor } from "../../features/languages/languages.ts";

/** A game's own words in this person's language, or null for English. A translation that can't be read leaves English, never a broken page. */
export async function inTheirs(slug: string, wanted: readonly string[]) {
  try {
    return await spokenFor(slug, wanted);
  } catch (cause) {
    captureException(cause);
    return null;
  }
}
